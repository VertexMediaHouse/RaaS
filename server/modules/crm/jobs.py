from django.utils import timezone

from core.jobs import every

from .services import expire_quotes


@every("crm.expire_quotes")
def expire(tenant_id, now):
    expire_quotes(timezone.localdate(now))
