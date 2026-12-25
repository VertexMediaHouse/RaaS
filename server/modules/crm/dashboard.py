"""CRM on the dashboard: new leads and where they came from, where they stand, revenue won, leads left waiting."""

import datetime
from collections import Counter

from django.db.models import Count, Sum
from django.utils import timezone

from core.access import scoped
from core.api import between
from core.contacts import source_channel
from core.dashboard import attention, section

from .models import Deal, Stage

WAITING_AFTER = datetime.timedelta(hours=24)


@section("crm", "crm.deal.view")
def crm(user, period):
    deals = scoped(Deal.objects.all(), user, "owner_user_id")
    new = between(deals, period.params, "created_at")
    sources = Counter()
    for source, n in new.values_list("source").annotate(n=Count("id")).values_list("source", "n"):
        sources[source_channel(source)] += n
    stages = (new.values("stage__pipeline__name", "stage__key", "stage__name", "stage__kind", "stage__position")
              .annotate(count=Count("id"), value_paise=Sum("value_paise")).order_by("stage__pipeline__name", "stage__position"))
    won = between(deals.filter(stage__kind="won"), period.params, "closed_at").aggregate(n=Count("id"), value=Sum("value_paise"))
    open_ = deals.filter(stage__kind__in=Stage.OPEN_KINDS).aggregate(n=Count("id"), value=Sum("value_paise"))

    first_stages = list(Stage.objects.order_by("pipeline_id", "position", "created_at").distinct("pipeline_id")
                        .values_list("id", flat=True))
    waiting = deals.filter(stage_id__in=first_stages, created_at__lt=timezone.now() - WAITING_AFTER).count()

    latest = deals.select_related("contact", "stage").order_by("-created_at")[:8]
    data = {
        "leads": {"total": new.count(), "previous": between(deals, period.prev_params, "created_at").count(),
                  "by_channel": dict(sources.most_common())},
        "by_stage": [{"pipeline": s["stage__pipeline__name"], "key": s["stage__key"], "name": s["stage__name"],
                      "kind": s["stage__kind"], "count": s["count"], "value_paise": s["value_paise"] or 0} for s in stages],
        "won": {"count": won["n"], "value_paise": won["value"] or 0,
                "average_paise": (won["value"] or 0) // won["n"] if won["n"] else None},
        "open": {"count": open_["n"], "value_paise": open_["value"] or 0},
        "waiting": waiting,
        "latest": [{"id": d.id, "title": d.title, "contact": d.contact_id, "contact_name": d.contact.name, "source": d.source,
                    "channel": source_channel(d.source), "stage": d.stage.key, "stage_name": d.stage.name,
                    "stage_kind": d.stage.kind, "value_paise": d.value_paise, "owner_user_id": d.owner_user_id,
                    "created_at": d.created_at} for d in latest],
    }
    if waiting:
        data["attention"] = [attention("crm.waiting", f"{waiting} new {'lead' if waiting == 1 else 'leads'} waiting more than a day",
                                       "Still at the first stage of the pipeline", count=waiting, ref_type="crm.deal")]
    return data
