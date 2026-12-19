"""Subscriptions APIs. Mounted at /api/subscriptions/."""

from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.api import TenantViewSet, crud, router, serializer_for

from . import services
from .models import Installment, Plan, Subscription

r = router()
r.register("plans", crud(Plan, "subscriptions.plan", filters=("kind", "archived_at"), ordering="name"))

InstallmentSerializer = serializer_for(Installment, read_only=("subscription", "status", "due_on"))


class SubscriptionSerializer(serializer_for(Subscription, read_only=("status", "next_bill_on", "sessions_left", "visits_left",
                                                                    "paused_until"))):
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    plan_name = serializers.CharField(source="plan.name", read_only=True)
    installments = InstallmentSerializer(many=True, read_only=True)
    starts_on = serializers.DateField(required=False)


class SubscriptionViewSet(TenantViewSet):
    perm = "subscriptions.subscription"
    queryset = Subscription.objects.select_related("contact", "plan").prefetch_related("installments")
    serializer_class = SubscriptionSerializer
    filters = ("status", "plan", "contact")
    search = ("contact__name", "contact__phone", "plan__name")
    http_method_names = ["get", "post", "patch", "head", "options"]

    def perform_create(self, s):
        if s.validated_data["plan"].archived_at:
            raise ValidationError({"plan": "This plan is archived"})
        today = timezone.localdate()
        sub = s.save(tenant_id=self.request.user.tenant_id, starts_on=s.validated_data.get("starts_on") or today)
        services.start(sub, today, user_id=self.request.user.id)

    def perform_update(self, s):
        if set(s.validated_data) - {"auto_renew", "ends_on"}:
            raise ValidationError("Only auto_renew and ends_on can change; use the actions for the rest")
        s.save()

    def _done(self, sub):
        return Response(self.get_serializer(self.get_queryset().get(id=sub.id)).data)

    @action(detail=True, methods=["post"], verb="edit")
    def pause(self, request, pk=None):
        until = serializers.DateField().run_validation(request.data.get("until"))
        return self._done(services.pause(self.get_object(), until, timezone.localdate(), user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def resume(self, request, pk=None):
        return self._done(services.resume(self.get_object(), timezone.localdate(), user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="cancel")
    def cancel(self, request, pk=None):
        return self._done(services.cancel(self.get_object(), user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def use(self, request, pk=None):
        """{kind: session|visit} takes one from the allowance."""
        kind = serializers.ChoiceField(["session", "visit"]).run_validation(request.data.get("kind", "session"))
        return self._done(services.use_session(self.get_object(), kind=kind, user_id=request.user.id))


r.register("subscriptions", SubscriptionViewSet, basename="subscription")


class InstallmentViewSet(TenantViewSet):
    perm = "subscriptions.subscription"
    queryset = Installment.objects.select_related("subscription")
    serializer_class = InstallmentSerializer
    filters = ("status", "subscription", "subscription__contact")
    ordering = "due_on"
    http_method_names = ["get", "post", "patch", "head", "options"]

    def create(self, request, *args, **kwargs):
        raise ValidationError("Installments come from the subscription's plan")

    def perform_update(self, s):
        if s.instance.status != "due" or set(s.validated_data) - {"amount_paise"}:
            raise ValidationError("Only the amount of an installment not yet billed can change")
        s.save()

    @action(detail=True, methods=["post"], verb="pay")
    def pay(self, request, pk=None):
        """{mode: cash/upi/bank/card/cheque/other, amount_paise, reference?}"""
        d = request.data
        mode = serializers.ChoiceField(["cash", "upi", "bank", "card", "cheque", "other"]).run_validation(d.get("mode"))
        amount = serializers.IntegerField(min_value=1).run_validation(d.get("amount_paise"))
        inst = services.pay(self.get_object(), mode=mode, amount_paise=amount, reference=d.get("reference", ""), user_id=request.user.id)
        return Response(self.get_serializer(inst).data)

    @action(detail=True, methods=["post"], verb="edit")
    def waive(self, request, pk=None):
        return Response(self.get_serializer(services.waive(self.get_object(), user_id=request.user.id)).data)


r.register("installments", InstallmentViewSet, basename="installment")

urlpatterns = r.urls
