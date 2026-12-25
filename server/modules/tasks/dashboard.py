"""Tasks on the dashboard: the signed-in person's open work, today and overdue."""

import datetime

from django.db.models import Count, Q
from django.utils import timezone

from core.dashboard import attention, section

from .models import Task


@section("tasks", "tasks.task.view")
def tasks(user, period):
    now, today = timezone.now(), timezone.localdate()
    tomorrow = datetime.datetime.combine(today + datetime.timedelta(days=1), datetime.time(), timezone.get_current_timezone())
    mine = Task.objects.filter(assignee_user_id=user.id, status__in=Task.OPEN)
    n = mine.aggregate(open=Count("id"), overdue=Count("id", filter=Q(due_at__lt=now)),
                       today=Count("id", filter=Q(due_at__gte=now, due_at__lt=tomorrow)))
    data = {"mine": n}
    if n["overdue"]:
        data["attention"] = [attention("tasks.overdue", f"{n['overdue']} of your tasks {'is' if n['overdue'] == 1 else 'are'} overdue",
                                       count=n["overdue"], ref_type="tasks.task")]
    return data
