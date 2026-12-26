"""CRM APIs: pipelines, stages, deals, quotes. Mounted at /api/crm/."""

import datetime
from collections import Counter, defaultdict

from django.db.models import Avg, Count, F, Max, Q, Sum
from django.urls import path
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from core.access import can, scoped
from core.api import CustomFieldsSerializer, TenantSerializer, TenantViewSet, between, crud, router
from core.contacts import source_channel
from core.dashboard import Period
from core.events import record
from core.models import Contact, Item
from core.notify import notify

from . import services
from .models import Deal, Pipeline, Quote, QuoteLine, Stage

r = router()
r.register("pipelines", crud(Pipeline, "crm.pipeline", ordering="created_at"))
r.register("stages", crud(Stage, "crm.pipeline", filters=("pipeline", "kind"), ordering="position"))


class DealSerializer(CustomFieldsSerializer):
    entity = "crm.deal"
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    contact_phone = serializers.CharField(source="contact.phone", read_only=True)
    stage = serializers.CharField(source="stage.key", required=False)  # the API speaks stage keys
    stage_kind = serializers.CharField(source="stage.kind", read_only=True)
    pipeline = serializers.PrimaryKeyRelatedField(queryset=Pipeline.objects.all(), required=False)

    class Meta(TenantSerializer.Meta):
        model = Deal
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "qualified_at", "closed_at"]


class DealViewSet(TenantViewSet):
    perm = "crm.deal"
    queryset = Deal.objects.select_related("contact", "stage")
    serializer_class = DealSerializer
    filters = ("pipeline", "owner_user_id", "contact", "source")
    search = ("title", "contact__name", "contact__phone")
    owner_field = "owner_user_id"
    ordering = "-updated_at"

    def get_queryset(self):
        qs, p = super().get_queryset(), self.request.query_params
        if stage := p.get("stage"):
            qs = qs.filter(stage__key__in=stage.split(","))
        if kind := p.get("kind"):
            qs = qs.filter(stage__kind__in=kind.split(","))
        return qs

    def perform_create(self, s):
        tenant_id = self.request.user.tenant_id
        pipeline = s.validated_data.pop("pipeline", None) or Pipeline.default_for(tenant_id)
        stage_key = s.validated_data.pop("stage", {}).get("key")
        if stage_key and not pipeline.stages.filter(key=stage_key).exists():
            raise ValidationError({"stage": f"Unknown stage '{stage_key}' for this pipeline"})
        deal = s.save(tenant_id=tenant_id, pipeline=pipeline, stage=pipeline.stages.first(),
                      source=s.validated_data.get("source") or "manual")
        record(tenant_id=tenant_id, module="crm", type="lead_created", contact=deal.contact,
                        payload={"deal_id": str(deal.id), "source": deal.source}, actor_user_id=self.request.user.id)
        if stage_key:
            services.move_stage(deal, stage_key, actor_user_id=self.request.user.id)

    def perform_update(self, s):
        deal = s.instance
        if "pipeline" in s.validated_data and s.validated_data.pop("pipeline") != deal.pipeline:
            raise ValidationError({"pipeline": "Use a stage of the deal's pipeline; moving pipelines is not supported"})
        stage_key = s.validated_data.pop("stage", {}).get("key")
        if stage_key and not Stage.objects.filter(pipeline_id=deal.pipeline_id, key=stage_key).exists():
            raise ValidationError({"stage": f"Unknown stage '{stage_key}' for this pipeline"})
        previous = deal.owner_user_id
        s.save()
        if deal.owner_user_id and deal.owner_user_id not in (previous, self.request.user.id):
            notify(deal.tenant_id, [deal.owner_user_id], kind="crm.deal_assigned", title=f"Lead for you: {deal.title}"[:200],
                   body=deal.contact.name, ref_type="crm.deal", ref_id=deal.id)
        if stage_key:
            services.move_stage(deal, stage_key, actor_user_id=self.request.user.id)


r.register("deals", DealViewSet, basename="deal")


class QuoteLineSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(queryset=Item.objects.all(), required=False, allow_null=True)
    description = serializers.CharField(max_length=300, required=False)

    class Meta:
        model = QuoteLine
        fields = ["id", "item", "description", "hsn_sac", "qty", "unit", "rate_paise", "discount_paise", "gst_rate_bp",
                  "taxable_paise", "tax_paise", "position"]
        read_only_fields = ["id", "taxable_paise", "tax_paise", "position"]


class QuoteSerializer(TenantSerializer):
    lines = QuoteLineSerializer(many=True, required=False)
    contact = serializers.PrimaryKeyRelatedField(queryset=Contact.objects.all(), required=False)
    contact_name = serializers.CharField(source="contact.name", read_only=True)

    class Meta(TenantSerializer.Meta):
        model = Quote
        read_only_fields = [*TenantSerializer.Meta.read_only_fields, "number", "status", "subtotal_paise", "discount_paise",
                            "tax_paise", "total_paise", "file_id"]

    def validate(self, attrs):
        deal = attrs.get("deal")
        if deal and "contact" not in attrs and not self.instance:
            attrs["contact"] = deal.contact
        if not self.instance and "contact" not in attrs:
            raise ValidationError({"contact": "Required (or give a deal)"})
        return attrs

    def create(self, data):
        lines = data.pop("lines", [])
        quote = Quote.objects.create(number=services.new_quote_number(data["tenant_id"]), **data)
        return services.save_lines(quote, lines)

    def update(self, quote, data):
        if quote.status != "draft":
            raise ValidationError("Only a draft quote can change")
        lines = data.pop("lines", None)
        for k, v in data.items():
            setattr(quote, k, v)
        quote.save()
        if lines is None:  # header change only: keep the lines, recompute (place of supply may have changed)
            lines = [{f: getattr(ln, f) for f in EDITABLE_LINE} for ln in quote.lines.select_related("item").order_by("position")]
        return services.save_lines(quote, lines)


EDITABLE_LINE = ["item", "description", "hsn_sac", "qty", "unit", "rate_paise", "discount_paise", "gst_rate_bp"]


class QuoteViewSet(TenantViewSet):
    perm = "crm.quote"
    queryset = Quote.objects.select_related("contact").prefetch_related("lines")
    serializer_class = QuoteSerializer
    filters = ("status", "contact", "deal")
    search = ("number", "contact__name")

    def perform_destroy(self, quote):
        if quote.status != "draft":
            raise ValidationError("Only a draft quote can be deleted")
        quote.delete()

    def _done(self, quote):
        quote.refresh_from_db()
        return Response(self.get_serializer(quote).data)

    @action(detail=True, methods=["post"], verb="send")
    def send(self, request, pk=None):
        quote = self.get_object()
        approval = services.send_quote(quote, actor_user_id=request.user.id)
        if approval:
            return Response({"status": "awaiting_approval", "approval": str(approval.id)}, status=202)
        return self._done(quote)

    @action(detail=True, methods=["post"], verb="edit")
    def accept(self, request, pk=None):
        return self._done(services.close_quote(self.get_object(), "accepted", actor_user_id=request.user.id))

    @action(detail=True, methods=["post"], verb="edit")
    def decline(self, request, pk=None):
        return self._done(services.close_quote(self.get_object(), "declined", actor_user_id=request.user.id))


r.register("quotes", QuoteViewSet, basename="quote")


def closed_numbers(deals, params):
    """Deals closed in the period: won, lost, win rate (won of closed, percent) and average days from lead to won."""
    won = Q(stage__kind="won")
    c = between(deals.filter(stage__kind__in=["won", "lost"]), params, "closed_at").aggregate(
        won=Count("id", filter=won), lost=Count("id", filter=Q(stage__kind="lost")), value=Sum("value_paise", filter=won),
        days=Avg(F("closed_at") - F("created_at"), filter=won))
    closed = c["won"] + c["lost"]
    return {"won": c["won"], "won_paise": c["value"] or 0, "lost": c["lost"],
            "win_rate": round(100 * c["won"] / closed) if closed else None,
            "days_to_close": round(c["days"].total_seconds() / 86400, 1) if c["days"] is not None else None}


@api_view(["GET"])
def summary(request):
    """Sales numbers for ?from=&to= (local days; default this month so far) with the period before (core.dashboard.Period).
    Deals follow record scope. Revenue here is the value of deals won in the period; money received is Accounts'."""
    if not can(request.user, "crm.deal.view"):
        raise PermissionDenied("Needs permission crm.deal.view")
    period = Period.parse(request.query_params)
    deals = scoped(Deal.objects.all(), request.user, "owner_user_id")
    new = between(deals, period.params, "created_at")
    won = between(deals.filter(stage__kind="won"), period.params, "closed_at")
    sent = between(Quote.objects.filter(deal__in=deals).exclude(status="draft"), period.params, "issued_on", moment=False)

    owners = defaultdict(lambda: {"leads": 0, "quotes": 0, "won": 0, "won_paise": 0})
    for o, n in new.values_list("owner_user_id").annotate(n=Count("id")):
        owners[o]["leads"] = n
    for o, n in sent.values_list("deal__owner_user_id").annotate(n=Count("id")):
        owners[o]["quotes"] = n
    for o, n, v in won.values_list("owner_user_id").annotate(n=Count("id"), v=Sum("value_paise")):
        owners[o].update(won=n, won_paise=v or 0)

    sources = defaultdict(lambda: {"leads": 0, "won": 0, "won_paise": 0, "last_lead_at": None})
    for src, last in deals.values_list("source").annotate(last=Max("created_at")):
        s = sources[source_channel(src)]
        s["last_lead_at"] = max(filter(None, [s["last_lead_at"], last]), default=None)
    for src, n in new.values_list("source").annotate(n=Count("id")):
        sources[source_channel(src)]["leads"] += n
    for src, n, v in won.values_list("source").annotate(n=Count("id"), v=Sum("value_paise")):
        sources[source_channel(src)]["won"] += n
        sources[source_channel(src)]["won_paise"] += v or 0

    open_ = deals.filter(stage__kind__in=Stage.OPEN_KINDS).select_related("contact", "stage")
    month_end = (period.end.replace(day=1) + datetime.timedelta(days=32)).replace(day=1) - datetime.timedelta(days=1)
    soon = open_.filter(expected_close_on__isnull=False).order_by("expected_close_on", "-value_paise")[:6] \
        or open_.order_by("-value_paise", "-updated_at")[:6]
    lost = Counter(r or "" for r in between(deals.filter(stage__kind="lost"), period.params, "closed_at").values_list("lost_reason", flat=True))
    totals = open_.aggregate(n=Count("id"), v=Sum("value_paise"),
                             due=Sum("value_paise", filter=Q(expected_close_on__lte=month_end, expected_close_on__gte=timezone.localdate())))
    return Response({
        "from": period.start, "to": period.end, "previous": {"from": period.prev_start, "to": period.prev_end},
        "leads": {"total": new.count(), "previous": between(deals, period.prev_params, "created_at").count()},
        "closed": closed_numbers(deals, period.params), "closed_before": closed_numbers(deals, period.prev_params),
        "open": {"count": totals["n"], "value_paise": totals["v"] or 0, "due_this_month_paise": totals["due"] or 0},
        "quotes_sent": sent.count(),
        "by_owner": [{"owner_user_id": o, **v} for o, v in sorted(owners.items(), key=lambda kv: -kv[1]["won_paise"])],
        "by_source": [{"channel": c, **v} for c, v in sorted(sources.items(), key=lambda kv: -kv[1]["leads"])],
        "closing_soon": [{"id": d.id, "title": d.title, "contact_name": d.contact.name, "stage": d.stage.key, "stage_name": d.stage.name,
                          "value_paise": d.value_paise, "expected_close_on": d.expected_close_on, "owner_user_id": d.owner_user_id}
                         for d in soon],
        "lost_reasons": [{"reason": r, "count": n} for r, n in lost.most_common()],
    })


urlpatterns = [path("summary", summary), *r.urls]
