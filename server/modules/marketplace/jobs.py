from django.utils import timezone

from core.jobs import every

from .models import Requirement


@every("marketplace.close_requirements")
def close_requirements(tenant_id, now):
    """tenant_id in the filter: other businesses' open requirements are visible too, but only ours may change."""
    Requirement.objects.filter(tenant_id=tenant_id, status="open", closes_on__lt=timezone.localdate(now)).update(
        status="closed", updated_at=now)
