"""Tenant context for Postgres RLS.

Policies read current_setting('app.tenant_id') / ('app.user_id'). Values are set with
is_local=true, so they live only until the current transaction ends. Unset means no rows.
"""

from contextlib import contextmanager

from django.db import connection, transaction


def set_context(tenant_id=None, user_id=None):
    if not connection.in_atomic_block:
        raise RuntimeError("Tenant context needs a transaction (ATOMIC_REQUESTS or tenant_context()).")
    with connection.cursor() as cur:
        cur.execute(
            "select set_config('app.tenant_id', %s, true), set_config('app.user_id', %s, true)",
            [str(tenant_id or ""), str(user_id or "")],
        )


def current_context():
    with connection.cursor() as cur:
        cur.execute("select current_setting('app.tenant_id', true), current_setting('app.user_id', true)")
        return cur.fetchone()


@contextmanager
def tenant_context(tenant_id, user_id=None):
    """Run a block as one tenant (workers, webhooks, scripts, tests). Restores the previous context."""
    with transaction.atomic():
        previous = current_context()
        set_context(tenant_id, user_id)
        try:
            yield
        finally:
            if not connection.needs_rollback:  # a failed transaction is rolled back anyway
                set_context(previous[0] or None, previous[1] or None)
