import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle2, Clock, Eye, EyeOff, Pencil, Send, Shield, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { bizDate } from '@/src/Business/lib/format';
import { PERMISSION_CATALOG } from '@/src/Business/lib/nav';
import { RecordFormPage } from '@/src/Business/components/portal/RecordFormPage';
import { BizButton, BizInput, BizSelect, EmptyState, PageHeader, StatusBadge } from '@/src/Business/components/ui/Primitives';
import {
  DetailHeader, DetailMetricsBar, DetailSection, DetailSplit, SpecList,
} from '@/src/Business/components/ui/DetailLayout';
import { UserRole } from '@/src/types/store';

export function EmployeeFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app } = useBusiness();
  const existing = id ? app.state.employees.find((e) => e.id === id) : undefined;
  const isEdit = Boolean(existing);

  const [name, setName] = useState(existing?.name || '');
  const [jobTitle, setJobTitle] = useState(existing?.jobTitle || 'Sales Associate');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [salary, setSalary] = useState(existing ? String(existing.salary) : '400');
  const [allowances, setAllowances] = useState(existing ? String(existing.allowances) : '50');
  const [branchId, setBranchId] = useState(resolveTargetBranchId(app.state, existing?.branchId));
  const [role, setRole] = useState<UserRole>(existing?.role || 'sales');
  const [status, setStatus] = useState<'active' | 'onleave' | 'inactive'>(existing?.status || 'active');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setJobTitle(existing.jobTitle);
      setPhone(existing.phone);
      setEmail(existing.email);
      setSalary(String(existing.salary));
      setAllowances(String(existing.allowances));
      setBranchId(existing.branchId);
      setRole(existing.role || 'sales');
      setStatus(existing.status);
    }
  }, [existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTitle = jobTitle.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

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

    const matchAccount = app.accountsList.find((a) => {
      const targetEmail = (existing?.email || cleanEmail).trim().toLowerCase();
      const targetPhone = (existing?.phone || cleanPhone).trim().toLowerCase();
      return (
        (targetEmail && a.email.toLowerCase() === targetEmail) ||
        (targetPhone && a.phone && a.phone.toLowerCase() === targetPhone)
      );
    });

    if (cleanPassword) {
      const accRes = matchAccount
        ? app.updateLocalUserAccount(matchAccount.id, {
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: cleanPassword,
            role,
            branchId,
            status: status === 'inactive' ? 'inactive' : 'active',
          })
        : app.createLocalUserAccount({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: cleanPassword,
            role,
            branchId,
            status: status === 'inactive' ? 'inactive' : 'active',
          });
      if (!accRes.ok) {
        toast.error(accRes.error || 'Could not save employee login credentials');
        return;
      }
    } else if (matchAccount && (cleanEmail || cleanPhone)) {
      app.updateLocalUserAccount(matchAccount.id, {
        name: cleanName,
        email: cleanEmail || matchAccount.email,
        phone: cleanPhone || matchAccount.phone,
        role,
        branchId,
        status: status === 'inactive' ? 'inactive' : 'active',
      });
    }

    app.upsertEmployee({
      id: existing?.id,
      name: cleanName,
      jobTitle: cleanTitle,
      branchId,
      phone: cleanPhone,
      email: cleanEmail,
      address: existing?.address || '',
      startDate: existing?.startDate || new Date().toISOString().slice(0, 10),
      salary: Number(salary) || 0,
      allowances: Number(allowances) || 0,
      employmentType: existing?.employmentType || 'Full time',
      status,
      emergencyContact: existing?.emergencyContact || '',
      role,
    });
    toast.success(
      isEdit
        ? cleanPassword
          ? `${cleanName} & login password updated`
          : `${cleanName} updated`
        : cleanPassword
          ? `${cleanName} added with login password`
          : `${cleanName} added to team`
    );
    navigate('/business/employees/all');
  };

  return (
    <RecordFormPage
      kicker="EMPLOYEES"
      title={isEdit ? `Edit Employee · ${existing?.name}` : 'Add Employee'}
      subtitle="Onboard or update a staff member with branch assignment, salary structure, and login password."
      backTo="/business/employees/all"
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Update Employee' : 'Save Employee'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BizInput label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <BizInput label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required />
        <BizInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <BizInput label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <BizInput label="Monthly Salary ($)" type="number" value={salary} onChange={(e) => setSalary(e.target.value)} required />
        <BizInput label="Monthly Allowances ($)" type="number" value={allowances} onChange={(e) => setAllowances(e.target.value)} />
        <BizSelect label="Assigned Branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          {app.state.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </BizSelect>
        <BizSelect label="Role" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
          {(['owner', 'admin', 'manager', 'cashier', 'accountant', 'inventory', 'sales'] as UserRole[]).map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </BizSelect>
        <BizSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'onleave' | 'inactive')}>
          <option value="active">Active</option>
          <option value="onleave">On Leave</option>
          <option value="inactive">Inactive</option>
        </BizSelect>
        <div className="space-y-1.5">
          <label className="gp-label">
            {isEdit ? 'Employee Password (optional)' : 'Employee Password'}
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isEdit ? 'Leave blank to keep current password' : 'Set login password (min 4 chars)'}
              className="h-9 w-full rounded-lg border border-input bg-background px-3 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label="Toggle employee password visibility"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            {isEdit ? 'Leave blank to keep existing login password.' : 'Used when employee signs in to Mobile or Business Portal.'}
          </p>
        </div>
      </div>
    </RecordFormPage>
  );
}

export function EmployeeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, fm } = useBusiness();
  const { scopedState } = scopeStateToBranch(app.state);
  const emp = (id ? app.state.employees.find((e) => e.id === id) : undefined) || scopedState.employees[0] || app.state.employees[0];
  if (!emp) return <EmptyState title="Employee not found" description="Select an employee from the directory." />;

  const branch = app.state.branches.find((b) => b.id === emp.branchId);
  const attendance = app.state.attendance.filter((a) => a.employeeId === emp.id);
  const advances = app.state.advances.filter((a) => a.employeeId === emp.id);
  const commissions = app.state.commissions.filter((c) => c.employeeId === emp.id);
  const totalComp = emp.salary + emp.allowances;
  const pendingAdvances = advances.filter((a) => a.status === 'pending').reduce((sum, a) => sum + a.amount, 0);
  const totalCommissions = commissions.reduce((sum, c) => sum + c.amount, 0);
  const initialsText = emp.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="space-y-6">
      <DetailHeader
        kicker="TEAM DOSSIER"
        title={emp.name}
        status={emp.status}
        onBack={() => navigate('/business/employees/all')}
        leading={
          <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
            {initialsText || 'ST'}
          </div>
        }
        subtitle={
          <>
            <span className="font-semibold text-foreground">{emp.jobTitle}</span>
            <span>·</span>
            <span>{emp.employmentType}</span>
            <span>·</span>
            <span>{branch?.name || 'Main Branch'}</span>
            {emp.phone && (
              <>
                <span>·</span>
                <span>{emp.phone}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <BizButton variant="outline" onClick={() => navigate(`/business/employees/edit/${emp.id}`)}>
              <Pencil className="h-4 w-4" /> Edit Staff
            </BizButton>
            <BizButton
              variant="danger"
              onClick={() => {
                app.deleteEmployee(emp.id);
                toast.success(`${emp.name} deleted`);
                navigate('/business/employees/all');
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </BizButton>
          </>
        }
      />

      <DetailMetricsBar
        items={[
          { label: 'Base Salary', value: fm(emp.salary), hint: 'Monthly basic' },
          { label: 'Allowances', value: fm(emp.allowances), hint: 'Monthly benefits' },
          { label: 'Total Compensation', value: fm(totalComp), hint: emp.employmentType, tone: 'primary' },
          { label: 'Pending Advances', value: fm(pendingAdvances), hint: `${advances.length} total requests`, tone: pendingAdvances > 0 ? 'warning' : 'default' },
          { label: 'Commissions', value: fm(totalCommissions), hint: `${commissions.length} periods`, tone: 'success' },
        ]}
      />

      <DetailSplit
        main={
          <DetailSection title="Attendance History" subtitle={`${attendance.length} logged shifts`} noPadding>
            {attendance.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">No attendance records logged for this staff member yet.</div>
            ) : (
              <div className="divide-y divide-border">
                {attendance.map((a) => (
                  <div key={a.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-foreground">{bizDate(a.date)}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 tabular">
                        Check-in {a.checkIn} · Check-out {a.checkOut}
                      </div>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </DetailSection>
        }
        aside={
          <DetailSection title="Employment & Contact">
            <SpecList
              items={[
                { label: 'Job Title', value: emp.jobTitle },
                { label: 'System Role', value: emp.role.toUpperCase() },
                { label: 'Assigned Branch', value: branch?.name || 'Main Branch' },
                { label: 'Employment Type', value: emp.employmentType },
                { label: 'Start Date', value: bizDate(emp.startDate) },
                { label: 'Phone', value: emp.phone },
                { label: 'Email', value: emp.email },
                { label: 'Address', value: emp.address },
                { label: 'Emergency Contact', value: emp.emergencyContact },
              ]}
            />
          </DetailSection>
        }
      />
    </div>
  );
}

export function PermissionMatrixPage() {
  const { roleMatrix, toggleRolePermission } = useBusiness();
  const [selectedRole, setSelectedRole] = useState(roleMatrix[2]?.name || roleMatrix[0]?.name || 'Business Owner');
  const current = roleMatrix.find((r) => r.name === selectedRole) || roleMatrix[0];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="ACCESS CONTROL"
        title="Roles & Permission Matrix"
        subtitle="Configure granular module permissions per workspace role."
      />

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <div className="gp-card p-3 space-y-1">
          {roleMatrix.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRole(r.name)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between cursor-pointer ${
                selectedRole === r.name ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-muted'
              }`}
            >
              <span>{r.name}</span>
              <span className="text-xs text-muted-foreground">{r.users}</span>
            </button>
          ))}
        </div>

        <div className="gp-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" /> {current.name}
              </h3>
              <p className="text-xs text-muted-foreground">{current.scope}</p>
            </div>
            <StatusBadge status="active" label={current.permissions.includes('*') ? 'Full Access' : `${current.permissions.length} Enabled`} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {PERMISSION_CATALOG.map((perm) => {
              const checked = current.permissions.includes('*') || current.permissions.includes(perm);
              const locked = current.permissions.includes('*');
              return (
                <label key={perm} className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border hover:bg-muted/40 cursor-pointer text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={locked}
                    onChange={() => {
                      toggleRolePermission(current.name, perm);
                      toast.success(`Updated ${perm} for ${current.name}`);
                    }}
                  />
                  <span className="font-mono">{perm}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AttendanceCheckPage() {
  const { app, activeUser } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="ATTENDANCE"
        title="Shift Check In / Out"
        subtitle="Clock in for your active branch shift or mark team attendance."
        actions={
          <BizButton onClick={() => { app.checkInOutSelf(); toast.success(`Recorded clock event for ${activeUser.name}`); }}>
            <Clock className="h-4 w-4" /> Clock In / Out Now
          </BizButton>
        }
      />

      {s.employees.length === 0 ? (
        <EmptyState
          title="No employees registered yet"
          description="Add staff members under Employees to track daily shift check-ins."
        />
      ) : (
        <div className="gp-card p-5 divide-y divide-border">
          {s.employees.map((e) => (
            <div key={e.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-foreground">{e.name}</div>
                <div className="text-xs text-muted-foreground">{e.jobTitle}</div>
              </div>
              <div className="flex items-center gap-2">
                <BizButton size="sm" variant="outline" onClick={() => { app.markAttendance(e.id, 'present'); toast.success(`${e.name} marked Present`); }}>
                  Present
                </BizButton>
                <BizButton size="sm" variant="outline" onClick={() => { app.markAttendance(e.id, 'late'); toast.info(`${e.name} marked Late`); }}>
                  Late
                </BizButton>
                <BizButton size="sm" variant="outline" onClick={() => { app.markAttendance(e.id, 'absent'); toast.error(`${e.name} marked Absent`); }}>
                  Absent
                </BizButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AssetFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app } = useBusiness();
  const existing = id ? app.state.assets.find((a) => a.id === id) : undefined;
  const isEdit = Boolean(existing);

  const targetBranchId = resolveTargetBranchId(app.state, existing?.branchId);
  const targetBranchName = app.state.branches.find((b) => b.id === targetBranchId)?.name || 'Main Branch';
  const [name, setName] = useState(existing?.name || '');
  const [code, setCode] = useState(existing?.code || `AST-${Math.floor(100 + Math.random() * 899)}`);
  const [category, setCategory] = useState<'Vehicles' | 'Equipment' | 'IT Equipment' | 'Fixtures' | 'Furniture'>(existing?.category || 'Equipment');
  const [cost, setCost] = useState(existing ? String(existing.cost) : '850');
  const [currentValue, setCurrentValue] = useState(existing ? String(existing.currentValue) : '850');
  const [assignedTo, setAssignedTo] = useState(existing?.assignedTo || targetBranchName);
  const [condition, setCondition] = useState<'Excellent' | 'Good' | 'Needs service' | 'Poor'>(existing?.condition || 'Excellent');

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setCode(existing.code);
      setCategory(existing.category);
      setCost(String(existing.cost));
      setCurrentValue(String(existing.currentValue));
      setAssignedTo(existing.assignedTo);
      setCondition(existing.condition);
    }
  }, [existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    app.upsertAsset({
      id: existing?.id,
      name,
      code,
      category,
      purchaseDate: existing?.purchaseDate || new Date().toISOString().slice(0, 10),
      cost: Number(cost) || 0,
      currentValue: Number(currentValue) || Number(cost) || 0,
      assignedTo,
      branchId: targetBranchId,
      condition,
      maintenanceSchedule: existing?.maintenanceSchedule || 'Quarterly',
      warrantyExpiry: existing?.warrantyExpiry || new Date(Date.now() + 730 * 86400000).toISOString().slice(0, 10),
      notes: existing?.notes || '',
    });
    toast.success(isEdit ? 'Fixed asset updated' : 'Fixed asset registered');
    navigate('/business/assets/all');
  };

  return (
    <RecordFormPage
      kicker="ASSETS"
      title={isEdit ? `Edit Asset · ${existing?.name}` : 'Add Fixed Asset'}
      subtitle="Register or update equipment, delivery vehicles or IT hardware."
      backTo="/business/assets/all"
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Update Asset' : 'Save Asset'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BizInput label="Asset Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <BizInput label="Asset Tag / Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <BizSelect label="Category" value={category} onChange={(e) => setCategory(e.target.value as any)}>
          <option value="Equipment">Equipment</option>
          <option value="Vehicles">Vehicles</option>
          <option value="IT Equipment">IT Equipment</option>
          <option value="Fixtures">Fixtures</option>
          <option value="Furniture">Furniture</option>
        </BizSelect>
        <BizSelect label="Condition" value={condition} onChange={(e) => setCondition(e.target.value as any)}>
          <option value="Excellent">Excellent</option>
          <option value="Good">Good</option>
          <option value="Needs service">Needs service</option>
          <option value="Poor">Poor</option>
        </BizSelect>
        <BizInput label="Purchase Cost ($)" type="number" value={cost} onChange={(e) => setCost(e.target.value)} required />
        <BizInput label="Current Book Value ($)" type="number" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} required />
        <BizInput label="Assigned To / Location" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} />
      </div>
    </RecordFormPage>
  );
}

export function TaskCalendarPage() {
  const { app } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);
  return (
    <div className="space-y-6">
      <PageHeader kicker="TASKS" title="Task Schedule Calendar" subtitle="Upcoming operational deadlines and branch checklists." />
      {s.tasks.length === 0 ? (
        <EmptyState
          title="No scheduled tasks"
          description="Create tasks under Tasks -> All Tasks to view upcoming branch checklists and deadlines."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {s.tasks.map((t) => (
            <div key={t.id} className="gp-card p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <StatusBadge status={t.priority} />
                <span className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {bizDate(t.dueDate)}</span>
              </div>
              <div className="text-sm font-bold text-foreground">{t.title}</div>
              <div className="text-xs text-muted-foreground">Assigned to {t.assignee}</div>
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <StatusBadge status={t.status} />
                {t.status !== 'done' && (
                  <button type="button" onClick={() => { app.upsertTask({ ...t, status: 'done' }); toast.success('Marked done'); }} className="text-xs font-semibold text-primary hover:underline cursor-pointer">
                    Complete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AiAssistantPage({ mode }: { mode: 'chat' | 'insights' | 'recommendations' | 'history' }) {
  const { app, fm } = useBusiness();
  const [prompt, setPrompt] = useState('');
  const { scopedState: s } = scopeStateToBranch(app.state);

  const sendPrompt = (text: string) => {
    if (!text.trim()) return;
    app.askAi(text.trim());
    setPrompt('');
  };

  if (mode === 'insights' || mode === 'recommendations') {
    const lowStock = s.products.filter((p) => p.stock <= p.reorderLevel);
    const openReceivables = s.debts
      .filter((d) => d.type === 'receivable')
      .reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
    const activeSales = s.sales.filter((x) => x.status !== 'cancelled');
    const mobileMoneyTotal = activeSales
      .flatMap((x) => x.payments)
      .filter((p) => p.method === 'zaad' || p.method === 'edahab')
      .reduce((a, b) => a + b.amount, 0);
    const totalCollected = activeSales.reduce((a, b) => a + b.paid, 0);
    const mobileShare = totalCollected > 0 ? Math.round((mobileMoneyTotal / totalCollected) * 100) : 0;

    const cards = [
      {
        title: lowStock.length > 0 ? `Restock ${lowStock.length} Low-Stock SKUs` : 'Inventory Stock Status',
        body: lowStock.length > 0
          ? `${lowStock.slice(0, 3).map((p) => p.name).join(', ')} ${lowStock.length > 3 ? `and ${lowStock.length - 3} more ` : ''}reached reorder levels.`
          : s.products.length > 0
            ? `All ${s.products.length} active products are stocked above reorder thresholds.`
            : 'Add products to your catalog to track stock turnover and reorder alerts.',
        tag: 'Inventory',
      },
      {
        title: openReceivables > 0 ? 'Follow Up on Customer Balances' : 'Receivables & Cashflow',
        body: openReceivables > 0
          ? `Total open customer receivables stand at ${fm(openReceivables)}. Record collections to improve working capital.`
          : 'No outstanding customer receivables recorded right now.',
        tag: 'Cashflow',
      },
      {
        title: 'Payment Channel Breakdown',
        body: totalCollected > 0
          ? `${mobileShare}% of collected sales (${fm(mobileMoneyTotal)} of ${fm(totalCollected)}) settled via Zaad and eDahab.`
          : 'Process invoices or POS sales to analyze cash, Zaad, eDahab, and bank payment mix.',
        tag: 'Treasury',
      },
    ];
    return (
      <div className="space-y-6">
        <PageHeader kicker="AI ASSISTANT" title={mode === 'insights' ? 'AI Business Insights' : 'Smart Recommendations'} subtitle="Automated analysis computed from your live GanacsiPro store data." />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {cards.map((c) => (
            <div key={c.title} className="gp-card p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <StatusBadge status="info" label={c.tag} />
                <Sparkles className="h-4 w-4 text-primary" />
              </div>
              <div className="text-base font-bold text-foreground">{c.title}</div>
              <p className="text-sm text-muted-foreground leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="AI ASSISTANT"
        title={mode === 'history' ? 'Conversation History' : 'Business AI Copilot'}
        subtitle="Ask questions about sales, low stock, receivables, or profit in plain English or Somali."
      />

      <div className="gp-card p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {['Show low stock items', 'Summarize customer debts', 'Top selling products', 'Profit & expenses snapshot'].map((q) => (
            <button key={q} type="button" onClick={() => sendPrompt(q)} className="px-3 py-1.5 rounded-lg border border-border bg-muted/50 text-xs font-medium hover:bg-muted cursor-pointer">
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-3 max-h-[380px] overflow-y-auto py-2">
          {app.state.aiMessages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-xl px-4 py-3 text-sm whitespace-pre-line ${m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>
                {m.text}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); sendPrompt(prompt); }} className="flex gap-2 pt-2 border-t border-border">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about sales, low stock, receivables or profit..."
            className="h-10 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
          />
          <BizButton type="submit">
            <Send className="h-4 w-4" /> Ask
          </BizButton>
        </form>
      </div>
    </div>
  );
}
