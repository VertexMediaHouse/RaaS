from django.db import models

from core.models import Connection, Contact, File, TenantModel, Updated, enum, paise

CHANNELS = "whatsapp instagram facebook linkedin email sms google_business google_ads voice"


class ChannelAccount(TenantModel):
    """A tenant's connected sender: WhatsApp number, social page, mailbox, Google location, Ads account, voice line."""

    class Channel(models.TextChoices):
        WHATSAPP = "whatsapp"
        INSTAGRAM = "instagram"
        FACEBOOK = "facebook"
        LINKEDIN = "linkedin"
        EMAIL = "email"
        SMS = "sms"
        GOOGLE_BUSINESS = "google_business"
        GOOGLE_ADS = "google_ads"
        VOICE = "voice"

    channel = models.CharField(max_length=20, choices=Channel.choices)
    external_id = models.CharField(max_length=100, unique=True, help_text="Provider's id for this sender; one tenant per sender")
    display_name = models.CharField(max_length=100)
    display_phone = models.CharField(max_length=20, blank=True)
    connection = models.ForeignKey(Connection, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    status = enum("active disconnected error", default="active")
    settings = models.JSONField(default=dict, blank=True)


class Conversation(TenantModel):
    class Status(models.TextChoices):
        OPEN = "open"
        CLOSED = "closed"

    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="conversations")
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="conversations")
    kind = enum("dm comment email_thread", default="dm")
    subject = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    assignee_user_id = models.UUIDField(null=True, blank=True)
    ai_enabled = models.BooleanField(default=False)
    last_inbound_at = models.DateTimeField(null=True, blank=True)
    last_message_at = models.DateTimeField(null=True, blank=True)
    last_preview = models.CharField(max_length=120, blank=True)
    unread_count = models.PositiveIntegerField(default=0)
    urgent_at = models.DateTimeField(null=True, blank=True, help_text="Set when an inbound message had urgent words")
    handover_reason = enum("urgent staff", blank=True, default="", help_text="Why the AI stopped and staff must reply")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["channel_account", "contact"], name="conversation_unique")]


class Template(TenantModel, Updated):
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="templates")
    name = models.CharField(max_length=100)
    language = models.CharField(max_length=10, default="en")
    category = models.CharField(max_length=40, blank=True)
    body = models.TextField()
    variables = models.JSONField(default=list, blank=True)
    provider_status = enum("draft pending approved rejected paused disabled", default="draft")
    rejection_reason = models.CharField(max_length=300, blank=True, help_text="Meta's reason when it rejects, pauses or disables")
    external_id = models.CharField(max_length=200, blank=True)
    dlt_template_id = models.CharField(max_length=30, blank=True, help_text="SMS only: DLT-registered template id")


class Message(TenantModel):
    class Direction(models.TextChoices):
        IN = "in"
        OUT = "out"

    class Status(models.TextChoices):
        RECEIVED = "received"
        QUEUED = "queued"
        SENT = "sent"
        DELIVERED = "delivered"
        READ = "read"
        FAILED = "failed"

    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    direction = models.CharField(max_length=3, choices=Direction.choices)
    subject = models.CharField(max_length=300, blank=True)
    body = models.TextField()
    html = models.TextField(blank=True)
    media_file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    template = models.ForeignKey(Template, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    external_id = models.CharField(max_length=200, null=True, blank=True, help_text="Provider message id, for dedupe")
    status = models.CharField(max_length=10, choices=Status.choices)
    error = models.CharField(max_length=300, blank=True)
    sent_by_user_id = models.UUIDField(null=True, blank=True)
    by_ai = models.BooleanField(default=False)
    sent_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    raw = models.JSONField(default=dict, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "external_id"], name="message_external_unique")]


class MessageEvent(TenantModel):
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="events")
    type = enum("delivered read opened clicked bounced replied")
    url = models.URLField(max_length=500, blank=True)
    occurred_at = models.DateTimeField()


class Consent(TenantModel):
    """Append-only. Current state = latest row per (contact, channel)."""

    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    channel = enum(CHANNELS)
    status = enum("opted_in opted_out")
    source = models.CharField(max_length=60)
    evidence = models.TextField(blank=True)
    captured_at = models.DateTimeField()

    class Meta:
        indexes = [models.Index(fields=["tenant", "contact", "channel", "-captured_at"], name="consent_latest_idx")]


class Segment(TenantModel, Updated):
    name = models.CharField(max_length=100)
    filter = models.JSONField(default=dict, blank=True)


class Campaign(TenantModel, Updated):
    kind = enum("broadcast newsletter review_request")
    name = models.CharField(max_length=200)
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.RESTRICT, related_name="+")
    template = models.ForeignKey(Template, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    subject = models.CharField(max_length=300, blank=True)
    body = models.TextField(blank=True)
    segment = models.ForeignKey(Segment, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    status = enum("draft scheduled sending done cancelled", default="draft")
    scheduled_at = models.DateTimeField(null=True, blank=True)
    counts = models.JSONField(default=dict, blank=True)
    variables = models.JSONField(default=list, blank=True, help_text="Values for the template's {{1}}, {{2}}...; {name} = the contact's name")


class CampaignRecipient(TenantModel):
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="recipients")
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    message = models.ForeignKey(Message, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    status = enum("pending sent delivered read failed skipped", default="pending")
    error = models.CharField(max_length=300, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["campaign", "contact"], name="campaignrecipient_unique")]


class Sequence(TenantModel, Updated):
    """Automatic follow-ups (WhatsApp) and email sequences."""

    name = models.CharField(max_length=100)
    trigger = models.CharField(max_length=60, blank=True, help_text="Event type that enrolls a contact, e.g. crm.lead_created")
    is_active = models.BooleanField(default=True)


class SequenceStep(TenantModel):
    sequence = models.ForeignKey(Sequence, on_delete=models.CASCADE, related_name="steps")
    position = models.PositiveIntegerField()
    delay_minutes = models.PositiveIntegerField(default=0)
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.RESTRICT, related_name="+")
    template = models.ForeignKey(Template, null=True, blank=True, on_delete=models.RESTRICT, related_name="+")
    subject = models.CharField(max_length=300, blank=True)
    body = models.TextField(blank=True)
    stop_on_reply = models.BooleanField(default=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["sequence", "position"], name="sequencestep_unique")]


class Enrollment(TenantModel, Updated):
    sequence = models.ForeignKey(Sequence, on_delete=models.CASCADE, related_name="enrollments")
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    step_position = models.PositiveIntegerField(default=0)
    next_run_at = models.DateTimeField(null=True, blank=True)
    status = enum("active completed stopped", default="active")

    class Meta:
        indexes = [models.Index(fields=["status", "next_run_at"], name="enrollment_due_idx")]


class Agent(TenantModel, Updated):
    """AI agent for chat or voice. Business trains it: instructions, knowledge, tone, language."""

    kind = enum("chat voice")
    channel_account = models.ForeignKey(ChannelAccount, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    name = models.CharField(max_length=100)
    instructions = models.TextField(blank=True)
    knowledge = models.TextField(blank=True)
    tone = models.CharField(max_length=60, blank=True)
    language = models.CharField(max_length=10, default="en")
    handover_rules = models.JSONField(default=dict, blank=True)
    voice_id = models.CharField(max_length=100, blank=True)
    external_agent_id = models.CharField(max_length=200, blank=True)
    enabled = models.BooleanField(default=False)


class BotReply(TenantModel, Updated):
    """WhatsApp chatbot rule: the welcome message, a reply to keywords, or the fallback. Runs before the AI agent."""

    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="+")
    trigger = enum("welcome keyword fallback", default="keyword")
    keywords = models.JSONField(default=list, blank=True, help_text="Words or phrases; a button's title works as one")
    body = models.TextField()
    buttons = models.JSONField(default=list, blank=True, help_text="Up to 3 reply buttons, 20 letters each")
    handover = models.BooleanField(default=False, help_text="After this reply the AI stops and staff take the chat")
    position = models.PositiveIntegerField(default=0)
    enabled = models.BooleanField(default=True)


class Call(TenantModel):
    agent = models.ForeignKey(Agent, null=True, blank=True, on_delete=models.SET_NULL, related_name="calls")
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    direction = enum("in out")
    status = enum("queued ringing in_progress completed missed failed", default="queued")
    started_at = models.DateTimeField(null=True, blank=True)
    duration_s = models.PositiveIntegerField(default=0)
    recording_file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    transcript = models.TextField(blank=True)
    summary = models.TextField(blank=True)
    outcome = models.CharField(max_length=60, blank=True)
    external_id = models.CharField(max_length=200, blank=True)


class Post(TenantModel, Updated):
    body = models.TextField()
    media_file_ids = models.JSONField(default=list, blank=True)
    scheduled_at = models.DateTimeField(null=True, blank=True)
    status = enum("draft scheduled published failed", default="draft")
    ai_generated = models.BooleanField(default=False)
    created_by = models.UUIDField(null=True, blank=True)


class PostTarget(TenantModel):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="targets")
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="+")
    external_post_id = models.CharField(max_length=200, blank=True)
    status = enum("pending published failed", default="pending")
    published_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True)
    metrics = models.JSONField(default=dict, blank=True)


class Review(TenantModel):
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="+")
    external_id = models.CharField(max_length=200)
    rating = models.PositiveSmallIntegerField()
    author_name = models.CharField(max_length=200, blank=True)
    body = models.TextField(blank=True)
    posted_at = models.DateTimeField()
    reply_body = models.TextField(blank=True)
    replied_at = models.DateTimeField(null=True, blank=True)
    contact = models.ForeignKey(Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["channel_account", "external_id"], name="review_unique")]


class AdCampaign(TenantModel, Updated):
    channel_account = models.ForeignKey(ChannelAccount, on_delete=models.CASCADE, related_name="+")
    external_id = models.CharField(max_length=200, blank=True, help_text="Provider id; blank for a draft made in RaaS")
    name = models.CharField(max_length=200)
    status = models.CharField(max_length=30, blank=True, help_text="RaaS drafts: draft, approved, in_review, live, paused")
    daily_budget_paise = paise()
    goal = models.CharField(max_length=60, blank=True)
    radius_km = models.PositiveSmallIntegerField(null=True, blank=True)
    monthly_budget_paise = paise()
    spec = models.JSONField(default=dict, blank=True, help_text="Draft: headlines, descriptions, keywords, blocked, caption; "
                            "`google`: resource names once it runs on Google Ads")
    final_url = models.URLField(max_length=500, blank=True, help_text="Landing page the ad opens")
    approved_by_user_id = models.UUIDField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    started_at = models.DateTimeField(null=True, blank=True)


class AdMetric(TenantModel):
    ad_campaign = models.ForeignKey(AdCampaign, on_delete=models.CASCADE, related_name="metrics")
    day = models.DateField()
    impressions = models.BigIntegerField(default=0)
    clicks = models.BigIntegerField(default=0)
    spend_paise = paise()
    conversions = models.IntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["ad_campaign", "day"], name="admetric_unique")]
