import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, CreditCard, Plus, Search, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  AuditLogEntry,
  BusinessApplication,
  PaymentRecord,
  PaymentStatus,
  PlanRecord,
  SubscriptionRecord,
} from '@/src/lib/platformApi';
import { useAdminAuth } from '../lib/adminContext';
import { WEBSITE_FEATURES } from '@/src/pages/website/websiteData';

export function AdminPaymentsListPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    adminApi
      .listPayments({ status: statusFilter, provider: providerFilter, search })
      .then((res) => setPayments(res.payments))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load payments'))
      .finally(() => setLoading(false));
  }, [statusFilter, providerFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Payments &amp; Verification</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Verify ZAAD, eDahab, and Bank Transfer invoices manually before activating paid subscriptions.
        </p>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <div className="sm:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Payment ID, invoice, business, or ref..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
          />
        </div>
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Providers</option>
          <option value="Zaad">Zaad</option>
          <option value="eDahab">eDahab</option>
          <option value="Bank Transfer">Bank Transfer</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Statuses</option>
          {['Pending', 'Submitted', 'Processing', 'Verified', 'Failed', 'Rejected', 'Refunded', 'Cancelled'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Payment ID</th>
              <th className="px-4 py-3 font-semibold">Invoice</th>
              <th className="px-4 py-3 font-semibold">Business / Owner</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Provider</th>
              <th className="px-4 py-3 font-semibold">Reference</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  Loading payments...
                </td>
              </tr>
            ) : payments.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  No payments found.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#FCFCFD]">
                  <td className="px-4 py-3 font-mono font-bold">{p.id}</td>
                  <td className="px-4 py-3 font-mono">{p.invoiceNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#14171F]">{p.businessName}</div>
                    <div className="text-[11px] text-slate-500">{p.ownerName}</div>
                  </td>
                  <td className="px-4 py-3">{p.planName} ({p.billingCycle})</td>
                  <td className="px-4 py-3 font-semibold">{p.provider}</td>
                  <td className="px-4 py-3 font-mono">{p.referenceNumber}</td>
                  <td className="px-4 py-3 font-bold tabular-nums">{p.currency} {p.amount}</td>
                  <td className="px-4 py-3 font-bold text-[#FF5A00]">{p.status}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/payments/${p.id}`}
                      className="px-3 py-1.5 rounded-full bg-[#FFF1E8] text-[#FF5A00] font-bold hover:bg-[#FFE3D1]"
                    >
                      Inspect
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

export function AdminPaymentDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAdminAuth();
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [application, setApplication] = useState<BusinessApplication | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditLogEntry[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    adminApi
      .getPayment(id)
      .then((res) => {
        setPayment(res.payment);
        setApplication(res.application);
        setAuditHistory(res.auditHistory);
        setNotes(res.payment.adminNotes || '');
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load payment'));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecision = async (decision: PaymentStatus) => {
    if (!payment) return;
    setBusy(true);
    try {
      await adminApi.verifyPayment(payment.id, { decision, adminNotes: notes });
      toast.success(`Payment marked as ${decision}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  if (!payment) return <div className="py-12 text-center text-xs text-slate-500">Loading payment...</div>;

  const canVerify = hasPermission('verify_payments');

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#ECEEF2]">
        <Link to="/admin/payments" className="text-xs font-bold text-[#FF5A00] inline-flex items-center gap-1 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Payments
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4 mt-1.5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-2xl font-extrabold text-[#14171F] tabular-nums">
                {payment.invoiceNumber}
              </h1>
              <span className="text-xs font-mono text-slate-500">{payment.id}</span>
              <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-[#FFF1E8] text-[#FF5A00]">
                {payment.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {payment.businessName} · {payment.provider} · {payment.currency} {payment.amount}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-5 text-xs">
          <h2 className="font-heading text-sm font-extrabold text-[#14171F]">Settlement Details</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#ECEEF2]">
            {[
              { label: 'Business', value: payment.businessName },
              { label: 'Owner', value: payment.ownerName },
              { label: 'Payment Provider', value: payment.provider },
              { label: 'Reference Number', value: <span className="font-mono">{payment.referenceNumber}</span> },
              { label: 'Payer Account', value: payment.payerAccount },
              { label: 'Amount', value: <span className="tabular-nums font-bold">{payment.currency} {payment.amount}</span> },
              { label: 'Plan & Cycle', value: `${payment.planName} (${payment.billingCycle})` },
              { label: 'Verification Method', value: payment.verificationMethod },
            ].map((row) => (
              <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                <dd className="text-[13px] font-semibold text-[#14171F]">{row.value}</dd>
              </div>
            ))}
          </dl>

          {application && (
            <div className="pt-1">
              <Link to={`/admin/applications/${application.id}`} className="font-bold text-[#FF5A00] hover:underline inline-flex items-center gap-1">
                Open Linked Application ({application.id} · {application.status}) →
              </Link>
            </div>
          )}

          {payment.proofDataUrl && (
            <div className="space-y-2 pt-3 border-t border-[#ECEEF2]">
              <div className="font-bold text-[#14171F]">Uploaded Payment Proof ({payment.proofFileName})</div>
              <img src={payment.proofDataUrl} alt="Payment proof" className="max-h-80 rounded-xl border border-[#ECEEF2]" />
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-5 text-xs">
          <h2 className="font-heading text-base font-extrabold text-[#14171F]">Finance Verification Action</h2>
          <label className="block space-y-1.5 font-semibold">
            <span className="text-slate-500">Verification Notes</span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Matched against ZAAD / eDahab / Bank settlement..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] focus:outline-none focus:border-[#FF5A00]"
            />
          </label>

          {canVerify ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('Verified')}
                className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Verified
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('Rejected')}
                className="h-9 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <XCircle className="w-3.5 h-3.5" /> Reject Payment
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('Refunded')}
                className="h-9 px-4 rounded-xl border border-[#ECEEF2] text-slate-700 hover:bg-slate-50 font-bold cursor-pointer whitespace-nowrap"
              >
                Mark Refunded
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-800">
              Your role lacks <code>verify_payments</code> permission. Only Finance Admin or Super Admin can verify payments.
            </div>
          )}

          <div className="pt-4 border-t border-[#ECEEF2] space-y-2">
            <div className="font-bold text-slate-400 uppercase tracking-wider text-[11px]">Audit History</div>
            {auditHistory.length === 0 ? (
              <p className="text-slate-400">No audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#ECEEF2]">
                {auditHistory.map((log) => (
                  <div key={log.id} className="py-2.5">
                    <div className="font-semibold text-[#14171F]">{log.summary}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{log.actorName} · {new Date(log.timestamp).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .listSubscriptions()
      .then((res) => setSubscriptions(res.subscriptions))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load subscriptions'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Subscriptions</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Monitor live plan entitlements, trial windows, renewals, and expiration schedules.
        </p>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Subscription ID</th>
              <th className="px-4 py-3 font-semibold">Business</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Cycle</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">End Date</th>
              <th className="px-4 py-3 font-semibold text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading...</td>
              </tr>
            ) : (
              subscriptions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#FCFCFD]">
                  <td className="px-4 py-3 font-mono font-bold">{sub.id}</td>
                  <td className="px-4 py-3 font-bold text-[#14171F]">{sub.businessName}</td>
                  <td className="px-4 py-3">{sub.planName}</td>
                  <td className="px-4 py-3 capitalize">{sub.billingCycle}</td>
                  <td className="px-4 py-3 font-bold tabular-nums">{sub.currency} {sub.amount}</td>
                  <td className="px-4 py-3 font-bold text-[#FF5A00]">{sub.status}</td>
                  <td className="px-4 py-3 tabular-nums">{new Date(sub.endDate).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/businesses/${sub.businessId}`}
                      className="px-3 py-1.5 rounded-full bg-[#FFF1E8] text-[#FF5A00] font-bold"
                    >
                      Manage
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

export function AdminPlansListPage() {
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    adminApi
      .listPlans()
      .then((res) => setPlans(res.plans))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load plans'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const toggleActive = async (plan: PlanRecord) => {
    try {
      await adminApi.updatePlan(plan.id, { active: !plan.active });
      toast.success(`${plan.name} is now ${!plan.active ? 'Active' : 'Disabled'}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Plans &amp; Dynamic Pricing</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Changes made here update public website pricing and Step 7 registration options immediately.
          </p>
        </div>
        <Link
          to="/admin/plans/create"
          className="px-4 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Create Plan
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading plans...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((p) => (
            <div key={p.id} className="rounded-2xl border border-[#ECEEF2] bg-white p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{p.name}</h2>
                  <span className={`text-[11px] font-bold ${p.active ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {p.active ? 'Active' : 'Disabled'}
                  </span>
                </div>
                <div className="font-heading text-2xl font-extrabold text-[#FF5A00] tabular-nums">
                  {p.currency} {p.monthlyPrice}/mo <span className="text-xs text-slate-500 font-normal">· {p.annualPrice}/yr</span>
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Trial: {p.trialDays}d · {p.limits.maxBranches} branches · {p.limits.maxUsers} users ·{' '}
                  {p.limits.maxProducts.toLocaleString()} SKUs
                </div>
                <div className="text-[11px] text-slate-600">{p.tagline}</div>
              </div>

              <div className="pt-3 border-t border-[#ECEEF2] flex items-center gap-2 text-xs">
                <Link
                  to={`/admin/plans/${p.id}`}
                  className="flex-1 text-center py-2 rounded-full bg-[#14171F] text-white font-bold"
                >
                  Edit Plan
                </Link>
                <button
                  type="button"
                  onClick={() => toggleActive(p)}
                  className="px-3.5 py-2 rounded-full border border-[#ECEEF2] text-slate-600 font-bold cursor-pointer"
                >
                  {p.active ? 'Disable' : 'Enable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminPlanEditorPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [monthlyPrice, setMonthlyPrice] = useState(29);
  const [annualPrice, setAnnualPrice] = useState(280);
  const [trialDays, setTrialDays] = useState(14);
  const [maxUsers, setMaxUsers] = useState(5);
  const [maxBranches, setMaxBranches] = useState(2);
  const [maxProducts, setMaxProducts] = useState(1000);
  const [maxWarehouses, setMaxWarehouses] = useState(2);
  const [storageLimitMb, setStorageLimitMb] = useState(1024);
  const [supportLevel, setSupportLevel] = useState('Priority Support');
  const [featuresText, setFeaturesText] = useState('Fast POS counter\nInventory valuation\nPDF invoices');
  const [moduleKeys, setModuleKeys] = useState<string[]>(['pos', 'sales', 'inventory', 'customers', 'reports']);
  const [highlighted, setHighlighted] = useState(false);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && id) {
      adminApi
        .getPlan(id)
        .then(({ plan }) => {
          setName(plan.name);
          setTagline(plan.tagline);
          setCurrency(plan.currency);
          setMonthlyPrice(plan.monthlyPrice);
          setAnnualPrice(plan.annualPrice);
          setTrialDays(plan.trialDays);
          setMaxUsers(plan.limits.maxUsers);
          setMaxBranches(plan.limits.maxBranches);
          setMaxProducts(plan.limits.maxProducts);
          setMaxWarehouses(plan.limits.maxWarehouses);
          setStorageLimitMb(plan.limits.storageLimitMb);
          setSupportLevel(plan.supportLevel);
          setFeaturesText(plan.features.join('\n'));
          setModuleKeys(plan.moduleKeys);
          setHighlighted(plan.highlighted);
          setActive(plan.active);
        })
        .catch((err) => toast.error(err instanceof Error ? err.message : 'Could not load plan'));
    }
  }, [mode, id]);

  const toggleModule = (slug: string) => {
    setModuleKeys((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name,
      tagline,
      currency,
      monthlyPrice: Number(monthlyPrice),
      annualPrice: Number(annualPrice),
      trialDays: Number(trialDays),
      limits: {
        maxUsers: Number(maxUsers),
        maxBranches: Number(maxBranches),
        maxProducts: Number(maxProducts),
        maxWarehouses: Number(maxWarehouses),
        storageLimitMb: Number(storageLimitMb),
      },
      features: featuresText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      moduleKeys,
      supportLevel,
      highlighted,
      active,
    };
    try {
      if (mode === 'create') {
        await adminApi.createPlan(payload);
        toast.success('Subscription plan created');
      } else if (id) {
        await adminApi.updatePlan(id, payload);
        toast.success('Subscription plan updated');
      }
      navigate('/admin/plans');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <Link to="/admin/plans" className="text-xs font-bold text-[#FF5A00] inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Plans
        </Link>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
          {mode === 'create' ? 'Create Subscription Plan' : `Edit Plan: ${name}`}
        </h1>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1 font-semibold">
            <span>Plan Name *</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Currency *</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]">
              <option value="USD">USD</option>
              <option value="SOS">SOS</option>
              <option value="SLS">SLS</option>
            </select>
          </label>
          <label className="space-y-1 font-semibold">
            <span>Support Level</span>
            <input value={supportLevel} onChange={(e) => setSupportLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
        </div>

        <label className="block space-y-1 font-semibold">
          <span>Tagline</span>
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="space-y-1 font-semibold">
            <span>Monthly Price *</span>
            <input type="number" min={0} required value={monthlyPrice} onChange={(e) => setMonthlyPrice(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Annual Price *</span>
            <input type="number" min={0} required value={annualPrice} onChange={(e) => setAnnualPrice(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Trial Days</span>
            <input type="number" min={0} value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <label className="space-y-1 font-semibold">
            <span>Max Users</span>
            <input type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Max Branches</span>
            <input type="number" min={1} value={maxBranches} onChange={(e) => setMaxBranches(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Max Products</span>
            <input type="number" min={10} value={maxProducts} onChange={(e) => setMaxProducts(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Warehouses</span>
            <input type="number" min={1} value={maxWarehouses} onChange={(e) => setMaxWarehouses(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
          <label className="space-y-1 font-semibold">
            <span>Storage (MB)</span>
            <input type="number" min={100} value={storageLimitMb} onChange={(e) => setStorageLimitMb(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
          </label>
        </div>

        <div className="space-y-2">
          <div className="font-semibold">Included Module Entitlements</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEBSITE_FEATURES.map((feat) => (
              <label key={feat.slug} className="flex items-center gap-2 rounded-xl border border-[#ECEEF2] px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={moduleKeys.includes(feat.slug)}
                  onChange={() => toggleModule(feat.slug)}
                  className="accent-[#FF5A00]"
                />
                <span>{feat.title}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="block space-y-1 font-semibold">
          <span>Feature Bullet Points (one per line)</span>
          <textarea rows={4} value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
        </label>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#FF5A00]" />
            <span>Active (visible on Pricing &amp; Registration)</span>
          </label>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input type="checkbox" checked={highlighted} onChange={(e) => setHighlighted(e.target.checked)} className="accent-[#FF5A00]" />
            <span>Highlight as Recommended Plan</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-full bg-[#FF5A00] hover:bg-[#E54E00] text-white font-bold cursor-pointer"
        >
          {saving ? 'Saving...' : mode === 'create' ? 'Create Plan' : 'Save Plan Changes'}
        </button>
      </form>
    </div>
  );
}
