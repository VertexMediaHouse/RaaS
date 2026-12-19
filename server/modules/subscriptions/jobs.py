from django.utils import timezone

from core.jobs import every

from .models import Subscription
from .services import bill, renew_or_expire, resume


@every("subscriptions.billing")
def billing(tenant_id, now):
    """Resume ended pauses, renew or expire fixed terms, bill what is due. Safe to run any number of times a day."""
    today = timezone.localdate(now)
    for sub in Subscription.objects.filter(status__in=["active", "paused"]).select_related("plan", "contact"):
        if sub.status == "paused" and sub.paused_until and sub.paused_until <= today:
            resume(sub, today)
        renew_or_expire(sub, today)
        bill(sub, today)
