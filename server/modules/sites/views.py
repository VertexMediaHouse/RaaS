"""Pages and forms. Mounted at /api/sites/. The public endpoints need no sign-in: the slug picks the business."""

from django.shortcuts import get_object_or_404
from django.urls import path
from rest_framework import serializers
from rest_framework.response import Response

from core.api import crud, router, serializer_for
from core.public import enter_tenant, is_bot, public

from . import services
from .models import Form, Page, Submission

r = router()
class PageSerializer(serializer_for(Page)):
    def validate_content(self, v):
        return services.check_content(v)


r.register("pages", crud(Page, "sites.page", serializer=PageSerializer, filters=("kind", "published"), search=("title", "slug")))


class FormSerializer(serializer_for(Form)):
    def validate_fields(self, v):
        return services.check_fields(v)


r.register("forms", crud(Form, "sites.form", serializer=FormSerializer, filters=("page",)))


class SubmissionSerializer(serializer_for(Submission)):
    contact_name = serializers.CharField(source="contact.name", read_only=True, default=None)


r.register("submissions", crud(Submission, "sites.submission", serializer=SubmissionSerializer, filters=("form", "form__page", "contact"),
                               http_method_names=["get", "delete", "head", "options"]))


def _page(slug):
    enter_tenant("site", slug)
    return get_object_or_404(Page, slug=slug, published=True)


@public("GET")
def public_page(request, slug):
    page = _page(slug)
    shown = ("key", "label", "type", "required", "options")  # not maps_to: how the business files answers is its own matter
    return Response({"slug": page.slug, "kind": page.kind, "title": page.title, "content": page.content, "forms": [
        {"id": f.id, "fields": [{k: x[k] for k in shown} for x in f.fields], "consent_text": f.consent_text}
        for f in page.forms.order_by("created_at")]})


@public("POST")
def public_submit(request, slug):
    """{form, data: {key: answer}, utm?, consent?}"""
    page = _page(slug)
    if not is_bot(request.data):
        form = get_object_or_404(page.forms.select_related("page"), id=request.data.get("form"))
        services.submit(form, request.data.get("data"), utm=request.data.get("utm"), consent=request.data.get("consent"))
    return Response({"status": "received"}, status=201)


urlpatterns = [path("public/<slug:slug>", public_page), path("public/<slug:slug>/submit", public_submit), *r.urls]
