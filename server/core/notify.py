"""In-app notifications (core_notification). Push delivery comes with the mobile app (docs/plans/backend-layers.md L5)."""

from .models import Membership, Notification


def admins(tenant_id):
    """Owners and admins: default recipients for business alerts."""
    return list(Membership.objects.filter(tenant_id=tenant_id, role__in=["owner", "admin"], status="active")
                .values_list("user_id", flat=True))


def notify(tenant_id, user_ids, *, kind, title, body="", ref_type="", ref_id=None, event=None):
    users = {u for u in user_ids if u}
    return Notification.objects.bulk_create(
        Notification(tenant_id=tenant_id, user_id=u, kind=kind, title=title, body=body, ref_type=ref_type, ref_id=ref_id, event=event)
        for u in users
    )
