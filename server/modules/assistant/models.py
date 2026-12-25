from django.db import models

from core.models import TenantModel, Updated, enum


class Thread(TenantModel, Updated):
    user_id = models.UUIDField()
    title = models.CharField(max_length=200, blank=True)


class Message(TenantModel):
    """One Claude API message, kept exactly as sent or received so the thread can be replayed (never edited).
    Answers come from Django queries under the same RLS context, so the assistant never sees another tenant.
    role: user (the person), assistant (Claude), tool (tool results, sent to Claude as a user message)."""

    thread = models.ForeignKey(Thread, on_delete=models.CASCADE, related_name="messages")
    seq = models.PositiveIntegerField()  # order in the thread; rows of one turn share a created_at
    role = enum("user assistant tool")
    content = models.TextField(blank=True)  # the text a person reads; empty for tool rows
    blocks = models.JSONField(default=list, blank=True)  # the API content blocks, verbatim

    class Meta:
        constraints = [models.UniqueConstraint(fields=["thread", "seq"], name="assistant_message_thread_seq_uniq")]
