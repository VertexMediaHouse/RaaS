"""GET /api/dashboard: the home screen in one call. Core never imports modules, so each module adds its own section
with @section in its dashboard.py (loaded by core.modules), like @every for jobs.

A section is fn(user, period) -> dict. It may return an "attention" list: things to act on today, shown first.
Sections run only for people with the section's permission, and must apply record scope themselves."""

import datetime

from django.db.models import Count, Q, Sum
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .access import can
from .api import day_param
from .models import Approval

_sections = {}


def section(name, perm):
    def register(fn):
        _sections[name] = (perm, fn)
        return fn

    return register


class Period:
    """The days asked for (inclusive, local dates) and the days to compare them with: the same number of days just
    before them, except a span from the 1st inside one month (month so far), which compares with the same days of the
    month before (1-16 Dec with 1-16 Nov), cut at that month's last day."""

    def __init__(self, start, end):
        self.start, self.end = start, end
        if start.day == 1 and end > start and (end.year, end.month) == (start.year, start.month):
            self.prev_start = (start - datetime.timedelta(days=1)).replace(day=1)
            self.prev_end = min(self.prev_start + (end - start), start - datetime.timedelta(days=1))
        else:
            days = (end - start).days + 1
            self.prev_end = start - datetime.timedelta(days=1)
            self.prev_start = self.prev_end - datetime.timedelta(days=days - 1)

    @classmethod
    def parse(cls, params):
        """?from=&to= local days, inclusive; default this month so far; at most a year."""
        today = timezone.localdate()
        start = day_param(params, "from") or today.replace(day=1)
        end = day_param(params, "to") or today
        if start > end:
            raise ValidationError({"from": "Must be on or before to"})
        if (end - start).days > 366:
            raise ValidationError({"from": "Up to one year at a time"})
        return cls(start, end)

    @property
    def params(self):  # for core.api.between()
        return {"from": self.start.isoformat(), "to": self.end.isoformat()}

    @property
    def prev_params(self):
        return {"from": self.prev_start.isoformat(), "to": self.prev_end.isoformat()}


def attention(kind, title, body="", *, count=None, amount_paise=None, ref_type="", ref_id=None):
    return {"kind": kind, "title": title, "body": body, "count": count, "amount_paise": amount_paise,
            "ref_type": ref_type, "ref_id": ref_id}


@api_view(["GET"])
def dashboard(request):
    """?from=&to= local days, inclusive; default this month so far."""
    period = Period.parse(request.query_params)
    out = {"from": period.start, "to": period.end, "previous": {"from": period.prev_start, "to": period.prev_end}, "attention": []}
    for name, (perm, fn) in _sections.items():
        if can(request.user, perm):
            data = fn(request.user, period)
            out["attention"] += data.pop("attention", [])
            out[name] = data
    return Response(out)


@section("approvals", "core.approval.decide")
def approvals_waiting(user, period):
    """Pending requests this person can decide: not their own (owners excepted), not assigned to someone else."""
    qs = Approval.objects.filter(status="pending")
    if user.role != "owner":
        qs = qs.exclude(requested_by=user.id)
    if user.role not in ("owner", "admin"):
        qs = qs.filter(Q(approver_user_id__isnull=True) | Q(approver_user_id=user.id))
    total = qs.aggregate(n=Count("id"), amount=Sum("amount_paise"))
    by_kind = dict(qs.values_list("kind").annotate(n=Count("id")).values_list("kind", "n"))
    data = {"waiting": total["n"], "amount_paise": total["amount"] or 0, "by_kind": by_kind}
    if total["n"]:
        titles = list(qs.order_by("created_at").values_list("title", flat=True)[:3])
        data["attention"] = [attention("approvals", f"{total['n']} waiting for your approval", ", ".join(titles),
                                       count=total["n"], amount_paise=total["amount"], ref_type="core.approval")]
    return data
