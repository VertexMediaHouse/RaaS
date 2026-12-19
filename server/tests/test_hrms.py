"""L3 HRMS: who sees what, encrypted ids, attendance, leave with balances and approvals, payroll to the journal, KPIs."""

import datetime

import pytest
from django.utils import timezone

from core.models import ApprovalRule, AuditLog, Contact, Membership, Notification, Result, TimelineEvent
from core.tenancy import tenant_context
from modules.hrms.models import Employee, LeaveBalance

from .conftest import client_for
from .test_core_api import add_member, results

H = "/api/hrms"


@pytest.fixture
def staffed(two_tenants):
    """Owner, a manager and a worker (both plain members linked to employees)."""
    a, ua, _, _ = two_tenants
    um, uw = add_member(a), add_member(a)
    c = client_for(ua, a)
    boss = c.post(f"{H}/employees", {"name": "Manager", "user_id": str(um)}, format="json").json()
    worker = c.post(f"{H}/employees", {"name": "=Worker", "code": "E1", "user_id": str(uw), "manager": boss["id"], "pan": "abcde1234f",
                                       "bank_account": "123456789012"}, format="json").json()
    return a, c, client_for(um, a), client_for(uw, a), worker, boss, uw


@pytest.mark.django_db
def test_access_and_sensitive_fields(staffed):
    a, c, manager, w, worker, _, uw = staffed
    assert "pan" not in worker and "pan_enc" not in worker
    assert c.get(f"{H}/employees/{worker['id']}/sensitive").json() == {"pan": "ABCDE1234F", "bank_account": "123456789012"}
    with tenant_context(a.id):
        stored = Employee.objects.get(id=worker["id"])
        assert b"ABCDE1234F" not in bytes(stored.pan_enc)
        assert "ABCDE1234F" not in str(list(AuditLog.objects.filter(row_id=worker["id"]).values_list("changes", flat=True)))
        row = Membership.objects.get(user_id=uw)
    for url in ("employees", "payroll-runs", "salary-structures", "leave-requests", "attendance"):
        assert w.get(f"{H}/{url}").status_code == 403
    assert w.get("/api/audit-log").status_code == 403
    assert w.patch(f"/api/members/{row.id}", {"role": "admin"}, format="json").status_code == 403  # no self-promotion
    assert c.patch(f"{H}/employees/{worker['id']}", {"status": "exited"}, format="json").status_code == 400
    assert c.patch(f"{H}/employees/{worker['id']}", {"pan": "nope"}, format="json").status_code == 400

    assert w.post(f"{H}/me/check-out").status_code == 400
    assert w.post(f"{H}/me/check-in", {"lat": "21.17", "lng": "72.83"}, format="json").status_code == 201
    assert w.post(f"{H}/me/check-in").status_code == 400
    assert w.post(f"{H}/me/check-out").json()["check_out_at"]
    assert w.get(f"{H}/me").json()["today"]["status"] == "present"
    t = w.post(f"{H}/me/time", {"started_at": "2026-12-01T10:00:00+05:30", "ended_at": "2026-12-01T11:30:00+05:30"}, format="json")
    assert t.status_code == 201 and t.json()["minutes"] == 90 and t.json()["employee"] == worker["id"]
    assert results(manager.get(f"{H}/me/time")) == []


@pytest.mark.django_db
def test_leave_balance_approval_and_cancel(staffed):
    a, c, manager, w, worker, _, uw = staffed
    year = 2027  # fixed, so the weekdays below are fixed: 1 March is a Monday
    casual = c.post(f"{H}/leave-types", {"name": "Casual", "code": "CL", "days_per_year": "3"}, format="json").json()
    c.post(f"{H}/holidays", {"day": f"{year}-03-03", "name": "Holi"}, format="json")
    ask = lambda d1, d2, **kw: w.post(f"{H}/me/leave", {"leave_type": casual["id"], "from_day": f"{year}-{d1}", "to_day": f"{year}-{d2}",  # noqa: E731
                                                        **kw}, format="json")
    used = lambda: results(c.get(f"{H}/leave-balances?employee={worker['id']}&year={year}"))[0]["used"]  # noqa: E731
    assert ask("03-01", "03-06").status_code == 400  # 5 days without the holiday, 3 allowed
    lr = ask("03-02", "03-04")
    assert lr.status_code == 201 and lr.json()["days"] == "2.0", lr.content  # the holiday in between is free
    assert ask("03-04", "03-04").status_code == 400  # overlap
    assert ask("04-01", "04-02").status_code == 400  # the pending request already holds 2 of 3 days
    assert ask("04-01", "04-01", half_day=True).json()["days"] == "0.5"
    lid = lr.json()["id"]
    assert w.post(f"{H}/leave-requests/{lid}/approve").status_code == 403
    assert w.post(f"{H}/me/team-leave/{lid}/approve").status_code == 404
    assert manager.post(f"{H}/me/team-leave/{lid}/approve").json()["status"] == "approved"
    assert used() == "2.0"
    assert manager.post(f"{H}/me/team-leave/{lid}/reject").status_code == 400
    assert w.post(f"{H}/me/leave/{lid}/cancel").json()["status"] == "cancelled"
    assert used() == "0.0"

    # with a rule, the approvals inbox decides
    with tenant_context(a.id):
        ApprovalRule.objects.create(tenant=a, kind="leave")
    lr = ask("05-04", "05-05").json()
    assert manager.post(f"{H}/me/team-leave/{lr['id']}/approve").status_code == 400
    assert w.post(f"/api/approvals/{lr['approval_id']}/decide", {"status": "approved"}, format="json").status_code == 403
    assert results(manager.get("/api/approvals")) == []  # a plain member sees only their own requests
    assert len(results(w.get("/api/approvals"))) == 1
    assert c.post(f"/api/approvals/{lr['approval_id']}/decide", {"status": "approved"}, format="json").status_code == 200
    assert used() == "2.0"
    assert not [e for e in w.get("/api/activity").json() if e["module"] == "hrms"]
    assert [e for e in c.get("/api/activity").json() if e["module"] == "hrms"]

    with tenant_context(a.id):  # unused days carry forward up to the type's limit
        from modules.hrms.models import LeaveType
        from modules.hrms.services import balance
        lt = LeaveType.objects.get(id=casual["id"])
        lt.carry_forward_max = 1
        lt.save()
        emp = Employee.objects.get(id=worker["id"])
        LeaveBalance.objects.filter(employee=emp, year=year).update(used=1)
        assert balance(emp, lt, year + 1).allotted == 4


@pytest.mark.django_db
def test_payroll_from_attendance_to_journal(staffed):
    a, c, _, w, worker, boss, uw = staffed
    unpaid = c.post(f"{H}/leave-types", {"name": "Loss of pay", "code": "LOP", "paid": False}, format="json").json()
    c.patch(f"{H}/employees/{worker['id']}", {"joined_on": "2026-11-11"}, format="json")  # 20 of 30 days
    leave = c.post(f"{H}/leave-requests", {"employee": worker["id"], "leave_type": unpaid["id"], "from_day": "2026-11-20",
                                           "to_day": "2026-11-23", "days": "2"}, format="json").json()
    c.post(f"{H}/leave-requests/{leave['id']}/approve")
    for day, status in (("2026-11-12", "absent"), ("2026-11-13", "half_day"), ("2026-11-20", "absent"), ("2026-11-01", "absent")):
        assert c.post(f"{H}/attendance", {"employee": worker["id"], "day": day, "status": status, "source": "manual"}, format="json").status_code == 201
    lines = [{"component": "Basic", "kind": "earning", "amount_paise": 3000000}, {"component": "PF", "kind": "deduction", "amount_paise": 180000}]
    assert c.post(f"{H}/salary-structures", {"employee": worker["id"], "effective_from": "2026-01-01", "ctc_paise": 36000000, "lines": lines},
                  format="json").status_code == 201
    run = c.post(f"{H}/payroll-runs", {"month": "2026-11-15"}, format="json")
    assert run.status_code == 201, run.content
    run = run.json()
    assert c.post(f"{H}/payroll-runs", {"month": "2026-11-01"}, format="json").status_code == 400
    assert [m["name"] for m in c.get(f"{H}/payroll-runs/{run['id']}/missing").json()] == ["Manager"]
    [slip] = results(c.get(f"{H}/payslips?run={run['id']}"))
    # 20 days employed - 2 unpaid leave - 1 absent - 0.5 half day; the absence on a leave day and before joining count nothing
    assert slip["days_payable"] == "16.5" and slip["gross_paise"] == 1650000 and slip["net_paise"] == 1470000
    assert c.patch(f"{H}/payslips/{slip['id']}", {"days_payable": "31"}, format="json").status_code == 400
    slip = c.patch(f"{H}/payslips/{slip['id']}", {"days_payable": "15"}, format="json").json()
    assert slip["gross_paise"] == 1500000
    assert results(w.get(f"{H}/me/payslips")) == []  # still a draft

    with tenant_context(a.id):
        ApprovalRule.objects.create(tenant=a, kind="payroll_run")
    waiting = c.post(f"{H}/payroll-runs/{run['id']}/approve")
    assert waiting.status_code == 202
    assert c.patch(f"{H}/payslips/{slip['id']}", {"days_payable": "20"}, format="json").status_code == 400  # frozen while waiting
    c.post(f"/api/approvals/{waiting.json()['approval']}/decide", {"status": "rejected"}, format="json")
    assert c.post(f"{H}/payroll-runs/{run['id']}/pay", {"mode": "bank"}, format="json").status_code == 400
    waiting = c.post(f"{H}/payroll-runs/{run['id']}/approve")
    c.post(f"/api/approvals/{waiting.json()['approval']}/decide", {"status": "approved"}, format="json")
    assert c.get(f"{H}/payroll-runs/{run['id']}").json()["status"] == "approved"
    assert c.post(f"{H}/payroll-runs/{run['id']}/pay", {"mode": "bank", "on": "2026-12-01"}, format="json").json()["status"] == "paid"
    assert c.post(f"{H}/payroll-runs/{run['id']}/pay", {"mode": "bank"}, format="json").status_code == 400
    assert c.delete(f"{H}/payroll-runs/{run['id']}").status_code == 400

    with tenant_context(a.id):
        from modules.accounting.models import JournalLine
        rows = {}
        for ln in JournalLine.objects.filter(entry__ref_type="hrms.payrollrun").select_related("account"):
            rows[ln.account.system_key] = rows.get(ln.account.system_key, 0) + ln.debit_paise - ln.credit_paise
        assert rows == {"salaries": 1500000, "salaries_payable": 0, "payroll_deductions": -180000, "bank": -1320000}
        assert Notification.objects.filter(user_id=uw, kind="salary_paid").count() == 1
    assert [s["net_paise"] for s in results(w.get(f"{H}/me/payslips"))] == [1320000]
    csv = c.get(f"{H}/payroll-runs/{run['id']}/export").content.decode().splitlines()
    assert csv[0] == "code,name,uan,esic_no,pan,bank_account,ifsc,days_payable,earning: Basic,deduction: PF,gross,deductions,net"
    assert csv[1] == "E1,'=Worker,,,ABCDE1234F,123456789012,,15.0,15000.00,1800.00,15000.00,1800.00,13200.00"


@pytest.mark.django_db
def test_kpi_counts_results_of_the_owners_contacts(staffed):
    a, c, _, _, worker, boss, uw = staffed
    kpi = c.post(f"{H}/kpis", {"name": "Leads", "metric_key": "marketing.qualified_lead"}, format="json").json()
    with tenant_context(a.id):
        for owner, day in ((uw, 5), (uw, 31), (None, 5)):
            contact = Contact.objects.create(tenant=a, name="L", owner_user_id=owner)
            event = TimelineEvent.objects.create(tenant=a, module="test", type="x", contact=contact)
            Result.objects.create(tenant=a, module="marketing", metric="qualified_lead", unit="lead", contact=contact, source_event=event,
                                  occurred_at=datetime.datetime(2026, 10, day, 23, 0, tzinfo=datetime.UTC))  # day 31 is 1 Nov in India
    body = {"kpi": kpi["id"], "employee": worker["id"], "target": "5"}
    assert c.post(f"{H}/kpi-targets", {**body, "period_start": "2026-10-02"}, format="json").status_code == 400
    assert c.post(f"{H}/kpi-targets", {**body, "period_start": "2026-10-01"}, format="json").json()["actual"] == "1.00"
