import React from 'react';
import { NavigateFunction } from 'react-router-dom';
import {
  Activity, AlertTriangle, BarChart3, Briefcase, Building2, Calendar, CheckCircle2,
  CheckSquare, Clock, CreditCard, DollarSign, Download, FileText, Mail, Share2, Shield, Sparkles, UserCheck, Users, Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import {
  bizDate, exportInventoryReportPdf, exportSalesReportPdf, getAgeingBucket, inDateRange,
} from '@/src/Business/lib/format';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { getStockState } from '@/src/lib/format';
import { isProductInChannel, isSaleInChannel } from '@/src/store/AppStore';
import { ModuleConfig } from '@/src/Business/components/portal/ModulePage';
import { BizButton, StatusBadge } from '@/src/Business/components/ui/Primitives';

export function buildPeopleOpsInsightModule(
  subpath: string,
  biz: ReturnType<typeof useBusiness>,
  navigate: NavigateFunction
): ModuleConfig | null {
  const { app, fm, leaveRequests, serviceOrders, invitations, departments, auditLogs, roleMatrix, activeOrg, users } = biz;
  const { scopedState: s } = scopeStateToBranch(app.state);
  const targetBranchId = resolveTargetBranchId(app.state);
  const brandTheme = resolveBrandTheme(s.business.brandTheme);
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const currentMonthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Employees
  if (subpath.startsWith('employees/')) {
    if (subpath === 'employees/departments') {
      return {
        kicker: 'EMPLOYEES',
        title: 'Departments',
        subtitle: 'Organizational units, department heads and monthly payroll budgets.',
        primaryCtaLabel: 'New department',
        createModalTitle: 'Add Department',
        createFields: [
          { key: 'name', label: 'Department Name', required: true },
          { key: 'head', label: 'Head of Department', required: true },
          { key: 'staffCount', label: 'Staff Count', type: 'number', defaultValue: '1' },
          { key: 'budget', label: 'Monthly Budget ($)', type: 'number', defaultValue: '1000' },
        ],
        onCreateSubmit: (v) => {
          biz.addDepartment({
            name: v.name,
            head: v.head,
            staffCount: Number(v.staffCount) || 1,
            budget: Number(v.budget) || 0,
          });
          toast.success('Department added');
        },
        editModalTitle: 'Edit Department',
        onEditSubmit: (r, v) => {
          biz.updateDepartment(r.id, {
            name: v.name,
            head: v.head,
            staffCount: Number(v.staffCount) || 1,
            budget: Number(v.budget) || 0,
          });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteDepartment(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.head}`,
        filters: [
          {
            key: 'budgetTier',
            label: 'All budgets',
            options: [
              { label: 'High Budget ($1,200+)', value: 'high' },
              { label: 'Standard (<$1,200)', value: 'standard' },
            ],
            predicate: (r, v) => (v === 'high' ? r.budget >= 1200 : r.budget < 1200),
          },
        ],
        viewFields: (r) => [
          { label: 'Department', value: r.name },
          { label: 'Department Head', value: r.head },
          { label: 'Staff Count', value: r.staffCount },
          { label: 'Monthly Budget', value: fm(r.budget) },
        ],
        kpis: [
          { title: 'Departments', value: departments.length, subtitle: 'active units', icon: <Building2 className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Headcount', value: s.employees.length, subtitle: 'staff members', icon: <Users className="h-4 w-4" />, tone: 'info' },
          { title: 'Allocated Budget', value: fm(departments.reduce((a, b) => a + b.budget, 0)), subtitle: 'monthly', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Active Roles', value: roleMatrix.length, subtitle: 'RBAC profiles', icon: <Shield className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: departments,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Department', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'head', label: 'Department Head', render: (r) => r.head },
          { key: 'staff', label: 'Staff', align: 'right', render: (r) => r.staffCount },
          { key: 'budget', label: 'Monthly Budget', align: 'right', render: (r) => fm(r.budget) },
        ],
      };
    }

    if (subpath === 'employees/roles') {
      return {
        kicker: 'EMPLOYEES',
        title: 'Roles',
        subtitle: 'Standard workspace roles and module permission scopes.',
        primaryCtaLabel: 'New role',
        createModalTitle: 'Create Workspace Role',
        createFields: [
          { key: 'name', label: 'Role Name', placeholder: 'e.g. Store Supervisor', required: true },
          { key: 'scope', label: 'Access Scope', placeholder: 'e.g. POS, Stock & Branch Sales', required: true },
          { key: 'users', label: 'Assigned Users', type: 'number', defaultValue: '1' },
        ],
        onCreateSubmit: (v) => {
          biz.addRoleDefinition({
            name: v.name as any,
            scope: v.scope,
            users: Number(v.users) || 0,
            permissions: ['dashboard', 'pos', 'sales'],
          });
          toast.success(`Role ${v.name} created`);
        },
        editModalTitle: 'Edit Role',
        onEditSubmit: (r, v) => {
          biz.updateRoleDefinition(r.id, {
            name: v.name as any,
            scope: v.scope,
            users: Number(v.users) || 0,
          });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteRoleDefinition(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        headerExtras: (
          <BizButton variant="outline" onClick={() => navigate('/business/employees/permissions')}>
            Permission matrix
          </BizButton>
        ),
        searchText: (r) => `${r.name} ${r.scope}`,
        filters: [
          {
            key: 'access',
            label: 'All access levels',
            options: [
              { label: 'Full Access (*)', value: 'full' },
              { label: 'Scoped Access', value: 'scoped' },
            ],
            predicate: (r, v) => (v === 'full' ? r.permissions.includes('*') : !r.permissions.includes('*')),
          },
        ],
        viewFields: (r) => [
          { label: 'Role Name', value: r.name },
          { label: 'Access Scope', value: r.scope },
          { label: 'Assigned Users', value: r.users },
          { label: 'Permissions', value: r.permissions.includes('*') ? 'All modules (*)' : r.permissions.join(', ') },
        ],
        kpis: [
          { title: 'Defined Roles', value: roleMatrix.length, subtitle: 'enterprise RBAC', icon: <Shield className="h-4 w-4" />, tone: 'primary' },
          { title: 'Assigned Users', value: users.length, subtitle: 'active portal users', icon: <Users className="h-4 w-4" />, tone: 'success' },
          { title: 'Full Access Roles', value: roleMatrix.filter((r) => r.permissions.includes('*')).length, subtitle: 'Owner & Admin', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Restricted Roles', value: roleMatrix.filter((r) => !r.permissions.includes('*')).length, subtitle: 'scoped access', icon: <UserCheck className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: roleMatrix,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Role', render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'scope', label: 'Access Scope', render: (r) => r.scope },
          { key: 'users', label: 'Users', align: 'right', render: (r) => r.users },
          { key: 'perms', label: 'Rules', align: 'right', render: (r) => (r.permissions.includes('*') ? 'All modules' : `${r.permissions.length} perms`) },
        ],
        rowActions: () => [{ label: 'Open Permission Matrix', onClick: () => navigate('/business/employees/permissions') }],
      };
    }

    return {
      kicker: 'EMPLOYEES',
      title: 'All Employees',
      subtitle: 'Team roster, branch assignments, salaries and employment contracts.',
      primaryCtaLabel: 'Add employee',
      primaryCtaTo: '/business/employees/add',
      onViewRow: (r) => navigate(`/business/employees/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/employees/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteEmployee(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.jobTitle} ${r.phone} ${r.email}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Active', value: 'active' },
            { label: 'On Leave', value: 'onleave' },
            { label: 'Inactive', value: 'inactive' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'branchId',
          label: 'All branches',
          options: s.branches.map((b) => ({ label: b.name, value: b.id })),
          predicate: (r, v) => r.branchId === v,
        },
        {
          key: 'employmentType',
          label: 'All types',
          options: [
            { label: 'Full time', value: 'Full time' },
            { label: 'Part time', value: 'Part time' },
            { label: 'Contract', value: 'Contract' },
            { label: 'Casual', value: 'Casual' },
          ],
          predicate: (r, v) => r.employmentType === v,
        },
      ],
      kpis: [
        { title: 'Employees', value: s.employees.length, subtitle: 'total staff', icon: <Users className="h-4 w-4" />, tone: 'primary' },
        { title: 'Active Staff', value: s.employees.filter((e) => e.status === 'active').length, subtitle: 'currently working', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Monthly Payroll', value: fm(s.employees.reduce((a, e) => a + e.salary + e.allowances, 0)), subtitle: 'base + allowances', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'On Leave', value: s.employees.filter((e) => e.status === 'onleave').length, subtitle: 'away', icon: <Clock className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.employees,
      rowKey: (r) => r.id,
      onRowClick: (r) => navigate(`/business/employees/detail/${r.id}`),
      columns: [
        {
          key: 'name',
          label: 'Employee',
          sortValue: (r) => r.name,
          render: (r) => (
            <div>
              <div className="font-semibold text-primary">{r.name}</div>
              <div className="text-[11px] text-muted-foreground">{r.email || '—'}</div>
            </div>
          ),
        },
        { key: 'title', label: 'Job Title', render: (r) => r.jobTitle },
        {
          key: 'branch',
          label: 'Branch',
          render: (r) => s.branches.find((b) => b.id === r.branchId)?.name || 'Main Branch',
        },
        {
          key: 'role',
          label: 'Role',
          render: (r) => <span className="capitalize font-medium">{r.role}</span>,
        },
        { key: 'type', label: 'Type', render: (r) => r.employmentType },
        { key: 'phone', label: 'Phone', render: (r) => r.phone },
        {
          key: 'salary',
          label: 'Monthly Pay',
          align: 'right',
          sortValue: (r) => r.salary + r.allowances,
          render: (r) => (
            <div>
              <div className="font-semibold">{fm(r.salary + r.allowances)}</div>
              <div className="text-[11px] text-muted-foreground">
                Base {fm(r.salary)} · Allow {fm(r.allowances)}
              </div>
            </div>
          ),
        },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Attendance
  if (subpath.startsWith('attendance/')) {
    if (subpath === 'attendance/shifts') {
      return {
        kicker: 'ATTENDANCE',
        title: 'Shifts',
        subtitle: 'Store opening, afternoon and warehouse shift schedules.',
        primaryCtaLabel: 'Add shift',
        createModalTitle: 'Create Work Shift',
        createFields: [
          { key: 'name', label: 'Shift Name', defaultValue: 'Morning Counter', required: true },
          { key: 'employeeId', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.id })) },
          { key: 'day', label: 'Days', defaultValue: 'Sat – Thu' },
          { key: 'start', label: 'Start Time', defaultValue: '07:30' },
          { key: 'end', label: 'End Time', defaultValue: '15:30' },
        ],
        onCreateSubmit: (v) => { app.addShift({ name: v.name, employeeId: v.employeeId, day: v.day, start: v.start, end: v.end, branchId: targetBranchId }); toast.success('Shift added'); },
        editModalTitle: 'Edit Work Shift',
        onEditSubmit: (r, v) => {
          app.upsertShift({ id: r.id, name: v.name, employeeId: v.employeeId, day: v.day, start: v.start, end: v.end, branchId: r.branchId || targetBranchId });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          app.deleteShift(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.day} ${s.employees.find((e) => e.id === r.employeeId)?.name || ''}`,
        filters: [
          {
            key: 'employeeId',
            label: 'All staff',
            options: s.employees.map((e) => ({ label: e.name, value: e.id })),
            predicate: (r, v) => r.employeeId === v,
          },
          {
            key: 'day',
            label: 'All days',
            options: Array.from(new Set(s.shifts.map((x) => x.day))).map((d) => ({ label: d, value: d })),
            predicate: (r, v) => r.day === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Shift Name', value: r.name },
          { label: 'Assigned Employee', value: s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { label: 'Working Days', value: r.day },
          { label: 'Shift Hours', value: `${r.start} – ${r.end}` },
        ],
        kpis: [
          { title: 'Shifts', value: s.shifts.length, subtitle: 'scheduled', icon: <Clock className="h-4 w-4" />, tone: 'primary' },
          { title: 'Branches Covered', value: s.branches.length, subtitle: 'locations', icon: <Building2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Staff Assigned', value: new Set(s.shifts.map((x) => x.employeeId)).size, subtitle: 'rostered', icon: <UserCheck className="h-4 w-4" />, tone: 'success' },
          { title: 'Avg Shift Length', value: '8 hrs', subtitle: 'standard', icon: <Calendar className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.shifts,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Shift', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'emp', label: 'Employee', render: (r) => s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { key: 'day', label: 'Days', render: (r) => r.day },
          { key: 'hours', label: 'Hours', render: (r) => `${r.start} – ${r.end}` },
        ],
      };
    }

    if (subpath === 'attendance/leave-requests') {
      return {
        kicker: 'ATTENDANCE',
        title: 'Leave Requests',
        subtitle: 'Annual, sick and emergency leave approvals.',
        primaryCtaLabel: 'Request leave',
        createModalTitle: 'Submit Leave Request',
        createFields: [
          { key: 'employee', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.name })) },
          { key: 'type', label: 'Leave Type', type: 'select', options: [{ label: 'Annual', value: 'Annual' }, { label: 'Sick', value: 'Sick' }, { label: 'Emergency', value: 'Emergency' }] },
          { key: 'from', label: 'From Date', type: 'date', defaultValue: addDaysIso(3) },
          { key: 'to', label: 'To Date', type: 'date', defaultValue: addDaysIso(5) },
          { key: 'days', label: 'Days', type: 'number', defaultValue: '3' },
        ],
        onCreateSubmit: (v) => { biz.addLeaveRequest({ employee: v.employee, department: 'Retail Sales', type: (v.type as any) || 'Annual', from: v.from, to: v.to, days: Number(v.days) || 1, status: 'pending' }); toast.success('Leave request submitted'); },
        editModalTitle: 'Edit Leave Request',
        editFields: [
          { key: 'employee', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.name })) },
          { key: 'type', label: 'Leave Type', type: 'select', options: [{ label: 'Annual', value: 'Annual' }, { label: 'Sick', value: 'Sick' }, { label: 'Emergency', value: 'Emergency' }, { label: 'Unpaid', value: 'Unpaid' }] },
          { key: 'from', label: 'From Date', type: 'date' },
          { key: 'to', label: 'To Date', type: 'date' },
          { key: 'days', label: 'Days', type: 'number' },
          { key: 'status', label: 'Status', type: 'select', options: [{ label: 'Pending', value: 'pending' }, { label: 'Approved', value: 'approved' }, { label: 'Rejected', value: 'rejected' }] },
        ],
        onEditSubmit: (r, v) => {
          biz.updateLeaveRequest(r.id, {
            employee: v.employee,
            type: v.type as any,
            from: v.from,
            to: v.to,
            days: Number(v.days) || 1,
            status: v.status as any,
          });
          toast.success(`Leave request for ${v.employee} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteLeaveRequest(r.id);
          toast.success('Leave request deleted');
        },
        deleteConfirmLabel: (r) => `${r.employee} (${r.type})`,
        searchText: (r) => `${r.employee} ${r.department} ${r.type}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Pending', value: 'pending' },
              { label: 'Approved', value: 'approved' },
              { label: 'Rejected', value: 'rejected' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'type',
            label: 'All types',
            options: [
              { label: 'Annual', value: 'Annual' },
              { label: 'Sick', value: 'Sick' },
              { label: 'Emergency', value: 'Emergency' },
            ],
            predicate: (r, v) => r.type === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Employee', value: r.employee },
          { label: 'Department', value: r.department },
          { label: 'Leave Type', value: r.type },
          { label: 'Dates', value: `${bizDate(r.from)} → ${bizDate(r.to)}` },
          { label: 'Days', value: r.days },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Requests', value: leaveRequests.length, subtitle: 'this month', icon: <Calendar className="h-4 w-4" />, tone: 'primary' },
          { title: 'Pending', value: leaveRequests.filter((l) => l.status === 'pending').length, subtitle: 'needs approval', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Approved', value: leaveRequests.filter((l) => l.status === 'approved').length, subtitle: 'signed off', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Days', value: leaveRequests.reduce((a, b) => a + b.days, 0), subtitle: 'days off', icon: <Clock className="h-4 w-4" />, tone: 'info' },
        ],
        rows: leaveRequests,
        rowKey: (r) => r.id,
        columns: [
          { key: 'emp', label: 'Employee', render: (r) => <span className="font-semibold">{r.employee}</span> },
          { key: 'dept', label: 'Department', render: (r) => r.department },
          { key: 'type', label: 'Type', render: (r) => r.type },
          { key: 'dates', label: 'Dates', render: (r) => `${bizDate(r.from)} → ${bizDate(r.to)}` },
          { key: 'days', label: 'Days', align: 'right', render: (r) => r.days },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
        rowActions: (r) => [
          { label: 'Approve', onClick: () => { biz.updateLeaveStatus(r.id, 'approved'); toast.success('Approved'); } },
          { label: 'Reject', danger: true, onClick: () => { biz.updateLeaveStatus(r.id, 'rejected'); toast.error('Rejected'); } },
        ],
      };
    }

    const attRows = s.attendance.map((a) => ({ ...a, employeeName: s.employees.find((e) => e.id === a.employeeId)?.name || a.employeeId }));
    return {
      kicker: 'ATTENDANCE',
      title: subpath === 'attendance/reports' ? 'Attendance Reports' : subpath === 'attendance/records' ? 'Attendance Records' : 'Attendance Overview',
      subtitle: 'Daily check-ins, punctuality and shift attendance compliance.',
      primaryCtaLabel: 'Log attendance',
      createModalTitle: 'Record Staff Attendance',
      createFields: [
        { key: 'employeeId', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.id })) },
        { key: 'date', label: 'Date', type: 'date', defaultValue: todayIso, required: true },
        { key: 'checkIn', label: 'Check In', defaultValue: '08:00 AM' },
        { key: 'checkOut', label: 'Check Out', defaultValue: '05:00 PM' },
        { key: 'status', label: 'Status', type: 'select', defaultValue: 'present', options: [{ label: 'Present', value: 'present' }, { label: 'Late', value: 'late' }, { label: 'Absent', value: 'absent' }] },
      ],
      onCreateSubmit: (v) => {
        app.upsertAttendance({
          employeeId: v.employeeId,
          date: v.date || todayIso,
          checkIn: v.checkIn || '08:00 AM',
          checkOut: v.checkOut || '—',
          status: (v.status as 'present' | 'late' | 'absent') || 'present',
        });
        toast.success('Attendance recorded');
      },
      editModalTitle: 'Edit Attendance Record',
      onEditSubmit: (r, v) => {
        app.upsertAttendance({
          id: r.id,
          employeeId: v.employeeId,
          date: v.date,
          checkIn: v.checkIn,
          checkOut: v.checkOut,
          status: v.status as 'present' | 'late' | 'absent',
        });
        toast.success('Attendance record updated');
      },
      onDeleteRow: (r) => {
        app.deleteAttendance(r.id);
        toast.success('Attendance record deleted');
      },
      deleteConfirmLabel: (r) => `${r.employeeName} (${bizDate(r.date)})`,
      headerExtras: (
        <BizButton variant="outline" onClick={() => navigate('/business/attendance/check-in-out')}>
          Check In / Out
        </BizButton>
      ),
      searchText: (r) => `${r.employeeName} ${r.date} ${r.status}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Present', value: 'present' },
            { label: 'Late', value: 'late' },
            { label: 'Absent', value: 'absent' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'employeeId',
          label: 'All staff',
          options: s.employees.map((e) => ({ label: e.name, value: e.id })),
          predicate: (r, v) => r.employeeId === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Employee', value: r.employeeName },
        { label: 'Date', value: bizDate(r.date) },
        { label: 'Check In', value: r.checkIn || '—' },
        { label: 'Check Out', value: r.checkOut || '—' },
        { label: 'Status', value: <StatusBadge status={r.status} /> },
      ],
      kpis: [
        { title: 'Records', value: attRows.length, subtitle: 'logged shifts', icon: <Clock className="h-4 w-4" />, tone: 'primary' },
        { title: 'Present', value: attRows.filter((a) => a.status === 'present').length, subtitle: 'on time', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Late', value: attRows.filter((a) => a.status === 'late').length, subtitle: 'after shift start', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        { title: 'Absent', value: attRows.filter((a) => a.status === 'absent').length, subtitle: 'no clock-in', icon: <Users className="h-4 w-4" />, tone: 'danger' },
      ],
      rows: attRows,
      rowKey: (r) => r.id,
      columns: [
        { key: 'emp', label: 'Employee', render: (r) => <span className="font-semibold">{r.employeeName}</span> },
        { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
        { key: 'in', label: 'Check In', render: (r) => r.checkIn || '—' },
        { key: 'out', label: 'Check Out', render: (r) => r.checkOut || '—' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Payroll
  if (subpath.startsWith('payroll/')) {
    if (subpath === 'payroll/salary-structures') {
      return {
        kicker: 'PAYROLL',
        title: 'Salary Structures',
        subtitle: 'Base pay, housing/transport allowances and gross compensation packages.',
        primaryCtaLabel: 'Add employee',
        primaryCtaTo: '/business/employees/add',
        editModalTitle: 'Edit Salary Structure',
        editFields: [
          { key: 'jobTitle', label: 'Position / Title', required: true },
          { key: 'salary', label: 'Base Salary ($)', type: 'number', required: true },
          { key: 'allowances', label: 'Allowances ($)', type: 'number', required: true },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'On Leave', value: 'onleave' },
              { label: 'Inactive', value: 'inactive' },
            ],
          },
        ],
        onEditSubmit: (r, v) => {
          app.upsertEmployee({
            ...r,
            jobTitle: v.jobTitle,
            salary: Number(v.salary) || 0,
            allowances: Number(v.allowances) || 0,
            status: v.status as any,
          });
          toast.success(`Updated salary for ${r.name}`);
        },
        onDeleteRow: (r) => {
          app.deleteEmployee(r.id);
          toast.success(`${r.name} removed`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.jobTitle}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'On Leave', value: 'onleave' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'branchId',
            label: 'All branches',
            options: s.branches.map((b) => ({ label: b.name, value: b.id })),
            predicate: (r, v) => r.branchId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Employee', value: r.name },
          { label: 'Job Title', value: r.jobTitle },
          { label: 'Base Salary', value: fm(r.salary) },
          { label: 'Allowances', value: fm(r.allowances) },
          { label: 'Gross Pay', value: fm(r.salary + r.allowances) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Packages', value: s.employees.length, subtitle: 'configured', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
          { title: 'Base Payroll', value: fm(s.employees.reduce((a, b) => a + b.salary, 0)), subtitle: 'monthly base', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Allowances', value: fm(s.employees.reduce((a, b) => a + b.allowances, 0)), subtitle: 'transport & meal', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Monthly Cost', value: fm(s.employees.reduce((a, b) => a + b.salary + b.allowances, 0)), subtitle: 'gross payroll', icon: <Users className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.employees,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Employee', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'title', label: 'Position', render: (r) => r.jobTitle },
          { key: 'base', label: 'Base Salary', align: 'right', render: (r) => fm(r.salary) },
          { key: 'allow', label: 'Allowances', align: 'right', render: (r) => fm(r.allowances) },
          { key: 'gross', label: 'Gross Pay', align: 'right', render: (r) => <span className="font-semibold">{fm(r.salary + r.allowances)}</span> },
        ],
      };
    }

    if (subpath === 'payroll/advances') {
      return {
        kicker: 'PAYROLL',
        title: 'Salary Advances',
        subtitle: 'Employee salary advances deducted automatically on payroll runs.',
        primaryCtaLabel: 'New advance',
        createModalTitle: 'Issue Salary Advance',
        createFields: [
          { key: 'employeeId', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.id })) },
          { key: 'amount', label: 'Amount ($)', type: 'number', defaultValue: '100', required: true },
          { key: 'reason', label: 'Reason', defaultValue: 'Mid-month advance' },
          { key: 'status', label: 'Status', type: 'select', defaultValue: 'paid', options: [{ label: 'Paid', value: 'paid' }, { label: 'Pending', value: 'pending' }] },
        ],
        onCreateSubmit: (v) => { app.addAdvance({ employeeId: v.employeeId, amount: Number(v.amount) || 0, date: todayIso, reason: v.reason, status: (v.status as any) || 'paid' }); toast.success('Advance recorded'); },
        editModalTitle: 'Edit Salary Advance',
        onEditSubmit: (r, v) => {
          app.upsertAdvance({
            id: r.id,
            employeeId: v.employeeId,
            amount: Number(v.amount) || 0,
            date: r.date,
            reason: v.reason,
            status: v.status as 'paid' | 'pending',
          });
          toast.success('Advance updated');
        },
        onDeleteRow: (r) => {
          app.deleteAdvance(r.id);
          toast.success('Advance deleted');
        },
        deleteConfirmLabel: (r) => `${s.employees.find((e) => e.id === r.employeeId)?.name || 'Staff'} (${fm(r.amount)})`,
        searchText: (r) => `${s.employees.find((e) => e.id === r.employeeId)?.name || ''} ${r.reason}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Pending', value: 'pending' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'employeeId',
            label: 'All staff',
            options: s.employees.map((e) => ({ label: e.name, value: e.id })),
            predicate: (r, v) => r.employeeId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Employee', value: s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { label: 'Reason', value: r.reason },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Amount', value: fm(r.amount) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Advances', value: s.advances.length, subtitle: 'records', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Disbursed', value: fm(s.advances.reduce((a, b) => a + b.amount, 0)), subtitle: 'deductible', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
          { title: 'Settled', value: s.advances.filter((x) => x.status === 'paid').length, subtitle: 'issued', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Staff Count', value: new Set(s.advances.map((x) => x.employeeId)).size, subtitle: 'recipients', icon: <Users className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.advances,
        rowKey: (r) => r.id,
        columns: [
          { key: 'emp', label: 'Employee', render: (r) => s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { key: 'reason', label: 'Reason', render: (r) => r.reason },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'amt', label: 'Amount', align: 'right', render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'payroll/commissions') {
      return {
        kicker: 'PAYROLL',
        title: 'Sales Commissions',
        subtitle: 'Performance incentives earned by salespersons and cashiers.',
        primaryCtaLabel: 'Add commission',
        createModalTitle: 'Record Sales Commission',
        createFields: [
          { key: 'employeeId', label: 'Employee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.id })) },
          { key: 'period', label: 'Period', defaultValue: currentMonthLabel, required: true },
          { key: 'amount', label: 'Commission ($)', type: 'number', defaultValue: '60', required: true },
          { key: 'status', label: 'Status', type: 'select', defaultValue: 'pending', options: [{ label: 'Pending', value: 'pending' }, { label: 'Paid', value: 'paid' }] },
        ],
        onCreateSubmit: (v) => {
          app.upsertCommission({
            employeeId: v.employeeId,
            period: v.period,
            amount: Number(v.amount) || 0,
            status: (v.status as 'paid' | 'pending') || 'pending',
          });
          toast.success('Commission added');
        },
        editModalTitle: 'Edit Commission',
        onEditSubmit: (r, v) => {
          app.upsertCommission({
            id: r.id,
            employeeId: v.employeeId,
            period: v.period,
            amount: Number(v.amount) || 0,
            status: v.status as 'paid' | 'pending',
          });
          toast.success('Commission updated');
        },
        onDeleteRow: (r) => {
          app.deleteCommission(r.id);
          toast.success('Commission deleted');
        },
        deleteConfirmLabel: (r) => `${s.employees.find((e) => e.id === r.employeeId)?.name || 'Staff'} (${r.period})`,
        searchText: (r) => `${s.employees.find((e) => e.id === r.employeeId)?.name || ''} ${r.period}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Pending', value: 'pending' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'employeeId',
            label: 'All staff',
            options: s.employees.map((e) => ({ label: e.name, value: e.id })),
            predicate: (r, v) => r.employeeId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Employee', value: s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { label: 'Period', value: r.period },
          { label: 'Commission', value: fm(r.amount) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Entries', value: s.commissions.length, subtitle: 'periods', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Earned', value: fm(s.commissions.reduce((a, b) => a + b.amount, 0)), subtitle: 'bonuses', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Paid', value: fm(s.commissions.filter((c) => c.status === 'paid').reduce((a, b) => a + b.amount, 0)), subtitle: 'disbursed', icon: <CreditCard className="h-4 w-4" />, tone: 'info' },
          { title: 'Pending', value: fm(s.commissions.filter((c) => c.status === 'pending').reduce((a, b) => a + b.amount, 0)), subtitle: 'next run', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.commissions,
        rowKey: (r) => r.id,
        columns: [
          { key: 'emp', label: 'Employee', render: (r) => s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { key: 'period', label: 'Period', render: (r) => r.period },
          { key: 'amt', label: 'Commission', align: 'right', render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'payroll/payslips') {
      const slips = s.payrollRuns.flatMap((run) =>
        run.lines.map((l, i) => ({ ...l, id: `${run.id}::${i}`, runId: run.id, period: run.period, status: run.status }))
      );
      return {
        kicker: 'PAYROLL',
        title: 'Employee Payslips',
        subtitle: 'Itemized monthly earnings, allowances, advances and net take-home.',
        primaryCtaLabel: 'Run payroll',
        createModalTitle: 'Generate Payroll Run & Payslips',
        createFields: [{ key: 'period', label: 'Pay Period', defaultValue: currentMonthLabel, required: true }],
        onCreateSubmit: (v) => { app.createPayrollRun(v.period); toast.success(`Payroll & payslips generated for ${v.period}`); },
        editModalTitle: 'Edit Payslip Line',
        editFields: [
          { key: 'basic', label: 'Basic Salary ($)', type: 'number', required: true },
          { key: 'allowances', label: 'Allowances ($)', type: 'number', required: true },
          { key: 'deductions', label: 'Deductions ($)', type: 'number', required: true },
          { key: 'status', label: 'Run Status', type: 'select', options: [{ label: 'Paid', value: 'paid' }, { label: 'Pending', value: 'pending' }] },
        ],
        onEditSubmit: (r, v) => {
          const run = s.payrollRuns.find((p) => p.id === r.runId);
          if (!run) return;
          const nextLines = run.lines.map((l) =>
            l.employeeId === r.employeeId
              ? {
                  ...l,
                  basic: Number(v.basic) || 0,
                  allowances: Number(v.allowances) || 0,
                  deductions: Number(v.deductions) || 0,
                  net: (Number(v.basic) || 0) + (Number(v.allowances) || 0) + l.commission - l.advances - (Number(v.deductions) || 0),
                }
              : l
          );
          app.updatePayrollRun(run.id, {
            status: v.status as 'paid' | 'pending',
            lines: nextLines,
            gross: nextLines.reduce((a, b) => a + b.basic + b.allowances, 0),
            deductions: nextLines.reduce((a, b) => a + b.deductions + b.advances, 0),
            net: nextLines.reduce((a, b) => a + b.net, 0),
          });
          toast.success(`Payslip updated for ${r.employeeName}`);
        },
        onDeleteRow: (r) => {
          const run = s.payrollRuns.find((p) => p.id === r.runId);
          if (!run) return;
          const nextLines = run.lines.filter((l) => l.employeeId !== r.employeeId);
          if (nextLines.length === 0) {
            app.deletePayrollRun(run.id);
          } else {
            app.updatePayrollRun(run.id, {
              employees: nextLines.length,
              lines: nextLines,
              gross: nextLines.reduce((a, b) => a + b.basic + b.allowances, 0),
              deductions: nextLines.reduce((a, b) => a + b.deductions + b.advances, 0),
              net: nextLines.reduce((a, b) => a + b.net, 0),
            });
          }
          toast.success(`Payslip for ${r.employeeName} removed`);
        },
        deleteConfirmLabel: (r) => `${r.employeeName} (${r.period})`,
        searchText: (r) => `${r.employeeName} ${r.period}`,
        filters: [
          {
            key: 'period',
            label: 'All periods',
            options: Array.from(new Set(slips.map((x) => x.period))).map((p) => ({ label: p, value: p })),
            predicate: (r, v) => r.period === v,
          },
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Pending', value: 'pending' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Employee', value: r.employeeName },
          { label: 'Period', value: r.period },
          { label: 'Basic', value: fm(r.basic) },
          { label: 'Allowances', value: fm(r.allowances) },
          { label: 'Commission', value: fm(r.commission) },
          { label: 'Deductions & Advances', value: fm(r.deductions + r.advances) },
          { label: 'Net Pay', value: fm(r.net) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Payslips', value: slips.length, subtitle: 'generated', icon: <FileText className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Net', value: fm(slips.reduce((a, b) => a + b.net, 0)), subtitle: 'disbursed', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Commissions', value: fm(slips.reduce((a, b) => a + b.commission, 0)), subtitle: 'included', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Deductions', value: fm(slips.reduce((a, b) => a + b.deductions + b.advances, 0)), subtitle: 'withheld', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: slips,
        rowKey: (r) => r.id,
        columns: [
          { key: 'emp', label: 'Employee', render: (r) => <span className="font-semibold">{r.employeeName}</span> },
          { key: 'period', label: 'Period', render: (r) => r.period },
          { key: 'basic', label: 'Basic', align: 'right', render: (r) => fm(r.basic) },
          { key: 'allow', label: 'Allowances', align: 'right', render: (r) => fm(r.allowances) },
          { key: 'net', label: 'Net Pay', align: 'right', render: (r) => <span className="font-semibold">{fm(r.net)}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    return {
      kicker: 'PAYROLL',
      title: subpath === 'payroll/runs' ? 'Payroll Runs' : subpath === 'payroll/payments' ? 'Payroll Payments' : 'Payroll Overview',
      subtitle: 'Monthly payroll batches, deductions and staff disbursements.',
      primaryCtaLabel: 'Run payroll',
      createModalTitle: 'Generate Payroll Run',
      createFields: [{ key: 'period', label: 'Pay Period', defaultValue: currentMonthLabel, required: true }],
      onCreateSubmit: (v) => { app.createPayrollRun(v.period); toast.success(`Payroll run for ${v.period} generated`); },
      editModalTitle: 'Edit Payroll Run',
      editFields: [
        { key: 'period', label: 'Pay Period', required: true },
        { key: 'status', label: 'Status', type: 'select', options: [{ label: 'Paid', value: 'paid' }, { label: 'Pending', value: 'pending' }] },
      ],
      onEditSubmit: (r, v) => {
        app.updatePayrollRun(r.id, { period: v.period, status: v.status as 'paid' | 'pending' });
        toast.success(`Payroll run ${v.period} updated`);
      },
      onDeleteRow: (r) => {
        app.deletePayrollRun(r.id);
        toast.success(`Payroll run ${r.period} deleted`);
      },
      deleteConfirmLabel: (r) => r.period,
      searchText: (r) => `${r.period} ${r.status}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Paid', value: 'paid' },
            { label: 'Pending', value: 'pending' },
          ],
          predicate: (r, v) => r.status === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Pay Period', value: r.period },
        { label: 'Staff Count', value: r.employees },
        { label: 'Gross Pay', value: fm(r.gross) },
        { label: 'Deductions', value: fm(r.deductions) },
        { label: 'Net Disbursed', value: fm(r.net) },
        { label: 'Date', value: bizDate(r.date) },
        { label: 'Status', value: <StatusBadge status={r.status} /> },
      ],
      kpis: [
        { title: 'Payroll Runs', value: s.payrollRuns.length, subtitle: 'processed', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
        { title: 'Total Net Paid', value: fm(s.payrollRuns.reduce((a, b) => a + b.net, 0)), subtitle: 'all runs', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Staff Enrolled', value: s.employees.length, subtitle: 'salaried', icon: <Users className="h-4 w-4" />, tone: 'info' },
        { title: 'Total Deductions', value: fm(s.payrollRuns.reduce((a, b) => a + b.deductions, 0)), subtitle: 'advances/tax', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.payrollRuns,
      rowKey: (r) => r.id,
      columns: [
        { key: 'period', label: 'Period', render: (r) => <span className="font-semibold">{r.period}</span> },
        { key: 'emp', label: 'Staff', align: 'right', render: (r) => r.employees },
        { key: 'gross', label: 'Gross', align: 'right', render: (r) => fm(r.gross) },
        { key: 'ded', label: 'Deductions', align: 'right', render: (r) => fm(r.deductions) },
        { key: 'net', label: 'Net Paid', align: 'right', render: (r) => <span className="font-semibold">{fm(r.net)}</span> },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Assets
  if (subpath.startsWith('assets/')) {
    if (subpath === 'assets/maintenance') {
      return {
        kicker: 'ASSETS',
        title: 'Asset Maintenance',
        subtitle: 'Scheduled servicing, repairs and technician maintenance logs.',
        primaryCtaLabel: 'Log maintenance',
        createModalTitle: 'Log Maintenance Event',
        createFields: [
          { key: 'assetId', label: 'Asset', type: 'select', options: s.assets.map((a) => ({ label: a.name, value: a.id })) },
          { key: 'type', label: 'Type', type: 'select', options: [{ label: 'Service', value: 'Service' }, { label: 'Repair', value: 'Repair' }, { label: 'Inspection', value: 'Inspection' }, { label: 'Oil change', value: 'Oil change' }] },
          { key: 'cost', label: 'Cost ($)', type: 'number', defaultValue: '45' },
          { key: 'technician', label: 'Technician', placeholder: 'Technician or workshop name' },
          { key: 'date', label: 'Date', type: 'date', defaultValue: todayIso },
          { key: 'notes', label: 'Notes', type: 'textarea' },
        ],
        onCreateSubmit: (v) => {
          const asset = s.assets.find((a) => a.id === v.assetId) || s.assets[0];
          app.addMaintenance({
            assetId: asset?.id || 'as-1',
            assetName: asset?.name || 'Asset',
            date: v.date || todayIso,
            type: (v.type as any) || 'Service',
            cost: Number(v.cost) || 0,
            technician: v.technician,
            notes: v.notes || 'Logged via Business Portal',
          });
          toast.success('Maintenance logged');
        },
        editModalTitle: 'Edit Maintenance Log',
        onEditSubmit: (r, v) => {
          const asset = s.assets.find((a) => a.id === v.assetId);
          app.upsertMaintenance({
            id: r.id,
            assetId: asset?.id || r.assetId,
            assetName: asset?.name || r.assetName,
            date: v.date || r.date,
            type: v.type as any,
            cost: Number(v.cost) || 0,
            technician: v.technician,
            notes: v.notes || '',
          });
          toast.success('Maintenance log updated');
        },
        onDeleteRow: (r) => {
          app.deleteMaintenance(r.id);
          toast.success('Maintenance log deleted');
        },
        deleteConfirmLabel: (r) => `${r.assetName} (${r.type})`,
        searchText: (r) => `${r.assetName} ${r.type} ${r.technician}`,
        filters: [
          {
            key: 'type',
            label: 'All types',
            options: [
              { label: 'Service', value: 'Service' },
              { label: 'Repair', value: 'Repair' },
              { label: 'Inspection', value: 'Inspection' },
              { label: 'Oil change', value: 'Oil change' },
            ],
            predicate: (r, v) => r.type === v,
          },
          {
            key: 'assetId',
            label: 'All assets',
            options: s.assets.map((a) => ({ label: a.name, value: a.id })),
            predicate: (r, v) => r.assetId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Asset', value: r.assetName },
          { label: 'Maintenance Type', value: r.type },
          { label: 'Technician', value: r.technician },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Cost', value: fm(r.cost) },
          { label: 'Notes', value: r.notes || '—' },
        ],
        kpis: [
          { title: 'Service Logs', value: s.maintenance.length, subtitle: 'events', icon: <Wrench className="h-4 w-4" />, tone: 'primary' },
          { title: 'Maintenance Cost', value: fm(s.maintenance.reduce((a, b) => a + b.cost, 0)), subtitle: 'cumulative', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
          { title: 'Assets Covered', value: s.assets.length, subtitle: 'tracked', icon: <Briefcase className="h-4 w-4" />, tone: 'info' },
          { title: 'Needs Service', value: s.assets.filter((a) => a.condition === 'Needs service').length, subtitle: 'flagged', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' },
        ],
        rows: s.maintenance,
        rowKey: (r) => r.id,
        columns: [
          { key: 'asset', label: 'Asset', render: (r) => <span className="font-semibold">{r.assetName}</span> },
          { key: 'type', label: 'Type', render: (r) => r.type },
          { key: 'tech', label: 'Technician', render: (r) => r.technician },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'cost', label: 'Cost', align: 'right', render: (r) => fm(r.cost) },
        ],
      };
    }

    const titles: Record<string, string> = {
      'assets/all': 'All Fixed Assets',
      'assets/categories': 'Asset Categories',
      'assets/assignments': 'Asset Assignments',
      'assets/warranties': 'Asset Warranties',
      'assets/depreciation': 'Asset Depreciation',
    };
    return {
      kicker: 'ASSETS',
      title: titles[subpath] || 'Assets',
      subtitle: 'Vehicles, IT hardware, cold-chain equipment, book value and depreciation.',
      primaryCtaLabel: 'Add asset',
      primaryCtaTo: '/business/assets/add',
      onEditRow: (r) => navigate(`/business/assets/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteAsset(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.code} ${r.name} ${r.category} ${r.assignedTo}`,
      filters: [
        {
          key: 'category',
          label: 'All categories',
          options: [
            { label: 'Vehicles', value: 'Vehicles' },
            { label: 'Equipment', value: 'Equipment' },
            { label: 'IT Equipment', value: 'IT Equipment' },
            { label: 'Fixtures', value: 'Fixtures' },
            { label: 'Furniture', value: 'Furniture' },
          ],
          predicate: (r, v) => r.category === v,
        },
        {
          key: 'condition',
          label: 'All conditions',
          options: [
            { label: 'Excellent', value: 'Excellent' },
            { label: 'Good', value: 'Good' },
            { label: 'Needs service', value: 'Needs service' },
            { label: 'Poor', value: 'Poor' },
          ],
          predicate: (r, v) => r.condition === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Asset Code', value: r.code },
        { label: 'Name', value: r.name },
        { label: 'Category', value: r.category },
        { label: 'Assigned To', value: r.assignedTo },
        { label: 'Original Cost', value: fm(r.cost) },
        { label: 'Current Book Value', value: fm(r.currentValue) },
        { label: 'Condition', value: <StatusBadge status={r.condition} /> },
        { label: 'Warranty Expiry', value: bizDate(r.warrantyExpiry) },
      ],
      kpis: [
        { title: 'Fixed Assets', value: s.assets.length, subtitle: 'registered', icon: <Briefcase className="h-4 w-4" />, tone: 'primary' },
        { title: 'Original Cost', value: fm(s.assets.reduce((a, b) => a + b.cost, 0)), subtitle: 'capex', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'Current Book Value', value: fm(s.assets.reduce((a, b) => a + b.currentValue, 0)), subtitle: 'net value', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Depreciation', value: fm(s.assets.reduce((a, b) => a + (b.cost - b.currentValue), 0)), subtitle: 'accumulated', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.assets,
      rowKey: (r) => r.id,
      columns: [
        { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
        { key: 'name', label: 'Asset', render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'cat', label: 'Category', render: (r) => r.category },
        { key: 'assigned', label: 'Assigned To', render: (r) => r.assignedTo },
        { key: 'val', label: 'Book Value', align: 'right', render: (r) => fm(r.currentValue) },
        { key: 'cond', label: 'Condition', render: (r) => <StatusBadge status={r.condition} /> },
      ],
    };
  }

  // Services
  if (subpath.startsWith('services/')) {
    if (subpath === 'services/bookings' || subpath === 'services/assignments') {
      return {
        kicker: 'SERVICES',
        title: subpath === 'services/assignments' ? 'Service Assignments' : 'Service Bookings',
        subtitle: 'Scheduled deliveries, installations and staff service appointments.',
        primaryCtaLabel: 'New booking',
        createModalTitle: 'Schedule Service Booking',
        createFields: [
          { key: 'customerId', label: 'Customer', type: 'select', options: s.customers.map((c) => ({ label: c.name, value: c.id })) },
          { key: 'serviceId', label: 'Service', type: 'select', options: s.services.map((x) => ({ label: x.name, value: x.id })) },
          { key: 'employeeId', label: 'Assigned Staff', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.id })) },
          { key: 'date', label: 'Date', type: 'date', defaultValue: addDaysIso(2) },
          { key: 'time', label: 'Time', defaultValue: '10:30' },
          { key: 'status', label: 'Status', type: 'select', defaultValue: 'scheduled', options: [{ label: 'Scheduled', value: 'scheduled' }, { label: 'Completed', value: 'completed' }, { label: 'Cancelled', value: 'cancelled' }] },
        ],
        onCreateSubmit: (v) => {
          const srv = s.services.find((x) => x.id === v.serviceId) || s.services[0];
          app.upsertBooking({
            customerId: v.customerId,
            serviceId: srv?.id || '',
            date: v.date,
            time: v.time,
            employeeId: v.employeeId || s.employees[0]?.id || '',
            price: srv?.price || 25,
            notes: 'Portal booking',
            status: (v.status as any) || 'scheduled',
          });
          toast.success('Booking scheduled');
        },
        editModalTitle: 'Edit Service Booking',
        onEditSubmit: (r, v) => {
          const srv = s.services.find((x) => x.id === v.serviceId);
          app.upsertBooking({
            ...r,
            customerId: v.customerId,
            serviceId: v.serviceId,
            employeeId: v.employeeId,
            date: v.date,
            time: v.time,
            price: srv?.price ?? r.price,
            status: v.status as any,
          });
          toast.success('Booking updated');
        },
        onDeleteRow: (r) => {
          app.deleteBooking(r.id);
          toast.success('Booking deleted');
        },
        deleteConfirmLabel: (r) => s.services.find((x) => x.id === r.serviceId)?.name || 'booking',
        searchText: (r) =>
          `${s.customers.find((c) => c.id === r.customerId)?.name || ''} ${s.services.find((x) => x.id === r.serviceId)?.name || ''}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Scheduled', value: 'scheduled' },
              { label: 'Completed', value: 'completed' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'serviceId',
            label: 'All services',
            options: s.services.map((x) => ({ label: x.name, value: x.id })),
            predicate: (r, v) => r.serviceId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Customer', value: s.customers.find((c) => c.id === r.customerId)?.name || 'Walk-in' },
          { label: 'Service', value: s.services.find((x) => x.id === r.serviceId)?.name || r.serviceId },
          { label: 'Assigned Staff', value: s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { label: 'Schedule', value: `${bizDate(r.date)} · ${r.time}` },
          { label: 'Fee', value: fm(r.price) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Bookings', value: s.bookings.length, subtitle: 'scheduled & done', icon: <Calendar className="h-4 w-4" />, tone: 'primary' },
          { title: 'Completed', value: s.bookings.filter((b) => b.status === 'completed').length, subtitle: 'fulfilled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Upcoming', value: s.bookings.filter((b) => b.status === 'scheduled').length, subtitle: 'in queue', icon: <Clock className="h-4 w-4" />, tone: 'warning' },
          { title: 'Booking Revenue', value: fm(s.bookings.reduce((a, b) => a + b.price, 0)), subtitle: 'service fees', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.bookings,
        rowKey: (r) => r.id,
        columns: [
          { key: 'cust', label: 'Customer', render: (r) => s.customers.find((c) => c.id === r.customerId)?.name || 'Walk-in' },
          { key: 'srv', label: 'Service', render: (r) => s.services.find((x) => x.id === r.serviceId)?.name || r.serviceId },
          { key: 'staff', label: 'Assigned To', render: (r) => s.employees.find((e) => e.id === r.employeeId)?.name || r.employeeId },
          { key: 'date', label: 'Date & Time', render: (r) => `${bizDate(r.date)} · ${r.time}` },
          { key: 'price', label: 'Fee', align: 'right', render: (r) => fm(r.price) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'services/orders') {
      return {
        kicker: 'SERVICES',
        title: 'Service Orders',
        subtitle: 'Active service job tickets and fulfillment status.',
        primaryCtaLabel: 'New order',
        createModalTitle: 'Create Service Order',
        createFields: [
          { key: 'customer', label: 'Customer', placeholder: 'Customer or company name', required: true },
          { key: 'service', label: 'Service', defaultValue: s.services[0]?.name || '', placeholder: 'e.g. Bulk Delivery', required: true },
          { key: 'staff', label: 'Assigned Staff', placeholder: 'Staff member name' },
          { key: 'amount', label: 'Fee ($)', type: 'number', defaultValue: '35' },
          { key: 'status', label: 'Status', type: 'select', defaultValue: 'scheduled', options: [{ label: 'Scheduled', value: 'scheduled' }, { label: 'In Progress', value: 'in_progress' }, { label: 'Completed', value: 'completed' }, { label: 'Cancelled', value: 'cancelled' }] },
        ],
        onCreateSubmit: (v) => {
          biz.addServiceOrder({
            number: `SRV-${205 + serviceOrders.length}`,
            customer: v.customer,
            service: v.service,
            staff: v.staff || biz.activeUser.name,
            date: todayIso,
            amount: Number(v.amount) || 0,
            status: (v.status as any) || 'scheduled',
          });
          toast.success('Service order created');
        },
        editModalTitle: 'Edit Service Order',
        onEditSubmit: (r, v) => {
          biz.updateServiceOrder(r.id, {
            customer: v.customer,
            service: v.service,
            staff: v.staff,
            amount: Number(v.amount) || 0,
            status: v.status as any,
          });
          toast.success(`${r.number} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteServiceOrder(r.id);
          toast.success(`${r.number} deleted`);
        },
        deleteConfirmLabel: (r) => r.number,
        searchText: (r) => `${r.number} ${r.customer} ${r.service} ${r.staff}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Scheduled', value: 'scheduled' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Completed', value: 'completed' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Order #', value: r.number },
          { label: 'Customer', value: r.customer },
          { label: 'Service', value: r.service },
          { label: 'Assigned Staff', value: r.staff },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Fee', value: fm(r.amount) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Orders', value: serviceOrders.length, subtitle: 'work orders', icon: <Wrench className="h-4 w-4" />, tone: 'primary' },
          { title: 'Completed', value: serviceOrders.filter((o) => o.status === 'completed').length, subtitle: 'closed', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Revenue', value: fm(serviceOrders.reduce((a, b) => a + b.amount, 0)), subtitle: 'billed', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'In Progress', value: serviceOrders.filter((o) => o.status === 'in_progress').length, subtitle: 'active jobs', icon: <Clock className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: serviceOrders,
        rowKey: (r) => r.id,
        columns: [
          { key: 'num', label: 'Order #', render: (r) => <span className="font-semibold">{r.number}</span> },
          { key: 'cust', label: 'Customer', render: (r) => r.customer },
          { key: 'srv', label: 'Service', render: (r) => r.service },
          { key: 'staff', label: 'Staff', render: (r) => r.staff },
          { key: 'amt', label: 'Fee', align: 'right', render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    return {
      kicker: 'SERVICES',
      title: subpath === 'services/categories' ? 'Service Categories' : subpath === 'services/reviews' ? 'Service Reviews' : 'All Services',
      subtitle: 'Billable business services, durations and specialist rates.',
      primaryCtaLabel: 'Add service',
      createModalTitle: 'Add Service Item',
      createFields: [
        { key: 'name', label: 'Service Name', required: true },
        { key: 'category', label: 'Category', defaultValue: 'Logistics' },
        { key: 'price', label: 'Fee ($)', type: 'number', defaultValue: '25' },
        { key: 'duration', label: 'Duration (min)', type: 'number', defaultValue: '45' },
      ],
      onCreateSubmit: (v) => { app.upsertService({ name: v.name, category: v.category, price: Number(v.price) || 0, duration: Number(v.duration) || 30, employeeId: s.employees[0]?.id || '', description: '' }); toast.success('Service added'); },
      editModalTitle: 'Edit Service Item',
      onEditSubmit: (r, v) => {
        app.upsertService({
          ...r,
          name: v.name,
          category: v.category,
          price: Number(v.price) || 0,
          duration: Number(v.duration) || 30,
        });
        toast.success(`${v.name} updated`);
      },
      onDeleteRow: (r) => {
        app.deleteService(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.category}`,
      filters: [
        {
          key: 'category',
          label: 'All categories',
          options: Array.from(new Set(s.services.map((x) => x.category))).map((c) => ({ label: c, value: c })),
          predicate: (r, v) => r.category === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Service', value: r.name },
        { label: 'Category', value: r.category },
        { label: 'Duration', value: `${r.duration} min` },
        { label: 'Rate', value: fm(r.price) },
        { label: 'Specialist', value: s.employees.find((e) => e.id === r.employeeId)?.name || 'Staff' },
      ],
      kpis: [
        { title: 'Services', value: s.services.length, subtitle: 'cataloged', icon: <Wrench className="h-4 w-4" />, tone: 'primary' },
        { title: 'Avg Rate', value: fm(s.services.reduce((a, b) => a + b.price, 0) / Math.max(1, s.services.length)), subtitle: 'per job', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Bookings', value: s.bookings.length, subtitle: 'scheduled', icon: <Calendar className="h-4 w-4" />, tone: 'info' },
        { title: 'Service Orders', value: serviceOrders.length, subtitle: 'work orders', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.services,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Service', render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'cat', label: 'Category', render: (r) => r.category },
        { key: 'dur', label: 'Duration', align: 'right', render: (r) => `${r.duration} min` },
        { key: 'price', label: 'Rate', align: 'right', render: (r) => fm(r.price) },
        { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
      ],
    };
  }

  // Tasks & Reminders
  if (subpath.startsWith('tasks/')) {
    if (subpath === 'tasks/reminders') {
      return {
        kicker: 'TASKS',
        title: 'Reminders',
        subtitle: 'Recurring operational checklists and compliance reminders.',
        primaryCtaLabel: 'Add reminder',
        createModalTitle: 'New Reminder',
        createFields: [
          { key: 'title', label: 'Reminder Title', required: true },
          { key: 'time', label: 'Time', defaultValue: '09:00 AM' },
          { key: 'repeat', label: 'Repeat', type: 'select', options: [{ label: 'Daily', value: 'Daily' }, { label: 'Weekly', value: 'Weekly' }, { label: 'Monthly', value: 'Monthly' }] },
        ],
        onCreateSubmit: (v) => { app.addReminder({ title: v.title, time: v.time, repeat: (v.repeat as any) || 'Daily' }); toast.success('Reminder created'); },
        editModalTitle: 'Edit Reminder',
        editFields: [
          { key: 'title', label: 'Reminder Title', required: true },
          { key: 'time', label: 'Time' },
          { key: 'repeat', label: 'Repeat', type: 'select', options: [{ label: 'Daily', value: 'Daily' }, { label: 'Weekly', value: 'Weekly' }, { label: 'Monthly', value: 'Monthly' }] },
          { key: 'completed', label: 'Completed', type: 'select', options: [{ label: 'Pending', value: 'false' }, { label: 'Completed', value: 'true' }] },
        ],
        getEditValues: (r) => ({ completed: r.completed ? 'true' : 'false' }),
        onEditSubmit: (r, v) => {
          app.upsertReminder({
            id: r.id,
            title: v.title,
            time: v.time,
            repeat: v.repeat as 'Daily' | 'Weekly' | 'Monthly',
            completed: v.completed === 'true',
          });
          toast.success(`${v.title} updated`);
        },
        onDeleteRow: (r) => {
          app.deleteReminder(r.id);
          toast.success(`${r.title} deleted`);
        },
        deleteConfirmLabel: (r) => r.title,
        searchText: (r) => `${r.title} ${r.repeat}`,
        filters: [
          {
            key: 'repeat',
            label: 'All schedules',
            options: [
              { label: 'Daily', value: 'Daily' },
              { label: 'Weekly', value: 'Weekly' },
              { label: 'Monthly', value: 'Monthly' },
            ],
            predicate: (r, v) => r.repeat === v,
          },
          {
            key: 'completed',
            label: 'All status',
            options: [
              { label: 'Completed', value: 'true' },
              { label: 'Pending', value: 'false' },
            ],
            predicate: (r, v) => String(r.completed) === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Reminder', value: r.title },
          { label: 'Scheduled Time', value: r.time },
          { label: 'Repeat', value: r.repeat },
          { label: 'Status', value: <StatusBadge status={r.completed ? 'completed' : 'pending'} /> },
        ],
        kpis: [
          { title: 'Reminders', value: s.reminders.length, subtitle: 'configured', icon: <Clock className="h-4 w-4" />, tone: 'primary' },
          { title: 'Completed', value: s.reminders.filter((r) => r.completed).length, subtitle: 'checked off', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Pending', value: s.reminders.filter((r) => !r.completed).length, subtitle: 'due', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Daily Alerts', value: s.reminders.filter((r) => r.repeat === 'Daily').length, subtitle: 'recurring', icon: <CheckSquare className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.reminders,
        rowKey: (r) => r.id,
        columns: [
          { key: 'title', label: 'Reminder', render: (r) => <span className="font-semibold">{r.title}</span> },
          { key: 'time', label: 'Time', render: (r) => r.time },
          { key: 'rep', label: 'Repeat', render: (r) => r.repeat },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.completed ? 'completed' : 'pending'} /> },
        ],
        rowActions: (r) => [{ label: r.completed ? 'Mark Pending' : 'Mark Completed', onClick: () => { app.toggleReminder(r.id); toast.success('Updated'); } }],
      };
    }

    const subset = subpath === 'tasks/my-tasks' ? s.tasks.filter((t) => t.status !== 'done') : s.tasks;
    return {
      kicker: 'TASKS',
      title: subpath === 'tasks/my-tasks' ? 'My Tasks' : subpath === 'tasks/assigned' ? 'Assigned Tasks' : 'All Tasks',
      subtitle: 'Branch action items, restock checklists and team follow-ups.',
      primaryCtaLabel: 'New task',
      createModalTitle: 'Create Task',
      createFields: [
        { key: 'title', label: 'Task Title', required: true },
        { key: 'assignee', label: 'Assignee', type: 'select', options: s.employees.map((e) => ({ label: e.name, value: e.name })) },
        { key: 'priority', label: 'Priority', type: 'select', options: [{ label: 'High', value: 'high' }, { label: 'Medium', value: 'medium' }, { label: 'Low', value: 'low' }] },
        { key: 'dueDate', label: 'Due Date', type: 'date', defaultValue: addDaysIso(3) },
        { key: 'status', label: 'Status', type: 'select', defaultValue: 'todo', options: [{ label: 'To Do', value: 'todo' }, { label: 'In Progress', value: 'in_progress' }, { label: 'Done', value: 'done' }] },
      ],
      onCreateSubmit: (v) => { app.upsertTask({ title: v.title, assignee: v.assignee, priority: (v.priority as any) || 'medium', dueDate: v.dueDate, description: '', status: (v.status as any) || 'todo' }); toast.success('Task added'); },
      editModalTitle: 'Edit Task',
      onEditSubmit: (r, v) => {
        app.upsertTask({
          ...r,
          title: v.title,
          assignee: v.assignee,
          priority: v.priority as 'high' | 'medium' | 'low',
          dueDate: v.dueDate,
          status: v.status as 'todo' | 'in_progress' | 'done',
        });
        toast.success(`${v.title} updated`);
      },
      onDeleteRow: (r) => {
        app.deleteTask(r.id);
        toast.success(`${r.title} deleted`);
      },
      deleteConfirmLabel: (r) => r.title,
      searchText: (r) => `${r.title} ${r.assignee} ${r.priority}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'To Do', value: 'todo' },
            { label: 'In Progress', value: 'in_progress' },
            { label: 'Done', value: 'done' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'priority',
          label: 'All priorities',
          options: [
            { label: 'High', value: 'high' },
            { label: 'Medium', value: 'medium' },
            { label: 'Low', value: 'low' },
          ],
          predicate: (r, v) => r.priority === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Task', value: r.title },
        { label: 'Assignee', value: r.assignee },
        { label: 'Priority', value: <StatusBadge status={r.priority} /> },
        { label: 'Due Date', value: bizDate(r.dueDate) },
        { label: 'Status', value: <StatusBadge status={r.status} /> },
      ],
      kpis: [
        { title: 'Tasks', value: subset.length, subtitle: 'tracked', icon: <CheckSquare className="h-4 w-4" />, tone: 'primary' },
        { title: 'In Progress', value: subset.filter((t) => t.status === 'in_progress').length, subtitle: 'active', icon: <Clock className="h-4 w-4" />, tone: 'info' },
        { title: 'High Priority', value: subset.filter((t) => t.priority === 'high').length, subtitle: 'urgent', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' },
        { title: 'Completed', value: subset.filter((t) => t.status === 'done').length, subtitle: 'finished', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
      ],
      rows: subset,
      rowKey: (r) => r.id,
      columns: [
        { key: 'title', label: 'Task', render: (r) => <span className="font-semibold">{r.title}</span> },
        { key: 'assignee', label: 'Assignee', render: (r) => r.assignee },
        { key: 'prio', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
        { key: 'due', label: 'Due Date', render: (r) => bizDate(r.dueDate) },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
      rowActions: (r) => [{ label: 'Mark Done', onClick: () => { app.upsertTask({ ...r, status: 'done' }); toast.success('Task completed'); } }],
    };
  }

  // Reports (Hub + all 13 dynamic analytical reports)
  if (subpath.startsWith('reports/')) {
    const rType = subpath.replace('reports/', '');
    const channel = app.workspaceChannel;
    const channelLabel = channel === 'wholesale' ? 'Wholesale' : 'Retail';
    const rangedSales = s.sales.filter((x) => inDateRange(x.date, biz.dateRange) && isSaleInChannel(x, channel));
    const activeSales = rangedSales.filter((x) => x.status !== 'cancelled');
    const rangedPurchases = s.purchases.filter((p) => inDateRange(p.date, biz.dateRange));
    const rangedExpenses = s.expenses.filter((e) => inDateRange(e.date, biz.dateRange));
    const channelProducts = s.products.filter((p) => isProductInChannel(p, channel));

    if (rType === 'overview') {
      const catalog = [
        { id: 'generated', name: 'Generated Report (Full Filters)', category: 'Executive', desc: 'Filter start date to end date across all business modules & export PDF/CSV', to: '/business/reports/generated' },
        { id: 'sales', name: 'Sales Report', category: 'Revenue', desc: 'Revenue, invoices, collected vs due by period', to: '/business/reports/sales' },
        { id: 'profitability', name: 'Profitability Report', category: 'Finance', desc: 'Gross margin, real COGS and net profit per SKU', to: '/business/reports/profitability' },
        { id: 'inventory', name: 'Inventory Report', category: 'Stock', desc: 'Warehouse valuation, stock levels and turnover', to: '/business/reports/inventory' },
        { id: 'purchases', name: 'Purchase Report', category: 'Procurement', desc: 'Purchase orders, receiving & balance due', to: '/business/reports/purchases' },
        { id: 'customers', name: 'Customer Report', category: 'CRM', desc: 'Top buyers, period spend and credit utilization', to: '/business/reports/customers' },
        { id: 'suppliers', name: 'Supplier Report', category: 'Procurement', desc: 'Vendor bill volume, settled amounts and payables', to: '/business/reports/suppliers' },
        { id: 'expenses', name: 'Expense Report', category: 'Finance', desc: 'Operating expenses vs monthly category budgets', to: '/business/reports/expenses' },
        { id: 'finance', name: 'Finance Report', category: 'Finance', desc: 'Treasury balances across Cash, Zaad, eDahab and Bank', to: '/business/reports/finance' },
        { id: 'debts', name: 'Debt & Ageing Report', category: 'Finance', desc: 'Receivables & payables by ageing bucket', to: '/business/reports/debts' },
        { id: 'employees', name: 'Employee Performance Report', category: 'People', desc: 'Headcount, payroll cost, sales & attendance', to: '/business/reports/employees' },
        { id: 'payroll', name: 'Payroll Summary Report', category: 'People', desc: 'Monthly gross pay, deductions and net payouts', to: '/business/reports/payroll' },
        { id: 'branches', name: 'Branch Comparison Report', category: 'Operations', desc: 'Sales and collections across active branches', to: '/business/reports/branches' },
        { id: 'tax', name: 'Tax & VAT Report', category: 'Finance', desc: 'Collected output VAT vs deductible input VAT', to: '/business/reports/tax' },
      ];
      return {
        kicker: 'REPORTS',
        title: `Reports Overview (${channelLabel})`,
        subtitle: 'Executive financial, sales, inventory and workforce analytics.',
        showDateRange: true,
        primaryCtaLabel: 'Generate Full Report',
        primaryCtaTo: '/business/reports/generated',
        headerExtras: (
          <div className="flex flex-wrap items-center gap-2">
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportSalesReportPdf({
                  businessName: activeOrg.name,
                  businessCity: activeOrg.city,
                  businessPhone: s.business.phone,
                  generatedBy: biz.activeUser.name,
                  sales: rangedSales,
                  dateRangeLabel: biz.dateRange === 'all' ? 'All time' : `Last ${biz.dateRange} days`,
                  formatMoney: fm,
                  formatDate: bizDate,
                  filename: 'sales-financial-report.pdf',
                });
                toast.success('Sales report PDF downloaded');
              }}
            >
              <Download className="h-4 w-4" /> Sales PDF
            </BizButton>
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportInventoryReportPdf({
                  businessName: activeOrg.name,
                  businessCity: activeOrg.city,
                  businessPhone: s.business.phone,
                  generatedBy: biz.activeUser.name,
                  products: channelProducts,
                  categories: s.categories,
                  warehouses: s.warehouses,
                  formatMoney: fm,
                  filename: 'inventory-valuation-report.pdf',
                });
                toast.success('Inventory report PDF downloaded');
              }}
            >
              <Download className="h-4 w-4" /> Inventory PDF
            </BizButton>
          </div>
        ),
        searchText: (r) => `${r.name} ${r.category} ${r.desc}`,
        filters: [
          {
            key: 'category',
            label: 'All domains',
            options: Array.from(new Set(catalog.map((c) => c.category))).map((c) => ({ label: c, value: c })),
            predicate: (r, v) => r.category === v,
          },
        ],
        onViewRow: (r) => navigate(r.to),
        kpis: [
          { title: 'Available Reports', value: catalog.length, subtitle: 'real-time computed', icon: <BarChart3 className="h-4 w-4" />, tone: 'primary' },
          { title: `${channelLabel} Sales`, value: fm(activeSales.reduce((a, b) => a + b.total, 0)), subtitle: `${activeSales.length} invoices`, icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Inventory Value', value: fm(channelProducts.reduce((a, p) => a + p.stock * p.purchasePrice, 0)), subtitle: `${channelProducts.length} SKUs at cost`, icon: <Briefcase className="h-4 w-4" />, tone: 'info' },
          { title: 'Net Cash', value: fm(s.accounts.reduce((a, b) => a + b.openingBalance, 0)), subtitle: 'treasury balances', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: catalog,
        rowKey: (r) => r.id,
        onRowClick: (r) => navigate(r.to),
        columns: [
          { key: 'name', label: 'Report', render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'cat', label: 'Domain', render: (r) => <StatusBadge status="info" label={r.category} /> },
          { key: 'desc', label: 'Description', render: (r) => r.desc },
          { key: 'open', label: 'Action', align: 'right', render: () => <span className="text-xs font-semibold text-primary">Open →</span> },
        ],
        rowActions: (r) =>
          r.id === 'inventory'
            ? [
                {
                  label: 'Download Inventory PDF',
                  onClick: async () => {
                    await exportInventoryReportPdf({
                      businessName: activeOrg.name,
                      businessCity: activeOrg.city,
                      businessPhone: s.business.phone,
                      generatedBy: biz.activeUser.name,
                      products: channelProducts,
                      categories: s.categories,
                      warehouses: s.warehouses,
                      formatMoney: fm,
                      filename: 'inventory-valuation-report.pdf',
                    });
                    toast.success('Inventory PDF downloaded');
                  },
                },
              ]
            : r.id === 'sales'
            ? [
                {
                  label: 'Download Sales PDF',
                  onClick: async () => {
                    await exportSalesReportPdf({
                      businessName: activeOrg.name,
                      businessCity: activeOrg.city,
                      businessPhone: s.business.phone,
                      generatedBy: biz.activeUser.name,
                      sales: rangedSales,
                      formatMoney: fm,
                      formatDate: bizDate,
                      filename: 'sales-financial-report.pdf',
                    });
                    toast.success('Sales PDF downloaded');
                  },
                },
              ]
            : [],
      };
    }

    if (rType === 'inventory') {
      const totalUnits = channelProducts.reduce((a, p) => a + p.stock, 0);
      const totalCost = channelProducts.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
      const totalRetail = channelProducts.reduce((a, p) => a + p.stock * p.price, 0);
      const lowOrOut = channelProducts.filter((p) => getStockState(p) !== 'in').length;
      const chartData = s.categories.slice(0, 6).map((c) => {
        const items = channelProducts.filter((p) => p.categoryId === c.id);
        return {
          name: c.name.split(' ')[0],
          Cost: +items.reduce((a, p) => a + p.stock * p.purchasePrice, 0).toFixed(0),
          Retail: +items.reduce((a, p) => a + p.stock * p.price, 0).toFixed(0),
        };
      });

      const runInventoryPdf = async (rows: typeof s.products, share = false) => {
        const mode = await exportInventoryReportPdf({
          businessName: activeOrg.name,
          businessCity: activeOrg.city,
          businessPhone: s.business.phone,
          generatedBy: biz.activeUser.name,
          products: rows,
          categories: s.categories,
          warehouses: s.warehouses,
          formatMoney: fm,
          filterSummary: `${channelLabel} Inventory Valuation (${rows.length} SKUs)`,
          filename: 'inventory-valuation-report.pdf',
          share,
        });
        toast.success(mode === 'shared' ? 'Inventory PDF shared' : 'Inventory report PDF downloaded');
      };

      return {
        kicker: 'REPORTS',
        title: `Inventory report (${channelLabel})`,
        subtitle: 'Warehouse valuation, stock levels, cost basis and retail margin.',
        primaryCtaLabel: 'Export PDF',
        primaryCtaIcon: <Download className="h-4 w-4" />,
        primaryCtaOnClick: () => runInventoryPdf(channelProducts, false),
        headerExtras: (
          <BizButton variant="outline" onClick={() => runInventoryPdf(channelProducts, true)}>
            <Share2 className="h-4 w-4" /> Share PDF
          </BizButton>
        ),
        onExportPdf: (rows) => runInventoryPdf(rows, false),
        onViewRow: (r) => navigate(`/business/products/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/products/edit/${r.id}`),
        onDeleteRow: (r) => {
          app.deleteProduct(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.sku} ${r.brand} ${r.barcode}`,
        filters: [
          {
            key: 'categoryId',
            label: 'All categories',
            options: s.categories.map((c) => ({ label: c.name, value: c.id })),
            predicate: (r, v) => r.categoryId === v,
          },
          {
            key: 'warehouseId',
            label: 'All warehouses',
            options: s.warehouses.map((w) => ({ label: w.name, value: w.id })),
            predicate: (r, v) => r.warehouseId === v,
          },
          {
            key: 'stockState',
            label: 'All stock states',
            options: [
              { label: 'In stock', value: 'in' },
              { label: 'Low stock', value: 'low' },
              { label: 'Out of stock', value: 'out' },
            ],
            predicate: (r, v) => getStockState(r) === v,
          },
        ],
        kpis: [
          { title: 'Total Units', value: totalUnits.toLocaleString(), subtitle: `${channelProducts.length} active SKUs`, icon: <Briefcase className="h-4 w-4" />, tone: 'primary' },
          { title: 'Cost Valuation', value: fm(totalCost), subtitle: 'landed cost', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Retail Valuation', value: fm(totalRetail), subtitle: `margin ${fm(totalRetail - totalCost)}`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Reorder Alerts', value: lowOrOut, subtitle: 'low or out of stock', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        charts: [
          {
            title: 'Inventory Valuation by Category',
            subtitle: 'Cost vs potential retail revenue',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Cost" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Retail" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: channelProducts,
        rowKey: (r) => r.id,
        onRowClick: (r) => navigate(`/business/products/detail/${r.id}`),
        columns: [
          { key: 'sku', label: 'SKU', sortValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs text-muted-foreground">{r.sku}</span> },
          { key: 'name', label: 'Product', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'brand', label: 'Brand', render: (r) => r.brand || '—' },
          { key: 'cat', label: 'Category', render: (r) => s.categories.find((c) => c.id === r.categoryId)?.name || '—' },
          { key: 'wh', label: 'Warehouse', render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main' },
          { key: 'stock', label: 'On Hand', align: 'right', sortValue: (r) => r.stock, render: (r) => `${r.stock} ${r.unit}` },
          { key: 'costVal', label: 'Cost Value', align: 'right', sortValue: (r) => r.stock * r.purchasePrice, render: (r) => fm(r.stock * r.purchasePrice) },
          { key: 'retVal', label: 'Retail Value', align: 'right', sortValue: (r) => r.stock * r.price, render: (r) => <span className="font-semibold">{fm(r.stock * r.price)}</span> },
          { key: 'state', label: 'Status', render: (r) => <StatusBadge status={getStockState(r)} /> },
        ],
      };
    }

    if (rType === 'sales') {
      const grossRev = activeSales.reduce((a, b) => a + b.total, 0);
      const collected = activeSales.reduce((a, b) => a + b.paid, 0);
      const outstanding = Math.max(0, grossRev - collected);
      const payChart = ['cash', 'zaad', 'edahab', 'bank', 'card'].map((m) => ({
        name: m.toUpperCase(),
        Collected: +activeSales
          .flatMap((x) => x.payments)
          .filter((p) => p.method === m)
          .reduce((a, p) => a + p.amount, 0)
          .toFixed(2),
      }));

      const runSalesPdf = async (rows: typeof s.sales, share = false) => {
        const mode = await exportSalesReportPdf({
          businessName: activeOrg.name,
          businessCity: activeOrg.city,
          businessPhone: s.business.phone,
          generatedBy: biz.activeUser.name,
          sales: rows,
          dateRangeLabel: biz.dateRange === 'all' ? 'All time' : `Last ${biz.dateRange} days`,
          formatMoney: fm,
          formatDate: bizDate,
          filename: 'sales-financial-report.pdf',
          share,
        });
        toast.success(mode === 'shared' ? 'Sales PDF shared' : 'Sales report PDF downloaded');
      };

      return {
        kicker: 'REPORTS',
        title: `Sales report (${channelLabel})`,
        subtitle: 'Revenue, invoices, collections and outstanding balances.',
        showDateRange: true,
        primaryCtaLabel: 'New sale',
        primaryCtaTo: '/business/sales/new',
        headerExtras: (
          <div className="flex items-center gap-2">
            <BizButton variant="outline" onClick={() => runSalesPdf(rangedSales, true)}>
              <Share2 className="h-4 w-4" /> Share PDF
            </BizButton>
            <BizButton variant="outline" onClick={() => runSalesPdf(rangedSales, false)}>
              <Download className="h-4 w-4" /> Export PDF
            </BizButton>
          </div>
        ),
        onExportPdf: (rows) => runSalesPdf(rows, false),
        onViewRow: (r) => navigate(`/business/sales/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/sales/edit/${r.id}`),
        onDeleteRow: (r) => {
          app.deleteSale(r.id);
          toast.success(`${r.number} deleted`);
        },
        deleteConfirmLabel: (r) => r.number,
        searchText: (r) => `${r.number} ${r.customerName} ${r.employee}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Partial', value: 'partial' },
              { label: 'Unpaid', value: 'unpaid' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'method',
            label: 'All methods',
            options: [
              { label: 'Cash', value: 'cash' },
              { label: 'Zaad', value: 'zaad' },
              { label: 'eDahab', value: 'edahab' },
              { label: 'Bank', value: 'bank' },
            ],
            predicate: (r, v) => r.payments.some((p: { method: string }) => p.method === v),
          },
          {
            key: 'branch',
            label: 'All branches',
            options: s.branches.map((b) => ({ label: b.name, value: b.id })),
            predicate: (r, v) => r.branchId === v,
          },
        ],
        kpis: [
          { title: 'Active Invoices', value: activeSales.length, subtitle: 'matching range', icon: <FileText className="h-4 w-4" />, tone: 'primary' },
          { title: 'Gross Revenue', value: fm(grossRev), subtitle: 'billed total', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Collected', value: fm(collected), subtitle: `${grossRev ? Math.round((collected / grossRev) * 100) : 0}% settled`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Outstanding Due', value: fm(outstanding), subtitle: 'open receivables', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        charts: [
          {
            title: 'Collections by Payment Method',
            subtitle: 'Cash, Zaad, eDahab & Bank breakdown',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={payChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Collected" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: rangedSales,
        rowKey: (r) => r.id,
        onRowClick: (r) => navigate(`/business/sales/detail/${r.id}`),
        columns: [
          { key: 'num', label: 'Invoice #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
          { key: 'cust', label: 'Customer', sortValue: (r) => r.customerName, render: (r) => r.customerName },
          { key: 'branch', label: 'Branch', render: (r) => s.branches.find((b) => b.id === r.branchId)?.name || 'Main' },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'items', label: 'Items', align: 'right', render: (r) => r.items.length },
          { key: 'tot', label: 'Total', align: 'right', sortValue: (r) => r.total, render: (r) => fm(r.total) },
          { key: 'paid', label: 'Collected', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
          { key: 'due', label: 'Due', align: 'right', sortValue: (r) => Math.max(0, r.total - r.paid), render: (r) => fm(Math.max(0, r.total - r.paid)) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (rType === 'profitability') {
      const skuMap = new Map<string, { soldUnits: number; revenue: number; cogs: number }>();
      activeSales.forEach((sale) => {
        sale.items.forEach((it) => {
          const prod = s.products.find((p) => p.id === it.productId);
          const baseUnits = it.baseQty ?? it.qty * (it.unitFactor || 1);
          const unitCost = prod?.purchasePrice || 0;
          const prev = skuMap.get(it.productId) || { soldUnits: 0, revenue: 0, cogs: 0 };
          skuMap.set(it.productId, {
            soldUnits: prev.soldUnits + baseUnits,
            revenue: prev.revenue + it.total,
            cogs: prev.cogs + baseUnits * unitCost,
          });
        });
      });

      const profRows = channelProducts.map((p) => {
        const stats = skuMap.get(p.id) || { soldUnits: 0, revenue: 0, cogs: 0 };
        const profit = stats.revenue - stats.cogs;
        const marginPct = stats.revenue > 0 ? (profit / stats.revenue) * 100 : p.price > 0 ? ((p.price - p.purchasePrice) / p.price) * 100 : 0;
        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          categoryId: p.categoryId,
          category: s.categories.find((c) => c.id === p.categoryId)?.name || 'General',
          unit: p.unit,
          soldUnits: stats.soldUnits,
          revenue: stats.revenue,
          cogs: stats.cogs,
          profit,
          marginPct,
          stock: p.stock,
        };
      });

      const totalRev = activeSales.reduce((a, b) => a + b.total, 0);
      const totalCogs = profRows.reduce((a, b) => a + b.cogs, 0);
      const grossProfit = totalRev - totalCogs;
      const totalExp = rangedExpenses.reduce((a, b) => a + b.amount, 0);
      const netProfit = grossProfit - totalExp;
      const chartData = [...profRows]
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6)
        .map((r) => ({ name: r.name.slice(0, 12), Revenue: +r.revenue.toFixed(0), COGS: +r.cogs.toFixed(0), Profit: +r.profit.toFixed(0) }));

      return {
        kicker: 'REPORTS',
        title: `Profitability report (${channelLabel})`,
        subtitle: 'True product margins, Cost of Goods Sold (COGS) and net profit after operating expenses.',
        showDateRange: true,
        primaryCtaLabel: 'New sale',
        primaryCtaTo: '/business/sales/new',
        onRowClick: (r) => navigate(`/business/products/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/products/detail/${r.id}`),
        searchText: (r) => `${r.name} ${r.sku} ${r.category}`,
        filters: [
          {
            key: 'category',
            label: 'All categories',
            options: s.categories.map((c) => ({ label: c.name, value: c.id })),
            predicate: (r, v) => r.categoryId === v,
          },
          {
            key: 'activity',
            label: 'All SKUs',
            options: [
              { label: 'With Sales in Period', value: 'sold' },
              { label: 'No Sales in Period', value: 'idle' },
            ],
            predicate: (r, v) => (v === 'sold' ? r.soldUnits > 0 : r.soldUnits === 0),
          },
        ],
        kpis: [
          { title: 'Gross Revenue', value: fm(totalRev), subtitle: `${activeSales.length} active invoices`, icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
          { title: 'Cost of Goods (COGS)', value: fm(totalCogs), subtitle: 'actual SKU cost basis', icon: <Briefcase className="h-4 w-4" />, tone: 'warning' },
          { title: 'Gross Profit', value: fm(grossProfit), subtitle: `${totalRev > 0 ? Math.round((grossProfit / totalRev) * 100) : 0}% gross margin`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Net Profit', value: fm(netProfit), subtitle: `after ${fm(totalExp)} expenses`, icon: <BarChart3 className="h-4 w-4" />, tone: netProfit >= 0 ? 'info' : 'danger' },
        ],
        charts: [
          {
            title: 'Top Products: Revenue vs COGS vs Profit',
            subtitle: 'True unit cost margin contribution',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Revenue" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="COGS" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Profit" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: profRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'sku', label: 'SKU', sortValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs text-muted-foreground">{r.sku}</span> },
          { key: 'name', label: 'Product', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'cat', label: 'Category', render: (r) => r.category },
          { key: 'sold', label: 'Units Sold', align: 'right', sortValue: (r) => r.soldUnits, render: (r) => `${r.soldUnits} ${r.unit}` },
          { key: 'rev', label: 'Revenue', align: 'right', sortValue: (r) => r.revenue, render: (r) => fm(r.revenue) },
          { key: 'cogs', label: 'COGS', align: 'right', sortValue: (r) => r.cogs, render: (r) => fm(r.cogs) },
          { key: 'profit', label: 'Gross Profit', align: 'right', sortValue: (r) => r.profit, render: (r) => <span className={r.profit >= 0 ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>{fm(r.profit)}</span> },
          { key: 'margin', label: 'Margin %', align: 'right', sortValue: (r) => r.marginPct, render: (r) => `${r.marginPct.toFixed(1)}%` },
        ],
      };
    }

    if (rType === 'purchases') {
      const spend = rangedPurchases.reduce((a, b) => a + b.total, 0);
      const paid = rangedPurchases.reduce((a, b) => a + b.paid, 0);
      const due = Math.max(0, spend - paid);
      const poChart = s.suppliers.slice(0, 6).map((sup) => {
        const bills = rangedPurchases.filter((p) => p.supplierId === sup.id);
        return {
          name: (sup.company || sup.name).slice(0, 12),
          Spend: +bills.reduce((a, b) => a + b.total, 0).toFixed(0),
          Paid: +bills.reduce((a, b) => a + b.paid, 0).toFixed(0),
        };
      });
      return {
        kicker: 'REPORTS',
        title: 'Purchase report',
        subtitle: 'Supplier purchase orders, receiving status and outgoing payments.',
        showDateRange: true,
        primaryCtaLabel: 'New purchase',
        primaryCtaTo: '/business/purchases/new',
        onRowClick: (r) => navigate(`/business/purchases/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/purchases/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/purchases/edit/${r.id}`),
        onDeleteRow: (r) => {
          app.deletePurchase(r.id);
          toast.success(`${r.number} deleted`);
        },
        deleteConfirmLabel: (r) => r.number,
        searchText: (r) => `${r.number} ${r.supplierName} ${r.reference || ''}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Received', value: 'received' },
              { label: 'Ordered', value: 'ordered' },
              { label: 'Partial', value: 'partial' },
              { label: 'Unpaid', value: 'unpaid' },
              { label: 'Draft', value: 'draft' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'supplier',
            label: 'All suppliers',
            options: s.suppliers.map((sup) => ({ label: sup.company || sup.name, value: sup.id })),
            predicate: (r, v) => r.supplierId === v,
          },
        ],
        kpis: [
          { title: 'Purchase Orders', value: rangedPurchases.length, subtitle: 'matching range', icon: <Briefcase className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Spend', value: fm(spend), subtitle: 'ordered value', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Paid to Vendors', value: fm(paid), subtitle: `${spend ? Math.round((paid / spend) * 100) : 0}% settled`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Balance Due', value: fm(due), subtitle: 'open payables', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        charts: [
          {
            title: 'Purchase Spend vs Paid by Supplier',
            subtitle: 'Vendor procurement volume',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={poChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Spend" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Paid" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: rangedPurchases,
        rowKey: (r) => r.id,
        columns: [
          { key: 'num', label: 'PO #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
          { key: 'sup', label: 'Supplier', sortValue: (r) => r.supplierName, render: (r) => r.supplierName },
          { key: 'wh', label: 'Warehouse', render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main' },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'items', label: 'Items', align: 'right', render: (r) => r.items.length },
          { key: 'tot', label: 'Total', align: 'right', sortValue: (r) => r.total, render: (r) => fm(r.total) },
          { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
          { key: 'due', label: 'Due', align: 'right', sortValue: (r) => Math.max(0, r.total - r.paid), render: (r) => fm(Math.max(0, r.total - r.paid)) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (rType === 'suppliers') {
      const supRows = s.suppliers.map((sup) => {
        const bills = rangedPurchases.filter((p) => p.supplierId === sup.id);
        const spend = bills.reduce((a, b) => a + b.total, 0);
        const paid = bills.reduce((a, b) => a + b.paid, 0);
        return { ...sup, supplier: sup.company || sup.name, bills: bills.length, spend, paid, balance: Math.max(0, spend - paid + sup.openingBalance) };
      });
      const totSpend = supRows.reduce((a, b) => a + b.spend, 0);
      const totPaid = supRows.reduce((a, b) => a + b.paid, 0);
      return {
        kicker: 'REPORTS',
        title: 'Supplier report',
        subtitle: 'Vendor spend, settled amounts and open payables.',
        showDateRange: true,
        primaryCtaLabel: 'Add supplier',
        primaryCtaTo: '/business/suppliers/add',
        onRowClick: (r) => navigate(`/business/suppliers/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/suppliers/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/suppliers/edit/${r.id}`),
        onDeleteRow: (r) => {
          app.deleteSupplier(r.id);
          toast.success(`${r.supplier} removed`);
        },
        deleteConfirmLabel: (r) => r.supplier,
        searchText: (r) => `${r.supplier} ${r.name} ${r.phone} ${r.address}`,
        filters: [
          {
            key: 'balance',
            label: 'All balances',
            options: [
              { label: 'With Balance Owed', value: 'due' },
              { label: 'Fully Settled', value: 'settled' },
            ],
            predicate: (r, v) => (v === 'due' ? r.balance > 0 : r.balance <= 0),
          },
        ],
        kpis: [
          { title: 'Active Vendors', value: supRows.length, subtitle: 'directory count', icon: <Briefcase className="h-4 w-4" />, tone: 'primary' },
          { title: 'Period Spend', value: fm(totSpend), subtitle: 'in selected range', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Paid to Date', value: fm(totPaid), subtitle: 'settled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Payable Balance', value: fm(supRows.reduce((a, b) => a + b.balance, 0)), subtitle: 'owed including opening', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: supRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'sup', label: 'Supplier', sortValue: (r) => r.supplier, render: (r) => <span className="font-semibold text-primary">{r.supplier}</span> },
          { key: 'phone', label: 'Phone', render: (r) => r.phone },
          { key: 'address', label: 'Address', render: (r) => r.address || '—' },
          { key: 'bills', label: 'Bills', align: 'right', sortValue: (r) => r.bills, render: (r) => r.bills },
          { key: 'spend', label: 'Spend', align: 'right', sortValue: (r) => r.spend, render: (r) => fm(r.spend) },
          { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
          { key: 'bal', label: 'Balance Due', align: 'right', sortValue: (r) => r.balance, render: (r) => fm(r.balance) },
        ],
      };
    }

    if (rType === 'customers') {
      const custRows = s.customers.map((c) => {
        const custSales = activeSales.filter((x) => x.customerId === c.id);
        const periodSpend = custSales.reduce((a, b) => a + b.total, 0);
        const periodPaid = custSales.reduce((a, b) => a + b.paid, 0);
        const openDue = s.sales.filter((x) => x.customerId === c.id && x.status !== 'cancelled').reduce((a, b) => a + Math.max(0, b.total - b.paid), 0) + c.openingBalance;
        return {
          ...c,
          group: s.customerGroups.find((g) => g.id === c.groupId)?.name || 'Standard',
          invoices: custSales.length,
          periodSpend,
          periodPaid,
          openDue,
        };
      });
      const chartData = [...custRows]
        .sort((a, b) => b.periodSpend - a.periodSpend)
        .slice(0, 6)
        .map((c) => ({ name: c.name.split(' ')[0], Spend: +c.periodSpend.toFixed(0), Due: +c.openDue.toFixed(0) }));

      return {
        kicker: 'REPORTS',
        title: `Customer report (${channelLabel})`,
        subtitle: 'Customer sales volume, credit utilization and loyalty distribution.',
        showDateRange: true,
        primaryCtaLabel: 'Add customer',
        primaryCtaTo: '/business/customers/add',
        onRowClick: (r) => navigate(`/business/customers/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/customers/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/customers/edit/${r.id}`),
        searchText: (r) => `${r.name} ${r.phone} ${r.group} ${r.email}`,
        filters: [
          {
            key: 'groupId',
            label: 'All groups',
            options: s.customerGroups.map((g) => ({ label: g.name, value: g.id })),
            predicate: (r, v) => r.groupId === v,
          },
          {
            key: 'dueState',
            label: 'All balances',
            options: [
              { label: 'With Balance Due', value: 'due' },
              { label: 'Clear ($0 Due)', value: 'clear' },
            ],
            predicate: (r, v) => (v === 'due' ? r.openDue > 0 : r.openDue <= 0),
          },
        ],
        kpis: [
          { title: 'Customers', value: custRows.length, subtitle: 'registered accounts', icon: <Users className="h-4 w-4" />, tone: 'primary' },
          { title: 'Period Revenue', value: fm(custRows.reduce((a, b) => a + b.periodSpend, 0)), subtitle: `${channelLabel} buyers`, icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Open Receivables', value: fm(custRows.reduce((a, b) => a + b.openDue, 0)), subtitle: 'total balance due', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Loyalty Points', value: custRows.reduce((a, b) => a + b.loyaltyPoints, 0).toLocaleString(), subtitle: 'active balance', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
        ],
        charts: [
          {
            title: 'Top Customers by Revenue vs Open Due',
            subtitle: 'Period purchases and receivables',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Spend" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Due" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: custRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Customer', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'phone', label: 'Phone', render: (r) => r.phone },
          { key: 'group', label: 'Group', render: (r) => r.group },
          { key: 'inv', label: 'Invoices', align: 'right', sortValue: (r) => r.invoices, render: (r) => r.invoices },
          { key: 'spend', label: 'Period Spend', align: 'right', sortValue: (r) => r.periodSpend, render: (r) => fm(r.periodSpend) },
          { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.periodPaid, render: (r) => fm(r.periodPaid) },
          { key: 'limit', label: 'Credit Limit', align: 'right', sortValue: (r) => r.creditLimit, render: (r) => fm(r.creditLimit) },
          { key: 'due', label: 'Open Due', align: 'right', sortValue: (r) => r.openDue, render: (r) => <span className={r.openDue > 0 ? 'font-semibold text-amber-600' : 'text-emerald-600'}>{fm(r.openDue)}</span> },
        ],
      };
    }

    if (rType === 'expenses') {
      const totalExp = rangedExpenses.reduce((a, b) => a + b.amount, 0);
      const totalBudget = s.expenseCategories.reduce((a, b) => a + b.budget, 0);
      const catChart = s.expenseCategories.map((c) => ({
        name: c.name.split(' ')[0],
        Actual: +rangedExpenses.filter((e) => e.categoryId === c.id).reduce((a, b) => a + b.amount, 0).toFixed(0),
        Budget: c.budget,
      }));
      return {
        kicker: 'REPORTS',
        title: 'Expense report',
        subtitle: 'Operating costs by category, payment wallet and monthly budget caps.',
        showDateRange: true,
        primaryCtaLabel: 'Add expense',
        primaryCtaTo: '/business/expenses/add',
        onEditRow: (r) => navigate(`/business/expenses/edit/${r.id}`),
        onDeleteRow: (r) => {
          app.deleteExpense(r.id);
          toast.success('Expense deleted');
        },
        deleteConfirmLabel: (r) => `${r.payee} (${fm(r.amount)})`,
        searchText: (r) => `${r.payee} ${r.note}`,
        filters: [
          {
            key: 'categoryId',
            label: 'All categories',
            options: s.expenseCategories.map((c) => ({ label: c.name, value: c.id })),
            predicate: (r, v) => r.categoryId === v,
          },
          {
            key: 'accountId',
            label: 'All accounts',
            options: s.accounts.map((a) => ({ label: a.name, value: a.id })),
            predicate: (r, v) => r.accountId === v,
          },
        ],
        kpis: [
          { title: 'Expense Vouchers', value: rangedExpenses.length, subtitle: 'in selected range', icon: <FileText className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Spend', value: fm(totalExp), subtitle: 'operating cost', icon: <DollarSign className="h-4 w-4" />, tone: 'danger' },
          { title: 'Monthly Budget Cap', value: fm(totalBudget), subtitle: `${s.expenseCategories.length} categories`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Budget Remaining', value: fm(totalBudget - totalExp), subtitle: totalBudget >= totalExp ? 'under budget' : 'over budget', icon: <AlertTriangle className="h-4 w-4" />, tone: totalBudget >= totalExp ? 'success' : 'warning' },
        ],
        charts: [
          {
            title: 'Category Spend vs Monthly Budget',
            subtitle: 'Actual outflow against planned cap',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Actual" fill="#EF4444" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Budget" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: rangedExpenses,
        rowKey: (r) => r.id,
        columns: [
          { key: 'payee', label: 'Payee', sortValue: (r) => r.payee, render: (r) => <span className="font-semibold">{r.payee}</span> },
          { key: 'cat', label: 'Category', render: (r) => s.expenseCategories.find((c) => c.id === r.categoryId)?.name || r.categoryId },
          { key: 'acc', label: 'Paid From', render: (r) => s.accounts.find((a) => a.id === r.accountId)?.name || r.accountId },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'note', label: 'Notes', render: (r) => r.note || '—' },
          { key: 'amt', label: 'Amount', align: 'right', sortValue: (r) => r.amount, render: (r) => <span className="font-semibold text-rose-600">{fm(r.amount)}</span> },
        ],
      };
    }

    if (rType === 'finance') {
      const rangedTx = s.transactions.filter((t) => inDateRange(t.date, biz.dateRange));
      const totalBal = s.accounts.reduce((a, b) => a + b.openingBalance, 0);
      const inflows = rangedTx.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
      const outflows = rangedTx.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
      const accRows = s.accounts.map((a) => {
        const txs = rangedTx.filter((t) => t.accountId === a.id);
        const accIn = txs.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
        const accOut = txs.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
        return {
          ...a,
          branchName: s.branches.find((b) => b.id === a.branchId)?.name || 'Main Branch',
          txCount: txs.length,
          accIn,
          accOut,
        };
      });
      return {
        kicker: 'REPORTS',
        title: 'Finance & treasury report',
        subtitle: 'Account liquidity, cashbook inflows and outgoing settlements.',
        showDateRange: true,
        primaryCtaLabel: 'Open Treasury',
        primaryCtaTo: '/business/finance/accounts',
        searchText: (r) => `${r.name} ${r.type} ${r.currency} ${r.branchName}`,
        filters: [
          {
            key: 'type',
            label: 'All channels',
            options: [
              { label: 'Cash', value: 'cash' },
              { label: 'Bank', value: 'bank' },
              { label: 'Zaad', value: 'zaad' },
              { label: 'eDahab', value: 'edahab' },
            ],
            predicate: (r, v) => r.type === v,
          },
        ],
        kpis: [
          { title: 'Liquid Treasury', value: fm(totalBal), subtitle: `${s.accounts.length} active accounts`, icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
          { title: 'Period Inflows', value: fm(inflows), subtitle: 'receipts & deposits', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Period Outflows', value: fm(outflows), subtitle: 'bills & expenses', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Net Cash Flow', value: fm(inflows - outflows), subtitle: 'period net delta', icon: <BarChart3 className="h-4 w-4" />, tone: inflows >= outflows ? 'info' : 'danger' },
        ],
        charts: [
          {
            title: 'Current Balance by Account',
            subtitle: 'Cash, Bank, Zaad & eDahab liquidity',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={accRows.map((a) => ({ name: a.name.slice(0, 14), Balance: +a.openingBalance.toFixed(0) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Balance" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: accRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Account', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'type', label: 'Channel', render: (r) => <StatusBadge status="info" label={r.type.toUpperCase()} /> },
          { key: 'branch', label: 'Branch', render: (r) => r.branchName },
          { key: 'txs', label: 'Entries', align: 'right', sortValue: (r) => r.txCount, render: (r) => r.txCount },
          { key: 'inflow', label: 'Inflows', align: 'right', sortValue: (r) => r.accIn, render: (r) => <span className="text-emerald-600">{fm(r.accIn)}</span> },
          { key: 'outflow', label: 'Outflows', align: 'right', sortValue: (r) => r.accOut, render: (r) => <span className="text-rose-600">{fm(r.accOut)}</span> },
          { key: 'bal', label: 'Balance', align: 'right', sortValue: (r) => r.openingBalance, render: (r) => <span className="font-semibold">{fm(r.openingBalance)}</span> },
        ],
      };
    }

    if (rType === 'debts') {
      const recOpen = s.debts.filter((d) => d.type === 'receivable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
      const payOpen = s.debts.filter((d) => d.type === 'payable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
      const overdueCount = s.debts.filter((d) => d.original - d.paid > 0 && d.dueDate < todayIso).length;
      const bucketNames = ['Current', '1–30d', '31–60d', '60d+'];
      const ageingChart = bucketNames.map((bkt) => ({
        name: bkt,
        Receivable: +s.debts.filter((d) => d.type === 'receivable' && getAgeingBucket(d.dueDate) === bkt).reduce((a, b) => a + Math.max(0, b.original - b.paid), 0).toFixed(0),
        Payable: +s.debts.filter((d) => d.type === 'payable' && getAgeingBucket(d.dueDate) === bkt).reduce((a, b) => a + Math.max(0, b.original - b.paid), 0).toFixed(0),
      }));
      return {
        kicker: 'REPORTS',
        title: 'Debt & ageing report',
        subtitle: 'Receivables, supplier payables and overdue ageing schedule.',
        primaryCtaLabel: 'Open Debts',
        primaryCtaTo: '/business/debts/overview',
        searchText: (r) => `${r.reference} ${r.partyName} ${r.type}`,
        filters: [
          {
            key: 'type',
            label: 'All types',
            options: [
              { label: 'Receivable', value: 'receivable' },
              { label: 'Payable', value: 'payable' },
            ],
            predicate: (r, v) => r.type === v,
          },
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Open / Partial', value: 'open' },
              { label: 'Overdue', value: 'overdue' },
              { label: 'Paid', value: 'paid' },
            ],
            predicate: (r, v) => {
              const due = r.original - r.paid;
              if (v === 'paid') return due <= 0;
              if (v === 'overdue') return due > 0 && r.dueDate < todayIso;
              return due > 0;
            },
          },
        ],
        kpis: [
          { title: 'Receivables Open', value: fm(recOpen), subtitle: 'customers owe you', icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
          { title: 'Payables Open', value: fm(payOpen), subtitle: 'you owe suppliers', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Net Position', value: fm(recOpen - payOpen), subtitle: 'receivable minus payable', icon: <CheckCircle2 className="h-4 w-4" />, tone: recOpen >= payOpen ? 'success' : 'danger' },
          { title: 'Overdue Accounts', value: overdueCount, subtitle: 'past due date', icon: <Clock className="h-4 w-4" />, tone: 'danger' },
        ],
        charts: [
          {
            title: 'Ageing Schedule Breakdown',
            subtitle: 'Receivables vs Payables by ageing bucket',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ageingChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Receivable" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Payable" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: s.debts,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Reference', sortValue: (r) => r.reference, render: (r) => <span className="font-semibold text-primary">{r.reference}</span> },
          { key: 'party', label: 'Party', sortValue: (r) => r.partyName, render: (r) => r.partyName },
          { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type === 'receivable' ? 'info' : 'warning'} label={r.type.toUpperCase()} /> },
          { key: 'due', label: 'Due Date', sortValue: (r) => r.dueDate, render: (r) => bizDate(r.dueDate) },
          { key: 'age', label: 'Ageing', render: (r) => getAgeingBucket(r.dueDate) },
          { key: 'orig', label: 'Original', align: 'right', sortValue: (r) => r.original, render: (r) => fm(r.original) },
          { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
          { key: 'bal', label: 'Balance Due', align: 'right', sortValue: (r) => r.original - r.paid, render: (r) => <span className="font-semibold">{fm(Math.max(0, r.original - r.paid))}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.original - r.paid <= 0 ? 'paid' : r.dueDate < todayIso ? 'overdue' : 'partial'} /> },
        ],
        rowActions: (r) =>
          r.original - r.paid > 0
            ? [
                {
                  label: 'Settle Full Balance',
                  onClick: () => {
                    app.recordDebtPayment({
                      debtId: r.id,
                      amount: r.original - r.paid,
                      accountId: s.accounts[0]?.id || 'acc-cash',
                      method: 'cash',
                      date: todayIso,
                      note: 'Settled from Ageing Report',
                    });
                    toast.success(`${r.reference} settled`);
                  },
                },
              ]
            : [],
      };
    }

    if (rType === 'employees') {
      const empRows = s.employees.map((e) => {
        const empSales = activeSales.filter((x) => x.employee.toLowerCase().includes(e.name.split(' ')[0].toLowerCase()));
        const attCount = s.attendance.filter((a) => a.employeeId === e.id && a.status === 'present').length;
        return {
          ...e,
          branchName: s.branches.find((b) => b.id === e.branchId)?.name || 'Main Branch',
          salesCount: empSales.length,
          salesTotal: empSales.reduce((sum, x) => sum + x.total, 0),
          presentDays: attCount,
          grossPay: e.salary + e.allowances,
        };
      });
      return {
        kicker: 'REPORTS',
        title: 'Employee performance report',
        subtitle: 'Workforce roster, monthly compensation, sales output and attendance.',
        showDateRange: true,
        primaryCtaLabel: 'Add employee',
        primaryCtaTo: '/business/employees/add',
        onRowClick: (r) => navigate(`/business/employees/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/employees/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/employees/edit/${r.id}`),
        searchText: (r) => `${r.name} ${r.jobTitle} ${r.branchName}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'On Leave', value: 'onleave' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'branchId',
            label: 'All branches',
            options: s.branches.map((b) => ({ label: b.name, value: b.id })),
            predicate: (r, v) => r.branchId === v,
          },
        ],
        kpis: [
          { title: 'Total Staff', value: empRows.length, subtitle: `${empRows.filter((e) => e.status === 'active').length} active`, icon: <Users className="h-4 w-4" />, tone: 'primary' },
          { title: 'Monthly Payroll', value: fm(empRows.reduce((a, b) => a + b.grossPay, 0)), subtitle: 'base + allowances', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Staff Sales Attributed', value: fm(empRows.reduce((a, b) => a + b.salesTotal, 0)), subtitle: 'in period', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Present Check-ins', value: s.attendance.filter((a) => a.status === 'present').length, subtitle: 'logged shifts', icon: <UserCheck className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: empRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Employee', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'role', label: 'Position', render: (r) => r.jobTitle },
          { key: 'branch', label: 'Branch', render: (r) => r.branchName },
          { key: 'sales', label: 'Sales Closed', align: 'right', sortValue: (r) => r.salesTotal, render: (r) => `${r.salesCount} (${fm(r.salesTotal)})` },
          { key: 'att', label: 'Present Days', align: 'right', render: (r) => r.presentDays },
          { key: 'pay', label: 'Monthly Pay', align: 'right', sortValue: (r) => r.grossPay, render: (r) => fm(r.grossPay) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (rType === 'payroll') {
      const totalGross = s.payrollRuns.reduce((a, b) => a + b.gross, 0);
      const totalDed = s.payrollRuns.reduce((a, b) => a + b.deductions, 0);
      const totalNet = s.payrollRuns.reduce((a, b) => a + b.net, 0);
      return {
        kicker: 'REPORTS',
        title: 'Payroll summary report',
        subtitle: 'Monthly payroll runs, gross pay, advances withheld and net staff payouts.',
        primaryCtaLabel: 'Open Payroll',
        primaryCtaTo: '/business/payroll/runs',
        searchText: (r) => `${r.period} ${r.status}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Paid', value: 'paid' },
              { label: 'Pending', value: 'pending' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ],
        kpis: [
          { title: 'Payroll Runs', value: s.payrollRuns.length, subtitle: 'processed periods', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
          { title: 'Gross Pay', value: fm(totalGross), subtitle: 'base + allowances', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Withheld / Advances', value: fm(totalDed), subtitle: 'deductions', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Net Disbursed', value: fm(totalNet), subtitle: 'take-home total', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        ],
        charts: [
          {
            title: 'Payroll Runs: Gross vs Net Disbursed',
            subtitle: 'Monthly staff compensation trend',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.payrollRuns.map((r) => ({ name: r.period.slice(0, 12), Gross: +r.gross.toFixed(0), Net: +r.net.toFixed(0) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Gross" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Net" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: s.payrollRuns,
        rowKey: (r) => r.id,
        columns: [
          { key: 'period', label: 'Period', sortValue: (r) => r.period, render: (r) => <span className="font-semibold text-primary">{r.period}</span> },
          { key: 'staff', label: 'Employees', align: 'right', render: (r) => r.employees },
          { key: 'gross', label: 'Gross', align: 'right', sortValue: (r) => r.gross, render: (r) => fm(r.gross) },
          { key: 'ded', label: 'Deductions', align: 'right', sortValue: (r) => r.deductions, render: (r) => fm(r.deductions) },
          { key: 'net', label: 'Net Paid', align: 'right', sortValue: (r) => r.net, render: (r) => <span className="font-semibold">{fm(r.net)}</span> },
          { key: 'date', label: 'Run Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (rType === 'branches') {
      const companyActiveSales = app.state.sales.filter(
        (x) => isSaleInChannel(x, app.workspaceChannel) && x.status !== 'cancelled' && inDateRange(x.date, biz.dateRange)
      );
      const branchRows = app.state.branches.map((b) => {
        const bSales = companyActiveSales.filter((x) => x.branchId === b.id);
        const rev = bSales.reduce((a, c) => a + c.total, 0);
        const paid = bSales.reduce((a, c) => a + c.paid, 0);
        const staffCount = app.state.employees.filter((e) => e.branchId === b.id).length;
        return {
          ...b,
          invoices: bSales.length,
          rev,
          paid,
          due: Math.max(0, rev - paid),
          staffCount,
        };
      });
      return {
        kicker: 'REPORTS',
        title: `Branch comparison report (${channelLabel})`,
        subtitle: 'Revenue, collections, open receivables and staffing across branches.',
        showDateRange: true,
        primaryCtaLabel: 'Manage Branches',
        primaryCtaTo: '/business/branches/all',
        onRowClick: (r) => navigate(`/business/branches/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/branches/detail/${r.id}`),
        searchText: (r) => `${r.name} ${r.location} ${r.manager}`,
        kpis: [
          { title: 'Active Branches', value: branchRows.length, subtitle: 'operating units', icon: <Building2 className="h-4 w-4" />, tone: 'primary' },
          { title: 'Combined Sales', value: fm(branchRows.reduce((a, b) => a + b.rev, 0)), subtitle: `${channelLabel} revenue`, icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Collected', value: fm(branchRows.reduce((a, b) => a + b.paid, 0)), subtitle: 'cash & digital', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
          { title: 'Branch Due', value: fm(branchRows.reduce((a, b) => a + b.due, 0)), subtitle: 'open credit', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        charts: [
          {
            title: 'Branch Sales vs Collections',
            subtitle: 'Period performance comparison',
            render: () => (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={branchRows.map((b) => ({ name: b.name.slice(0, 14), Sales: +b.rev.toFixed(0), Collected: +b.paid.toFixed(0) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Sales" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Collected" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ),
          },
        ],
        rows: branchRows,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Branch', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
          { key: 'loc', label: 'Location', render: (r) => r.location },
          { key: 'mgr', label: 'Manager', render: (r) => r.manager },
          { key: 'staff', label: 'Staff', align: 'right', render: (r) => r.staffCount },
          { key: 'inv', label: 'Invoices', align: 'right', sortValue: (r) => r.invoices, render: (r) => r.invoices },
          { key: 'rev', label: 'Gross Sales', align: 'right', sortValue: (r) => r.rev, render: (r) => <span className="font-semibold">{fm(r.rev)}</span> },
          { key: 'paid', label: 'Collected', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
          { key: 'due', label: 'Due', align: 'right', sortValue: (r) => r.due, render: (r) => fm(r.due) },
        ],
      };
    }

    // Tax & VAT Report (or any future fallback)
    const taxableSales = activeSales.reduce((a, b) => a + b.subtotal, 0);
    const outputTax = activeSales.reduce((a, b) => a + b.tax, 0);
    const inputTax = rangedPurchases.reduce((a, b) => a + b.tax, 0);
    const netVat = outputTax - inputTax;
    return {
      kicker: 'REPORTS',
      title: rType === 'tax' ? `Tax & ${s.business.taxName || 'VAT'} report (${channelLabel})` : `${rType} report`,
      subtitle: 'Collected output sales tax vs deductible input purchase tax.',
      showDateRange: true,
      primaryCtaLabel: 'Tax Settings',
      primaryCtaTo: '/business/settings/tax',
      onRowClick: (r) => navigate(`/business/sales/detail/${r.id}`),
      onViewRow: (r) => navigate(`/business/sales/detail/${r.id}`),
      searchText: (r) => `${r.number} ${r.customerName}`,
      filters: [
        {
          key: 'taxed',
          label: 'All invoices',
          options: [
            { label: 'With Tax (> $0)', value: 'taxed' },
            { label: 'Zero-rated ($0)', value: 'zero' },
          ],
          predicate: (r, v) => (v === 'taxed' ? r.tax > 0 : r.tax <= 0),
        },
        {
          key: 'branch',
          label: 'All branches',
          options: s.branches.map((b) => ({ label: b.name, value: b.id })),
          predicate: (r, v) => r.branchId === v,
        },
      ],
      kpis: [
        { title: 'Taxable Sales', value: fm(taxableSales), subtitle: `rate ${s.business.taxRate}%`, icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
        { title: `Output ${s.business.taxName || 'VAT'}`, value: fm(outputTax), subtitle: 'collected on sales', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: `Input ${s.business.taxName || 'VAT'}`, value: fm(inputTax), subtitle: 'paid on purchases', icon: <Briefcase className="h-4 w-4" />, tone: 'info' },
        { title: 'Net Tax Payable', value: fm(netVat), subtitle: 'output minus input', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      charts: [
        {
          title: 'Tax Liability Comparison',
          subtitle: 'Output sales tax vs deductible input tax',
          render: () => (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: 'Output Tax', Amount: +outputTax.toFixed(2) },
                  { name: 'Input Tax', Amount: +inputTax.toFixed(2) },
                  { name: 'Net Payable', Amount: +Math.max(0, netVat).toFixed(2) },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                <Bar dataKey="Amount" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ),
        },
      ],
      rows: activeSales,
      rowKey: (r) => r.id,
      columns: [
        { key: 'num', label: 'Invoice #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
        { key: 'cust', label: 'Customer', sortValue: (r) => r.customerName, render: (r) => r.customerName },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        { key: 'sub', label: 'Subtotal', align: 'right', sortValue: (r) => r.subtotal, render: (r) => fm(r.subtotal) },
        { key: 'tax', label: `${s.business.taxName || 'Tax'} Collected`, align: 'right', sortValue: (r) => r.tax, render: (r) => <span className="font-semibold text-primary">{fm(r.tax)}</span> },
        { key: 'tot', label: 'Gross Total', align: 'right', sortValue: (r) => r.total, render: (r) => fm(r.total) },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Operations (Activity log, Branches, Team)
  if (subpath === 'activity-log') {
    return {
      kicker: 'OPERATIONS',
      title: 'Activity Log',
      subtitle: 'Security audit trail across users, POS registers and finance postings.',
      primaryCtaLabel: 'Add log note',
      createModalTitle: 'Log Audit Event',
      createFields: [
        { key: 'action', label: 'Action', placeholder: 'e.g. Manual Cash Audit', required: true },
        { key: 'module', label: 'Module', type: 'select', options: [{ label: 'Sales', value: 'Sales' }, { label: 'POS', value: 'POS' }, { label: 'Inventory', value: 'Inventory' }, { label: 'Finance', value: 'Finance' }, { label: 'Security', value: 'Security' }] },
        { key: 'details', label: 'Details', type: 'textarea', required: true },
      ],
      onCreateSubmit: (v) => {
        biz.logAudit(v.action, v.module || 'Security', v.details);
        toast.success('Audit event logged');
      },
      editModalTitle: 'Edit Audit Entry',
      editFields: [
        { key: 'action', label: 'Action', required: true },
        { key: 'module', label: 'Module', type: 'select', options: [{ label: 'Sales', value: 'Sales' }, { label: 'POS', value: 'POS' }, { label: 'Inventory', value: 'Inventory' }, { label: 'Finance', value: 'Finance' }, { label: 'Security', value: 'Security' }] },
        { key: 'details', label: 'Details', type: 'textarea', required: true },
      ],
      onEditSubmit: (r, v) => {
        biz.updateAuditLog(r.id, { action: v.action, module: v.module, details: v.details });
        toast.success('Audit log entry updated');
      },
      onDeleteRow: (r) => {
        biz.deleteAuditLog(r.id);
        toast.success('Audit entry deleted');
      },
      deleteConfirmLabel: (r) => r.action,
      searchText: (r) => `${r.actor} ${r.role} ${r.module} ${r.action} ${r.details}`,
      filters: [
        {
          key: 'module',
          label: 'All modules',
          options: Array.from(new Set(auditLogs.map((a) => a.module))).map((m) => ({ label: m, value: m })),
          predicate: (r, v) => r.module === v,
        },
        {
          key: 'role',
          label: 'All roles',
          options: Array.from(new Set(auditLogs.map((a) => a.role))).map((rl) => ({ label: rl, value: rl })),
          predicate: (r, v) => r.role === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Timestamp', value: r.timestamp },
        { label: 'Actor', value: r.actor },
        { label: 'Role', value: r.role },
        { label: 'Module', value: r.module },
        { label: 'Action', value: r.action },
        { label: 'Details', value: r.details },
      ],
      kpis: [
        { title: 'Events Logged', value: auditLogs.length, subtitle: 'audit entries', icon: <Activity className="h-4 w-4" />, tone: 'primary' },
        { title: 'Active Actors', value: new Set(auditLogs.map((a) => a.actor)).size, subtitle: 'team members', icon: <Users className="h-4 w-4" />, tone: 'info' },
        { title: 'Modules Touched', value: new Set(auditLogs.map((a) => a.module)).size, subtitle: 'coverage', icon: <Shield className="h-4 w-4" />, tone: 'success' },
        { title: 'Workspace', value: activeOrg.name.split(' ')[0], subtitle: 'tenant isolation', icon: <Building2 className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: auditLogs,
      rowKey: (r) => r.id,
      columns: [
        { key: 'time', label: 'Timestamp', render: (r) => <span className="font-mono text-xs">{r.timestamp}</span> },
        { key: 'actor', label: 'User', render: (r) => <span className="font-semibold">{r.actor}</span> },
        { key: 'role', label: 'Role', render: (r) => r.role },
        { key: 'mod', label: 'Module', render: (r) => <StatusBadge status="info" label={r.module} /> },
        { key: 'act', label: 'Action', render: (r) => r.action },
        { key: 'det', label: 'Details', render: (r) => r.details },
      ],
    };
  }

  if (subpath === 'branches/all') {
    return {
      kicker: 'OPERATIONS',
      title: 'Branches',
      subtitle: 'Storefronts, regional warehouses and branch managers.',
      primaryCtaLabel: 'Add branch',
      primaryCtaTo: '/business/branches/add',
      onViewRow: (r) => navigate(`/business/branches/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/branches/edit/${r.id}`),
      onDeleteRow: (r) => {
        if (r.isMain) {
          toast.error('Headquarters branch cannot be deleted');
          return;
        }
        app.deleteBranch(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.location} ${r.manager} ${r.phone}`,
      filters: [
        {
          key: 'tier',
          label: 'All tiers',
          options: [
            { label: 'Headquarters', value: 'main' },
            { label: 'Regional Branch', value: 'branch' },
          ],
          predicate: (r, v) => (v === 'main' ? Boolean(r.isMain) : !r.isMain),
        },
        {
          key: 'location',
          label: 'All locations',
          options: Array.from(new Set(s.branches.map((b) => b.location))).map((l) => ({ label: l, value: l })),
          predicate: (r, v) => r.location === v,
        },
      ],
      kpis: [
        { title: 'Branches', value: app.state.branches.length, subtitle: 'operating locations', icon: <Building2 className="h-4 w-4" />, tone: 'primary' },
        { title: 'Warehouses', value: app.state.warehouses.length, subtitle: 'linked depots', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Staff', value: app.state.employees.length, subtitle: 'across branches', icon: <Users className="h-4 w-4" />, tone: 'info' },
        { title: 'Active Sales', value: app.state.sales.length, subtitle: 'invoices', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: app.state.branches,
      rowKey: (r) => r.id,
      onRowClick: (r) => navigate(`/business/branches/detail/${r.id}`),
      columns: [
        { key: 'name', label: 'Branch Name', render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
        { key: 'loc', label: 'Location', render: (r) => r.location },
        { key: 'mgr', label: 'Manager', render: (r) => r.manager },
        { key: 'phone', label: 'Phone', render: (r) => r.phone },
        { key: 'main', label: 'Tier', render: (r) => <StatusBadge status={r.isMain ? 'active' : 'info'} label={r.isMain ? 'Headquarters' : 'Branch'} /> },
      ],
    };
  }

  if (subpath === 'team/members') {
    return {
      kicker: 'OPERATIONS',
      title: 'Team Members',
      subtitle: 'Portal users, assigned roles and branch access controls.',
      primaryCtaLabel: 'Invite member',
      createModalTitle: 'Add Portal Team Member',
      createFields: [
        { key: 'name', label: 'Full Name', required: true },
        { key: 'email', label: 'Email', required: true },
        { key: 'phone', label: 'Phone', placeholder: '+252...' },
        { key: 'role', label: 'Role', type: 'select', options: roleMatrix.map((r) => ({ label: r.name, value: r.name })) },
        { key: 'branch', label: 'Branch', type: 'select', options: [{ label: 'All branches', value: 'All branches' }, ...s.branches.map((b) => ({ label: b.name, value: b.name }))] },
        { key: 'status', label: 'Status', type: 'select', defaultValue: 'active', options: [{ label: 'Active', value: 'active' }, { label: 'Invited', value: 'invited' }, { label: 'Suspended', value: 'suspended' }] },
      ],
      onCreateSubmit: (v) => {
        biz.addQuickUser({
          name: v.name,
          email: v.email,
          phone: v.phone || '',
          role: (v.role as any) || 'Manager',
          branch: v.branch,
          status: (v.status as any) || 'active',
        });
        toast.success('Team member added');
      },
      editModalTitle: 'Edit Team Member',
      onEditSubmit: (r, v) => {
        biz.updateQuickUser(r.id, {
          name: v.name,
          email: v.email,
          phone: v.phone,
          role: v.role as any,
          branch: v.branch,
          status: v.status as any,
        });
        toast.success(`${v.name} updated`);
      },
      onDeleteRow: (r) => {
        biz.deleteQuickUser(r.id);
        toast.success(`${r.name} removed`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.email} ${r.role} ${r.branch}`,
      filters: [
        {
          key: 'role',
          label: 'All roles',
          options: roleMatrix.map((r) => ({ label: r.name, value: r.name })),
          predicate: (r, v) => r.role === v,
        },
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Active', value: 'active' },
            { label: 'Invited', value: 'invited' },
            { label: 'Suspended', value: 'suspended' },
          ],
          predicate: (r, v) => r.status === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Full Name', value: r.name },
        { label: 'Email', value: r.email },
        { label: 'Phone', value: r.phone },
        { label: 'Role', value: r.role },
        { label: 'Branch', value: r.branch },
        { label: 'Status', value: <StatusBadge status={r.status} /> },
      ],
      kpis: [
        { title: 'Users', value: users.length, subtitle: 'portal seats', icon: <Users className="h-4 w-4" />, tone: 'primary' },
        { title: 'Active', value: users.filter((u) => u.status === 'active').length, subtitle: 'verified', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Roles Assigned', value: new Set(users.map((u) => u.role)).size, subtitle: 'profiles', icon: <Shield className="h-4 w-4" />, tone: 'info' },
        { title: 'Pending Invites', value: invitations.filter((i) => i.status === 'pending').length, subtitle: 'awaiting accept', icon: <Mail className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: users,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Name', render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'email', label: 'Email', render: (r) => r.email },
        { key: 'role', label: 'Role', render: (r) => r.role },
        { key: 'branch', label: 'Branch', render: (r) => r.branch },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  if (subpath === 'team/invitations') {
    return {
      kicker: 'OPERATIONS',
      title: 'Team Invitations',
      subtitle: 'Pending staff invites and onboarding links.',
      primaryCtaLabel: 'Send invitation',
      createModalTitle: 'Send Team Invitation',
      createFields: [
        { key: 'email', label: 'Work Email', placeholder: 'staff@ganacsipro.so', required: true },
        { key: 'role', label: 'Assigned Role', type: 'select', options: roleMatrix.map((r) => ({ label: r.name, value: r.name })) },
        { key: 'branch', label: 'Branch', type: 'select', options: [{ label: 'All branches', value: 'All branches' }, ...s.branches.map((b) => ({ label: b.name, value: b.name }))] },
      ],
      onCreateSubmit: (v) => { biz.sendInvitation(v.email, (v.role as any) || 'Cashier', v.branch); toast.success(`Invitation sent to ${v.email}`); },
      editModalTitle: 'Edit Invitation',
      editFields: [
        { key: 'email', label: 'Work Email', required: true },
        { key: 'role', label: 'Assigned Role', type: 'select', options: roleMatrix.map((r) => ({ label: r.name, value: r.name })) },
        { key: 'branch', label: 'Branch', type: 'select', options: [{ label: 'All branches', value: 'All branches' }, ...s.branches.map((b) => ({ label: b.name, value: b.name }))] },
        { key: 'status', label: 'Status', type: 'select', options: [{ label: 'Pending', value: 'pending' }, { label: 'Accepted', value: 'accepted' }, { label: 'Expired', value: 'expired' }] },
      ],
      onEditSubmit: (r, v) => {
        biz.updateInvitation(r.id, {
          email: v.email,
          role: v.role as any,
          branch: v.branch,
          status: v.status as any,
        });
        toast.success(`Invitation for ${v.email} updated`);
      },
      onDeleteRow: (r) => {
        biz.deleteInvitation(r.id);
        toast.success(`Invitation for ${r.email} revoked`);
      },
      deleteConfirmLabel: (r) => r.email,
      searchText: (r) => `${r.email} ${r.role} ${r.branch}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Pending', value: 'pending' },
            { label: 'Accepted', value: 'accepted' },
            { label: 'Expired', value: 'expired' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'role',
          label: 'All roles',
          options: roleMatrix.map((r) => ({ label: r.name, value: r.name })),
          predicate: (r, v) => r.role === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Email', value: r.email },
        { label: 'Assigned Role', value: r.role },
        { label: 'Branch', value: r.branch },
        { label: 'Sent Date', value: bizDate(r.sentAt) },
        { label: 'Status', value: <StatusBadge status={r.status} /> },
      ],
      kpis: [
        { title: 'Invitations', value: invitations.length, subtitle: 'sent', icon: <Mail className="h-4 w-4" />, tone: 'primary' },
        { title: 'Pending', value: invitations.filter((i) => i.status === 'pending').length, subtitle: 'unclaimed', icon: <Clock className="h-4 w-4" />, tone: 'warning' },
        { title: 'Accepted', value: invitations.filter((i) => i.status === 'accepted').length, subtitle: 'joined', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Seat Limit', value: '15 / 25', subtitle: 'Business plan', icon: <Users className="h-4 w-4" />, tone: 'info' },
      ],
      rows: invitations,
      rowKey: (r) => r.id,
      columns: [
        { key: 'email', label: 'Email', render: (r) => <span className="font-semibold">{r.email}</span> },
        { key: 'role', label: 'Role', render: (r) => r.role },
        { key: 'branch', label: 'Branch', render: (r) => r.branch },
        { key: 'sent', label: 'Sent', render: (r) => bizDate(r.sentAt) },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Subscription
  if (subpath.startsWith('subscription/')) {
    const activePlanRec =
      biz.platformPlans.find((p) => p.name.toLowerCase() === s.subscription.plan.toLowerCase()) ||
      biz.platformPlans[0];
    const plans = biz.platformPlans.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.monthlyPrice,
      currency: p.currency,
      branches: `${p.limits.maxBranches} branch${p.limits.maxBranches === 1 ? '' : 'es'}`,
      users: `${p.limits.maxUsers} users`,
      features: p.features.join(', '),
      status: s.subscription.plan.toLowerCase() === p.name.toLowerCase() ? 'active' : 'available',
    }));

    if (subpath === 'subscription/invoices' || subpath === 'subscription/payments') {
      const lastMethod = s.subscription.invoices[0]?.method || 'Not set';
      return {
        kicker: 'SUBSCRIPTION',
        title: subpath === 'subscription/payments' ? 'Billing Payments' : 'Subscription Invoices',
        subtitle: 'Billing statements and Zaad / eDahab / Bank receipts for your GanacsiPro plan.',
        searchText: (r) => `${r.number} ${r.plan} ${r.method}`,
        filters: [
          {
            key: 'plan',
            label: 'All plans',
            options: Array.from(new Set(s.subscription.invoices.map((i) => i.plan))).map((p) => ({ label: p, value: p })),
            predicate: (r, v) => r.plan === v,
          },
          {
            key: 'method',
            label: 'All methods',
            options: Array.from(new Set(s.subscription.invoices.map((i) => i.method))).map((m) => ({ label: m, value: m })),
            predicate: (r, v) => r.method === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Invoice #', value: r.number },
          { label: 'Plan', value: r.plan },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Payment Method', value: r.method },
          { label: 'Amount', value: fm(r.amount) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Current Plan', value: s.subscription.plan, subtitle: s.subscription.renewalDate ? `renews ${bizDate(s.subscription.renewalDate)}` : 'Pending activation', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
          { title: 'Status', value: s.subscription.status.toUpperCase(), subtitle: 'managed by Super Admin', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Billed', value: fm(s.subscription.invoices.reduce((a, b) => a + b.amount, 0)), subtitle: `${s.subscription.invoices.length} invoice(s)`, icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Last Method', value: lastMethod, subtitle: 'payment channel', icon: <Sparkles className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.subscription.invoices,
        rowKey: (r) => r.id,
        columns: [
          { key: 'num', label: 'Invoice #', render: (r) => <span className="font-semibold">{r.number}</span> },
          { key: 'plan', label: 'Plan', render: (r) => r.plan },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'method', label: 'Method', render: (r) => r.method },
          { key: 'amt', label: 'Amount', align: 'right', render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    return {
      kicker: 'SUBSCRIPTION',
      title: subpath === 'subscription/plans' ? 'Subscription Plans' : subpath === 'subscription/usage' ? 'Workspace Usage' : 'Subscription Overview',
      subtitle: 'Live plans, pricing, and branch quotas synchronized from Super Admin.',
      headerExtras: (
        <BizButton variant="outline" onClick={() => navigate('/business/subscription/invoices')}>
          View Invoices
        </BizButton>
      ),
      searchText: (r) => `${r.name} ${r.features}`,
      filters: [
        {
          key: 'status',
          label: 'All plans',
          options: [
            { label: 'Current Plan', value: 'active' },
            { label: 'Available Tiers', value: 'available' },
          ],
          predicate: (r, v) => r.status === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Plan Tier', value: r.name },
        { label: 'Monthly Price', value: `${r.currency} ${r.price}` },
        { label: 'Branch Quota', value: r.branches },
        { label: 'User Seats', value: r.users },
        { label: 'Included Features', value: r.features },
      ],
      kpis: [
        { title: 'Active Plan', value: s.subscription.plan, subtitle: s.subscription.renewalDate ? `renews ${bizDate(s.subscription.renewalDate)}` : 'Pending activation', icon: <CreditCard className="h-4 w-4" />, tone: 'primary' },
        { title: 'Branches Used', value: activePlanRec ? `${s.branches.length} / ${activePlanRec.limits.maxBranches}` : `${s.branches.length}`, subtitle: 'multi-branch sync', icon: <Building2 className="h-4 w-4" />, tone: 'info' },
        { title: 'Team Seats', value: activePlanRec ? `${users.length} / ${activePlanRec.limits.maxUsers}` : `${users.length}`, subtitle: 'portal users', icon: <Users className="h-4 w-4" />, tone: 'success' },
        { title: 'Sales Recorded', value: s.sales.length, subtitle: 'real workspace count', icon: <Sparkles className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: plans,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Plan', render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'price', label: 'Monthly Price', align: 'right', render: (r) => `${r.currency} ${r.price}` },
        { key: 'branches', label: 'Branches', render: (r) => r.branches },
        { key: 'users', label: 'Seats', render: (r) => r.users },
        { key: 'feat', label: 'Includes', render: (r) => r.features },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status === 'active' ? 'active' : 'neutral'} label={r.status === 'active' ? 'Current Plan' : 'Available'} /> },
      ],
      rowActions: (r) => [
        {
          label: r.status === 'active' ? 'Current Plan' : `Select ${r.name}`,
          onClick: () => {
            navigate(`/register?plan=${encodeURIComponent(r.id)}`);
          },
        },
      ],
    };
  }

  return null;
}
