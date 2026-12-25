"""Employees, attendance, leave, payroll (export for CA; no statutory calculation), time, KPIs. Audited tables."""

from django.db import models

from core.models import Contact, File, Ref, TenantModel, Updated, enum, paise


class Department(TenantModel):
    name = models.CharField(max_length=100)
    head = models.ForeignKey("Employee", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")


class Employee(TenantModel, Updated):
    """Not a contact. user_id is set only for employees who sign in. pan/aadhaar/bank_account are encrypted by Django."""

    user_id = models.UUIDField(null=True, blank=True)
    code = models.CharField(max_length=30, blank=True)
    name = models.CharField(max_length=200)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=16, blank=True)
    designation = models.CharField(max_length=100, blank=True)
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="employees")
    manager = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="reports")
    employment_type = enum("full_time part_time contract intern", default="full_time")
    joined_on = models.DateField(null=True, blank=True)
    exited_on = models.DateField(null=True, blank=True)
    status = enum("active on_notice exited", default="active")
    ifsc = models.CharField(max_length=11, blank=True)
    uan = models.CharField(max_length=12, blank=True)
    esic_no = models.CharField(max_length=17, blank=True)
    pan_enc = models.BinaryField(null=True, blank=True)
    aadhaar_enc = models.BinaryField(null=True, blank=True)
    bank_account_enc = models.BinaryField(null=True, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["tenant", "user_id"], name="employee_user_unique"),
            models.UniqueConstraint(fields=["tenant", "code"], condition=~models.Q(code=""), name="employee_code_unique"),
        ]


class Holiday(TenantModel):
    day = models.DateField()
    name = models.CharField(max_length=100)
    optional = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "day"], name="holiday_unique")]


class Attendance(TenantModel, Updated):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="attendance")
    day = models.DateField()
    check_in_at = models.DateTimeField(null=True, blank=True)
    check_out_at = models.DateTimeField(null=True, blank=True)
    status = enum("present absent half_day leave holiday", default="present")
    source = enum("mobile web manual", default="mobile")
    check_in_lat = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    check_in_lng = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    note = models.CharField(max_length=300, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["employee", "day"], name="attendance_unique")]


class LeaveType(TenantModel):
    name = models.CharField(max_length=60)
    code = models.CharField(max_length=10)
    days_per_year = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    paid = models.BooleanField(default=True)
    carry_forward_max = models.DecimalField(max_digits=5, decimal_places=1, default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "code"], name="leavetype_unique")]


class LeaveRequest(TenantModel, Updated):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="leave_requests")
    leave_type = models.ForeignKey(LeaveType, on_delete=models.RESTRICT, related_name="+")
    from_day = models.DateField()
    to_day = models.DateField()
    half_day = models.BooleanField(default=False)
    days = models.DecimalField(max_digits=4, decimal_places=1)
    reason = models.TextField(blank=True)
    status = enum("pending approved rejected cancelled", default="pending")
    approval_id = models.UUIDField(null=True, blank=True, help_text="core_approval row")

    class Meta:
        constraints = [models.CheckConstraint(condition=models.Q(to_day__gte=models.F("from_day")), name="leaverequest_dates")]


class LeaveBalance(TenantModel, Updated):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="leave_balances")
    leave_type = models.ForeignKey(LeaveType, on_delete=models.CASCADE, related_name="+")
    year = models.PositiveSmallIntegerField()
    allotted = models.DecimalField(max_digits=5, decimal_places=1, default=0)
    used = models.DecimalField(max_digits=5, decimal_places=1, default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["employee", "leave_type", "year"], name="leavebalance_unique")]


class SalaryStructure(TenantModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="salary_structures")
    effective_from = models.DateField()
    ctc_paise = paise()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["employee", "effective_from"], name="salarystructure_unique")]


class SalaryLine(TenantModel):
    structure = models.ForeignKey(SalaryStructure, on_delete=models.CASCADE, related_name="lines")
    component = models.CharField(max_length=60)
    kind = enum("earning deduction")
    amount_paise = paise(help_text="Monthly")
    statutory_key = models.CharField(max_length=10, blank=True, help_text="pf/esi/pt/tds: label for the CA export only")


class PayrollRun(TenantModel, Updated):
    month = models.DateField(help_text="First day of the month")
    status = enum("draft approved paid", default="draft")
    gross_paise = paise()
    deductions_paise = paise()
    net_paise = paise()
    approval_id = models.UUIDField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["tenant", "month"], name="payrollrun_unique")]


class Payslip(TenantModel):
    run = models.ForeignKey(PayrollRun, on_delete=models.CASCADE, related_name="payslips")
    employee = models.ForeignKey(Employee, on_delete=models.RESTRICT, related_name="payslips")
    days_payable = models.DecimalField(max_digits=4, decimal_places=1)
    gross_paise = paise()
    deductions_paise = paise()
    net_paise = paise()
    lines = models.JSONField(default=list, help_text="Frozen snapshot of the salary lines used")
    file = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["run", "employee"], name="payslip_unique")]


class TimeEntry(TenantModel, Ref):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="time_entries")
    started_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)
    minutes = models.PositiveIntegerField(default=0)
    billable = models.BooleanField(default=False)
    note = models.CharField(max_length=300, blank=True)


class Kpi(TenantModel):
    name = models.CharField(max_length=100)
    unit = models.CharField(max_length=20, blank=True)
    period = enum("month quarter year", default="month")
    metric_key = models.CharField(max_length=90, blank=True, help_text="Optional core_result metric, e.g. marketing.qualified_lead")


class KpiTarget(TenantModel, Updated):
    kpi = models.ForeignKey(Kpi, on_delete=models.CASCADE, related_name="targets")
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name="kpi_targets")
    period_start = models.DateField()
    target = models.DecimalField(max_digits=14, decimal_places=2)
    actual = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["kpi", "employee", "period_start"], name="kpitarget_unique")]


class JobOpening(TenantModel, Updated):
    """Recruitment: AI writes the JD, a human approves, then it is posted."""

    title = models.CharField(max_length=200)
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    description = models.TextField(blank=True, help_text="The JD")
    status = enum("draft open closed", default="draft")
    approved_by_user_id = models.UUIDField(null=True, blank=True)
    posted_to = models.JSONField(default=list, blank=True, help_text="Boards it was posted on, e.g. ['linkedin']")


class Candidate(TenantModel, Updated):
    """An applicant. The person is a core contact; the resume is a core file."""

    opening = models.ForeignKey(JobOpening, on_delete=models.CASCADE, related_name="candidates")
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name="+")
    resume = models.ForeignKey(File, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    source = models.CharField(max_length=60, blank=True)
    stage = enum("applied shortlisted interview offered joined rejected", default="applied")
    ai_score = models.PositiveSmallIntegerField(null=True, blank=True, help_text="0-100, from the resume scan")
    ai_reason = models.TextField(blank=True)
    employee = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["opening", "contact"], name="candidate_unique")]
