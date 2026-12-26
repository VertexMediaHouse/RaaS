import uuid
from collections import Counter

from django.conf import settings
from django.db.models import Avg, Count, Prefetch, Q, Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from core.access import can, check_members
from core.api import TenantViewSet, between, crud, router, serializer_for
from core.contacts import source_channel
from core.models import Contact, Result, Tenant, TimelineEvent

from .models import (AdCampaign, AdMetric, Agent, BotReply, Call, Campaign, CampaignRecipient, ChannelAccount, Consent, Conversation, Message, Post, PostTarget,
                     Review, Segment, Sequence, SequenceStep, Template)
from . import ads, google_ads, google_client as gc, whatsapp as wa
from .services import (ask_for_review, audience, check_campaign, check_segment_filter, fill, ingest_inbound, live, send_message, start_campaign,
                       submit_template)


class ConversationSerializer(serializers.ModelSerializer):
    contact_name = serializers.CharField(source="contact.name")
    contact_phone = serializers.CharField(source="contact.phone")
    contact_source = serializers.CharField(source="contact.source")
    channel = serializers.CharField(source="channel_account.channel")

    class Meta:
        model = Conversation
        fields = ["id", "contact", "contact_name", "contact_phone", "contact_source", "channel_account", "channel", "status", "last_message_at",
                  "last_inbound_at", "last_preview", "unread_count", "ai_enabled", "urgent_at", "handover_reason", "assignee_user_id"]


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "direction", "body", "status", "error", "template", "sent_by_user_id", "by_ai", "created_at"]


@api_view(["GET"])
def conversations(request):
    qs = Conversation.objects.select_related("contact", "channel_account").order_by("-last_message_at")
    if status := request.query_params.get("status"):
        qs = qs.filter(status=status)
    return Response(ConversationSerializer(qs[:200], many=True).data)  # ponytail: first 200, paginate later


@api_view(["GET", "PATCH"])
def conversation(request, conversation_id):
    """PATCH {ai_enabled?, status?, assignee_user_id?}. ai_enabled true hands the chat back to the AI and clears the
    handover; false stops the AI. status open/closed (a new message reopens it). assignee_user_id: a member, or null."""
    c = get_object_or_404(Conversation.objects.select_related("contact", "channel_account"), id=conversation_id)
    d = request.data if request.method == "PATCH" else {}
    if "ai_enabled" in d:
        c.ai_enabled = d["ai_enabled"] in (True, "true", 1)
        if c.ai_enabled:
            c.handover_reason, c.urgent_at = "", None
    if "status" in d:
        if d["status"] not in Conversation.Status.values:
            raise serializers.ValidationError({"status": f"One of {', '.join(Conversation.Status.values)}"})
        c.status = d["status"]
    if "assignee_user_id" in d:
        check_members([d["assignee_user_id"]], "assignee_user_id")
        c.assignee_user_id = d["assignee_user_id"] or None
    if d:
        c.save(update_fields=["ai_enabled", "handover_reason", "urgent_at", "status", "assignee_user_id"])
    return Response(ConversationSerializer(c).data)


@api_view(["GET", "POST"])
def messages(request, conversation_id):
    conversation = get_object_or_404(Conversation.objects.select_related("contact", "channel_account"), id=conversation_id)
    if request.method == "POST":
        if template_id := request.data.get("template"):  # {template, params}: the only way to write after 24 hours on WhatsApp
            template = get_object_or_404(Template, id=template_id, channel_account=conversation.channel_account)
            params = [str(p) for p in request.data.get("params") or []]
            msg = send_message(conversation, template=template, params=fill(params, conversation.contact), user_id=request.user.id)
            return Response(MessageSerializer(msg).data, status=201)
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


# --- Marketing records (tables from docs/DATABASE.md section 6). WhatsApp sends through Meta once a number is connected
# (whatsapp.py, whatsapp_views.py); other providers (Instagram, Gmail, voice) stay "to verify" in docs/DECISIONS.md.

r = router()
r.register("channel-accounts", crud(ChannelAccount, "marketing.channel", exclude=("connection",), filters=("channel", "status"),
                                    ordering="created_at", http_method_names=["get", "head", "options"]))
class TemplateSerializer(serializer_for(Template, read_only=("external_id", "rejection_reason"))):
    """People may only draft or submit. Submitting (provider_status=pending) on a WhatsApp number connected to Meta sends
    it to Meta for review; Meta's answer arrives by webhook or Sync. Editing the words of a submitted or approved
    template sends it back to draft: Meta approved the old words."""
    WORDS = ("name", "language", "category", "body")

    def validate_provider_status(self, v):
        if v not in ("draft", "pending"):
            raise serializers.ValidationError("Only Meta approves or rejects a template")
        return v

    def create(self, data):
        t = super().create(data)
        return submit_template(t) if t.provider_status == "pending" else t

    def update(self, t, data):
        if "provider_status" not in data and any(k in data and data[k] != getattr(t, k) for k in self.WORDS):
            data["provider_status"] = "draft"
        if any(k in data and data[k] != getattr(t, k) for k in ("name", "language")):
            t.external_id = ""  # a new name or language is a new template on Meta
        submit = data.get("provider_status") == "pending" and t.provider_status != "pending"
        if submit and t.external_id:
            raise serializers.ValidationError({"name": "Meta already has this template. Give the changed one a new name."})
        t = super().update(t, data)
        return submit_template(t) if submit else t


class TemplateViewSet(crud(Template, "marketing.template", serializer=TemplateSerializer, filters=("channel_account", "provider_status"),
                           search=("name", "body"))):
    def perform_destroy(self, t):
        """Deleting also deletes it on Meta (Meta then blocks the name for 30 days)."""
        external_id, name, account = t.external_id, wa.meta_name(t.name), t.channel_account
        super().perform_destroy(t)
        if external_id and (creds := live(account)):
            try:
                wa.delete_template(account.settings.get("waba_id", ""), creds[1], name=name, template_id=external_id)
            except wa.WhatsAppError as e:
                raise serializers.ValidationError({"meta": str(e)}) from None


r.register("templates", TemplateViewSet, basename="template")
class SegmentSerializer(serializer_for(Segment)):
    def validate_filter(self, v):
        return check_segment_filter(v)


class SegmentViewSet(crud(Segment, "marketing.segment", serializer=SegmentSerializer, search=("name",))):
    @action(detail=False, methods=["get"], verb="view")
    def audience(self, request):
        """?channel=whatsapp&segment=<id>: how many contacts match, how many agreed to messages on that channel."""
        segment = get_object_or_404(Segment, id=request.query_params["segment"]) if request.query_params.get("segment") else None
        ids, yes, opted_out = audience(request.query_params.get("channel", "whatsapp"), segment.filter if segment else None)
        return Response({"contacts": len(ids), "agreed": len(yes), "opted_out": opted_out})


r.register("segments", SegmentViewSet, basename="segment")
class CampaignSerializer(serializer_for(Campaign, read_only=("counts",))):
    channel = serializers.CharField(source="channel_account.channel", read_only=True)
    delivery = serializers.SerializerMethodField(help_text="Recipients by status: pending, sent, delivered, read, failed")

    def get_delivery(self, c):
        return dict(c.recipients.values_list("status").annotate(n=Count("id")).values_list("status", "n"))

    def validate_variables(self, v):
        if not isinstance(v, list) or len(v) > 20 or not all(isinstance(x, str) and len(x) <= 1024 for x in v):
            raise serializers.ValidationError("A list of up to 20 texts")
        return v


class CampaignViewSet(crud(Campaign, "marketing.campaign", serializer=CampaignSerializer, filters=("kind", "status", "channel_account"),
                            search=("name",))):
    queryset = Campaign.objects.select_related("channel_account")

    @action(detail=True, methods=["post"], verb="edit")
    def send(self, request, pk=None):
        """Approve and send a draft to its segment (or everyone). Only contacts whose latest consent on this channel is
        opted_in get a row; the rest are counted as skipped. On a number connected to Meta each row gets a queued template
        message that the outbox job sends; otherwise it is a demo and rows stay 'pending'."""
        campaign = self.get_object()
        if campaign.status not in ("draft", "scheduled"):
            raise serializers.ValidationError({"status": "Only a draft can be sent"})
        if live(campaign.channel_account):  # connected to Meta: queue template messages; the outbox job sends them
            check_campaign(campaign)
            if campaign.scheduled_at and campaign.scheduled_at > timezone.now():
                campaign.status = "scheduled"
                campaign.save(update_fields=["status", "updated_at"])
            else:
                start_campaign(campaign, request.data.get("contact_ids"), user_id=request.user.id)
            return Response(self.get_serializer(campaign).data)
        ids, yes, opted_out = audience(campaign.channel_account.channel, campaign.segment.filter if campaign.segment else None,
                                       request.data.get("contact_ids"))
        CampaignRecipient.objects.bulk_create([CampaignRecipient(tenant_id=campaign.tenant_id, campaign=campaign, contact_id=c)
                                               for c in yes], ignore_conflicts=True)
        campaign.status = "done"
        campaign.counts = {"recipients": len(yes), "skipped_no_consent": len(ids) - len(yes), "opted_out": opted_out, "demo": True}
        campaign.save(update_fields=["status", "counts", "updated_at"])
        return Response(self.get_serializer(campaign).data)


r.register("campaigns", CampaignViewSet, basename="campaign")
class AgentSerializer(serializer_for(Agent, read_only=("external_agent_id",))):
    def validate_handover_rules(self, rules):
        if not isinstance(rules, dict):
            raise serializers.ValidationError("Must be an object")
        for key in ("urgent_words", "staff_words"):
            words = rules.get(key, [])
            if not isinstance(words, list) or len(words) > 100 or not all(isinstance(w, str) and 0 < len(w.strip()) <= 60 for w in words):
                raise serializers.ValidationError(f"{key}: up to 100 words or phrases, 60 letters each")
            if key in rules:
                rules[key] = [w.strip().lower() for w in words]
        return rules


class BotReplySerializer(serializer_for(BotReply)):
    def validate_keywords(self, v):
        if not isinstance(v, list) or len(v) > 50 or not all(isinstance(w, str) and 0 < len(w.strip()) <= 60 for w in v):
            raise serializers.ValidationError("Up to 50 words or phrases, 60 letters each")
        return [w.strip().lower() for w in v]

    def validate_buttons(self, v):
        if not isinstance(v, list) or len(v) > 3 or not all(isinstance(b, str) and 0 < len(b.strip()) <= 20 for b in v):
            raise serializers.ValidationError("Up to 3 buttons, 20 letters each")
        if len({b.strip().lower() for b in v}) < len(v):
            raise serializers.ValidationError("Each button needs different words")
        return [b.strip() for b in v]

    def validate_body(self, v):
        if len(v) > 1024:
            raise serializers.ValidationError("WhatsApp allows 1,024 letters with buttons")
        return v

    def validate(self, d):
        trigger = d.get("trigger", getattr(self.instance, "trigger", "keyword"))
        if trigger == "keyword" and not d.get("keywords", getattr(self.instance, "keywords", [])):
            raise serializers.ValidationError({"keywords": "Add at least one word that starts this reply"})
        return d


r.register("bot-replies", crud(BotReply, "marketing.bot", serializer=BotReplySerializer, filters=("channel_account", "trigger", "enabled"),
                               ordering=("position", "created_at")))
r.register("agents", crud(Agent, "marketing.agent", filters=("kind", "enabled"), ordering="created_at", serializer=AgentSerializer))
r.register("sequence-steps", crud(SequenceStep, "marketing.sequence", filters=("sequence",), ordering="position"))
r.register("post-targets", crud(PostTarget, "marketing.post", read_only=("external_post_id", "published_at", "error", "metrics"),
                                filters=("post", "status")))
class AdCampaignSerializer(serializer_for(AdCampaign)):
    channel = serializers.CharField(source="channel_account.channel", read_only=True)
    to_google = serializers.SerializerMethodField(help_text="Starting it spends on the owner's Google Ads account")

    def get_to_google(self, ad):
        return ad.channel_account.channel == "google_ads" and bool(ad.channel_account.settings.get("ads_customer_id"))


class AdCampaignViewSet(TenantViewSet):
    """Ads synced from providers, and drafts made here. POST = a new draft {platform, goal, radius_km, services, city}.
    Google ads, once the owner picked an Ads account: start creates or turns on the campaign there, pause and budget
    change it there (marketing/google_ads.py). Instagram, and Google before an account is picked: our row only (demo)."""

    perm = "marketing.ad"
    queryset = AdCampaign.objects.select_related("channel_account")
    serializer_class = AdCampaignSerializer
    filters = ("channel_account", "status")
    search = ("name",)
    http_method_names = ["get", "post", "head", "options"]

    def create(self, request):
        platform = request.data.get("platform", "google_ads")
        if platform not in ads.MIN_MONTHLY_PAISE:
            raise serializers.ValidationError({"platform": f"One of {', '.join(ads.MIN_MONTHLY_PAISE)}"})
        account = ChannelAccount.objects.filter(channel=platform).first()
        if not account:
            raise serializers.ValidationError({"platform": f"Connect {platform} first"})
        try:
            radius = max(1, min(50, int(request.data.get("radius_km") or 5)))
        except (TypeError, ValueError):
            raise serializers.ValidationError({"radius_km": "A number of km"})
        tenant = Tenant.objects.get(id=request.user.tenant_id)
        goal = str(request.data.get("goal") or "more_patients")
        services = [str(x)[:40] for x in (request.data.get("services") or [])][:5]
        spec = ads.draft_spec(business=tenant.name, city=str(request.data.get("city") or tenant.city), goal=goal,
                              radius_km=radius, services=services)
        ad = AdCampaign.objects.create(tenant_id=tenant.id, channel_account=account, name=f"{spec['cta']} · {radius} km",
                                       status="draft", goal=goal, radius_km=radius, spec=spec)
        return Response(self.get_serializer(ad).data, status=201)

    def _set(self, ad, **fields):
        for k, v in fields.items():
            setattr(ad, k, v)
        ad.save(update_fields=[*fields, "updated_at"])
        return Response(self.get_serializer(ad).data)

    @action(detail=True, methods=["post"], verb="edit")
    def approve(self, request, pk=None):
        ad = self.get_object()
        if ad.status != "draft":
            raise serializers.ValidationError({"status": "Only a draft can be approved"})
        spec = {**ad.spec}
        for key in ("headlines", "descriptions", "keywords"):
            if isinstance(request.data.get(key), list):
                spec[key] = [ads.clean(str(x)) for x in request.data[key] if ads.clean(str(x))]
        google_ads.log(ad, "approved", user_id=request.user.id)
        return self._set(ad, spec=spec, status="approved", approved_at=timezone.now(), approved_by_user_id=request.user.id)

    def _budget(self, request, ad):
        budget = request.data.get("monthly_budget_paise", ad.monthly_budget_paise)
        minimum = ads.MIN_MONTHLY_PAISE[ad.channel_account.channel]
        if not isinstance(budget, int) or budget < minimum:
            raise serializers.ValidationError({"monthly_budget_paise": f"At least {minimum} paise a month"})
        return budget

    @action(detail=True, methods=["post"], verb="edit")
    def start(self, request, pk=None):
        ad = self.get_object()
        if ad.status not in ("approved", "paused"):
            raise serializers.ValidationError({"status": "Approve the ad first"})
        ad.monthly_budget_paise = self._budget(request, ad)
        if "final_url" in request.data:
            ad.final_url = serializers.URLField(max_length=500).run_validation(request.data["final_url"])
        if session := google_ads.session_for(ad):
            google_ads.go_live(ad, session)  # Google refused: 400 with Google's words, and our row stays as it was
        google_ads.log(ad, "started", user_id=request.user.id, budget_paise=ad.monthly_budget_paise)
        return self._set(ad, monthly_budget_paise=ad.monthly_budget_paise, daily_budget_paise=ad.monthly_budget_paise // 30,
                         status="live", started_at=ad.started_at or timezone.now(), final_url=ad.final_url, spec=ad.spec,
                         external_id=ad.external_id)

    @action(detail=True, methods=["post"], verb="edit")
    def pause(self, request, pk=None):
        ad = self.get_object()
        if ad.status != "live":
            raise serializers.ValidationError({"status": "Only a live ad can be paused"})
        if session := google_ads.session_for(ad):
            google_ads.pause(ad, session)
        google_ads.log(ad, "paused", user_id=request.user.id)
        return self._set(ad, status="paused")

    @action(detail=True, methods=["post"], verb="edit")
    def budget(self, request, pk=None):
        """{monthly_budget_paise}: a new budget for a live ad, on Google too."""
        ad = self.get_object()
        if ad.status != "live":
            raise serializers.ValidationError({"status": "Only a live ad's budget changes here; a paused one gets it when it starts"})
        ad.monthly_budget_paise = self._budget(request, ad)
        if session := google_ads.session_for(ad):
            google_ads.set_budget(ad, session)
        google_ads.log(ad, "budget", user_id=request.user.id, budget_paise=ad.monthly_budget_paise)
        return self._set(ad, monthly_budget_paise=ad.monthly_budget_paise, daily_budget_paise=ad.monthly_budget_paise // 30)

    @action(detail=True, methods=["get"], verb="view")
    def stats(self, request, pk=None):
        return Response(ads.stats(self.get_object()))

    @action(detail=True, methods=["get", "post"], url_path="google", verb="view")
    def google(self, request, pk=None):
        """GET: keywords, blocked searches, searches that showed the ad, bidding, days and hours, as Google has them now.
        POST: one change (see google_ads.change_operations), made on Google at once."""
        ad = self.get_object()
        session = google_ads.session_for(ad)
        if not (session and ad.spec.get("google")):
            raise serializers.ValidationError({"google": "Start the ad on Google first."})
        if request.method == "POST":
            if not can(request.user, "marketing.ad.edit"):
                raise PermissionDenied("Needs permission marketing.ad.edit")
            google_ads.change(ad, session, request.data, request.user.id)
        return Response(google_ads._google(lambda: google_ads.controls(ad, session)))

    @action(detail=True, methods=["get"], verb="view")
    def history(self, request, pk=None):
        ad = self.get_object()
        return Response(google_ads.history(ad, google_ads.session_for(ad) if ad.spec.get("google") else None))


r.register("ad-campaigns", AdCampaignViewSet, basename="ad-campaign")
r.register("ad-metrics", crud(AdMetric, "marketing.ad", filters=("ad_campaign",), ordering="-day",
                              http_method_names=["get", "head", "options"]))


class ConsentSerializer(serializer_for(Consent, read_only=("captured_at",))):
    contact_name = serializers.CharField(source="contact.name", read_only=True)

    def create(self, data):
        return super().create({**data, "captured_at": timezone.now()})  # the server's clock is the evidence, not the client's


# Append-only ledger: the latest row per (contact, channel) is the current answer. Opting out is a new row.
r.register("consents", crud(Consent, "marketing.consent", serializer=ConsentSerializer, filters=("contact", "channel", "status"),
                            ordering="-captured_at", http_method_names=["get", "post", "head", "options"]))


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
        return [{"id": t.id, "channel_account": t.channel_account_id, "channel": t.channel_account.channel, "status": t.status, "published_at": t.published_at, "metrics": t.metrics, "error": t.error}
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


@api_view(["POST"])
def ask_review(request):
    """POST {contact}: queue Google's review link to them on WhatsApp."""
    if not can(request.user, "marketing.review.edit"):
        raise PermissionDenied("Needs permission marketing.review.edit")
    try:
        contact = Contact.objects.get(id=uuid.UUID(str(request.data.get("contact"))))
    except (ValueError, Contact.DoesNotExist):
        raise serializers.ValidationError({"contact": "No such contact."}) from None
    try:
        message = ask_for_review(contact, user_id=request.user.id)
    except gc.GoogleApiError as e:
        raise serializers.ValidationError({"google": str(e)}) from e
    return Response({"message": str(message.id), "body": message.body}, status=201)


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

    leads = Counter(source_channel(s) for s in between(TimelineEvent.objects.filter(module="crm", type="lead_created"), p, "occurred_at")
                    .values_list("payload__source", flat=True))
    qualified = Counter(source_channel(s) for s in between(Result.objects.filter(module="marketing", metric="qualified_lead", status="counted"),
                                                     p, "occurred_at").values_list("contact__source", flat=True))
    spend = dict(between(AdMetric.objects, p, "day", moment=False).values_list("ad_campaign__channel_account__channel")
                 .annotate(s=Sum("spend_paise")).values_list("ad_campaign__channel_account__channel", "s"))
    total_leads, total_spend = sum(leads.values()), sum(spend.values())
    # Money in (the ledger's payment events), credited to the channel the paying contact first came from.
    revenue = Counter()
    for src, amount in between(TimelineEvent.objects.filter(module="accounting", type="payment_received"), p, "occurred_at") \
            .values_list("contact__source", "payload__amount_paise"):
        revenue[source_channel(src)] += int(amount or 0)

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
        "revenue_paise": {"total": sum(revenue.values()), "by_channel": dict(revenue)},
        "website": {"enquiries": between(TimelineEvent.objects.filter(module="sites", type="form_submitted"), p, "occurred_at").count()},
        "calls": {**{k: calls[k] for k in ("made", "received", "connected", "meetings")}, "minutes": -(-(calls["seconds"] or 0) // 60)},
        "email": {"sent": sent, "open_rate": rate(opened), "reply_rate": rate(replied)},
        "social": {"posts": dict(posts)},
        "reviews": {"count": reviews["count"], "avg_rating": round(reviews["avg"], 1) if reviews["avg"] else None,
                    "unreplied": reviews["unreplied"]},
        "waiting_approval": {"campaigns": Campaign.objects.filter(status="draft").count(),
                             "posts": Post.objects.filter(status="draft").count(), "reviews": reviews["unreplied"],
                             "ads": AdCampaign.objects.filter(status="draft").count()},
        # Same rule as the inbox's "Needs you": not closed, and handed over or the AI is off.
        "needs_you": Conversation.objects.exclude(status="closed").filter(Q(ai_enabled=False) | ~Q(handover_reason="")).count(),
    })
