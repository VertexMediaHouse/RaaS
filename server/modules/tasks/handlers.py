"""Tasks RaaS creates by itself from other modules' events, and closes when the work is done elsewhere."""

import datetime

from core.events import on
from core.models import Approval
from core.notify import admins

from . import services
from .models import Task


def _first_admin(tenant_id):
    # ponytail: one assignee per task, so the first owner/admin gets it. Per-rule assignees when tenants ask.
    return next(iter(admins(tenant_id)), None)


@on("core.approval_requested")
def approval_task(event):
    approval = Approval.objects.get(id=event.payload["approval_id"])
    Task.objects.create(
        tenant_id=event.tenant_id, title=f"Approve: {approval.title}", priority="high", source_event=event,
        assignee_user_id=approval.approver_user_id or _first_admin(event.tenant_id),
        due_at=event.occurred_at + datetime.timedelta(days=1), ref_type="core.approval", ref_id=approval.id,
    )


@on("core.approval_decided")
def close_approval_task(event):
    for task in Task.objects.filter(ref_type="core.approval", ref_id=event.payload["approval_id"], status__in=["todo", "doing"]):
        previous, task.status = task.status, "done"
        task.save(update_fields=["status", "updated_at"])
        services.on_status(task, previous, actor_user_id=event.actor_user_id)


@on("inventory.stock_low")
def reorder_task(event):
    p = event.payload
    if Task.objects.filter(ref_type="inventory.itemsetting", ref_id=p["item_setting_id"], status__in=["todo", "doing"]).exists():
        return
    qty = f", order {p['reorder_qty']}" if p.get("reorder_qty") else ""
    Task.objects.create(
        tenant_id=event.tenant_id, title=f"Reorder {p['item']} for {p['warehouse']}", source_event=event,
        description=f"{p['on_hand']} left, reorder level {p['reorder_level']}{qty}.",
        assignee_user_id=_first_admin(event.tenant_id), due_at=event.occurred_at + datetime.timedelta(days=1),
        ref_type="inventory.itemsetting", ref_id=p["item_setting_id"],
    )
