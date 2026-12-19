from django.db import migrations

from core.rls import audited, tenant_fks, tenant_rls


class Migration(migrations.Migration):
    dependencies = [('hrms', '0001_initial'), ('core', '0004_security')]

    operations = [
        tenant_rls("hrms_department"),
        tenant_rls("hrms_employee"),
        tenant_rls("hrms_holiday"),
        tenant_rls("hrms_attendance"),
        tenant_rls("hrms_leavetype"),
        tenant_rls("hrms_leaverequest"),
        tenant_rls("hrms_leavebalance"),
        tenant_rls("hrms_salarystructure"),
        tenant_rls("hrms_salaryline"),
        tenant_rls("hrms_payrollrun"),
        tenant_rls("hrms_payslip"),
        tenant_rls("hrms_timeentry"),
        tenant_rls("hrms_kpi"),
        tenant_rls("hrms_kpitarget"),
        tenant_fks(
            "hrms_department",
            "hrms_employee",
            "hrms_holiday",
            "hrms_attendance",
            "hrms_leavetype",
            "hrms_leaverequest",
            "hrms_leavebalance",
            "hrms_salarystructure",
            "hrms_salaryline",
            "hrms_payrollrun",
            "hrms_payslip",
            "hrms_timeentry",
            "hrms_kpi",
            "hrms_kpitarget",
        ),
        # Field-level history on all HR tables (owner decision: audit log for accounting and HRMS).
        audited("hrms_department"),
        audited("hrms_employee"),
        audited("hrms_holiday"),
        audited("hrms_attendance"),
        audited("hrms_leavetype"),
        audited("hrms_leaverequest"),
        audited("hrms_leavebalance"),
        audited("hrms_salarystructure"),
        audited("hrms_salaryline"),
        audited("hrms_payrollrun"),
        audited("hrms_payslip"),
        audited("hrms_timeentry"),
        audited("hrms_kpi"),
        audited("hrms_kpitarget"),
    ]
