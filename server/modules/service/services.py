"""Field jobs. A completed job is announced as `service.job_completed` with its lines: inventory moves the parts out,
accounting invoices the billable ones, subscriptions takes an AMC visit."""

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from core.catalog import price_for
from core.events import record
from core.notify import notify
from core.numbering import next_number

from .models import Job

OPEN = ("new", "scheduled", "en_route", "in_progress")
MOVES = {"en_route": ("scheduled",), "in_progress": ("new", "scheduled", "en_route"), "done": ("in_progress",), "cancelled": OPEN}


def new_job_number(tenant_id):
    return next_number(tenant_id, "service.job", prefix="JOB")


def _event(job, type, user_id, **payload):
    return record(tenant_id=job.tenant_id, module="service", type=type, contact=job.contact, actor_user_id=user_id,
                  payload={"job_id": str(job.id), "number": job.number, "kind": job.kind, **payload})


def saved(job, *, user_id, previous_technician=None, created=False):
    """After create or edit: a start time makes a new job scheduled (and back), a new technician is told."""
    status = "scheduled" if job.scheduled_start else "new"
    if job.status in ("new", "scheduled") and job.status != status:
        job.status = status
        job.save(update_fields=["status", "updated_at"])
    event = _event(job, "job_created", user_id) if created else None
    if job.technician_user_id and job.technician_user_id != previous_technician:
        when = f", {timezone.localtime(job.scheduled_start):%d %b %H:%M}" if job.scheduled_start else ""
        notify(job.tenant_id, [job.technician_user_id], kind="job_assigned", title=f"Job {job.number}: {job.contact.name}{when}"[:200],
               ref_type="service.job", ref_id=job.id, event=event)
    return job


def lines(job):
    return [{"item_id": str(p.item_id), "description": p.item.name, "qty": str(p.qty), "billable": p.billable,
             "rate_paise": price_for(p.item, contact=job.contact, qty=p.qty), "gst_rate_bp": p.item.gst_rate_bp,
             "lot_id": str(p.lot_id) if p.lot_id else None, "serial_id": str(p.serial_id) if p.serial_id else None}
            for p in job.parts.select_related("item").order_by("created_at")]


def move(job, status, *, user_id=None, signature_file=None):
    job = Job.objects.select_for_update(of=("self",)).select_related("contact").get(id=job.id)  # completed once only
    if job.status not in MOVES[status]:
        raise ValidationError(f"Cannot go from {job.status} to {status}")
    job.status = status
    if status == "in_progress":
        job.started_at = timezone.now()
    if status == "done":
        job.completed_at, job.signature_file = timezone.now(), signature_file or job.signature_file
    job.save()
    if status == "done":
        _event(job, "job_completed", user_id, lines=lines(job), subscription_id=str(job.subscription_id) if job.subscription_id else None)
    else:
        _event(job, {"in_progress": "job_started"}.get(status, f"job_{status}"), user_id)
    return job
