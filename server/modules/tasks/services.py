import calendar
import datetime

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.events import record
from core.notify import notify

from .models import Task

FREQS = ("DAILY", "WEEKLY", "MONTHLY", "YEARLY")


def parse_rrule(rule):
    """RFC 5545 subset: FREQ (DAILY/WEEKLY/MONTHLY/YEARLY) and INTERVAL.
    ponytail: no BYDAY/COUNT/UNTIL; add python-dateutil's rrule when a tenant needs them."""
    parts = dict(p.split("=", 1) for p in rule.upper().removeprefix("RRULE:").split(";") if "=" in p)
    freq, interval = parts.get("FREQ"), parts.get("INTERVAL", "1")
    if freq not in FREQS or not interval.isdigit() or int(interval) < 1 or set(parts) - {"FREQ", "INTERVAL"}:
        raise ValidationError({"recurrence_rule": "Supported: FREQ=DAILY|WEEKLY|MONTHLY|YEARLY;INTERVAL=n"})
    return freq, int(interval)


def _add_months(dt, months):
    m = dt.month - 1 + months
    year, month = dt.year + m // 12, m % 12 + 1
    return dt.replace(year=year, month=month, day=min(dt.day, calendar.monthrange(year, month)[1]))


def next_due(due, rule):
    freq, n = parse_rrule(rule)
    if freq == "DAILY":
        return due + datetime.timedelta(days=n)
    if freq == "WEEKLY":
        return due + datetime.timedelta(weeks=n)
    return _add_months(due, n if freq == "MONTHLY" else 12 * n)


def on_status(task, previous, *, actor_user_id=None):
    """Done: stamp, log, and create the next occurrence of a recurring task."""
    if task.status == "done" and previous != "done":
        task.completed_at = timezone.now()
        task.save(update_fields=["completed_at"])
        record(tenant_id=task.tenant_id, module="tasks", type="task_completed", contact=task.contact, actor_user_id=actor_user_id,
               payload={"task_id": str(task.id), "title": task.title, "ref_type": task.ref_type,
                        "ref_id": str(task.ref_id) if task.ref_id else None})
        if task.recurrence_rule and task.due_at:
            Task.objects.create(
                tenant_id=task.tenant_id, project=task.project, title=task.title, description=task.description,
                priority=task.priority, assignee_user_id=task.assignee_user_id, contact=task.contact,
                ref_type=task.ref_type, ref_id=task.ref_id, recurrence_rule=task.recurrence_rule,
                recurrence_parent=task.recurrence_parent or task, due_at=next_due(task.due_at, task.recurrence_rule),
            )
    elif task.status != "done" and task.completed_at:
        task.completed_at = None
        task.save(update_fields=["completed_at"])


def on_assign(task, previous_assignee, *, actor_user_id=None):
    if task.assignee_user_id and task.assignee_user_id != previous_assignee and task.assignee_user_id != actor_user_id:
        notify(task.tenant_id, [task.assignee_user_id], kind="task_assigned", title=f"New task: {task.title}",
               ref_type="tasks.task", ref_id=task.id)
