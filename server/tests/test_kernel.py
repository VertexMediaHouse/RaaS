"""L1 kernel: GST math, numbering, secrets, permissions, jobs."""

import datetime
import uuid

from django.db import connection, connections, transaction
from django.test import RequestFactory

from core import gst, jobs
from core.access import can
from core.auth import AuthUser
from core.numbering import fy_label, next_number
from core.proxy import TrustedProxy
from core.secrets import seal, unseal
from core.tenancy import tenant_context


def test_gst_line_intra_and_inter_state():
    intra = gst.line(qty=2, rate_paise=10000, gst_rate_bp=1800)
    assert intra == {"taxable_paise": 20000, "cgst_paise": 1800, "sgst_paise": 1800, "igst_paise": 0, "cess_paise": 0}
    inter = gst.line(qty=2, rate_paise=10000, gst_rate_bp=1800, interstate=True)
    assert (inter["igst_paise"], inter["cgst_paise"]) == (3600, 0)
    # 1001 paise at 5%: 25.025 per half rounds to 25; IGST 50.05 rounds to 50
    assert gst.line(qty=1, rate_paise=1001, gst_rate_bp=500)["cgst_paise"] == 25
    assert gst.line(qty="1.5", rate_paise=1001, discount_paise=2)["taxable_paise"] == 1500  # 1501.5 -> 1502, minus 2
    t = gst.totals([intra, inter])
    assert t["subtotal_paise"] == 40000 and t["total_paise"] == 40000 + 1800 * 2 + 3600


def test_gst_place_of_supply():
    assert gst.inter_state("24", "27") and not gst.inter_state("24", "24")
    assert gst.inter_state("24", "24", "export") and gst.inter_state("24", "24", "sez")


def test_fy_label():
    assert fy_label(datetime.date(2027, 3, 31)) == "26-27"
    assert fy_label(datetime.date(2027, 4, 1)) == "27-28"
    assert fy_label(datetime.date(2027, 3, 31), start_month=1) == "27-28"


def test_next_number_counts_per_tenant_and_year(two_tenants):
    a, _, b, _ = two_tenants
    day = datetime.date(2026, 12, 1)
    with tenant_context(a.id):
        assert next_number(a.id, "test.inv", prefix="INV", day=day) == "INV/26-27/0001"
        assert next_number(a.id, "test.inv", prefix="INV", day=day) == "INV/26-27/0002"
        assert next_number(a.id, "test.inv", prefix="INV", day=datetime.date(2027, 4, 1)) == "INV/27-28/0001"
    with tenant_context(b.id):
        assert next_number(b.id, "test.inv", prefix="INV", day=day) == "INV/26-27/0001"


def test_secrets_round_trip():
    token = seal({"api_key": "s3cret"})
    assert b"s3cret" not in token and unseal(token) == {"api_key": "s3cret"}


def test_can_matches_patterns():
    full = AuthUser(id=uuid.uuid4())
    limited = AuthUser(id=uuid.uuid4(), perms=["crm.*", "*.view"])
    assert can(full, "accounting.invoice.delete")
    assert can(limited, "crm.deal.edit") and can(limited, "core.contact.view")
    assert not can(limited, "core.contact.edit")


def test_jobs_run_per_active_tenant_as_app_role(two_tenants):
    a, _, b, _ = two_tenants
    seen = []

    @jobs.every("test.seen")
    def seen_job(tenant_id, now):
        with connection.cursor() as cur:
            cur.execute("select current_setting('app.tenant_id', true)")
            seen.append(cur.fetchone()[0])

    @jobs.every("test.boom")
    def boom(tenant_id, now):
        raise RuntimeError("boom")

    try:
        with transaction.atomic():
            with connection.cursor() as cur:
                cur.execute("set local role raas_app")
            ids = jobs.tenant_ids()
            assert {a.id, b.id} <= set(ids)
            failures = jobs.run(only=["test.seen", "test.boom"], tenants=[a.id, b.id])
        assert failures == 2 and seen == [str(a.id), str(b.id)]
    finally:
        jobs._jobs.pop("test.seen")
        jobs._jobs.pop("test.boom")


def test_tick_endpoint_needs_the_proxy_secret_and_runs_one_at_a_time(db, settings, client, monkeypatch):
    assert client.post("/api/jobs/tick").status_code == 404  # no PROXY_SECRET: the endpoint does not exist
    settings.PROXY_SECRET = "s3cret"
    assert client.post("/api/jobs/tick", HTTP_X_PROXY_SECRET="wrong").status_code == 403
    monkeypatch.setattr(jobs, "_run", lambda *a: 3)
    assert client.post("/api/jobs/tick", HTTP_X_PROXY_SECRET="s3cret").json() == {"failures": 3}

    other = connections.create_connection("default")  # a second tick, still running in another process
    try:
        other.cursor().execute("select pg_advisory_lock(%s)", [jobs.TICK_LOCK])
        monkeypatch.setattr(jobs, "_run", lambda *a: 1 / 0)
        assert jobs.run() == 0  # skipped, not run twice
    finally:
        other.close()

    # The visitor IP from the Worker counts only with the secret.
    seen = {}
    mw = TrustedProxy(lambda r: seen.setdefault("ip", r.META["REMOTE_ADDR"]))
    mw(RequestFactory().get("/", HTTP_X_CLIENT_IP="1.2.3.4", HTTP_X_PROXY_SECRET="nope"))
    assert seen.pop("ip") == "127.0.0.1"
    mw(RequestFactory().get("/", HTTP_X_CLIENT_IP="1.2.3.4", HTTP_X_PROXY_SECRET="s3cret"))
    assert seen.pop("ip") == "1.2.3.4"
