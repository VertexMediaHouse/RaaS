"""Shared tables: rows one tenant writes and other tenants may read. Policies in migration 0002, not tenant_rls()."""

from django.contrib.postgres.fields import ArrayField
from django.db import models

from core.models import TenantModel, Updated, enum, paise


class Profile(TenantModel, Updated):
    """A tenant's public face in the marketplace. Readable by every tenant."""

    display_name = models.CharField(max_length=200)
    city = models.CharField(max_length=100, blank=True)
    industries = ArrayField(models.CharField(max_length=40), default=list, blank=True)
    description = models.TextField(blank=True)
    gstin_verified = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant"], name="profile_one_per_tenant")]


class Requirement(TenantModel, Updated):
    """Posted by a buyer tenant. Other tenants see it while open."""

    posted_by = models.UUIDField()
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=60, blank=True)
    city = models.CharField(max_length=100, blank=True)
    quantity = models.CharField(max_length=100, blank=True)
    budget_min_paise = paise(null=True, blank=True, default=None)
    budget_max_paise = paise(null=True, blank=True, default=None)
    closes_on = models.DateField(null=True, blank=True)
    status = enum("open closed fulfilled", default="open")

    class Meta:
        indexes = [models.Index(fields=["status", "category", "city"], name="requirement_browse_idx")]


class Response(TenantModel, Updated):
    """A seller tenant's answer. Visible to the seller and to the requirement's buyer."""

    requirement = models.ForeignKey(Requirement, on_delete=models.CASCADE, related_name="responses")
    message = models.TextField()
    price_paise = paise(null=True, blank=True, default=None)
    status = enum("sent shortlisted accepted declined", default="sent")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["requirement", "tenant"], name="response_one_per_seller")]


class Message(TenantModel):
    """Buyer-seller chat on one response. tenant = the sender's tenant."""

    response = models.ForeignKey(Response, on_delete=models.CASCADE, related_name="messages")
    sender_user_id = models.UUIDField()
    body = models.TextField()
