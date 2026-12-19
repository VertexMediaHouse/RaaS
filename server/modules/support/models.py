from django.db import models

from core.models import Contact, Ref, TenantModel, Updated, enum


class Ticket(TenantModel, Ref, Updated):
    number = models.CharField(max_length=30)
    contact = models.ForeignKey(Contact, on_delete=models.RESTRICT, related_name="+")
    subject = models.CharField(max_length=300)
    status = enum("open pending resolved closed", default="open")
    priority = enum("low normal high urgent", default="normal")
    assignee_user_id = models.UUIDField(null=True, blank=True)
    channel = enum("whatsapp email web phone instagram facebook other", default="other")
    first_response_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    due_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "number"], name="ticket_number_unique")]


class TicketComment(TenantModel):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="comments")
    author_user_id = models.UUIDField(null=True, blank=True, help_text="Null = the customer")
    body = models.TextField()
    is_internal = models.BooleanField(default=False)
