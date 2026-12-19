"""Field service APIs. Mounted at /api/service/."""

from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.access import check_members, scoped
from core.api import TenantViewSet, between, router, serializer_for
from core.models import File

from . import services
from .models import Job, JobPart

r = router()


class JobSerializer(serializer_for(Job, read_only=("number", "status", "started_at", "completed_at", "signature_file"))):
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    parts = serializer_for(JobPart)(many=True, read_only=True)

    def validate_checklist(self, v):
        """[{label, done}]"""
        if not isinstance(v, list) or not all(isinstance(i, dict) and isinstance(i.get("label"), str) and i["label"]
                                              and isinstance(i.get("done", False), bool) for i in v):
            raise ValidationError("A list of {label, done}")
        return [{"label": i["label"], "done": i.get("done", False)} for i in v]

    def validate_technician_user_id(self, v):
        check_members([v], "technician_user_id")
        return v

    def validate(self, attrs):
        get = lambda f: attrs[f] if f in attrs else getattr(self.instance, f, None)  # noqa: E731
        contact, start, end = get("contact"), get("scheduled_start"), get("scheduled_end")
        for f in ("address", "record"):
            if (obj := get(f)) and obj.contact_id and obj.contact_id != contact.id:
                raise ValidationError({f: "Belongs to another contact"})
        if end and (not start or end <= start):
            raise ValidationError({"scheduled_end": "Must be after scheduled_start"})
        return attrs


class JobViewSet(TenantViewSet):
    """A technician with record scope "own" sees only their jobs. `?from=&to=` local days of scheduled_start.
    POST {id}/en-route, start, complete {signature_file?}, cancel."""

    perm = "service.job"
    queryset = Job.objects.select_related("contact").prefetch_related("parts")
    serializer_class = JobSerializer
    filters = ("status", "kind", "contact", "technician_user_id", "subscription_id", "record")
    search = ("number", "contact__name", "contact__phone", "notes")
    owner_field = "technician_user_id"

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "scheduled_start")

    def perform_create(self, s):
        tid = self.request.user.tenant_id
        services.saved(s.save(tenant_id=tid, number=services.new_job_number(tid)), user_id=self.request.user.id, created=True)

    def perform_update(self, s):
        if s.instance.status not in services.OPEN:
            raise ValidationError(f"Job is {s.instance.status}")
        previous = s.instance.technician_user_id
        services.saved(s.save(), user_id=self.request.user.id, previous_technician=previous)

    def perform_destroy(self, job):
        if job.status != "new" or job.parts.exists():
            raise ValidationError("Only a new job without parts can be deleted; cancel it instead")
        job.delete()

    def _move(self, status, **kw):
        job = services.move(self.get_object(), status, user_id=self.request.user.id, **kw)
        return Response(self.get_serializer(job).data)

    @action(detail=True, methods=["post"], verb="edit", url_path="en-route")
    def en_route(self, request, pk=None):
        return self._move("en_route")

    @action(detail=True, methods=["post"], verb="edit")
    def start(self, request, pk=None):
        return self._move("in_progress")

    @action(detail=True, methods=["post"], verb="complete")
    def complete(self, request, pk=None):
        field = serializers.PrimaryKeyRelatedField(queryset=File.objects.all(), allow_null=True)
        return self._move("done", signature_file=field.run_validation(request.data.get("signature_file")))

    @action(detail=True, methods=["post"], verb="cancel")
    def cancel(self, request, pk=None):
        return self._move("cancelled")


r.register("jobs", JobViewSet, basename="job")


class PartSerializer(serializer_for(JobPart)):
    def validate_qty(self, v):
        if v <= 0:
            raise ValidationError("Must be more than zero")
        return v


class PartViewSet(TenantViewSet):
    """Parts and labour used on a job (labour = a service item). Changes only while the job is open."""

    perm = "service.part"
    queryset = JobPart.objects.all()
    serializer_class = PartSerializer
    filters = ("job", "item", "billable")
    owner_field = "job__technician_user_id"
    ordering = "created_at"

    def _check(self, *jobs):
        for job in jobs:
            if not scoped(Job.objects.filter(id=job.id), self.request.user, "technician_user_id").exists():
                raise ValidationError({"job": "Not one of your jobs"})
            if job.status not in services.OPEN:
                raise ValidationError(f"Job is {job.status}")

    def perform_create(self, s):
        self._check(s.validated_data["job"])
        super().perform_create(s)

    def perform_update(self, s):
        self._check(s.instance.job, s.validated_data.get("job", s.instance.job))
        s.save()

    def perform_destroy(self, part):
        self._check(part.job)
        part.delete()


r.register("parts", PartViewSet, basename="jobpart")

urlpatterns = r.urls
