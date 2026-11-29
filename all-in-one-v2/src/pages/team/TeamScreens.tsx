import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Calendar, CheckCircle2, Clock, CreditCard, Edit3, Eye, EyeOff, Lock, Mail, MapPin, Phone,
  Plus, Search, Shield, Trash2, UserCheck, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Avatar, Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader, Pill,
  SectionHeader, Select, Sheet, StickyFooter, TabBar, Tag, TextInput, Toggle,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { formatDate } from '@/src/lib/format';
import { Employee, UserRole } from '@/src/types/store';
import {
  DetailButton, DetailHero, DetailSectionTitle, MetricStrip, SpecListCard,
} from '@/src/components/DetailKit';

export function EmployeesListScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const filtered = scopedState.employees.filter((e) => {
    if (status !== 'all' && e.status !== status) return false;
    const q = query.trim().toLowerCase();
    return !q || e.name.toLowerCase().includes(q) || e.jobTitle.toLowerCase().includes(q);
  });

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Employees"
          subtitle={`${scopedState.employees.length} staff members`}
          backTo="/mobile/app/more"
          right={
            <button type="button" onClick={() => navigate('/mobile/app/employees/add')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">
              + Add
            </button>
          }
        />

        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search staff name or title" />
        <Chips
          value={status}
          onChange={setStatus}
          items={[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'onleave', label: 'On Leave' },
            { id: 'inactive', label: 'Inactive' },
          ]}
        />

        {filtered.length === 0 ? (
          <EmptyState icon={<Users className="w-5 h-5" />} title="No employees found" description="Add staff members to manage shifts, attendance, and payroll." actionLabel="Add Employee" onAction={() => navigate('/mobile/app/employees/add')} />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((emp) => (
              <Card key={emp.id} onClick={() => navigate(`/mobile/app/employees/detail/${emp.id}`)} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={emp.name} />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-foreground truncate">{emp.name}</div>
                    <div className="text-[11.5px] text-muted-foreground truncate">{emp.jobTitle} · {emp.employmentType}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="tnum text-[13px] font-bold text-foreground">{money(emp.salary)}/mo</div>
                  <Pill status={emp.status} />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function EmployeeFormScreen() {
  const { id } = useParams();
  const { state, accountsList, upsertEmployee, createLocalUserAccount, updateLocalUserAccount } = useAppStore();
  const navigate = useNavigate();

  const existing = id ? state.employees.find((e) => e.id === id) : undefined;
  const [name, setName] = useState(existing?.name || '');
  const [jobTitle, setJobTitle] = useState(existing?.jobTitle || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [branchId, setBranchId] = useState(resolveTargetBranchId(state, existing?.branchId));
  const [salary, setSalary] = useState(String(existing?.salary ?? 450));
  const [allowances, setAllowances] = useState(String(existing?.allowances ?? 50));
  const [role, setRole] = useState<UserRole>(existing?.role || 'cashier');
  const [employmentType, setEmploymentType] = useState<Employee['employmentType']>(existing?.employmentType || 'Full time');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTitle = jobTitle.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (!cleanName || !cleanTitle) {
      toast.error('Name and job title are required');
      return;
    }

    if (cleanPassword) {
      if (cleanPassword.length < 4) {
        toast.error('Employee password must be at least 4 characters');
        return;
      }
      if (!cleanEmail && !cleanPhone) {
        toast.error('Email or phone number is required to set an employee password');
        return;
      }
    }

    const matchAccount = accountsList.find((a) => {
      const targetEmail = (existing?.email || cleanEmail).trim().toLowerCase();
      const targetPhone = (existing?.phone || cleanPhone).trim().toLowerCase();
      return (
        (targetEmail && a.email.toLowerCase() === targetEmail) ||
        (targetPhone && a.phone && a.phone.toLowerCase() === targetPhone)
      );
    });

    if (cleanPassword) {
      const accRes = matchAccount
        ? updateLocalUserAccount(matchAccount.id, {
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: cleanPassword,
            role,
            branchId,
            status: existing?.status === 'inactive' ? 'inactive' : 'active',
          })
        : createLocalUserAccount({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: cleanPassword,
            role,
            branchId,
            status: 'active',
          });
      if (!accRes.ok) {
        toast.error(accRes.error || 'Could not save employee login credentials');
        return;
      }
    } else if (matchAccount && (cleanEmail || cleanPhone)) {
      updateLocalUserAccount(matchAccount.id, {
        name: cleanName,
        email: cleanEmail || matchAccount.email,
        phone: cleanPhone || matchAccount.phone,
        role,
        branchId,
      });
    }

    upsertEmployee({
      id: existing?.id,
      name: cleanName,
      jobTitle: cleanTitle,
      branchId,
      phone: cleanPhone,
      email: cleanEmail,
      address: existing?.address || state.business.city || '',
      startDate: existing?.startDate || new Date().toISOString().slice(0, 10),
      salary: Number(salary) || 0,
      allowances: Number(allowances) || 0,
      employmentType,
      status: existing?.status || 'active',
      emergencyContact: existing?.emergencyContact || '',
      role,
    });
    toast.success(
      existing
        ? cleanPassword
          ? 'Employee & login password updated'
          : 'Employee updated'
        : cleanPassword
          ? 'Employee added with login password'
          : 'Employee added'
    );
    navigate('/mobile/app/employees');
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={submit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title={existing ? 'Edit Employee' : 'Add Employee'} subtitle="Staff profile & compensation" backTo="/mobile/app/employees" />
        <Card className="space-y-3">
          <Field label="Full Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sahra Jama" /></Field>
          <Field label="Job Title" required><TextInput value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Cashier" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252 63..." /></Field>
            <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@..." /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Branch">
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {state.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </Field>
            <Field label="Role">
              <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                {(['owner', 'admin', 'manager', 'cashier', 'accountant', 'inventory', 'sales'] as UserRole[]).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Monthly Salary ($)"><TextInput type="number" min="0" value={salary} onChange={(e) => setSalary(e.target.value)} /></Field>
            <Field label="Allowances ($)"><TextInput type="number" min="0" value={allowances} onChange={(e) => setAllowances(e.target.value)} /></Field>
          </div>
          <Field label="Employment Type">
            <Select value={employmentType} onChange={(e) => setEmploymentType(e.target.value as Employee['employmentType'])}>
              <option value="Full time">Full time</option>
              <option value="Part time">Part time</option>
              <option value="Contract">Contract</option>
              <option value="Casual">Casual</option>
            </Select>
          </Field>
          <Field
            label={existing ? 'Employee Password (optional)' : 'Employee Password'}
            hint={existing ? 'Leave blank to keep existing login password' : 'Minimum 4 characters for Mobile & Business Portal sign-in'}
          >
            <TextInput
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              placeholder={existing ? 'Enter new password' : 'Set employee password'}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle employee password visibility"
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
          </Field>
        </Card>
        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Employee</button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function EmployeeDetailScreen() {
  const { id } = useParams();
  const { state, money, deleteEmployee } = useAppStore();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const emp = state.employees.find((e) => e.id === id);
  if (!emp) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<Users className="w-5 h-5" />} title="Employee not found" description="Return to staff list." actionLabel="Back" onAction={() => navigate('/mobile/app/employees')} /></div>
      </AppShell>
    );
  }
  const branch = state.branches.find((b) => b.id === emp.branchId);
  const att = state.attendance.filter((a) => a.employeeId === emp.id);

  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader
          title={emp.name}
          subtitle={emp.jobTitle}
          backTo="/mobile/app/employees"
          right={
            <button
              type="button"
              onClick={() => navigate(`/mobile/app/employees/edit/${emp.id}`)}
              aria-label="Edit employee"
              className="w-11 h-11 rounded-full border border-border bg-card flex items-center justify-center press"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          }
        />

        <Card className="p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={emp.name} size="lg" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="font-heading text-[16px] font-extrabold truncate">{emp.name}</div>
                  <Pill status={emp.status} />
                </div>
                <div className="text-[12px] text-muted-foreground truncate mt-0.5">
                  {emp.jobTitle} · {branch?.name || 'Main Branch'}
                </div>
              </div>
            </div>
            {emp.phone && (
              <a
                href={`tel:${emp.phone}`}
                aria-label={`Call ${emp.name}`}
                className="w-11 h-11 rounded-full bg-success/10 text-success flex items-center justify-center shrink-0 press"
              >
                <Phone className="w-4 h-4" />
              </a>
            )}
          </div>
        </Card>

        <MetricStrip
          items={[
            { label: 'Base Salary', value: money(emp.salary) },
            { label: 'Allowances', value: money(emp.allowances) },
            { label: 'Total Monthly', value: money(emp.salary + emp.allowances), tone: 'primary' },
            { label: 'Attendance', value: `${att.length} logs` },
          ]}
        />

        <SpecListCard
          title="Staff Dossier"
          rows={[
            { label: 'Job Title', value: emp.jobTitle },
            { label: 'System Role', value: <span className="capitalize">{emp.role}</span> },
            { label: 'Employment Type', value: emp.employmentType },
            { label: 'Assigned Branch', value: branch?.name || 'Main Branch' },
            { label: 'Start Date', value: formatDate(emp.startDate) },
            { label: 'Phone', value: emp.phone || '—' },
            { label: 'Email', value: emp.email || '—' },
            { label: 'Address', value: emp.address || '—' },
            { label: 'Emergency Contact', value: emp.emergencyContact || '—' },
          ]}
        />

        <DetailSectionTitle title="Attendance History" meta={`${att.length} ${att.length === 1 ? 'log' : 'logs'}`} />
        {att.length === 0 ? (
          <EmptyState icon={<Calendar className="w-5 h-5" />} title="No attendance logs" description="Attendance entries for this employee appear here." />
        ) : (
          <Card className="p-0 overflow-hidden divide-y divide-border/70">
            {att.map((a) => (
              <div key={a.id} className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-foreground">{formatDate(a.date)}</div>
                  <div className="text-[11px] text-muted-foreground tnum">
                    In {a.checkIn} · Out {a.checkOut}
                  </div>
                </div>
                <Pill status={a.status} />
              </div>
            ))}
          </Card>
        )}

        <DetailButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Employee"
          variant="danger"
          fullWidth
          onClick={() => setConfirmOpen(true)}
        />

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete employee?"
          description={`Remove ${emp.name} (${emp.jobTitle}) from team roster?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteEmployee(emp.id);
            toast.success('Employee deleted');
            navigate('/mobile/app/employees');
          }}
        />
      </div>
    </AppShell>
  );
}

export function AttendanceScreen() {
  const { state, markAttendance } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Attendance"
          subtitle={`Today's roster · ${formatDate(today)}`}
          backTo="/mobile/app/more"
          right={
            <button type="button" onClick={() => navigate('/mobile/app/attendance/check-in')} className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">
              Check-In
            </button>
          }
        />

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate('/mobile/app/attendance/check-in')} className="flex-1 py-2.5 rounded-xl bg-primary/10 text-primary text-[12.5px] font-bold press">My Clock-In</button>
          <button type="button" onClick={() => navigate('/mobile/app/attendance/history')} className="flex-1 py-2.5 rounded-xl border border-border bg-card text-[12.5px] font-bold press">History Log</button>
        </div>

        <div className="space-y-2.5">
          {scopedState.employees.length === 0 ? (
            <EmptyState icon={<Users className="w-5 h-5" />} title="No staff added yet" description="Add employees first to track daily attendance." actionLabel="Add Employee" onAction={() => navigate('/mobile/app/employees/add')} />
          ) : scopedState.employees.map((emp) => {
            const rec = scopedState.attendance.find((a) => a.employeeId === emp.id && a.date === today);
            const cur = rec?.status || 'absent';
            return (
              <Card key={emp.id} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={emp.name} size="sm" />
                    <div>
                      <div className="text-[13.5px] font-bold">{emp.name}</div>
                      <div className="text-[11px] text-muted-foreground">{emp.jobTitle} · {rec ? `In ${rec.checkIn}` : 'Not clocked in'}</div>
                    </div>
                  </div>
                  <Pill status={cur} />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['present', 'late', 'absent'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        markAttendance(emp.id, st);
                        toast.success(`${emp.name} marked ${st}`);
                      }}
                      className={`py-1.5 rounded-lg text-[11.5px] font-bold capitalize border press ${
                        cur === st ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/60 text-muted-foreground border-transparent'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function CheckInScreen() {
  const { state, checkInOutSelf } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const today = new Date().toISOString().slice(0, 10);
  const selfEmp =
    scopedState.employees.find((e) => e.email && e.email === state.session.email) ||
    scopedState.employees.find((e) => e.name === state.session.name) ||
    scopedState.employees[0] ||
    state.employees[0];
  const selfId = selfEmp?.id || 'owner-self';
  const targetBranchId = resolveTargetBranchId(state);
  const activeBranch = state.branches.find((b) => b.id === targetBranchId) || state.branches[0];
  const locationLabel = isAllBranches
    ? `All branches · ${state.business.city || activeBranch?.location || ''}`
    : [activeBranch?.name || 'Main Branch', activeBranch?.location || state.business.city].filter(Boolean).join(' · ');
  const mine = scopedState.attendance.find((a) => a.employeeId === selfId && a.date === today);
  const checkedIn = Boolean(mine && mine.checkOut === '—');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Self Check-In" subtitle="Shift attendance clock" backTo="/mobile/app/attendance" />
        <Card className="bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] border-0 text-center py-8 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-current/10 px-3 py-1 text-[11px] font-semibold">
            <MapPin className="w-3.5 h-3.5" /> {locationLabel}
          </div>
          <div className="tnum font-heading text-[34px] font-extrabold">
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className="text-[12.5px] opacity-80">
            {mine ? `Checked in at ${mine.checkIn}${mine.checkOut !== '—' ? ` · Out ${mine.checkOut}` : ''}` : 'Not checked in today'}
          </div>
          <button
            type="button"
            onClick={() => {
              checkInOutSelf();
              toast.success(checkedIn ? 'Checked out successfully' : 'Checked in successfully');
            }}
            className="mx-auto px-8 py-3.5 rounded-2xl bg-white text-[var(--brand-accent-fg)] font-heading text-[14px] font-extrabold shadow-float press"
          >
            {checkedIn ? 'Check Out Now' : 'Check In Now'}
          </button>
        </Card>
      </div>
    </AppShell>
  );
}

export function AttendanceHistoryScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Attendance History" subtitle={`${scopedState.attendance.length} logs`} backTo="/mobile/app/attendance" />
        <div className="space-y-2">
          {scopedState.attendance.length === 0 ? (
            <EmptyState icon={<Calendar className="w-5 h-5" />} title="No attendance logs yet" description="Daily check-ins and status changes appear here." />
          ) : scopedState.attendance.map((a) => {
            const emp = state.employees.find((e) => e.id === a.employeeId);
            return (
              <Card key={a.id} className="flex items-center justify-between">
                <div>
                  <div className="text-[13px] font-bold">{emp?.name || (a.employeeId === 'owner-self' ? state.session.name : a.employeeId)}</div>
                  <div className="text-[11px] text-muted-foreground">{formatDate(a.date)} · In {a.checkIn} / Out {a.checkOut}</div>
                </div>
                <Pill status={a.status} />
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function ShiftsScreen() {
  const { state, addShift, upsertShift, deleteShift } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('Evening Shift');
  const [employeeId, setEmployeeId] = useState(scopedState.employees[0]?.id || '');
  const [day, setDay] = useState('Sat – Thu');
  const [start, setStart] = useState('14:00');
  const [end, setEnd] = useState('22:00');

  const openAdd = () => {
    setEditId(undefined);
    setName('Evening Shift');
    setEmployeeId(scopedState.employees[0]?.id || '');
    setDay('Sat – Thu');
    setStart('14:00');
    setEnd('22:00');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Staff Shifts"
          subtitle="Weekly roster schedule"
          backTo="/mobile/app/more"
          right={<button type="button" onClick={openAdd} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Shift</button>}
        />
        <div className="space-y-2.5">
          {scopedState.shifts.length === 0 ? (
            <EmptyState icon={<Clock className="w-5 h-5" />} title="No shifts scheduled" description="Assign weekly shifts to your team members." actionLabel="Assign Shift" onAction={openAdd} />
          ) : scopedState.shifts.map((sh) => {
            const emp = state.employees.find((e) => e.id === sh.employeeId);
            return (
              <Card
                key={sh.id}
                onClick={() => {
                  setEditId(sh.id);
                  setName(sh.name);
                  setEmployeeId(sh.employeeId);
                  setDay(sh.day);
                  setStart(sh.start);
                  setEnd(sh.end);
                  setOpen(true);
                }}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <IconBubble icon={<Clock className="w-4 h-4" />} tone="primary" />
                  <div>
                    <div className="text-[13.5px] font-bold">{sh.name} · {emp?.name || 'Staff'}</div>
                    <div className="text-[11.5px] text-muted-foreground">{sh.day} · {sh.start} – {sh.end}</div>
                  </div>
                </div>
                <Tag tone="info">{sh.start}</Tag>
              </Card>
            );
          })}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title={editId ? 'Edit Shift' : 'Assign Shift'}>
          <div className="space-y-3">
            <Field label="Shift Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="Employee">
              <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                {scopedState.employees.length === 0 && <option value="">No employees yet</option>}
                {scopedState.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
            <Field label="Days"><TextInput value={day} onChange={(e) => setDay(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Start"><TextInput value={start} onChange={(e) => setStart(e.target.value)} /></Field>
              <Field label="End"><TextInput value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
            </div>
            <button
              type="button"
              onClick={() => {
                const targetEmpId = employeeId || scopedState.employees[0]?.id || state.employees[0]?.id;
                if (!targetEmpId) {
                  toast.error('Add an employee first before assigning a shift');
                  return;
                }
                const empBranchId = resolveTargetBranchId(
                  state,
                  state.employees.find((e) => e.id === targetEmpId)?.branchId
                );
                if (editId) {
                  upsertShift({ id: editId, name, employeeId: targetEmpId, day, start, end, branchId: empBranchId });
                  toast.success('Shift updated');
                } else {
                  addShift({ name, employeeId: targetEmpId, day, start, end, branchId: empBranchId });
                  toast.success('Shift added');
                }
                setOpen(false);
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              {editId ? 'Update Shift' : 'Save Shift'}
            </button>
            {editId && (
              <button
                type="button"
                onClick={() => {
                  deleteShift(editId);
                  setOpen(false);
                  toast.success('Shift deleted');
                }}
                className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Shift
              </button>
            )}
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

const ALL_PERMS = [
  { id: 'sales.create', label: 'Create Sales' },
  { id: 'pos.use', label: 'Use POS Register' },
  { id: 'products.edit', label: 'Edit Products' },
  { id: 'inventory.adjust', label: 'Adjust Stock' },
  { id: 'finance.view', label: 'View Accounting' },
  { id: 'reports.view', label: 'View Reports' },
  { id: 'payroll.view', label: 'Manage Payroll' },
];

export function RolesScreen() {
  const { state, updateRolePermissions } = useAppStore();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<UserRole>('cashier');
  const perms = state.rolePermissions[selectedRole] || [];
  const isFull = perms.includes('*');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Roles & Permissions"
          subtitle="7 access levels"
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/users')}
              className="px-3 py-1.5 rounded-full bg-primary/10 text-primary text-[11.5px] font-bold press"
            >
              Portal Users
            </button>
          }
        />
        <Chips
          value={selectedRole}
          onChange={(r) => setSelectedRole(r as UserRole)}
          items={(['owner', 'admin', 'manager', 'cashier', 'accountant', 'inventory', 'sales'] as UserRole[]).map((r) => ({
            id: r,
            label: r.charAt(0).toUpperCase() + r.slice(1),
          }))}
        />

        <Card className="space-y-2">
          <div className="flex items-center gap-2 pb-1">
            <IconBubble icon={<Shield className="w-4 h-4" />} tone="primary" size="sm" />
            <div>
              <div className="text-[14px] font-bold capitalize">{selectedRole} Role</div>
              <div className="text-[11px] text-muted-foreground">{isFull ? 'Full unrestricted workspace access' : `${perms.length} permissions enabled`}</div>
            </div>
          </div>
          <div className="divide-y divide-border/70">
            {ALL_PERMS.map((p) => {
              const checked = isFull || perms.includes(p.id);
              return (
                <Toggle
                  key={p.id}
                  title={p.label}
                  checked={checked}
                  onCheckedChange={(on) => {
                    if (isFull) return toast.info('Owner & Admin always retain full access');
                    const next = on ? [...perms, p.id] : perms.filter((x) => x !== p.id);
                    updateRolePermissions(selectedRole, next);
                    toast.success('Permission updated');
                  }}
                />
              );
            })}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export function PayrollScreen() {
  const { state, money, createPayrollRun } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const activeEmps = scopedState.employees.filter((e) => e.status === 'active');
  const monthlyEstimate = activeEmps.reduce((s, e) => s + e.salary + e.allowances, 0);
  const periodLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Payroll" subtitle="Monthly salaries, advances & commissions" backTo="/mobile/app/more" />
        <Card className="bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] border-0 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Monthly Payroll Commitment</div>
          <div className="tnum font-heading text-[26px] font-extrabold">{money(monthlyEstimate)}</div>
          <div className="text-[12px] opacity-80">{activeEmps.length} active employees</div>
          <button
            type="button"
            onClick={() => {
              if (activeEmps.length === 0) {
                toast.error('Add active employees before running payroll');
                return;
              }
              const run = createPayrollRun(periodLabel);
              toast.success(`Payroll run for ${run.period} completed`);
              navigate(`/mobile/app/payroll/detail/${run.id}`);
            }}
            className="mt-2 w-full py-2.5 rounded-xl bg-white text-[var(--brand-accent-fg)] text-[12.5px] font-extrabold press"
          >
            Run {periodLabel} Payroll
          </button>
        </Card>

        <div className="grid grid-cols-3 gap-2">
          <Card onClick={() => navigate('/mobile/app/payroll/runs')} className="p-3 text-center space-y-1">
            <IconBubble icon={<CreditCard className="w-4 h-4" />} tone="primary" size="sm" />
            <div className="text-[11.5px] font-bold">Pay Runs</div>
          </Card>
          <Card onClick={() => navigate('/mobile/app/payroll/advances')} className="p-3 text-center space-y-1">
            <IconBubble icon={<UserCheck className="w-4 h-4" />} tone="warning" size="sm" />
            <div className="text-[11.5px] font-bold">Advances</div>
          </Card>
          <Card onClick={() => navigate('/mobile/app/payroll/commissions')} className="p-3 text-center space-y-1">
            <IconBubble icon={<CheckCircle2 className="w-4 h-4" />} tone="success" size="sm" />
            <div className="text-[11.5px] font-bold">Commissions</div>
          </Card>
        </div>

        <SectionHeader title="Recent Payroll Runs" actionLabel="All" onAction={() => navigate('/mobile/app/payroll/runs')} />
        <div className="space-y-2">
          {scopedState.payrollRuns.length === 0 ? (
            <EmptyState icon={<CreditCard className="w-5 h-5" />} title="No payroll runs yet" description="Run monthly payroll once your team members are added." />
          ) : scopedState.payrollRuns.map((pr) => (
            <Card key={pr.id} onClick={() => navigate(`/mobile/app/payroll/detail/${pr.id}`)} className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-bold">{pr.period}</div>
                <div className="text-[11px] text-muted-foreground">{pr.employees} staff · {formatDate(pr.date)}</div>
              </div>
              <div className="text-right">
                <div className="tnum text-[13.5px] font-extrabold">{money(pr.net)}</div>
                <Pill status={pr.status} />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function PayrollRunsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Payroll Runs" subtitle={`${scopedState.payrollRuns.length} completed cycles`} backTo="/mobile/app/payroll" />
        <div className="space-y-2.5">
          {scopedState.payrollRuns.length === 0 ? (
            <EmptyState icon={<CreditCard className="w-5 h-5" />} title="No payroll runs" description="Completed salary disbursement cycles appear here." />
          ) : scopedState.payrollRuns.map((pr) => (
            <Card key={pr.id} onClick={() => navigate(`/mobile/app/payroll/detail/${pr.id}`)} className="flex items-center justify-between">
              <div><div className="text-[13.5px] font-bold">{pr.period}</div><div className="text-[11px] text-muted-foreground">{pr.employees} employees · {formatDate(pr.date)}</div></div>
              <div className="text-right"><div className="tnum text-[14px] font-extrabold">{money(pr.net)}</div><Pill status={pr.status} /></div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function PayrollDetailScreen() {
  const { id } = useParams();
  const { state, money, deletePayrollRun } = useAppStore();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const run = state.payrollRuns.find((p) => p.id === id);
  if (!run) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<CreditCard className="w-5 h-5" />} title="Payroll run not found" description="Back to payroll." actionLabel="Back" onAction={() => navigate('/mobile/app/payroll')} /></div>
      </AppShell>
    );
  }
  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader title={run.period} subtitle={`${run.employees} staff paid`} backTo="/mobile/app/payroll" badge={<Pill status={run.status} />} />

        <DetailHero
          tone="brand"
          kicker="Total Net Disbursed"
          value={money(run.net)}
          subLabel="Staff Paid"
          subValue={run.employees}
          meta={
            <>
              <span>Gross {money(run.gross)}</span>
              <span>·</span>
              <span>Deductions -{money(run.deductions)}</span>
              <span>·</span>
              <span>{formatDate(run.date)}</span>
            </>
          }
        />

        <DetailSectionTitle title="Employee Payslips" meta={`${run.lines.length} staff`} />
        <Card className="p-0 overflow-hidden divide-y divide-border/70">
          {run.lines.map((l) => (
            <div key={l.employeeId} className="min-h-[54px] px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-foreground truncate">{l.employeeName}</div>
                <div className="text-[11px] text-muted-foreground tnum">
                  Base {money(l.basic)} + Allow {money(l.allowances)}
                  {l.advances > 0 ? ` - Adv ${money(l.advances)}` : ''}
                  {l.commission > 0 ? ` + Comm ${money(l.commission)}` : ''}
                </div>
              </div>
              <div className="tnum text-[14px] font-extrabold text-success shrink-0">{money(l.net)}</div>
            </div>
          ))}
        </Card>

        <DetailButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Payroll Run"
          variant="danger"
          fullWidth
          onClick={() => setConfirmOpen(true)}
        />
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete payroll run?"
          description={`Remove the ${run.period} payroll batch (${money(run.net)})?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deletePayrollRun(run.id);
            toast.success('Payroll run deleted');
            navigate('/mobile/app/payroll');
          }}
        />
      </div>
    </AppShell>
  );
}

export function AdvancesScreen() {
  const { state, money, addAdvance, upsertAdvance, deleteAdvance } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [empId, setEmpId] = useState(scopedState.employees[0]?.id || '');
  const [amount, setAmount] = useState('50');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<'paid' | 'pending'>('paid');

  const openAdd = () => {
    setEditId(undefined);
    setEmpId(scopedState.employees[0]?.id || '');
    setAmount('50');
    setReason('');
    setStatus('paid');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Salary Advances" subtitle="Staff cash advances" backTo="/mobile/app/payroll" right={<button type="button" onClick={openAdd} className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Advance</button>} />
        <div className="space-y-2.5">
          {scopedState.advances.length === 0 ? (
            <EmptyState icon={<UserCheck className="w-5 h-5" />} title="No salary advances" description="Record cash advances paid to employees." actionLabel="+ Advance" onAction={openAdd} />
          ) : scopedState.advances.map((adv) => {
            const emp = state.employees.find((e) => e.id === adv.employeeId);
            return (
              <Card
                key={adv.id}
                onClick={() => {
                  setEditId(adv.id);
                  setEmpId(adv.employeeId);
                  setAmount(String(adv.amount));
                  setReason(adv.reason);
                  setStatus(adv.status);
                  setOpen(true);
                }}
                className="flex items-center justify-between"
              >
                <div><div className="text-[13.5px] font-bold">{emp?.name || adv.employeeId}</div><div className="text-[11px] text-muted-foreground">{adv.reason} · {formatDate(adv.date)}</div></div>
                <div className="text-right"><div className="tnum text-[13.5px] font-extrabold">{money(adv.amount)}</div><Pill status={adv.status} /></div>
              </Card>
            );
          })}
        </div>
        <Sheet open={open} onOpenChange={setOpen} title={editId ? 'Edit Advance' : 'Record Advance'}>
          <div className="space-y-3">
            <Field label="Employee">
              <Select value={empId} onChange={(e) => setEmpId(e.target.value)}>
                {scopedState.employees.length === 0 && <option value="">No employees yet</option>}
                {scopedState.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Amount ($)"><TextInput type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
              <Field label="Status">
                <Select value={status} onChange={(e) => setStatus(e.target.value as 'paid' | 'pending')}>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                </Select>
              </Field>
            </div>
            <Field label="Reason"><TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Personal emergency / travel" /></Field>
            <button
              type="button"
              onClick={() => {
                const targetEmp = empId || scopedState.employees[0]?.id || state.employees[0]?.id;
                if (!targetEmp) {
                  toast.error('Add an employee first');
                  return;
                }
                const payload = { employeeId: targetEmp, amount: Number(amount) || 50, date: new Date().toISOString().slice(0, 10), reason: reason || 'Salary advance', status };
                if (editId) {
                  upsertAdvance({ id: editId, ...payload });
                  toast.success('Advance updated');
                } else {
                  addAdvance(payload);
                  toast.success('Advance recorded');
                }
                setOpen(false);
                setReason('');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              {editId ? 'Update Advance' : 'Save Advance'}
            </button>
            {editId && (
              <button
                type="button"
                onClick={() => {
                  deleteAdvance(editId);
                  setOpen(false);
                  toast.success('Advance deleted');
                }}
                className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Advance
              </button>
            )}
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function CommissionsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Sales Commissions" subtitle="Staff performance bonuses" backTo="/mobile/app/payroll" />
        <div className="space-y-2.5">
          {scopedState.commissions.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="w-5 h-5" />} title="No commissions yet" description="Sales commissions earned by staff appear here." />
          ) : scopedState.commissions.map((c) => {
            const emp = state.employees.find((e) => e.id === c.employeeId);
            return (
              <Card key={c.id} className="flex items-center justify-between">
                <div><div className="text-[13.5px] font-bold">{emp?.name || c.employeeId}</div><div className="text-[11px] text-muted-foreground">{c.period}</div></div>
                <div className="text-right"><div className="tnum text-[14px] font-extrabold text-success">{money(c.amount)}</div><Pill status={c.status} /></div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
