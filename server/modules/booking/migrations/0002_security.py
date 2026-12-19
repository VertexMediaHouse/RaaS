from django.db import migrations

from core.rls import tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('booking', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("booking_resource"),
        tenant_rls("booking_service"),
        tenant_rls("booking_availability"),
        tenant_rls("booking_timeoff"),
        tenant_rls("booking_session"),
        tenant_rls("booking_attendee"),
        tenant_fks(
            "booking_resource",
            "booking_service",
            "booking_availability",
            "booking_timeoff",
            "booking_session",
            "booking_attendee",
        ),
        # One resource, one session at a time. Supabase: btree_gist is created beforehand by the postgres role.
        migrations.RunSQL(
            "create extension if not exists btree_gist;"
            " alter table booking_session add constraint session_no_overlap exclude using gist"
            " (resource_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled');",
            "alter table booking_session drop constraint session_no_overlap;",
        ),
    ]
