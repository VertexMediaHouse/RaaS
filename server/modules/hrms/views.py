"""HRMS APIs. Mounted at /api/hrms/.

Everything outside /me needs an explicit hrms.* permission: owner, admin, or a custom role that lists it. Employees who
sign in use /me: their own attendance, leave, time and payslips, and their team's leave requests."""

import datetime
import re

from django.http import HttpResponse
from django.urls import path
from django.utils import timezone
from rest_framework import serializers
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from core.access import can, check_members, explicit
from core.api import TenantSerializer, TenantViewSet, between, crud, router, serializer_for
from core.contacts import normalize_phone

from . import services
from .models import (Attendance, Department, Employee, Holiday, Kpi, KpiTarget, LeaveBalance, LeaveRequest, LeaveType,
                     PayrollRun, Payslip, SalaryLine, SalaryStructure, TimeEntry)

explicit("hrms.*")

r = router()
r.register("departments", crud(Department, "hrms.department", search=("name",), ordering="name"))
r.register("holidays", crud(Holiday, "hrms.holiday", ordering="day"))
r.register("leave-types", crud(LeaveType, "hrms.leave_type", ordering="name"))


def merged(serializer, attrs):
    """Field value after this write: the incoming one, else the stored one."""
    return lambda f: attrs[f] if f in attrs else getattr(serializer.instance, f, None)


# ---------------------------------------------------------------- employees


class EmployeeSerializer(serializer_for(Employee, read_only=("archived_at",), exclude=("pan_enc", "aadhaar_enc", "bank_account_enc"))):
    """pan and bank_account are write-only and stored encrypted; GET {id}/sensitive shows them. Aadhaar is not accepted:
    the rules for storing it are to verify (docs/DECISIONS.md)."""

    pan = serializers.CharField(write_only=True, required=False, allow_blank=True)
    bank_account = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate_pan(self, v):
        v = v.strip().upper()
        if v and not re.fullmatch(r"[A-Z]{5}[0-9]{4}[A-Z]", v):
            raise ValidationError("A PAN is 5 letters, 4 digits, 1 letter")
        return v

    def validate_bank_account(self, v):
        if v and not re.fullmatch(r"[0-9]{6,20}", v):
            raise ValidationError("Digits only")
        return v

    def validate_phone(self, v):
        if v and not (v := normalize_phone(v)):
            raise ValidationError("Not a phone number")
        return v

    def validate_user_id(self, v):
        check_members([v], "user_id")
        return v

    def validate(self, attrs):
        if {"pan", "bank_account"} & set(attrs) and not can(self.context["request"].user, "hrms.employee.sensitive"):
            raise PermissionDenied("Needs permission hrms.employee.sensitive")
        for f in ("pan", "bank_account"):
            if f in attrs:
                attrs[f"{f}_enc"] = services.seal_value(attrs.pop(f))
        get = merged(self, attrs)
        if get("status") == "exited" and not get("exited_on"):
            raise ValidationError({"exited_on": "Needed for someone who has left"})
        if get("joined_on") and get("exited_on") and get("exited_on") < get("joined_on"):
            raise ValidationError({"exited_on": "Before joined_on"})
        if self.instance and get("manager") and get("manager").id == self.instance.id:
            raise ValidationError({"manager": "Cannot be their own manager"})
        return attrs


class EmployeeViewSet(TenantViewSet):
    perm = "hrms.employee"
    queryset = Employee.objects.all()
    serializer_class = EmployeeSerializer
    filters = ("status", "department", "manager", "employment_type", "user_id")
    search = ("name", "code", "email", "phone", "designation")
    owner_field = "user_id"
    ordering = "name"

    def get_queryset(self):
        qs = super().get_queryset()
        return qs.filter(archived_at__isnull=True) if self.action == "list" and self.request.query_params.get("archived") != "1" else qs

    @action(detail=True, verb="sensitive")
    def sensitive(self, request, pk=None):
        e = self.get_object()
        return Response({"pan": services.unseal_value(e.pan_enc), "bank_account": services.unseal_value(e.bank_account_enc)})

    @action(detail=True, methods=["post"], verb="edit")
    def archive(self, request, pk=None):
        e = self.get_object()
        e.archived_at = None if request.data.get("restore") else timezone.now()
        e.save(update_fields=["archived_at", "updated_at"])
        return Response(self.get_serializer(e).data)


r.register("employees", EmployeeViewSet, basename="employee")


# ---------------------------------------------------------------- attendance and time


class AttendanceSerializer(serializer_for(Attendance)):
    employee_name = serializers.CharField(source="employee.name", read_only=True)

    def validate(self, attrs):
        get = merged(self, attrs)
        if get("check_out_at") and (not get("check_in_at") or get("check_out_at") <= get("check_in_at")):
            raise ValidationError({"check_out_at": "Must be after check_in_at"})
        return attrs


class AttendanceViewSet(TenantViewSet):
    """Corrections and manual entry by HR. `?from=&to=` days."""

    perm = "hrms.attendance"
    queryset = Attendance.objects.select_related("employee")
    serializer_class = AttendanceSerializer
    filters = ("employee", "status", "source", "day")
    owner_field = "employee__user_id"
    ordering = ("-day", "id")

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "day", moment=False)


r.register("attendance", AttendanceViewSet, basename="attendance")


class TimeEntrySerializer(serializer_for(TimeEntry, read_only=("minutes",))):
    def validate(self, attrs):
        get = merged(self, attrs)
        start, end = get("started_at"), get("ended_at")
        if end and end <= start:
            raise ValidationError({"ended_at": "Must be after started_at"})
        attrs["minutes"] = int((end - start).total_seconds() // 60) if end else 0
        return attrs


class MyTimeSerializer(TimeEntrySerializer):
    class Meta(TimeEntrySerializer.Meta):
        read_only_fields = [*TimeEntrySerializer.Meta.read_only_fields, "employee"]


class TimeViewSet(TenantViewSet):
    """Time sheets. ref_type/ref_id point at the task, job or deal worked on. `?from=&to=` local days."""

    perm = "hrms.time"
    queryset = TimeEntry.objects.all()
    serializer_class = TimeEntrySerializer
    filters = ("employee", "billable", "ref_type", "ref_id")
    owner_field = "employee__user_id"
    ordering = "-started_at"

    def get_queryset(self):
        return between(super().get_queryset(), self.request.query_params, "started_at")


r.register("time-entries", TimeViewSet, basename="timeentry")


# ---------------------------------------------------------------- leave


class LeaveSerializer(serializer_for(LeaveRequest, read_only=("status", "approval_id", "days"))):
    employee_name = serializers.CharField(source="employee.name", read_only=True)
    leave_type_name = serializers.CharField(source="leave_type.name", read_only=True)


class LeaveInput(serializers.Serializer):
    leave_type = serializers.PrimaryKeyRelatedField(queryset=LeaveType.objects.all())
    from_day = serializers.DateField()
    to_day = serializers.DateField()
    half_day = serializers.BooleanField(default=False)
    reason = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)


class HrLeaveInput(LeaveInput):
    employee = serializers.PrimaryKeyRelatedField(queryset=Employee.objects.all())
    days = serializers.DecimalField(max_digits=4, decimal_places=1, required=False)


class LeaveBase(TenantViewSet):
    queryset = LeaveRequest.objects.select_related("employee", "leave_type")
    serializer_class = LeaveSerializer
    filters = ("status", "employee", "leave_type")
    ordering = "-from_day"
    http_method_names = ["get", "post", "head", "options"]

    def _done(self, lr, status=200):
        return Response(self.get_serializer(LeaveBase.queryset.all().get(id=lr.id)).data, status=status)

    def _decide(self, approve):
        raw = self.request.data.get("days")
        days = serializers.DecimalField(max_digits=4, decimal_places=1).run_validation(raw) if approve and raw is not None else None
        return self._done(services.decide_leave(self.get_object(), approve=approve, user=self.request.user, days=days))


class LeaveViewSet(LeaveBase):
    """HR: every request. POST {employee, leave_type, from_day, to_day, half_day?, days?, reason?} files one for someone.
    POST {id}/approve {days?}, reject, cancel."""

    perm = "hrms.leave"
    owner_field = "employee__user_id"

    def create(self, request, *args, **kwargs):
        s = HrLeaveInput(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        return self._done(services.request_leave(d.pop("employee"), user_id=request.user.id, **d), 201)

    @action(detail=True, methods=["post"], verb="approve")
    def approve(self, request, pk=None):
        return self._decide(True)

    @action(detail=True, methods=["post"], verb="approve")
    def reject(self, request, pk=None):
        return self._decide(False)

    @action(detail=True, methods=["post"], verb="edit")
    def cancel(self, request, pk=None):
        return self._done(services.cancel_leave(self.get_object(), user_id=request.user.id))


r.register("leave-requests", LeaveViewSet, basename="leaverequest")
r.register("leave-balances", crud(LeaveBalance, "hrms.leave", filters=("employee", "leave_type", "year"), owner_field="employee__user_id"))


# ---------------------------------------------------------------- salary and payroll


class SalaryLineSerializer(serializers.ModelSerializer):
    amount_paise = serializers.IntegerField(min_value=0)

    class Meta:
        model = SalaryLine
        fields = ["component", "kind", "amount_paise", "statutory_key"]


class StructureSerializer(TenantSerializer):
    """A raise is a new structure with a later effective_from. Lines are monthly amounts; sending lines replaces them."""

    lines = SalaryLineSerializer(many=True, allow_empty=False)

    class Meta(TenantSerializer.Meta):
        model = SalaryStructure

    def _lines(self, structure, lines):
        structure.lines.all().delete()
        for ln in lines:  # one by one: created_at keeps their order
            SalaryLine.objects.create(tenant_id=structure.tenant_id, structure=structure, **ln)
        return structure

    def create(self, data):
        lines = data.pop("lines")
        return self._lines(SalaryStructure.objects.create(**data), lines)

    def update(self, structure, data):
        lines = data.pop("lines", None)
        for k, v in data.items():
            setattr(structure, k, v)
        structure.save()
        return structure if lines is None else self._lines(structure, lines)


r.register("salary-structures", crud(SalaryStructure, "hrms.salary", serializer=StructureSerializer, filters=("employee",),
                                     owner_field="employee__user_id", ordering="-effective_from"))


class PayslipLineSerializer(serializers.Serializer):
    component = serializers.CharField(max_length=60)
    kind = serializers.ChoiceField(["earning", "deduction"])
    amount_paise = serializers.IntegerField(min_value=0)
    statutory_key = serializers.CharField(max_length=10, allow_blank=True, default="")


class PayslipSerializer(serializer_for(Payslip, read_only=("run", "employee", "gross_paise", "deductions_paise", "net_paise", "file"))):
    employee_name = serializers.CharField(source="employee.name", read_only=True)
    month = serializers.DateField(source="run.month", read_only=True)

    def validate_lines(self, v):
        s = PayslipLineSerializer(data=v, many=True, allow_empty=False)
        s.is_valid(raise_exception=True)
        return [dict(ln) for ln in s.validated_data]


class RunSerializer(serializer_for(PayrollRun, read_only=("status", "gross_paise", "deductions_paise", "net_paise", "approval_id"))):
    def validate_month(self, v):
        return v.replace(day=1)


class RunViewSet(TenantViewSet):
    """POST {month} drafts the month: one payslip per employee with a salary structure. While draft: PATCH payslips,
    POST {id}/recompute (drops those edits). Then {id}/approve (202 when an approval rule applies) and {id}/pay {mode, on?}.
    GET {id}/export: CSV for the CA. GET {id}/missing: staff without a salary structure."""

    perm = "hrms.payroll"
    queryset = PayrollRun.objects.all()
    serializer_class = RunSerializer
    filters = ("status", "month")
    ordering = "-month"
    http_method_names = ["get", "post", "delete", "head", "options"]

    def perform_create(self, s):
        if PayrollRun.objects.filter(month=s.validated_data["month"]).exists():
            raise ValidationError({"month": "Payroll for this month exists"})
        super().perform_create(s)
        s.instance = services.compute(s.instance)

    def perform_destroy(self, run):
        if run.status != "draft" or run.approval_id:
            raise ValidationError("Only a draft that is not waiting for approval can be deleted")
        run.delete()

    @action(detail=True, methods=["post"], verb="edit")
    def recompute(self, request, pk=None):
        return Response(self.get_serializer(services.compute(self.get_object())).data)

    @action(detail=True, verb="view")
    def missing(self, request, pk=None):
        return Response(services.without_structure(self.get_object()))

    @action(detail=True, methods=["post"], verb="approve")
    def approve(self, request, pk=None):
        run, approval = services.approve_run(self.get_object(), user_id=request.user.id)
        return Response({**self.get_serializer(run).data, "approval": str(approval.id) if approval else None},
                        status=202 if approval else 200)

    @action(detail=True, methods=["post"], verb="pay")
    def pay(self, request, pk=None):
        mode = serializers.ChoiceField(["bank", "upi", "cash", "cheque"]).run_validation(request.data.get("mode"))
        on = serializers.DateField().run_validation(request.data["on"]) if request.data.get("on") else None
        return Response(self.get_serializer(services.pay_run(self.get_object(), mode=mode, on=on, user_id=request.user.id)).data)

    @action(detail=True, verb="export")
    def export(self, request, pk=None):
        run = self.get_object()
        resp = HttpResponse(services.payroll_csv(run, sensitive=can(request.user, "hrms.employee.sensitive")), content_type="text/csv")
        resp["Content-Disposition"] = f'attachment; filename="payroll-{run.month:%Y-%m}.csv"'
        return resp


r.register("payroll-runs", RunViewSet, basename="payrollrun")


class PayslipViewSet(TenantViewSet):
    perm = "hrms.payroll"
    queryset = Payslip.objects.select_related("employee", "run")
    serializer_class = PayslipSerializer
    filters = ("run", "employee")
    ordering = ("employee__name", "id")
    http_method_names = ["get", "patch", "head", "options"]

    def perform_update(self, s):
        services.edit_payslip(s.instance, days=s.validated_data.get("days_payable"), lines=s.validated_data.get("lines"))


r.register("payslips", PayslipViewSet, basename="payslip")


# ---------------------------------------------------------------- KPIs

r.register("kpis", crud(Kpi, "hrms.kpi", filters=("period",), search=("name",), ordering="name"))


class TargetSerializer(serializer_for(KpiTarget)):
    def validate_period_start(self, v):
        if v.day != 1:
            raise ValidationError("Use the first day of the period")
        return v

    def to_representation(self, target):
        return {**super().to_representation(target), "actual": f"{services.kpi_actual(target):.2f}"}


r.register("kpi-targets", crud(KpiTarget, "hrms.kpi", serializer=TargetSerializer, filters=("kpi", "employee", "period_start"),
                               owner_field="employee__user_id"))


# ---------------------------------------------------------------- self service: the signed-in employee


class MyLeaveViewSet(LeaveBase):
    """My leave. POST {leave_type, from_day, to_day, half_day?, reason?}; POST {id}/cancel (before it starts)."""

    def get_queryset(self):
        return super().get_queryset().filter(employee__user_id=self.request.user.id)

    def create(self, request, *args, **kwargs):
        s = LeaveInput(data=request.data)
        s.is_valid(raise_exception=True)
        return self._done(services.request_leave(services.employee_of(request.user), user_id=request.user.id, **s.validated_data), 201)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return self._done(services.cancel_leave(self.get_object(), user_id=request.user.id, self_service=True))


class TeamLeaveViewSet(LeaveBase):
    """Leave of people who report to me. POST {id}/approve {days?}, reject."""

    def get_queryset(self):
        return super().get_queryset().filter(employee__manager__user_id=self.request.user.id)

    def create(self, request, *args, **kwargs):
        raise PermissionDenied("Employees file their own leave at me/leave")

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._decide(True)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(False)


class MyTimeViewSet(TimeViewSet):
    perm = None
    serializer_class = MyTimeSerializer

    def get_queryset(self):
        return super().get_queryset().filter(employee__user_id=self.request.user.id)

    def perform_create(self, s):
        s.save(tenant_id=self.request.user.tenant_id, employee=services.employee_of(self.request.user))


class MyPayslipViewSet(TenantViewSet):
    queryset = Payslip.objects.select_related("employee", "run").filter(run__status__in=["approved", "paid"])
    serializer_class = PayslipSerializer
    ordering = ("-run__month", "id")
    http_method_names = ["get", "head", "options"]

    def get_queryset(self):
        return super().get_queryset().filter(employee__user_id=self.request.user.id)


r.register("me/leave", MyLeaveViewSet, basename="my-leave")
r.register("me/team-leave", TeamLeaveViewSet, basename="team-leave")
r.register("me/time", MyTimeViewSet, basename="my-time")
r.register("me/payslips", MyPayslipViewSet, basename="my-payslip")


@api_view(["GET"])
def me(request):
    """My record, today's attendance, this year's leave (types with their balance) and the coming holidays."""
    emp, today = services.employee_of(request.user), timezone.localdate()
    row = Attendance.objects.filter(employee=emp, day=today).first()
    leave = []
    for lt in LeaveType.objects.order_by("name"):
        bal = services.balance(emp, lt, today.year) if lt.paid else None
        leave.append({"leave_type": str(lt.id), "name": lt.name, "paid": lt.paid, "allotted": str(bal.allotted) if bal else None,
                      "used": str(bal.used) if bal else None})
    holidays = Holiday.objects.filter(day__range=(today, today + datetime.timedelta(days=90))).order_by("day")
    return Response({"employee": EmployeeSerializer(emp).data, "today": AttendanceSerializer(row).data if row else None, "leave": leave,
                     "holidays": [{"day": h.day, "name": h.name, "optional": h.optional} for h in holidays]})


class CheckInInput(serializers.Serializer):
    lat = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-90, max_value=90, required=False)
    lng = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-180, max_value=180, required=False)
    source = serializers.ChoiceField(["mobile", "web"], default="mobile")


@api_view(["POST"])
def check_in(request):
    s = CheckInInput(data=request.data)
    s.is_valid(raise_exception=True)
    return Response(AttendanceSerializer(services.check_in(services.employee_of(request.user), **s.validated_data)).data, status=201)


@api_view(["POST"])
def check_out(request):
    return Response(AttendanceSerializer(services.check_out(services.employee_of(request.user))).data)


urlpatterns = [path("me", me), path("me/check-in", check_in), path("me/check-out", check_out), *r.urls]
