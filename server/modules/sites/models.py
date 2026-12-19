"""Public forms, booking pages and landing pages. The slug maps to the tenant via core_inboundroute (provider 'site')."""

from django.contrib.postgres.fields import ArrayField
from django.db import models

from core.models import Contact, TenantModel, Updated, enum


class Page(TenantModel, Updated):
    slug = models.SlugField(max_length=80, unique=True, help_text="Globally unique: it is the public URL")
    kind = enum("form booking landing")
    title = models.CharField(max_length=200)
    content = models.JSONField(default=dict, blank=True)
    published = models.BooleanField(default=False)


class Form(TenantModel, Updated):
    page = models.ForeignKey(Page, on_delete=models.CASCADE, related_name="forms")
    fields = models.JSONField(default=list, help_text="Each maps to a contact field, custom field or deal field")
    pipeline_id = models.UUIDField(null=True, blank=True, help_text="crm_pipeline for new leads")
    stage_key = models.CharField(max_length=40, blank=True)
    consent_text = models.TextField(blank=True)
    notify_user_ids = ArrayField(models.UUIDField(), default=list, blank=True)


class Submission(TenantModel):
    form = models.ForeignKey(Form, on_delete=models.CASCADE, related_name="submissions")
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    data = models.JSONField(default=dict)
    utm = models.JSONField(default=dict, blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
