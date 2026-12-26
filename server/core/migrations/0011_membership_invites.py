from django.db import migrations

from core.rls import USER

# An invite is a membership with status 'invited' and a placeholder user id. At sign-in, /me sets app.invite_phone and
# app.invite_email from the verified token; these policies let that user see and claim (take over) matching invites only.
MATCH = ("status = 'invited' and ((phone <> '' and phone = current_setting('app.invite_phone', true))"
         " or (email <> '' and lower(email) = current_setting('app.invite_email', true)))")


class Migration(migrations.Migration):
    dependencies = [("core", "0010_clinic_allergies")]

    operations = [migrations.RunSQL(
        f"create policy membership_invite_read on core_membership for select using ({MATCH});"
        f"create policy membership_invite_claim on core_membership for update using ({MATCH})"
        f" with check (user_id = {USER} and status = 'active');",
        "drop policy membership_invite_read on core_membership; drop policy membership_invite_claim on core_membership;",
    )]
