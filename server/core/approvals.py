"""Approvals for leave, payroll runs, purchase orders, expenses and quote discounts (owner decision).

A module calls request(); None means no rule applies, so the action goes ahead. Otherwise the module waits for
the 'core.approval_decided' event (payload: approval_id, kind, ref_type, ref_id, status)."""

from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from .access import can
from .events import record
from .models import Approval, ApprovalRule, Membership
from .notify import admins, notify


def matching_rule(kind, amount_paise):
    for rule in ApprovalRule.objects.filter(kind=kind).order_by(F("min_amount_paise").desc(nulls_last=True)):
        if rule.min_amount_paise is None or (amount_paise is not None and amount_paise >= rule.min_amount_paise):
            return rule
    return None


def request(tenant_id, *, kind, title, ref_type, ref_id, amount_paise=None, requested_by=None):
    rule = matching_rule(kind, amount_paise)
    if rule is None:
        return None
    approval = Approval.objects.create(tenant_id=tenant_id, kind=kind, title=title, amount_paise=amount_paise,
                                       requested_by=requested_by, ref_type=ref_type, ref_id=ref_id)
    approvers = (list(Membership.objects.filter(custom_role=rule.approver_role, status="active").values_list("user_id", flat=True))
                 if rule.approver_role else []) or admins(tenant_id)
    event = record(tenant_id=tenant_id, module="core", type="approval_requested", actor_user_id=requested_by,
                   payload={"approval_id": str(approval.id), "kind": kind, "ref_type": ref_type, "ref_id": str(ref_id)})
    notify(tenant_id, approvers, kind="approval_requested", title=f"Approval needed: {title}",
           ref_type="core.approval", ref_id=approval.id, event=event)
    return approval


def decide(approval, *, approve, user, note=""):
    if approval.status != "pending":
        raise ValidationError(f"Approval is already {approval.status}")
    if approval.approver_user_id and approval.approver_user_id != user.id and user.role not in ("owner", "admin"):
        raise PermissionDenied("Assigned to another approver")
    if approval.requested_by == user.id and user.role != "owner":
        raise PermissionDenied("You cannot approve your own request")
    if not can(user, "core.approval.decide"):
        raise PermissionDenied("Needs permission core.approval.decide")
    approval.status = "approved" if approve else "rejected"
    approval.decided_by, approval.decided_at, approval.note = user.id, timezone.now(), note
    approval.save()
    event = record(tenant_id=approval.tenant_id, module="core", type="approval_decided", actor_user_id=user.id,
                   payload={"approval_id": str(approval.id), "kind": approval.kind, "ref_type": approval.ref_type,
                            "ref_id": str(approval.ref_id), "status": approval.status})
    notify(approval.tenant_id, [approval.requested_by], kind="approval_decided",
           title=f"{approval.title}: {approval.status}", ref_type="core.approval", ref_id=approval.id, event=event)
    return approval
