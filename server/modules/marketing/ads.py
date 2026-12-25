"""Ad drafts made in RaaS for the owner to approve. Publishing to Google Ads or Meta is not built (to verify in
docs/DECISIONS.md): start/pause only change our row, and the screens say "demo: nothing was sent"."""

import re

from django.db.models import Sum

from core.models import Contact, TimelineEvent

# Words an ad must not carry: claims ad policies and Indian medical-advertising rules flag. ponytail: a fixed list.
BLOCKED = ("best", "guaranteed", "guarantee", "free", "100%", "cure", "painless", "cheapest", "no.1", "number one")
MIN_MONTHLY_PAISE = {"google_ads": 6_000_00, "instagram": 10_000_00, "facebook": 10_000_00}
RAAS_FEE_BP = 1500  # 15% of the ad budget, shown on the budget step

GOALS = {
    "more_patients": ("patients", "Book a visit"),
    "checkups": ("check-ups", "Book a check-up"),
    "treatment": ("treatment", "Ask about treatment"),
}


def clean(text):
    """Drop blocked words from one line of ad copy."""
    for w in BLOCKED:
        text = re.sub(rf"(?i)(?<!\w){re.escape(w)}(?!\w)", "", text)
    return re.sub(r"\s{2,}", " ", text).strip(" ,-")


def draft_spec(*, business, city, goal, radius_km, services):
    """Headlines, descriptions, search words and a caption from the clinic's own facts. Rule-based; no AI call."""
    noun, cta = GOALS.get(goal, GOALS["more_patients"])
    where = city or "near you"
    top = [s for s in services if s][:3] or ["Consultation"]
    headlines = [clean(h)[:30] for h in (f"{business}"[:30], f"{top[0]} in {where}", f"{cta} today", f"Within {radius_km} km of you")]
    descriptions = [clean(d)[:90] for d in (
        f"{business}: {', '.join(top)}. {cta} on WhatsApp.",
        f"Experienced doctors in {where}. Easy booking, clear bills.",
    )]
    keywords = [clean(k.lower()) for k in [f"{s} {where}" for s in top] + [f"{s} near me" for s in top] + [f"clinic {where}"]]
    caption = clean(f"{cta} at {business}. {', '.join(top)} in {where}. Message us on WhatsApp to book.")
    return {"headlines": headlines, "descriptions": descriptions, "keywords": list(dict.fromkeys(keywords)),
            "blocked": list(BLOCKED), "caption": caption, "cta": cta, "goal_noun": noun}


def stats(ad):
    """Spend from AdMetric rows; leads = contacts first seen from this channel since the ad started; booked = those with a
    booking event. Cost per patient = spend / booked."""
    channel = ad.channel_account.channel
    spend = ad.metrics.aggregate(s=Sum("spend_paise"))["s"] or 0
    since = ad.started_at or ad.approved_at or ad.created_at
    leads = Contact.objects.filter(tenant_id=ad.tenant_id, source=f"marketing:{channel}", created_at__gte=since)
    booked = (TimelineEvent.objects.filter(tenant_id=ad.tenant_id, module="booking", type="booked", contact__in=leads)
              .values("contact").distinct().count())
    return {"spend_paise": spend, "leads": leads.count(), "booked": booked,
            "cost_per_patient_paise": spend // booked if booked and spend else None,
            "budget_paise": ad.monthly_budget_paise, "fee_paise": ad.monthly_budget_paise * RAAS_FEE_BP // 10000}

