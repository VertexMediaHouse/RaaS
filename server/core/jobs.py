"""Periodic work. Modules register `@every("name")` functions taking (tenant_id, now); `manage.py tick` runs each one
per active tenant in its own transaction. Cron runs tick every few minutes, so jobs must be idempotent.

ponytail: one process walks every tenant in turn. Shard by tenant or move to a queue when ticks get slow."""

import logging

from django.db import connection
from django.utils import timezone

from .tenancy import tenant_context

log = logging.getLogger(__name__)
_jobs = {}


def every(name):
    def register(fn):
        _jobs[name] = fn
        return fn

    return register


def tenant_ids():
    with connection.cursor() as cur:
        cur.execute("select active_tenant_ids()")  # security definer: the app role cannot list tenants itself
        return [r[0] for r in cur.fetchall()]


def run(now=None, only=None, tenants=None):
    now, failures = now or timezone.now(), 0
    for tid in tenants or tenant_ids():
        for name, fn in _jobs.items():
            if only and name not in only:
                continue
            try:
                with tenant_context(tid):
                    fn(tid, now)
            except Exception:
                failures += 1
                log.exception("job %s failed for tenant %s", name, tid)
    return failures
