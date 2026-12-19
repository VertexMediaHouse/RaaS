from django.db import migrations

from core.rls import AUDIT_FUNCTION, append_only, global_table, tenant_fks, tenant_rls

# Webhooks arrive before any tenant is known. raas_app cannot read the routing table; it may only ask for one tenant id.
ROUTE_TENANT = migrations.RunSQL(
    """
    revoke all on core_inboundroute from raas_app;
    create function route_tenant(p_provider text, p_external_id text) returns uuid
      language sql stable security definer set search_path = public as $$
      select target_tenant_id from core_inboundroute where provider = p_provider and external_id = p_external_id
    $$;
    revoke all on function route_tenant(text, text) from public;
    grant execute on function route_tenant(text, text) to raas_app;
    """,
    "drop function route_tenant(text, text); grant select, insert, update, delete on core_inboundroute to raas_app;",
)


class Migration(migrations.Migration):
    dependencies = [('core', '0003_address_approval_approvalrule_auditlog_connection_and_more')]

    operations = [
        tenant_rls("core_role"),
        tenant_rls("core_team"),
        tenant_rls("core_teammember"),
        tenant_rls("core_address"),
        tenant_rls("core_customfield"),
        tenant_rls("core_objecttype"),
        tenant_rls("core_record"),
        tenant_rls("core_recordlink"),
        tenant_rls("core_pricelist"),
        tenant_rls("core_item"),
        tenant_rls("core_itemoption"),
        tenant_rls("core_pricelistitem"),
        tenant_rls("core_file"),
        tenant_rls("core_approval"),
        tenant_rls("core_approvalrule"),
        tenant_rls("core_notification"),
        tenant_rls("core_device"),
        tenant_rls("core_sequence"),
        tenant_rls("core_connection"),
        tenant_rls("core_auditlog"),
        global_table("core_industrytemplate"),
        global_table("core_state"),
        global_table("core_hsn"),
        global_table("core_unit"),
        global_table("core_industry"),
        tenant_fks(
            "core_role",
            "core_membership",
            "core_team",
            "core_teammember",
            "core_contact",
            "core_contactidentity",
            "core_address",
            "core_customfield",
            "core_objecttype",
            "core_record",
            "core_recordlink",
            "core_pricelist",
            "core_item",
            "core_itemoption",
            "core_pricelistitem",
            "core_file",
            "core_timelineevent",
            "core_result",
            "core_approval",
            "core_approvalrule",
            "core_notification",
            "core_device",
            "core_sequence",
            "core_connection",
            "core_auditlog",
        ),
        append_only("core_timelineevent"),
        append_only("core_result", updatable=["status"]),
        append_only("core_auditlog"),
        ROUTE_TENANT,
        AUDIT_FUNCTION,
    ]
