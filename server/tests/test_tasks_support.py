"""L3 Tasks and Support."""

import datetime
import uuid

import pytest

from core import approvals
from core.events import record
from core.models import ApprovalRule, Contact, Membership, Notification, TimelineEvent
from core.tenancy import tenant_context
from modules.tasks.models import Task
from modules.tasks.services import next_due

from .conftest import client_for


def dt(*a):
    return datetime.datetime(*a, tzinfo=datetime.UTC)


def test_next_due():
    assert next_due(dt(2026, 1, 31), "FREQ=MONTHLY") == dt(2026, 2, 28)
    assert next_due(dt(2026, 1, 1), "RRULE:FREQ=WEEKLY;INTERVAL=2") == dt(2026, 1, 15)
    assert next_due(dt(2024, 2, 29), "FREQ=YEARLY") == dt(2025, 2, 28)


@pytest.fixture
def team(two_tenants):
    a, ua, _, _ = two_tenants
    staff = uuid.uuid4()
    with tenant_context(a.id):
        Membership.objects.create(tenant=a, user_id=staff, role="member")
        contact = Contact.objects.create(tenant=a, name="Ravi")
    return a, ua, staff, contact


def test_recurring_task_done_creates_next(team):
    a, ua, staff, contact = team
    c = client_for(ua, a)
    assert c.post("/api/tasks/tasks", {"title": "x", "recurrence_rule": "FREQ=HOURLY"}, format="json").status_code == 400
    task = c.post("/api/tasks/tasks", {"title": "Follow up", "contact": str(contact.id), "assignee_user_id": str(staff),
                                       "due_at": "2026-01-05T10:00:00Z", "recurrence_rule": "FREQ=WEEKLY"}, format="json").json()
    done = c.patch(f"/api/tasks/tasks/{task['id']}", {"status": "done"}, format="json").json()
    assert done["completed_at"]
    mine = client_for(staff, a).get("/api/tasks/tasks?mine=1&open=1").json()["results"]
    assert [(t["title"], t["due_at"][:10], t["recurrence_parent"]) for t in mine] == [("Follow up", "2026-01-12", task["id"])]
    with tenant_context(a.id):
        assert Notification.objects.filter(user_id=staff, kind="task_assigned").count() == 1  # not again for each occurrence
        assert TimelineEvent.objects.filter(contact=contact, type="task_completed").count() == 1


def test_task_comment_notifies_assignee(team):
    a, ua, staff, _ = team
    task = client_for(ua, a).post("/api/tasks/tasks", {"title": "T", "assignee_user_id": str(staff)}, format="json").json()
    assert client_for(ua, a).post("/api/tasks/comments", {"task": task["id"], "body": "ping"}, format="json").status_code == 201
    assert [n["kind"] for n in client_for(staff, a).get("/api/notifications").json()["results"]] == ["task_comment", "task_assigned"]


def test_ticket_lifecycle(team):
    a, ua, staff, contact = team
    c = client_for(ua, a)
    t = c.post("/api/support/tickets", {"contact": str(contact.id), "subject": "Broken", "channel": "phone"}, format="json").json()
    t2 = c.post("/api/support/tickets", {"contact": str(contact.id), "subject": "Other"}, format="json").json()
    assert (t["number"], t2["number"]) == ("TKT/00001", "TKT/00002")
    c.post("/api/support/comments", {"ticket": t["id"], "body": "note", "is_internal": True}, format="json")
    assert c.get(f"/api/support/tickets/{t['id']}").json()["first_response_at"] is None
    c.post("/api/support/comments", {"ticket": t["id"], "body": "On it"}, format="json")
    assert c.get(f"/api/support/tickets/{t['id']}").json()["first_response_at"]
    resolved = c.patch(f"/api/support/tickets/{t['id']}", {"status": "resolved"}, format="json").json()
    assert resolved["resolved_at"]
    assert [x["number"] for x in c.get("/api/support/tickets?open=1").json()["results"]] == ["TKT/00002"]
    with tenant_context(a.id):
        assert list(TimelineEvent.objects.filter(contact=contact, module="support").order_by("occurred_at")
                    .values_list("type", flat=True)) == ["ticket_opened", "ticket_opened", "ticket_replied", "ticket_status_changed"]


def test_approval_makes_task_and_decision_closes_it(two_tenants):
    a, ua, _, _ = two_tenants
    with tenant_context(a.id):
        ApprovalRule.objects.create(tenant=a, kind="expense")
        big = approvals.request(a.id, kind="expense", title="Laptop", ref_type="test", ref_id=uuid.uuid4(), amount_paise=5000000)
        task = Task.objects.get(ref_type="core.approval", ref_id=big.id)
        assert (task.title, task.status, task.assignee_user_id) == ("Approve: Laptop", "todo", ua)
    assert client_for(ua, a).post(f"/api/approvals/{big.id}/decide", {"status": "approved"}, format="json").status_code == 200
    with tenant_context(a.id):
        task.refresh_from_db()
        assert task.status == "done" and task.completed_at


def test_stock_low_makes_one_reorder_task(two_tenants):
    a, ua, _, _ = two_tenants
    setting = str(uuid.uuid4())
    payload = {"item_setting_id": setting, "item": "Steel bottle", "warehouse": "Godown 1", "on_hand": "4",
               "reorder_level": "5", "reorder_qty": "20"}
    with tenant_context(a.id):
        for _ in range(2):
            record(tenant_id=a.id, module="inventory", type="stock_low", payload=payload)
        tasks = list(Task.objects.filter(ref_type="inventory.itemsetting"))
        assert [t.title for t in tasks] == ["Reorder Steel bottle for Godown 1"] and tasks[0].assignee_user_id == ua
