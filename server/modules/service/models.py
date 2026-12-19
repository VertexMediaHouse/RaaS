"""Field service: jobs at the customer's site (repair, installation, AMC visits)."""

from django.db import models

from core.models import Address, Contact, File, Item, Record, Ref, TenantModel, Updated, enum, qty


class Job(TenantModel, Ref, Updated):
    number = models.CharField(max_length=30)
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    address = models.ForeignKey(Address, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    record = models.ForeignKey(Record, null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
                               help_text="Custom object serviced: the AC, machine or vehicle")
    kind = enum("install repair inspection amc_visit other", default="repair")
    status = enum("new scheduled en_route in_progress done cancelled", default="new")
    technician_user_id = models.UUIDField(null=True, blank=True)
    scheduled_start = models.DateTimeField(null=True, blank=True)
    scheduled_end = models.DateTimeField(null=True, blank=True)
    subscription_id = models.UUIDField(null=True, blank=True, help_text="subscriptions_subscription (AMC)")
    checklist = models.JSONField(default=list, blank=True)
    notes = models.TextField(blank=True)
    signature_file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="job_number_unique")]
        indexes = [models.Index(fields=["tenant", "technician_user_id", "scheduled_start"], name="job_schedule_idx")]


class JobPart(TenantModel):
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name="parts")
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+")
    lot_id = models.UUIDField(null=True, blank=True, help_text="inventory_lot")
    serial_id = models.UUIDField(null=True, blank=True, help_text="inventory_serial")
    qty = qty(default=1)
    billable = models.BooleanField(default=True)
