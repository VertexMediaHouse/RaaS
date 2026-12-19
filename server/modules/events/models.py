from django.contrib.postgres.fields import ArrayField
from django.db import models

from core.models import GlobalModel, TenantModel, enum, paise


class Listing(GlobalModel):
    """Global feed of business events, entered by the platform team. raas_app reads only."""

    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    industry = models.CharField(max_length=40, blank=True)
    city = models.CharField(max_length=100, blank=True)
    venue = models.CharField(max_length=300, blank=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField(null=True, blank=True)
    url = models.URLField(max_length=500, blank=True)
    organiser = models.CharField(max_length=200, blank=True)
    fee_paise = paise()
    source = models.CharField(max_length=60, default="platform")
    external_id = models.CharField(max_length=200, blank=True)

    class Meta:
        indexes = [models.Index(fields=["city", "starts_at"], name="listing_city_idx"),
                   models.Index(fields=["industry", "starts_at"], name="listing_industry_idx")]


class Registration(TenantModel):
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name="+")
    status = enum("interested registered attended cancelled", default="interested")
    attendee_user_ids = ArrayField(models.UUIDField(), default=list, blank=True)
    registered_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "listing"], name="registration_unique")]
