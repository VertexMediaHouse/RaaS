from django.db import models

from core.models import TenantModel, Updated, enum


class Thread(TenantModel, Updated):
    user_id = models.UUIDField()
    title = models.CharField(max_length=200, blank=True)


class Message(TenantModel):
    """Answers come from Django queries under the same RLS context, so the assistant never sees another tenant."""

    thread = models.ForeignKey(Thread, on_delete=models.CASCADE, related_name="messages")
    role = enum("user assistant tool")
    content = models.TextField()
    tool_calls = models.JSONField(default=list, blank=True)
