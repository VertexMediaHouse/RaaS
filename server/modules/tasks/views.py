"""Tasks APIs: projects, tasks (my work, recurring), comments. Mounted at /api/tasks/."""

from django.utils import timezone

from core.api import TenantViewSet, crud, router, serializer_for
from core.notify import notify

from . import services
from .models import Comment, Project, Task

r = router()
r.register("projects", crud(Project, "tasks.project", filters=("status", "contact", "owner_user_id"), search=("name",),
                            owner_field="owner_user_id"))


class TaskSerializer(serializer_for(Task, read_only=("completed_at", "recurrence_parent", "source_event"))):
    def validate_recurrence_rule(self, v):
        if v:
            services.parse_rrule(v)
        return v


class TaskViewSet(TenantViewSet):
    perm = "tasks.task"
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    filters = ("project", "parent", "status", "priority", "assignee_user_id", "contact", "ref_type", "ref_id")
    search = ("title",)
    owner_field = "assignee_user_id"
    ordering = "-created_at"

    def get_queryset(self):
        qs, p = super().get_queryset(), self.request.query_params
        if p.get("mine") == "1":
            qs = qs.filter(assignee_user_id=self.request.user.id)
        if p.get("open") == "1":
            qs = qs.filter(status__in=["todo", "doing"])
        if p.get("overdue") == "1":
            qs = qs.filter(status__in=["todo", "doing"], due_at__lt=timezone.now())
        return qs

    def perform_create(self, s):
        task = s.save(tenant_id=self.request.user.tenant_id)
        services.on_assign(task, None, actor_user_id=self.request.user.id)
        services.on_status(task, None, actor_user_id=self.request.user.id)

    def perform_update(self, s):
        status, assignee = s.instance.status, s.instance.assignee_user_id
        task = s.save()
        services.on_assign(task, assignee, actor_user_id=self.request.user.id)
        services.on_status(task, status, actor_user_id=self.request.user.id)


class CommentViewSet(TenantViewSet):
    perm = "tasks.task"
    queryset = Comment.objects.all()
    serializer_class = serializer_for(Comment, read_only=("user_id",))
    filters = ("task",)
    ordering = "created_at"
    http_method_names = ["get", "post", "delete"]

    def perform_create(self, s):
        c = s.save(tenant_id=self.request.user.tenant_id, user_id=self.request.user.id)
        if c.task.assignee_user_id and c.task.assignee_user_id != c.user_id:
            notify(c.tenant_id, [c.task.assignee_user_id], kind="task_comment", title=f"Comment on {c.task.title}",
                   body=c.body[:200], ref_type="tasks.task", ref_id=c.task_id)


r.register("tasks", TaskViewSet, basename="task")
r.register("comments", CommentViewSet, basename="task-comment")
urlpatterns = r.urls
