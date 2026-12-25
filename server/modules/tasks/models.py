from django.db import models

from core.models import Contact, Ref, TenantModel, TimelineEvent, Updated, enum, paise


class Project(TenantModel, Updated):
    name = models.CharField(max_length=200)
    status = enum("active done archived", default="active")
    owner_user_id = models.UUIDField(null=True, blank=True)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    due_on = models.DateField(null=True, blank=True)
    billing = enum("none fixed hourly retainer", default="none")
    budget_paise = paise()
    scope = models.TextField(blank=True, help_text="AI drafts from the proposal; a human confirms")
    hourly_rate_paise = paise()


class Task(TenantModel, Ref, Updated):
    OPEN = ["todo", "doing", "review"]
    project = models.ForeignKey(Project, null=True, blank=True, on_delete=models.CASCADE, related_name="tasks")
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="subtasks")
    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    status = enum("todo doing review done cancelled", default="todo")
    priority = enum("low normal high urgent", default="normal")
    assignee_user_id = models.UUIDField(null=True, blank=True)
    due_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    position = models.PositiveIntegerField(default=0)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    source_event = models.ForeignKey(TimelineEvent, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    recurrence_rule = models.CharField(max_length=200, blank=True, help_text="RFC 5545 RRULE")
    recurrence_parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        indexes = [models.Index(fields=["tenant", "assignee_user_id", "status", "due_at"], name="task_my_work_idx")]


class Comment(TenantModel):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="comments")
    user_id = models.UUIDField()
    body = models.TextField()
