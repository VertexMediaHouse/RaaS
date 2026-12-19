import csv
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from modules.events.models import Listing

COLUMNS = ("title", "description", "industry", "city", "venue", "url", "organiser")


def _moment(v):
    if not v:
        return None
    t = parse_datetime(v if parse_date(v[:10]) and len(v) > 10 else f"{v} 00:00")
    if t is None:
        raise ValueError(f"{v!r} is not YYYY-MM-DD HH:MM")
    return timezone.make_aware(t) if timezone.is_naive(t) else t


class Command(BaseCommand):
    help = """Add or update business event listings from a CSV (platform team; run with RAAS_DB_ROLE=owner: the app role only reads).
    Columns: external_id, title, starts_at (YYYY-MM-DD HH:MM, IST), ends_at, fee_rupees, description, industry, city, venue, url, organiser."""

    def add_arguments(self, parser):
        parser.add_argument("file")
        parser.add_argument("--source", default="platform")

    @transaction.atomic
    def handle(self, *, file, source, **_):
        n = 0
        with open(file, encoding="utf-8-sig", newline="") as f:
            for n, row in enumerate(csv.DictReader(f), 1):
                try:
                    if not row.get("external_id"):
                        raise ValueError("external_id is needed, so that loading twice adds no doubles")
                    key = {"source": source, "external_id": row["external_id"]}
                    listing = Listing.objects.filter(**key).first() or Listing(**key)
                    for c in COLUMNS:
                        setattr(listing, c, (row.get(c) or "").strip())
                    listing.starts_at, listing.ends_at = _moment(row.get("starts_at")), _moment(row.get("ends_at"))
                    listing.fee_paise = int(Decimal(row.get("fee_rupees") or 0) * 100)
                    listing.full_clean()
                    listing.save()
                except Exception as e:
                    raise CommandError(f"Row {n}: {e}. Nothing was loaded.") from e
        self.stdout.write(f"{n} listings loaded")
