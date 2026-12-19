"""Leave, attendance, payroll, KPIs. Payroll is arithmetic on the entered salary lines plus an export for the CA: no
statutory calculation (owner decision). Open points (docs/DECISIONS.md): weekly offs are not modelled, so unmarked days
are payable; the leave year is the calendar year.

HR events carry private=True (hidden from ordinary members in the activity feed) and never a person's amounts."""

import calendar
import datetime
from decimal import ROUND_HALF_UP, Decimal

from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from core import approvals
from core.events import record
from core.exports import csv_text, rupees
from core.models import Approval, Result
from core.notify import admins, notify
from core.secrets import seal, unseal

from .models import Attendance, Employee, Holiday, LeaveBalance, LeaveRequest, PayrollRun, Payslip, SalaryStructure

ONE, HALF = Decimal(1), Decimal("0.5")


def _event(row, type, user_id, **payload):
    return record(tenant_id=row.tenant_id, module="hrms", type=type, actor_user_id=user_id, payload={"private": True, **payload})


def seal_value(v):
    return seal({"v": v}) if v else None


def unseal_value(token):
    return unseal(token)["v"] if token else ""


def employee_of(user):
    emp = Employee.objects.filter(user_id=user.id, archived_at__isnull=True).exclude(status="exited").first()
    if not emp:
        raise ValidationError("Your sign-in is not linked to an employee")
    return emp


# ---------------------------------------------------------------- attendance


def check_in(emp, *, lat=None, lng=None, source="mobile"):
    now = timezone.now()
    row, _ = Attendance.objects.select_for_update().get_or_create(tenant_id=emp.tenant_id, employee=emp, day=timezone.localdate(now))
    if row.check_in_at:
        raise ValidationError("Already checked in today")
    row.check_in_at, row.status, row.source, row.check_in_lat, row.check_in_lng = now, "present", source, lat, lng
    row.save()
    return row


def check_out(emp):
    """Closes the last open check-in, so a night shift can end after midnight."""
    now = timezone.now()
    row = (Attendance.objects.select_for_update().filter(employee=emp, check_in_at__gt=now - datetime.timedelta(hours=24),
                                                         check_out_at__isnull=True).order_by("-day").first())
    if not row:
        raise ValidationError("Not checked in")
    row.check_out_at = now
    row.save(update_fields=["check_out_at", "updated_at"])
    return row


# ---------------------------------------------------------------- leave


def _working_days(start, end):
    """Days in the range that are not holidays (optional holidays count as working days)."""
    off = set(Holiday.objects.filter(day__range=(start, end), optional=False).values_list("day", flat=True))
    return [d for d in (start + datetime.timedelta(n) for n in range((end - start).days + 1)) if d not in off]


def balance(emp, leave_type, year):
    """The year's balance, opened on first use: the type's yearly days plus what the last year carries forward.
    ponytail: someone joining mid-year gets the full year; HR edits `allotted` until a proration rule is decided."""
    row = LeaveBalance.objects.filter(employee=emp, leave_type=leave_type, year=year).first()
    if row:
        return row
    last = LeaveBalance.objects.filter(employee=emp, leave_type=leave_type, year=year - 1).first()
    carried = min(max(last.allotted - last.used, Decimal(0)), leave_type.carry_forward_max) if last else Decimal(0)
    return LeaveBalance.objects.create(tenant_id=emp.tenant_id, employee=emp, leave_type=leave_type, year=year,
                                       allotted=leave_type.days_per_year + carried)


def _lock(emp):
    """One leave change per employee at a time, so two requests cannot spend the same days."""
    return Employee.objects.select_for_update(of=("self",)).select_related("manager").get(id=emp.id)


def _check_balance(emp, leave_type, year, days, skip=None):
    if not leave_type.paid:
        return
    bal = balance(emp, leave_type, year)
    waiting = (LeaveRequest.objects.filter(employee=emp, leave_type=leave_type, status="pending", from_day__year=year)
               .exclude(id=skip).aggregate(s=Sum("days"))["s"] or 0)
    left = bal.allotted - bal.used - waiting
    if days > left:
        raise ValidationError({"days": f"Only {left} days of {leave_type.name} left"})


def request_leave(emp, *, leave_type, from_day, to_day, half_day=False, reason="", days=None, user_id=None):
    """days: HR may set the count (e.g. to leave out weekly offs); otherwise calendar days minus holidays."""
    emp = _lock(emp)
    if from_day > to_day or from_day.year != to_day.year:
        raise ValidationError({"to_day": "Must be on or after from_day, in the same year (split leave at the year end)"})
    if half_day and from_day != to_day:
        raise ValidationError({"half_day": "A half day is one date"})
    count = len(_working_days(from_day, to_day))
    if days is None:
        days = HALF if half_day and count else Decimal(count)
    if not 0 < days <= count:
        raise ValidationError({"days": f"This range has {count} working days"})
    if LeaveRequest.objects.filter(employee=emp, status__in=["pending", "approved"], from_day__lte=to_day, to_day__gte=from_day).exists():
        raise ValidationError({"from_day": "Overlaps another leave request"})
    _check_balance(emp, leave_type, from_day.year, days)
    lr = LeaveRequest.objects.create(tenant_id=emp.tenant_id, employee=emp, leave_type=leave_type, from_day=from_day, to_day=to_day,
                                     half_day=half_day, days=days, reason=reason)
    title = f"Leave: {emp.name[:150]}, {from_day:%d %b}" + (f" to {to_day:%d %b}" if to_day != from_day else "")
    approval = approvals.request(emp.tenant_id, kind="leave", title=title, ref_type="hrms.leaverequest", ref_id=lr.id,
                                 requested_by=emp.user_id or user_id)
    if approval:  # decided in the approvals inbox
        lr.approval_id = approval.id
        lr.save(update_fields=["approval_id", "updated_at"])
    else:
        boss = emp.manager.user_id if emp.manager else None
        notify(emp.tenant_id, [boss] if boss else admins(emp.tenant_id), kind="leave_requested", title=title,
               ref_type="hrms.leaverequest", ref_id=lr.id)
    return lr


def decide_leave(lr, *, approve, user, days=None):
    """Direct decision (no approval rule): HR, or the employee's manager. Nobody but the owner decides their own."""
    if lr.approval_id:
        raise ValidationError("This request is decided in the approvals inbox")
    if lr.employee.user_id == user.id and user.role != "owner":
        raise PermissionDenied("You cannot approve your own leave")
    return settle_leave(lr, "approved" if approve else "rejected", user_id=user.id, days=days)


def settle_leave(lr, status, *, user_id=None, days=None):
    emp = _lock(lr.employee)
    lr = LeaveRequest.objects.select_related("leave_type").get(id=lr.id)
    if lr.status != "pending":
        raise ValidationError(f"Leave is already {lr.status}")
    if status == "approved":
        if days is not None:
            if not 0 < days <= len(_working_days(lr.from_day, lr.to_day)):
                raise ValidationError({"days": "More than the working days in this range"})
            lr.days = days
        _check_balance(emp, lr.leave_type, lr.from_day.year, lr.days, skip=lr.id)
        _use(emp, lr, lr.days)
    lr.status = status
    lr.save(update_fields=["status", "days", "updated_at"])
    event = _event(lr, f"leave_{status}", user_id, leave_id=str(lr.id), employee_id=str(emp.id))
    notify(lr.tenant_id, [emp.user_id], kind="leave_decided", title=f"Leave from {lr.from_day:%d %b}: {status}",
           ref_type="hrms.leaverequest", ref_id=lr.id, event=event)
    return lr


def _use(emp, lr, days):
    if lr.leave_type.paid:
        bal = balance(emp, lr.leave_type, lr.from_day.year)
        bal.used += days
        bal.save(update_fields=["used", "updated_at"])


def cancel_leave(lr, *, user_id=None, self_service=False):
    emp = _lock(lr.employee)
    lr = LeaveRequest.objects.select_related("leave_type").get(id=lr.id)
    if lr.status not in ("pending", "approved"):
        raise ValidationError(f"Leave is {lr.status}")
    if lr.status == "approved":
        if self_service and lr.from_day <= timezone.localdate():
            raise ValidationError("This leave has started: ask HR to cancel it")
        _use(emp, lr, -lr.days)
    Approval.objects.filter(id=lr.approval_id, status="pending").update(status="cancelled")
    lr.status = "cancelled"
    lr.save(update_fields=["status", "updated_at"])
    _event(lr, "leave_cancelled", user_id, leave_id=str(lr.id), employee_id=str(emp.id))
    return lr


# ---------------------------------------------------------------- payroll


def _money(x):
    return int(Decimal(x).quantize(ONE, ROUND_HALF_UP))


def month_end(month):
    return month.replace(day=calendar.monthrange(month.year, month.month)[1])


def days_payable(emp, month):
    """Days employed in the month, minus unpaid leave and days marked absent (half_day = half). On a leave day the leave
    decides, not the attendance row. Unmarked days are payable."""
    last = month_end(month)
    start, end = max(month, emp.joined_on or month), min(last, emp.exited_on or last)
    if start > end:
        return Decimal(0)
    lost = {}
    for lr in LeaveRequest.objects.filter(employee=emp, status="approved", from_day__lte=end, to_day__gte=start).select_related("leave_type"):
        days = _working_days(lr.from_day, lr.to_day)
        for d in days:  # spread lr.days over the range: HR may have counted fewer days than the calendar has
            lost[d] = Decimal(0) if lr.leave_type.paid else lr.days / len(days)
    marked = Attendance.objects.filter(employee=emp, day__range=(start, end), status__in=["absent", "half_day"])
    for day, status in marked.values_list("day", "status"):
        lost.setdefault(day, ONE if status == "absent" else HALF)
    total = Decimal((end - start).days + 1) - sum((v for d, v in lost.items() if start <= d <= end), Decimal(0))
    return max(total, Decimal(0)).quantize(Decimal("0.1"), ROUND_HALF_UP)


def _prorate(lines, payable, month):
    """Earnings follow the days payable; deductions, and earnings typed in by hand, stay as entered."""
    share = payable / month_end(month).day
    return [{**ln, "amount_paise": _money(ln["monthly_paise"] * share)} if ln["kind"] == "earning" and "monthly_paise" in ln else ln
            for ln in lines]


def _total(slip):
    slip.gross_paise = sum(ln["amount_paise"] for ln in slip.lines if ln["kind"] == "earning")
    slip.deductions_paise = sum(ln["amount_paise"] for ln in slip.lines if ln["kind"] == "deduction")
    slip.net_paise = slip.gross_paise - slip.deductions_paise
    return slip


def _total_run(run):
    t = run.payslips.aggregate(g=Sum("gross_paise"), d=Sum("deductions_paise"), n=Sum("net_paise"))
    run.gross_paise, run.deductions_paise, run.net_paise = t["g"] or 0, t["d"] or 0, t["n"] or 0
    run.save()
    return run


def _draft(run):
    run = PayrollRun.objects.select_for_update().get(id=run.id)
    if run.status != "draft":
        raise ValidationError(f"Payroll is {run.status}")
    if run.approval_id:
        raise ValidationError("Payroll is waiting for approval")
    return run


def _staff(month):
    return Employee.objects.filter(Q(joined_on__isnull=True) | Q(joined_on__lte=month_end(month)),
                                   Q(exited_on__isnull=True) | Q(exited_on__gte=month), archived_at__isnull=True)


def _structure(emp, month):
    """ponytail: one structure per month, the one in force on its last day. A mid-month raise applies to the whole month."""
    return SalaryStructure.objects.filter(employee=emp, effective_from__lte=month_end(month)).order_by("-effective_from").first()


def compute(run):
    """(Re)build every payslip of a draft run from salary structures, attendance and leave. Manual edits are replaced."""
    run = _draft(run)
    run.payslips.all().delete()
    for emp in _staff(run.month):
        structure = _structure(emp, run.month)
        if not structure:
            continue
        payable = days_payable(emp, run.month)
        lines = [{"component": ln.component, "kind": ln.kind, "statutory_key": ln.statutory_key, "monthly_paise": ln.amount_paise,
                  "amount_paise": ln.amount_paise} for ln in structure.lines.order_by("created_at")]
        _total(Payslip(tenant_id=run.tenant_id, run=run, employee=emp, days_payable=payable,
                       lines=_prorate(lines, payable, run.month))).save()
    return _total_run(run)


def without_structure(run):
    """Staff of the month with no salary structure: they get no payslip, so the screen must show them."""
    return [{"id": str(e.id), "name": e.name} for e in _staff(run.month).order_by("name") if not _structure(e, run.month)]


def edit_payslip(slip, *, days=None, lines=None):
    """Draft only. New lines replace the old ones as given; new days re-prorate the earnings."""
    run = _draft(slip.run)
    if days is not None:
        if not 0 <= days <= month_end(run.month).day:
            raise ValidationError({"days_payable": "Not a number of days in this month"})
        slip.days_payable = days
        slip.lines = _prorate(slip.lines, days, run.month)
    if lines is not None:
        slip.lines = lines
    _total(slip).save()
    _total_run(run)
    return slip


def approve_run(run, *, user_id=None):
    """Returns (run, approval). With an approval rule the run waits as a draft until `core.approval_decided`."""
    run = _draft(run)
    if run.gross_paise <= 0:
        raise ValidationError("Nothing to pay: add salary structures and recompute")
    if bad := run.payslips.filter(net_paise__lt=0).select_related("employee").first():
        raise ValidationError(f"Net pay of {bad.employee.name} is below zero")
    approval = approvals.request(run.tenant_id, kind="payroll_run", title=f"Payroll {run.month:%b %Y}", ref_type="hrms.payrollrun",
                                 ref_id=run.id, amount_paise=run.net_paise, requested_by=user_id)
    if approval:
        run.approval_id = approval.id
        run.save(update_fields=["approval_id", "updated_at"])
        return run, approval
    return mark_approved(run, user_id=user_id), None


def _announce(run, type, user_id, on, **payload):
    return _event(run, type, user_id, run_id=str(run.id), month=str(run.month), on=str(on), gross_paise=run.gross_paise,
                  deductions_paise=run.deductions_paise, net_paise=run.net_paise, **payload)


def mark_approved(run, *, user_id=None):
    run.status = "approved"
    run.save(update_fields=["status", "updated_at"])
    _announce(run, "payroll_approved", user_id, min(month_end(run.month), timezone.localdate()))
    return run


def pay_run(run, *, mode, on=None, user_id=None):
    run = PayrollRun.objects.select_for_update().get(id=run.id)
    if run.status != "approved":
        raise ValidationError(f"Payroll is {run.status}")
    run.status = "paid"
    run.save(update_fields=["status", "updated_at"])
    event = _announce(run, "payroll_paid", user_id, on or timezone.localdate(), mode=mode)
    notify(run.tenant_id, list(run.payslips.values_list("employee__user_id", flat=True)), kind="salary_paid",
           title=f"Payslip for {run.month:%b %Y}", ref_type="hrms.payrollrun", ref_id=run.id, event=event)
    return run


def payroll_csv(run, *, sensitive=False):
    """One row per employee for the CA: ids, days, every salary component in its own column. PAN and bank account only for
    people allowed to see them."""
    slips = list(run.payslips.select_related("employee").order_by("employee__code", "employee__name"))
    columns = list(dict.fromkeys((ln["kind"], ln["component"]) for kind in ("earning", "deduction") for s in slips
                                 for ln in s.lines if ln["kind"] == kind))
    secret = ["pan", "bank_account", "ifsc"] if sensitive else []
    rows = []
    for s in slips:
        e, amounts = s.employee, dict.fromkeys(columns, 0)
        for ln in s.lines:
            amounts[ln["kind"], ln["component"]] += ln["amount_paise"]
        ids = [unseal_value(e.pan_enc), unseal_value(e.bank_account_enc), e.ifsc] if sensitive else []
        rows.append([e.code, e.name, e.uan, e.esic_no, *ids, s.days_payable, *(rupees(amounts[c]) for c in columns),
                     rupees(s.gross_paise), rupees(s.deductions_paise), rupees(s.net_paise)])
    return csv_text(["code", "name", "uan", "esic_no", *secret, "days_payable", *(f"{k}: {c}" for k, c in columns),
                     "gross", "deductions", "net"], rows)


# ---------------------------------------------------------------- KPIs


def kpi_actual(target):
    """A KPI with a metric_key counts the results ledger: results of contacts this employee owns, within the period.
    Without one, the actual is typed in by hand."""
    kpi, emp = target.kpi, target.employee
    if not kpi.metric_key:
        return target.actual
    if not emp.user_id:
        return Decimal(0)
    module, _, metric = kpi.metric_key.partition(".")
    start = target.period_start
    end = (start + datetime.timedelta(days=31 * {"month": 1, "quarter": 3, "year": 12}[kpi.period])).replace(day=1)  # start is a 1st
    tz = timezone.get_current_timezone()
    lo, hi = (datetime.datetime.combine(d, datetime.time(), tz) for d in (start, end))
    return Result.objects.filter(module=module, metric=metric, status="counted", contact__owner_user_id=emp.user_id,
                                 occurred_at__gte=lo, occurred_at__lt=hi).aggregate(s=Sum("value"))["s"] or Decimal(0)
