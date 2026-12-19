from django.db import migrations

from core.rls import TENANT, _force, _unforce, tenant_fks

T = TENANT
MINE = f"tenant_id = {T}"
# A response is visible to the seller who wrote it and to the buyer whose requirement it answers.
RESPONSE_PARTIES = f"({MINE} or requirement_id in (select id from marketplace_requirement where {MINE}))"

POLICIES = f"""
{_force("marketplace_profile")}
create policy profile_read on marketplace_profile for select using (true);
create policy profile_write on marketplace_profile for all using ({MINE}) with check ({MINE});

{_force("marketplace_requirement")}
create policy requirement_read on marketplace_requirement for select using ({MINE} or status = 'open');
create policy requirement_write on marketplace_requirement for all using ({MINE}) with check ({MINE});

{_force("marketplace_response")}
create policy response_read on marketplace_response for select using {RESPONSE_PARTIES};
create policy response_insert on marketplace_response for insert with check ({MINE});
create policy response_update on marketplace_response for update using {RESPONSE_PARTIES} with check {RESPONSE_PARTIES};
create policy response_delete on marketplace_response for delete using ({MINE});

{_force("marketplace_message")}
create policy message_read on marketplace_message for select using (response_id in (select id from marketplace_response));
create policy message_insert on marketplace_message for insert
  with check ({MINE} and response_id in (select id from marketplace_response));
"""

REVERSE = "".join(
    f"drop policy {p} on marketplace_{t};"
    for t, ps in {
        "profile": ["profile_read", "profile_write"],
        "requirement": ["requirement_read", "requirement_write"],
        "response": ["response_read", "response_insert", "response_update", "response_delete"],
        "message": ["message_read", "message_insert"],
    }.items()
    for p in ps
) + "".join(_unforce(f"marketplace_{t}") for t in ["profile", "requirement", "response", "message"])


class Migration(migrations.Migration):
    dependencies = [("marketplace", "0001_initial"), ("core", "0004_security")]

    operations = [
        migrations.RunSQL(POLICIES, REVERSE),
        # Responses and messages cross tenants by design; every other FK stays tenant-bound.
        tenant_fks(
            "marketplace_profile",
            "marketplace_requirement",
            "marketplace_response",
            "marketplace_message",
            skip=("marketplace_response.requirement_id", "marketplace_message.response_id"),
        ),
    ]
