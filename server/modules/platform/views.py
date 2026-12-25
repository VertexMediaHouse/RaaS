"""What a business pays RaaS: the plan's monthly price plus a fee per counted result (docs/DATABASE.md section 15).
Read only: plans and subscriptions are written by the operator. Routes: /api/billing, /api/billing/plans (config/urls.py)."""

import datetime

from django.db.models import Count
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.access import can, explicit
from core.models import Result

from .models import Plan, Subscription

explicit("platform.*")  # what the business pays: owners and admins, or a custom role that lists it


def _plan(plan):
    return {"id": plan.id, "name": plan.name, "monthly_price_paise": plan.monthly_price_paise,
            "fees": [{"metric": f.metric, "fee_paise": f.fee_paise} for f in plan.fees.order_by("metric")]}


def _check(request):
    if not can(request.user, "platform.billing.view"):
        raise PermissionDenied("Needs permission platform.billing.view")


@api_view(["GET"])
def billing(request):
    """The current period: the subscription's, else this calendar month. Result fees = counted results in the period per
    `<module>.<metric>`, times the plan's fee for that metric. Results without a fee are listed at no charge."""
    _check(request)
    today = timezone.localdate()
    sub = (Subscription.objects.select_related("plan").filter(status__in=["trial", "active", "past_due"])
           .order_by("-period_start").first())
    if sub:
        start, end = sub.period_start, sub.period_end
    else:
        start = today.replace(day=1)
        end = (start + datetime.timedelta(days=32)).replace(day=1) - datetime.timedelta(days=1)
    tz = timezone.get_current_timezone()
    counted = (Result.objects.filter(status="counted", occurred_at__gte=datetime.datetime.combine(start, datetime.time(), tz),
                                     occurred_at__lt=datetime.datetime.combine(end + datetime.timedelta(days=1), datetime.time(), tz))
               .values_list("module", "metric").annotate(n=Count("id")).order_by("module", "metric"))
    fees = dict(sub.plan.fees.values_list("metric", "fee_paise")) if sub else {}
    usage = []
    for module, metric, n in counted:
        key = f"{module}.{metric}"
        usage.append({"metric": key, "count": n, "fee_paise": fees.get(key, 0), "amount_paise": n * fees.get(key, 0)})
    result_fees = sum(u["amount_paise"] for u in usage)
    monthly = sub.plan.monthly_price_paise if sub else 0
    return Response({
        "subscription": {"status": sub.status, "period_start": sub.period_start, "period_end": sub.period_end} if sub else None,
        "plan": _plan(sub.plan) if sub else None,
        "period": {"from": start, "to": end},
        "usage": usage,
        "plan_paise": monthly, "result_fees_paise": result_fees, "total_paise": monthly + result_fees,
    })


@api_view(["GET"])
def plans(request):
    _check(request)
    return Response([_plan(p) for p in Plan.objects.filter(is_active=True).order_by("monthly_price_paise", "name")])

