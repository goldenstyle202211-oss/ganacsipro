import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Building2, CheckCircle2, Edit3, Eye, EyeOff, KeyRound, Lock, Mail, Phone,
  Plus, Search, Shield, ShieldCheck, Trash2, UserCheck, UserPlus, UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Avatar, Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble,
  PageHeader, Pill, Select, StickyFooter, Tag, TextInput, Toggle,
} from '@/src/components/ui-kit';
import { LocalAccount, useAppStore } from '@/src/store/AppStore';
import { UserRole } from '@/src/types/store';
import { resolveTargetBranchId } from '@/src/lib/branchFilter';
import { formatShortDate } from '@/src/lib/format';

const ROLE_META: Record<
  UserRole,
  { label: string; tone: 'primary' | 'success' | 'warning' | 'info' | 'neutral'; summary: string; portalAccess: string }
> = {
  owner: {
    label: 'Business Owner',
    tone: 'primary',
    summary: 'Full workspace, finance, settings & user ownership',
    portalAccess: 'All Business Portal modules (*)',
  },
  admin: {
    label: 'Business Admin',
    tone: 'primary',
    summary: 'All operations, staff, settings & branches',
    portalAccess: 'All Business Portal modules (*)',
  },
  manager: {
    label: 'Manager',
    tone: 'info',
    summary: 'Branch sales, POS, stock, purchases, staff & reports',
    portalAccess: 'Sales, POS, Inventory, Purchases, Team & Reports',
  },
  accountant: {
    label: 'Accountant',
    tone: 'info',
    summary: 'Accounting, debts, expenses, payroll & reports',
    portalAccess: 'Sales, Debts, Finance, Expenses, Payroll & Reports',
  },
  cashier: {
    label: 'Cashier',
    tone: 'success',
    summary: 'POS counter checkout, receipts & customer lookup',
    portalAccess: 'Dashboard, Sales, POS Terminal & Customers',
  },
  sales: {
    label: 'Salesperson',
    tone: 'success',
    summary: 'Invoices, POS, customers & customer debt collection',
    portalAccess: 'Dashboard, Sales, POS, Customers & Debts',
  },
  inventory: {
    label: 'Inventory Manager',
    tone: 'warning',
    summary: 'Products, stock adjustments, transfers, purchases & suppliers',
    portalAccess: 'Dashboard, Products, Inventory, Purchases & Suppliers',
  },
};

const ROLES: UserRole[] = ['owner', 'admin', 'manager', 'cashier', 'accountant', 'inventory', 'sales'];

export function UsersListScreen() {
  const navigate = useNavigate();
  const { state, accountsList, updateLocalUserAccount, deleteLocalUserAccount } = useAppStore();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [deleteTarget, setDeleteTarget] = useState<LocalAccount | null>(null);

  const isCurrentUser = (acc: LocalAccount) => {
    const sEmail = (state.session.email || '').trim().toLowerCase();
    const sPhone = (state.session.phone || '').trim().toLowerCase();
    return Boolean(
      (sEmail && acc.email && acc.email.toLowerCase() === sEmail) ||
        (sPhone && acc.phone && acc.phone.toLowerCase() === sPhone)
    );
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accountsList.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.phone || '').toLowerCase().includes(q) &&
        !u.role.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [accountsList, query, roleFilter]);

  const activeCount = accountsList.filter((a) => a.status !== 'inactive').length;

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-3.5">
        <PageHeader
          title="Portal Users & Roles"
          subtitle={`${accountsList.length} total · ${activeCount} active for Business Portal`}
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/users/add')}
              className="px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1 shadow-float press"
            >
              <Plus className="w-3.5 h-3.5" />
              Add User
            </button>
          }
        />

        <Card className="bg-primary/[0.04] border-primary/20 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <IconBubble icon={<KeyRound className="w-4 h-4" />} tone="primary" size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-foreground">Business Portal Sign-In Access</div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed mt-0.5">
                Every user added here can sign into the <span className="font-semibold text-foreground">Business Portal</span> and Mobile App using their email or phone and password with their assigned role permissions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => navigate('/mobile/app/employees/roles')}
              className="flex-1 py-2 rounded-xl border border-border bg-card text-[11.5px] font-bold text-foreground flex items-center justify-center gap-1.5 press"
            >
              <Shield className="w-3.5 h-3.5 text-primary" />
              Role Permissions
            </button>
            <button
              type="button"
              onClick={() => navigate('/business/login')}
              className="flex-1 py-2 rounded-xl bg-primary/10 text-[11.5px] font-bold text-primary flex items-center justify-center gap-1.5 press"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Portal Login
            </button>
          </div>
        </Card>

        <TextInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4" />}
          placeholder="Search user name, email, phone or role"
        />

        <Chips
          value={roleFilter}
          onChange={setRoleFilter}
          items={[
            { id: 'all', label: `All (${accountsList.length})` },
            ...ROLES.map((r) => ({ id: r, label: ROLE_META[r].label.split(' ').pop() || r })),
          ]}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<UserPlus className="w-5 h-5" />}
            title={accountsList.length === 0 ? 'No portal users created yet' : 'No matching users'}
            description={
              accountsList.length === 0
                ? 'Add staff or manager accounts with roles so they can sign in to the Business Portal.'
                : 'Try clearing your search or role filter.'
            }
            actionLabel="Add Portal User"
            onAction={() => navigate('/mobile/app/users/add')}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((acc) => {
              const meta = ROLE_META[acc.role] || ROLE_META.cashier;
              const branchName =
                state.branches.find((b) => b.id === acc.branchId)?.name ||
                state.branches[0]?.name ||
                'Main Branch';
              const status = acc.status === 'inactive' ? 'inactive' : 'active';
              const self = isCurrentUser(acc);

              return (
                <Card key={acc.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={acc.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13.5px] font-bold text-foreground truncate">{acc.name}</span>
                          {self && <Tag tone="info">You</Tag>}
                        </div>
                        <div className="text-[11.5px] text-muted-foreground truncate mt-0.5">
                          {acc.email || acc.phone}
                          {acc.email && acc.phone ? ` · ${acc.phone}` : ''}
                        </div>
                      </div>
                    </div>
                    <Pill status={status} />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Tag tone={meta.tone}>{meta.label}</Tag>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {branchName}
                      </span>
                    </div>
                    <span>Added {formatShortDate(acc.createdAt)}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/mobile/app/users/edit/${acc.id}`)}
                      className="py-2 rounded-xl border border-border bg-card text-[11.5px] font-bold text-foreground flex items-center justify-center gap-1 press"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (self && status === 'active') {
                          toast.error('You cannot disable your own active session');
                          return;
                        }
                        const nextStatus = status === 'active' ? 'inactive' : 'active';
                        const res = updateLocalUserAccount(acc.id, { status: nextStatus });
                        if (res.ok) {
                          toast.success(
                            nextStatus === 'active' ? `${acc.name} activated` : `${acc.name} disabled`
                          );
                        }
                      }}
                      className={`py-2 rounded-xl border text-[11.5px] font-bold flex items-center justify-center gap-1 press ${
                        status === 'active'
                          ? 'border-amber-200 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300'
                      }`}
                    >
                      {status === 'active' ? (
                        <>
                          <UserX className="w-3.5 h-3.5" />
                          Disable
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          Enable
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (self) {
                          toast.error('You cannot delete your currently signed-in account');
                          return;
                        }
                        setDeleteTarget(acc);
                      }}
                      className="py-2 rounded-xl border border-destructive/25 bg-destructive/5 text-[11.5px] font-bold text-destructive flex items-center justify-center gap-1 press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove user account?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will no longer be able to sign into the Business Portal or Mobile App.`
            : ''
        }
        confirmLabel="Remove User"
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteLocalUserAccount(deleteTarget.id);
          toast.success(`${deleteTarget.name} removed`);
          setDeleteTarget(null);
        }}
      />
    </AppShell>
  );
}

export function UserFormScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, accountsList, createLocalUserAccount, updateLocalUserAccount } = useAppStore();
  const editing = id ? accountsList.find((a) => a.id === id) : undefined;

  const [name, setName] = useState(editing?.name || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [role, setRole] = useState<UserRole>(editing?.role || 'cashier');
  const [branchId, setBranchId] = useState(
    editing?.branchId || resolveTargetBranchId(state)
  );
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [active, setActive] = useState(editing ? editing.status !== 'inactive' : true);

  if (id && !editing) {
    return (
      <AppShell>
        <div className="p-4">
          <EmptyState
            icon={<UserPlus className="w-5 h-5" />}
            title="User not found"
            description="This user account may have been deleted."
            actionLabel="Back to Portal Users"
            onAction={() => navigate('/mobile/app/users')}
          />
        </div>
      </AppShell>
    );
  }

  const roleMeta = ROLE_META[role] || ROLE_META.cashier;
  const rolePerms = state.rolePermissions[role] || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Full name is required');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      toast.error('Provide an email or phone number for sign-in');
      return;
    }

    if (editing) {
      const res = updateLocalUserAccount(editing.id, {
        name,
        email,
        phone,
        role,
        branchId,
        password: password ? password : undefined,
        status: active ? 'active' : 'inactive',
      });
      if (!res.ok) {
        toast.error(res.error || 'Could not update user');
        return;
      }
      toast.success(`${name.trim()} updated (${roleMeta.label})`);
      navigate('/mobile/app/users');
    } else {
      if (password.length < 4) {
        toast.error('Password must be at least 4 characters');
        return;
      }
      const res = createLocalUserAccount({
        name,
        email,
        phone,
        password,
        role,
        branchId,
        status: active ? 'active' : 'inactive',
      });
      if (!res.ok) {
        toast.error(res.error || 'Could not create user');
        return;
      }
      toast.success(`User created! ${name.trim()} can now sign in to Business Portal as ${roleMeta.label}.`);
      navigate('/mobile/app/users');
    }
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={handleSubmit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader
          title={editing ? 'Edit Portal User' : 'Add Portal User'}
          subtitle={editing ? `Update ${editing.name}'s role & login credentials` : 'Create login credentials & role for Business Portal'}
          backTo="/mobile/app/users"
        />

        <Card className="space-y-3">
          <Field label="Full Name" required>
            <TextInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g.Hodan Abdi"
              required
            />
          </Field>

          <Field label="Email Address" hint="Used to sign in to Business Portal">
            <TextInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              placeholder="staff@company.com"
            />
          </Field>

          <Field label="Phone Number" hint="Optional alternative sign-in ID">
            <TextInput
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              leftIcon={<Phone className="w-4 h-4" />}
              placeholder="+252 63 4000000"
            />
          </Field>
        </Card>

        <Card className="space-y-3">
          <Field label="Assigned Role" required>
            <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_META[r].label}
                </option>
              ))}
            </Select>
          </Field>

          <div className="rounded-xl bg-muted/60 border border-border/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                {roleMeta.label} Scope
              </span>
              <Tag tone={roleMeta.tone}>
                {rolePerms.includes('*') ? 'Full Access' : `${rolePerms.length} perms`}
              </Tag>
            </div>
            <p className="text-[11.5px] text-muted-foreground">{roleMeta.summary}</p>
            <div className="text-[11px] font-medium text-foreground/85">
              Portal modules: <span className="text-primary font-semibold">{roleMeta.portalAccess}</span>
            </div>
          </div>

          <Field label="Assigned Branch">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {state.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.location})
                </option>
              ))}
            </Select>
          </Field>
        </Card>

        <Card className="space-y-3">
          <Field
            label={editing ? 'New Password (optional)' : 'Portal Password'}
            required={!editing}
            hint={editing ? 'Leave blank to keep existing password' : 'Minimum 4 characters'}
          >
            <TextInput
              type={showPwd ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              placeholder={editing ? '••••••••' : 'Create password'}
              required={!editing}
            />
          </Field>

          <Toggle
            title="Account Active"
            description="Allow this user to sign into Business Portal and Mobile App"
            checked={active}
            onCheckedChange={setActive}
          />
        </Card>

        <StickyFooter>
          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float flex items-center justify-center gap-2 press"
          >
            <CheckCircle2 className="w-4 h-4" />
            {editing ? 'Save User Changes' : 'Create User with Role'}
          </button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}
