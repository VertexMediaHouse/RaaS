from core.events import on

from .models import LeaveRequest, PayrollRun
from .services import cancel_leave, mark_approved, settle_leave


@on("core.approval_decided")
def leave_or_payroll_decided(event):
    p = event.payload
    if p.get("ref_type") == "hrms.leaverequest":
        lr = LeaveRequest.objects.filter(id=p["ref_id"], status="pending").select_related("employee").first()
        if lr and p["status"] == "cancelled":
            cancel_leave(lr, user_id=event.actor_user_id)
        elif lr:
            settle_leave(lr, p["status"], user_id=event.actor_user_id)
    elif p.get("ref_type") == "hrms.payrollrun":
        run = PayrollRun.objects.select_for_update().filter(id=p["ref_id"], status="draft").first()
        if run and p["status"] == "approved":
            mark_approved(run, user_id=event.actor_user_id)
        elif run:  # rejected or cancelled: open for changes again
            run.approval_id = None
            run.save(update_fields=["approval_id", "updated_at"])
