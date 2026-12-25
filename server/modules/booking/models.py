"""Appointments, classes and batches (clinics, salons, gyms, coaching). One model: a session with capacity.
Migration 0002 adds an exclusion constraint so one resource can never be double-booked."""

from django.contrib.postgres.fields import ArrayField
from django.db import models

from core.models import Contact, Item, TenantModel, Updated, enum


class Resource(TenantModel):
    kind = enum("staff room equipment", default="staff")
    name = models.CharField(max_length=100)
    user_id = models.UUIDField(null=True, blank=True)
    capacity = models.PositiveIntegerField(default=1)
    archived_at = models.DateTimeField(null=True, blank=True)


class Service(TenantModel):
    item = models.ForeignKey(Item, on_delete=models.RESTRICT, related_name="+", help_text="Price and GST come from the item")
    duration_min = models.PositiveIntegerField()
    buffer_min = models.PositiveIntegerField(default=0)
    capacity = models.PositiveIntegerField(default=1, help_text="1 = appointment; more = class or batch")
    resource_ids = ArrayField(models.UUIDField(), default=list, blank=True, help_text="Resources that can deliver it")
    online_bookable = models.BooleanField(default=True)


class Availability(TenantModel):
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="availability")
    weekday = models.PositiveSmallIntegerField(help_text="0 = Monday")
    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(weekday__lte=6), name="availability_weekday"),
            models.CheckConstraint(condition=models.Q(end_time__gt=models.F("start_time")), name="availability_times"),
        ]


class TimeOff(TenantModel):
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="time_off")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    reason = models.CharField(max_length=200, blank=True)


class Session(TenantModel, Updated):
    service = models.ForeignKey(Service, on_delete=models.RESTRICT, related_name="sessions")
    resource = models.ForeignKey(Resource, on_delete=models.RESTRICT, related_name="sessions")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    capacity = models.PositiveIntegerField(default=1)
    status = enum("scheduled cancelled done", default="scheduled")
    recurrence_rule = models.CharField(max_length=200, blank=True, help_text="RFC 5545 RRULE for classes and batches")

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(ends_at__gt=models.F("starts_at")), name="session_times")]
        indexes = [models.Index(fields=["tenant", "starts_at"], name="session_day_idx")]


class Attendee(TenantModel, Updated):
    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name="attendees")
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    status = enum("booked confirmed checked_in in_progress completed no_show cancelled", default="booked")
    source = enum("staff booking_page whatsapp ai", default="staff")
    subscription_id = models.UUIDField(null=True, blank=True, help_text="subscriptions_subscription the session is taken from")
    notes = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["session", "contact"], name="attendee_unique")]
