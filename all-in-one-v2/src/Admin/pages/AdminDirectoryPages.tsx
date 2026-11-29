import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Plus, Search, Shield } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  AdminPermission,
  AdminRole,
  AuditLogEntry,
  BusinessRecord,
  PaymentRecord,
  PlanRecord,
  PublicAdminDto,
  SubscriptionRecord,
  SupportTicketRecord,
} from '@/src/lib/platformApi';
import { subscribePlatformSync } from '@/src/lib/platformStore';

export function AdminBusinessesListPage() {
  const [businesses, setBusinesses] = useState<(BusinessRecord & { subscription: SubscriptionRecord | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const load = useCallback(() => {
    adminApi
      .listBusinesses()
      .then((res) => setBusinesses(res.businesses || []))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load businesses'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    return subscribePlatformSync(() => load());
  }, [load]);

  const filtered = businesses.filter((b) => {
    const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      b.name?.toLowerCase().includes(q) ||
      b.id?.toLowerCase().includes(q) ||
      b.ownerName?.toLowerCase().includes(q) ||
      b.ownerPhone?.toLowerCase().includes(q) ||
      b.city?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">All Businesses</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Provisioned merchant organizations across Web Business Portal and Mobile App.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business, owner, city..."
              className="h-9 pl-8 pr-3 rounded-xl border border-[#ECEEF2] bg-white text-xs text-[#14171F] focus:outline-none focus:border-[#FF5A00]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-xl border border-[#ECEEF2] bg-white text-xs font-semibold text-[#14171F] focus:outline-none focus:border-[#FF5A00]"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Suspended">Suspended</option>
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Business ID</th>
              <th className="px-4 py-3 font-semibold">Business Name</th>
              <th className="px-4 py-3 font-semibold">Owner</th>
              <th className="px-4 py-3 font-semibold">Location</th>
              <th className="px-4 py-3 font-semibold">Branches</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading businesses...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  No businesses found matching your filter.
                </td>
              </tr>
            ) : (
              filtered.map((b) => (
                <tr key={b.id} className="hover:bg-[#FCFCFD]">
                  <td className="px-4 py-3 font-mono font-bold">{b.id}</td>
                  <td className="px-4 py-3 font-bold text-[#14171F]">
                    {b.name}
                    <div className="text-[11px] font-normal text-slate-500">{b.category}</div>
                  </td>
                  <td className="px-4 py-3">
                    {b.ownerName}
                    <div className="text-[11px] text-slate-500">{b.ownerPhone}</div>
                  </td>
                  <td className="px-4 py-3">{b.city}, {b.country}</td>
                  <td className="px-4 py-3 tabular-nums">{Array.isArray(b.branches) ? b.branches.length : 0}</td>
                  <td className="px-4 py-3 font-semibold">
                    {b.subscription ? `${b.subscription.planName} (${b.subscription.status})` : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        b.status === 'Suspended'
                          ? 'bg-red-50 text-red-600'
                          : 'bg-[#FFF1E8] text-[#FF5A00]'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/businesses/${b.id}`}
                      className="px-3 py-1.5 rounded-full bg-[#FFF1E8] text-[#FF5A00] font-bold inline-block"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminBusinessDetailPage() {
  const { id } = useParams();
  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [tab, setTab] = useState<'Overview' | 'Branches' | 'Subscription' | 'Payments' | 'Tickets' | 'Audit Logs'>('Overview');
  const [targetPlanId, setTargetPlanId] = useState('');
  const [extendDays, setExtendDays] = useState(30);

  const load = useCallback(() => {
    if (!id) return;
    adminApi
      .getBusiness(id)
      .then((res) => {
        setBusiness(res.business);
        setSubscription(res.subscription);
        setPayments(res.payments || []);
        setTickets(res.tickets || []);
        setLogs(res.logs || []);
        setPlans(res.plans || []);
        if (res.subscription) {
          setTargetPlanId(res.subscription.planId);
        } else if (res.plans?.[0]) {
          setTargetPlanId(res.plans[0].id);
        }
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Could not load business'));
  }, [id]);

  useEffect(() => {
    load();
    return subscribePlatformSync(() => load());
  }, [load]);

  const toggleSuspend = async () => {
    if (!business) return;
    const nextStatus = business.status === 'Suspended' ? 'Active' : 'Suspended';
    try {
      await adminApi.updateBusiness(business.id, { status: nextStatus });
      toast.success(`Business status set to ${nextStatus}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const runSubAction = async (action: string) => {
    if (!business) return;
    try {
      await adminApi.manageBusinessSubscription(business.id, {
        action,
        planId: targetPlanId,
        extendDays,
      });
      toast.success(`Subscription action "${action}" applied`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Subscription action failed');
    }
  };

  if (!business) return <div className="py-12 text-center text-xs text-slate-400">Loading business...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#ECEEF2]">
        <div>
          <Link to="/admin/businesses" className="text-xs font-bold text-[#FF5A00] inline-flex items-center gap-1 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Businesses
          </Link>
          <div className="flex flex-wrap items-center gap-2.5 mt-1.5">
            <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">{business.name}</h1>
            <span className="text-xs font-mono text-slate-500">{business.id}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-[#FFF1E8] text-[#FF5A00]">
              {business.status}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {business.ownerName} · {business.category} · {business.city}, {business.country}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleSuspend}
          className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-95 ${
            business.status === 'Suspended'
              ? 'bg-emerald-600 text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {business.status === 'Suspended' ? 'Reactivate Business' : 'Suspend Business'}
        </button>
      </div>

      <div className="flex gap-1.5 border-b border-[#ECEEF2] overflow-x-auto">
        {(['Overview', 'Branches', 'Subscription', 'Payments', 'Tickets', 'Audit Logs'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-xs font-bold whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
              tab === t
                ? 'border-[#FF5A00] text-[#FF5A00]'
                : 'border-transparent text-slate-500 hover:text-[#14171F]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 text-xs space-y-5">
        {tab === 'Overview' && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#ECEEF2]">
            {[
              { label: 'Organization ID', value: <span className="font-mono">{business.organizationId}</span> },
              { label: 'Owner', value: `${business.ownerName} (${business.ownerEmail})` },
              { label: 'Category & Org Type', value: `${business.category} · ${business.organizationType}` },
              { label: 'Locale & Currency', value: `${business.currency || 'USD'} · ${(business.language || 'en').toUpperCase()} · ${business.timezone || 'Africa/Mogadishu'}` },
              { label: 'Address', value: `${business.address}, ${business.city}, ${business.country}` },
              {
                label: 'Application Reference',
                value: (
                  <Link to={`/admin/applications/${business.applicationId}`} className="font-bold text-[#FF5A00] hover:underline font-mono">
                    {business.applicationId}
                  </Link>
                ),
              },
            ].map((row) => (
              <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                <dd className="text-[13px] font-semibold text-[#14171F]">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {tab === 'Branches' && (
          <div className="divide-y divide-[#ECEEF2]">
            {(!business.branches || business.branches.length === 0) ? (
              <div className="py-4 text-slate-400">No branches configured for this business yet.</div>
            ) : (
              business.branches.map((br) => (
                <div key={br.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-bold text-[#14171F]">{br.name}</div>
                    <div className="text-slate-500 mt-0.5">{br.address} · {br.city}, {br.country}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-[#14171F]">Manager: {br.manager}</div>
                    <div className="text-slate-500 mt-0.5">{br.phone}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'Subscription' && (
          <div className="space-y-5">
            {subscription ? (
              <dl className="grid grid-cols-2 sm:grid-cols-4 border-t border-[#ECEEF2]">
                {[
                  { label: 'Plan', value: subscription.planName },
                  { label: 'Status', value: <span className="text-[#FF5A00]">{subscription.status}</span> },
                  { label: 'Amount', value: <span className="tabular-nums">{subscription.currency} {subscription.amount}/{subscription.billingCycle}</span> },
                  { label: 'Expires', value: new Date(subscription.endDate).toLocaleDateString() },
                ].map((row) => (
                  <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                    <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                    <dd className="text-[13px] font-bold text-[#14171F]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="py-3 px-4 rounded-xl bg-[#FCFCFD] border border-[#ECEEF2] text-slate-500">
                No active subscription record found. Select a plan below to assign one.
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-end gap-3">
              <label className="space-y-1 font-semibold">
                <span className="text-[11px] text-slate-500">Change Plan</span>
                <select value={targetPlanId} onChange={(e) => setTargetPlanId(e.target.value)} className="block h-9 px-3 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]">
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (${p.monthlyPrice}/mo)</option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => runSubAction('change_plan')} className="h-9 px-4 rounded-xl bg-[#14171F] text-white font-bold cursor-pointer whitespace-nowrap">
                Apply Plan
              </button>

              <label className="space-y-1 font-semibold">
                <span className="text-[11px] text-slate-500">Extend Days</span>
                <input type="number" min={1} value={extendDays} onChange={(e) => setExtendDays(Number(e.target.value))} className="block h-9 w-24 px-3 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] tabular-nums" />
              </label>
              <button type="button" onClick={() => runSubAction('extend')} className="h-9 px-4 rounded-xl bg-[#FF5A00] text-white font-bold cursor-pointer whitespace-nowrap">
                Extend
              </button>
              <button type="button" onClick={() => runSubAction('renew')} className="h-9 px-4 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer whitespace-nowrap">
                Renew Cycle
              </button>
              {subscription && (
                <button type="button" onClick={() => runSubAction('cancel')} className="h-9 px-4 rounded-xl border border-red-300 text-red-600 font-bold cursor-pointer whitespace-nowrap">
                  Cancel Sub
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'Payments' && (
          <div className="divide-y divide-[#ECEEF2]">
            {payments.length === 0 ? (
              <div className="py-4 text-slate-400">No payments recorded for this business.</div>
            ) : (
              payments.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <strong className="text-[#14171F] font-mono">{p.invoiceNumber}</strong>
                    <span className="text-slate-500"> · {p.provider} · <span className="font-mono">{p.referenceNumber}</span></span>
                  </div>
                  <div className="font-bold tabular-nums text-[#14171F]">{p.currency} {p.amount} ({p.status})</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'Tickets' && (
          <div className="divide-y divide-[#ECEEF2]">
            {tickets.length === 0 ? (
              <div className="py-4 text-slate-400">No support tickets for this business.</div>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                  <div><strong className="text-[#14171F]">{t.subject}</strong> <span className="text-slate-500">· {t.category}</span></div>
                  <div className="font-bold text-[#FF5A00]">{t.status}</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'Audit Logs' && (
          <div className="divide-y divide-[#ECEEF2]">
            {logs.map((l) => (
              <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                <div><strong className="text-[#14171F]">{l.summary}</strong> <span className="text-slate-500">· {l.actorName}</span></div>
                <div className="text-slate-400 tabular-nums shrink-0">{new Date(l.timestamp).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<PublicAdminDto[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+252 63 ');
  const [roleId, setRoleId] = useState('');
  const [password, setPassword] = useState('');
  const [showForm, setShowForm] = useState(false);

  const load = () => {
    adminApi
      .listUsers()
      .then((res) => {
        setUsers(res.users);
        setRoles(res.roles);
        if (!roleId && res.roles[0]) setRoleId(res.roles[0].id);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load admin users'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createUser({ name, email, phone, roleId, password });
      toast.success('Admin user created');
      setShowForm(false);
      setName('');
      setEmail('');
      setPassword('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const toggleStatus = async (u: PublicAdminDto) => {
    try {
      await adminApi.updateUser(u.id, { status: u.status === 'Active' ? 'Suspended' : 'Active' });
      toast.success('Admin user status updated');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Admin Users</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Provision platform staff with least-privilege RBAC role assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2.5 rounded-full bg-[#FF5A00] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Admin User
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]">
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 8 chars) *" className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          <button type="submit" className="px-5 py-2.5 rounded-full bg-[#14171F] text-white font-bold cursor-pointer">
            Create Admin
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Permissions</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-bold text-[#14171F]">{u.name}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3 font-semibold text-[#FF5A00]">{u.roleName}</td>
                <td className="px-4 py-3 tabular-nums">{u.permissions.length}</td>
                <td className="px-4 py-3 font-bold">{u.status}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleStatus(u)}
                    className="px-3 py-1 rounded-full border border-[#ECEEF2] font-bold hover:border-[#FF5A00] cursor-pointer"
                  >
                    {u.status === 'Active' ? 'Suspend' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminRolesPage() {
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [allPerms, setAllPerms] = useState<AdminPermission[]>([]);
  const [selectedRole, setSelectedRole] = useState<AdminRole | null>(null);

  const load = () => {
    adminApi
      .listRoles()
      .then((res) => {
        setRoles(res.roles);
        setAllPerms(res.allPermissions);
        if (!selectedRole && res.roles[0]) setSelectedRole(res.roles[0]);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load roles'));
  };

  useEffect(() => {
    load();
  }, []);

  const togglePerm = async (perm: AdminPermission) => {
    if (!selectedRole) return;
    if (selectedRole.id === 'role_super_admin') {
      toast.error('Super Admin permissions cannot be restricted');
      return;
    }
    const nextPerms = selectedRole.permissions.includes(perm)
      ? selectedRole.permissions.filter((p) => p !== perm)
      : [...selectedRole.permissions, perm];
    try {
      const res = await adminApi.updateRole(selectedRole.id, { permissions: nextPerms });
      setSelectedRole(res.role);
      setRoles((prev) => prev.map((r) => (r.id === res.role.id ? res.role : r)));
      toast.success('Role permissions updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Roles &amp; Permissions Matrix</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Server-enforced least-privilege access control across Super Admin, Platform Admin, Finance Admin, Reviewer, and Support Admin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
        <div className="space-y-2">
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRole(r)}
              className={`w-full text-left rounded-2xl border p-4 cursor-pointer transition-colors ${
                selectedRole?.id === r.id ? 'border-[#FF5A00] bg-[#FFF8F4]' : 'border-[#ECEEF2] bg-white'
              }`}
            >
              <div className="font-heading text-sm font-bold text-[#14171F] flex items-center justify-between">
                <span>{r.name}</span>
                <Shield className="w-3.5 h-3.5 text-[#FF5A00]" />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{r.permissions.length} permissions</div>
            </button>
          ))}
        </div>

        {selectedRole && (
          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-4">
            <div>
              <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{selectedRole.name}</h2>
              <p className="text-xs text-slate-600 mt-0.5">{selectedRole.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {allPerms.map((perm) => {
                const granted = selectedRole.permissions.includes(perm);
                return (
                  <label
                    key={perm}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 cursor-pointer ${
                      granted ? 'border-[#FF5A00]/40 bg-[#FFF8F4]' : 'border-[#ECEEF2] bg-[#FCFCFD]'
                    }`}
                  >
                    <span className="font-mono font-semibold text-[#14171F]">{perm}</span>
                    <input
                      type="checkbox"
                      checked={granted}
                      disabled={selectedRole.id === 'role_super_admin'}
                      onChange={() => togglePerm(perm)}
                      className="accent-[#FF5A00]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
