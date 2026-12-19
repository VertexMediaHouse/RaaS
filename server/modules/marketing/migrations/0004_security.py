from django.db import migrations

from core.rls import append_only, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('marketing', '0003_adcampaign_admetric_agent_call_campaign_and_more'), ('core', '0004_security')]

    operations = [
        tenant_rls("marketing_template"),
        tenant_rls("marketing_messageevent"),
        tenant_rls("marketing_consent"),
        tenant_rls("marketing_segment"),
        tenant_rls("marketing_campaign"),
        tenant_rls("marketing_campaignrecipient"),
        tenant_rls("marketing_sequence"),
        tenant_rls("marketing_sequencestep"),
        tenant_rls("marketing_enrollment"),
        tenant_rls("marketing_agent"),
        tenant_rls("marketing_call"),
        tenant_rls("marketing_post"),
        tenant_rls("marketing_posttarget"),
        tenant_rls("marketing_review"),
        tenant_rls("marketing_adcampaign"),
        tenant_rls("marketing_admetric"),
        tenant_fks(
            "marketing_channelaccount",
            "marketing_conversation",
            "marketing_template",
            "marketing_message",
            "marketing_messageevent",
            "marketing_consent",
            "marketing_segment",
            "marketing_campaign",
            "marketing_campaignrecipient",
            "marketing_sequence",
            "marketing_sequencestep",
            "marketing_enrollment",
            "marketing_agent",
            "marketing_call",
            "marketing_post",
            "marketing_posttarget",
            "marketing_review",
            "marketing_adcampaign",
            "marketing_admetric",
        ),
        append_only("marketing_consent"),
    ]
