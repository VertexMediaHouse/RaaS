from collections import Counter

from django.conf import settings
from django.db.models import Avg, Count, Prefetch, Q, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.access import can
from core.api import TenantViewSet, between, crud, router, serializer_for
from core.models import Result, TimelineEvent

from .models import (AdCampaign, AdMetric, Agent, Call, Campaign, ChannelAccount, Conversation, Message, Post, PostTarget, Review,
                     Segment, Sequence, SequenceStep, Template)
from .services import ingest_inbound, send_message


class ConversationSerializer(serializers.ModelSerializer):
    contact_name = serializers.CharField(source="contact.name")
    contact_phone = serializers.CharField(source="contact.phone")
    channel = serializers.CharField(source="channel_account.channel")

    class Meta:
        model = Conversation
        fields = ["id", "contact", "contact_name", "contact_phone", "channel", "status", "last_message_at", "last_preview", "unread_count"]


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "direction", "body", "status", "sent_by_user_id", "created_at"]


@api_view(["GET"])
def conversations(request):
    qs = Conversation.objects.select_related("contact", "channel_account").order_by("-last_message_at")
    if status := request.query_params.get("status"):
        qs = qs.filter(status=status)
    return Response(ConversationSerializer(qs[:200], many=True).data)  # ponytail: first 200, paginate later


@api_view(["GET", "POST"])
def messages(request, conversation_id):
    conversation = get_object_or_404(Conversation.objects.select_related("contact", "channel_account"), id=conversation_id)
    if request.method == "POST":
        body = str(request.data.get("body", "")).strip()
        if not body:
            raise serializers.ValidationError({"body": "required"})
        return Response(MessageSerializer(send_message(conversation, body=body, user_id=request.user.id)).data, status=201)
    return Response(MessageSerializer(conversation.messages.order_by("created_at")[:500], many=True).data)


@api_view(["POST"])
def mark_read(request, conversation_id):
    if not Conversation.objects.filter(id=conversation_id).update(unread_count=0):
        raise Http404
    return Response(status=204)


@api_view(["POST"])
def dev_inbound(request):
    """DEV_AUTH only: pretend a customer sent a WhatsApp message to this tenant's first number."""
    if not settings.DEV_AUTH:
        raise Http404
    account = ChannelAccount.objects.filter(channel="whatsapp").first()
    if not account:
        raise serializers.ValidationError("no WhatsApp channel account; run manage.py seed_demo")
    try:
        message = ingest_inbound(
            account, from_phone=request.data.get("from_phone", ""), text=str(request.data.get("text", "")),
            profile_name=request.data.get("profile_name", ""),
        )
    except ValueError as e:
        raise serializers.ValidationError({"from_phone": str(e)})
    return Response(MessageSerializer(message).data, status=201)


# --- Marketing records (tables from docs/DATABASE.md section 6). Sending to providers is not built: every external API
# (WhatsApp, Meta, Gmail, voice) stays "to verify" in docs/DECISIONS.md. These APIs store and report what the screens show.

r = router()
r.register("channel-accounts", crud(ChannelAccount, "marketing.channel", exclude=("connection",), filters=("channel", "status"),
                                    ordering="created_at", http_method_names=["get", "head", "options"]))
r.register("templates", crud(Template, "marketing.template", filters=("channel_account", "provider_status"), search=("name", "body")))
r.register("segments", crud(Segment, "marketing.segment", search=("name",)))
r.register("campaigns", crud(Campaign, "marketing.campaign", read_only=("counts",), filters=("kind", "status", "channel_account"),
                             search=("name",)))
r.register("agents", crud(Agent, "marketing.agent", filters=("kind", "enabled"), ordering="created_at"))
r.register("sequence-steps", crud(SequenceStep, "marketing.sequence", filters=("sequence",), ordering="position"))
r.register("post-targets", crud(PostTarget, "marketing.post", read_only=("external_post_id", "published_at", "error", "metrics"),
                                filters=("post", "status")))
r.register("ad-campaigns", crud(AdCampaign, "marketing.ad", filters=("channel_account", "status"), search=("name",),
                                http_method_names=["get", "head", "options"]))
r.register("ad-metrics", crud(AdMetric, "marketing.ad", filters=("ad_campaign",), ordering="-day",
                              http_method_names=["get", "head", "options"]))


class SequenceSerializer(serializer_for(Sequence)):
    steps = serializer_for(SequenceStep)(many=True, read_only=True)
    enrolled = serializers.IntegerField(read_only=True)
    active = serializers.IntegerField(read_only=True)
    stopped = serializers.IntegerField(read_only=True)


class SequenceViewSet(TenantViewSet):
    perm = "marketing.sequence"
    queryset = Sequence.objects.prefetch_related(Prefetch("steps", SequenceStep.objects.order_by("position"))).annotate(
        enrolled=Count("enrollments"), active=Count("enrollments", filter=Q(enrollments__status="active")),
        stopped=Count("enrollments", filter=Q(enrollments__status="stopped")))
    serializer_class = SequenceSerializer
    filters = ("is_active",)
    search = ("name",)
    ordering = "created_at"


r.register("sequences", SequenceViewSet, basename="sequence")


class PostSerializer(serializer_for(Post, read_only=("created_by",))):
    targets = serializers.SerializerMethodField()

    def get_targets(self, post):
        return [{"id": t.id, "channel": t.channel_account.channel, "status": t.status, "published_at": t.published_at, "metrics": t.metrics}
                for t in post.targets.all()]


class PostViewSet(TenantViewSet):
    """The content calendar: ?from=&to= on scheduled_at. A draft needs the owner's approval; approving = status scheduled."""

    perm = "marketing.post"
    queryset = Post.objects.prefetch_related("targets__channel_account")
    serializer_class = PostSerializer
    filters = ("status", "ai_generated")
    search = ("body",)
    ordering = "scheduled_at"

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "scheduled_at")

    def perform_create(self, s):
        s.save(tenant_id=self.request.user.tenant_id, created_by=self.request.user.id)


r.register("posts", PostViewSet, basename="post")


class CallSerializer(serializer_for(Call)):
    contact_name = serializers.CharField(source="contact.name", read_only=True)
    contact_phone = serializers.CharField(source="contact.phone", read_only=True)


class CallViewSet(TenantViewSet):
    """Call log. Calls arrive from the voice provider (to verify); people only read them here."""

    perm = "marketing.call"
    queryset = Call.objects.select_related("contact")
    serializer_class = CallSerializer
    filters = ("agent", "contact", "direction", "status", "outcome")
    search = ("contact__name", "contact__phone", "summary")
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "created_at")


r.register("calls", CallViewSet, basename="call")


class ReviewSerializer(serializer_for(Review)):
    channel = serializers.CharField(source="channel_account.channel", read_only=True)

    class Meta(serializer_for(Review).Meta):
        read_only_fields = [f.name for f in Review._meta.fields if f.name != "reply_body"]

    def update(self, review, data):
        review.reply_body = data.get("reply_body", review.reply_body).strip()
        review.replied_at = timezone.now() if review.reply_body else None
        review.save(update_fields=["reply_body", "replied_at"])
        return review


class ReviewViewSet(TenantViewSet):
    """Reviews synced from Google. PATCH {reply_body} keeps the reply here; posting it to Google is /google/reviews/reply."""

    perm = "marketing.review"
    queryset = Review.objects.select_related("channel_account")
    serializer_class = ReviewSerializer
    filters = ("channel_account", "rating", "contact")
    search = ("author_name", "body")
    ordering = "-posted_at"
    http_method_names = ["get", "patch", "head", "options"]

    def get_queryset(self):
        qs = super().get_queryset()
        if (v := self.request.query_params.get("replied")) in ("true", "false"):
            qs = qs.filter(replied_at__isnull=v == "false")
        return qs


r.register("reviews", ReviewViewSet, basename="review")


def _channel(source):
    """Contact/lead source -> channel key: marketing:whatsapp -> whatsapp, site:<slug> -> website, else as is."""
    kind, _, rest = (source or "unknown").partition(":")
    return {"marketing": rest, "site": "website"}.get(kind, kind)


@api_view(["GET"])
def summary(request):
    """Marketing numbers for ?from=&to= (local days, inclusive; default this month). Read from core events and results,
    and from marketing's own tables. Spend is ads only: message fees come with the WhatsApp adapter."""
    if not can(request.user, "marketing.summary.view"):
        raise PermissionDenied("Needs permission marketing.summary.view")
    p = request.query_params.copy()
    today = timezone.localdate()
    p.setdefault("from", today.replace(day=1).isoformat())
    p.setdefault("to", today.isoformat())

    leads = Counter(_channel(s) for s in between(TimelineEvent.objects.filter(module="crm", type="lead_created"), p, "occurred_at")
                    .values_list("payload__source", flat=True))
    qualified = Counter(_channel(s) for s in between(Result.objects.filter(module="marketing", metric="qualified_lead", status="counted"),
                                                     p, "occurred_at").values_list("contact__source", flat=True))
    spend = dict(between(AdMetric.objects, p, "day", moment=False).values_list("ad_campaign__channel_account__channel")
                 .annotate(s=Sum("spend_paise")).values_list("ad_campaign__channel_account__channel", "s"))
    total_leads, total_spend = sum(leads.values()), sum(spend.values())

    calls = between(Call.objects, p, "created_at").aggregate(
        made=Count("id", filter=Q(direction="out")), received=Count("id", filter=Q(direction="in")),
        connected=Count("id", filter=Q(status="completed")), meetings=Count("id", filter=Q(outcome="meeting_booked")),
        seconds=Sum("duration_s"))
    emails = between(Message.objects.filter(direction="out", conversation__channel_account__channel="email"), p, "created_at")
    sent = emails.count()
    opened, replied = (emails.filter(events__type=t).distinct().count() for t in ("opened", "replied"))
    posts = between(Post.objects, p, "scheduled_at").values_list("status").annotate(n=Count("id"))
    reviews = Review.objects.aggregate(count=Count("id"), avg=Avg("rating"), unreplied=Count("id", filter=Q(replied_at__isnull=True)))
    rate = lambda n: round(100 * n / sent, 1) if sent else None  # noqa: E731

    return Response({
        "from": p["from"], "to": p["to"],
        "leads": {"total": total_leads, "by_channel": dict(leads)},
        "qualified": {"total": sum(qualified.values()), "by_channel": dict(qualified)},
        "spend_paise": {"total": total_spend, "by_channel": spend},
        "cost_per_lead_paise": total_spend // total_leads if total_leads and total_spend else None,
        "website": {"enquiries": between(TimelineEvent.objects.filter(module="sites", type="form_submitted"), p, "occurred_at").count()},
        "calls": {**{k: calls[k] for k in ("made", "received", "connected", "meetings")}, "minutes": -(-(calls["seconds"] or 0) // 60)},
        "email": {"sent": sent, "open_rate": rate(opened), "reply_rate": rate(replied)},
        "social": {"posts": dict(posts)},
        "reviews": {"count": reviews["count"], "avg_rating": round(reviews["avg"], 1) if reviews["avg"] else None,
                    "unreplied": reviews["unreplied"]},
        "waiting_approval": {"campaigns": Campaign.objects.filter(status="draft").count(),
                             "posts": Post.objects.filter(status="draft").count(), "reviews": reviews["unreplied"]},
    })
