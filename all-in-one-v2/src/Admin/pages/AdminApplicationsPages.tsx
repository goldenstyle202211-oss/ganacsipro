import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, Search, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  AuditLogEntry,
  BillingCycle,
  BusinessApplication,
  BusinessRecord,
  PaymentRecord,
  PlanRecord,
  SubscriptionRecord,
} from '@/src/lib/platformApi';
import { useAdminAuth } from '../lib/adminContext';

export function AdminApplicationsListPage() {
  const [applications, setApplications] = useState<BusinessApplication[]>([]);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    adminApi
      .listApplications({
        status: statusFilter,
        paymentStatus: paymentFilter,
        planId: planFilter,
        category: categoryFilter,
        country: countryFilter,
        search,
      })
      .then((res) => {
        setApplications(res.applications);
        setPlans(res.plans);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load applications'))
      .finally(() => setLoading(false));
  }, [statusFilter, paymentFilter, planFilter, categoryFilter, countryFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const categories = Array.from(new Set(applications.map((a) => a.businessInfo.category).filter(Boolean)));
  const countries = Array.from(new Set(applications.map((a) => a.businessInfo.country).filter(Boolean)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Business Applications</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Inspect submitted registration dossiers, verify owner checks, request corrections, or approve workspaces.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, business, owner, phone..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Statuses</option>
          {[
            'Draft',
            'Submitted',
            'Pending Payment',
            'Payment Submitted',
            'Payment Verified',
            'Under Review',
            'Needs Changes',
            'Approved',
            'Rejected',
            'Active',
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Payment Statuses</option>
          {['Pending', 'Submitted', 'Verified', 'Rejected', 'Refunded'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
              categoryFilter === 'all' ? 'bg-[#14171F] text-white' : 'bg-white border border-[#ECEEF2] text-slate-600'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                categoryFilter === cat ? 'bg-[#FF5A00] text-white' : 'bg-white border border-[#ECEEF2] text-slate-600'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Applications Table */}
      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Application ID</th>
              <th className="px-4 py-3 font-semibold">Business Name</th>
              <th className="px-4 py-3 font-semibold">Owner</th>
              <th className="px-4 py-3 font-semibold">Phone</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Location</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Payment</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Submitted</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {loading ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                  Loading applications...
                </td>
              </tr>
            ) : applications.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                  No applications match the selected filters.
                </td>
              </tr>
            ) : (
              applications.map((app) => (
                <tr key={app.id} className="hover:bg-[#FCFCFD]">
                  <td className="px-4 py-3 font-mono font-bold text-[#14171F]">{app.id}</td>
                  <td className="px-4 py-3 font-bold text-[#14171F]">{app.businessInfo.businessName || 'Draft'}</td>
                  <td className="px-4 py-3">{app.ownerSnapshot.fullName}</td>
                  <td className="px-4 py-3 tabular-nums">{app.ownerSnapshot.phone}</td>
                  <td className="px-4 py-3">{app.businessInfo.category}</td>
                  <td className="px-4 py-3">
                    {app.businessInfo.city}, {app.businessInfo.country}
                  </td>
                  <td className="px-4 py-3 font-semibold">{app.subscriptionSelection.planName}</td>
                  <td className="px-4 py-3 font-semibold">{app.paymentStatus}</td>
                  <td className="px-4 py-3 font-bold text-[#FF5A00]">{app.status}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-500">
                    {app.submittedAt ? new Date(app.submittedAt).toLocaleDateString() : 'Draft'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/admin/applications/${app.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF1E8] text-[#FF5A00] font-bold hover:bg-[#FFE2CF]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Review</span>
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

const DETAIL_TABS = [
  'Overview',
  'Owner',
  'Business Details',
  'Branches',
  'Subscription',
  'Payment',
  'Documents',
  'Review History',
  'Audit History',
] as const;

export function AdminApplicationDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAdminAuth();

  const [application, setApplication] = useState<BusinessApplication | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditLogEntry[]>([]);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [activeTab, setActiveTab] = useState<(typeof DETAIL_TABS)[number]>('Overview');
  const [activeActionModal, setActiveActionModal] = useState<'none' | 'approve' | 'changes' | 'reject'>('none');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Approval Form state
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [subStart, setSubStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [subEnd, setSubEnd] = useState(() => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
  const [activateSubNow, setActivateSubNow] = useState(true);
  const [approvalNotes, setApprovalNotes] = useState('');
  const [confirmChecklist, setConfirmChecklist] = useState(false);

  // Request Changes Form state
  const [correctionsText, setCorrectionsText] = useState('');
  const [changesDesc, setChangesDesc] = useState('');
  const [docsRequestedText, setDocsRequestedText] = useState('');

  // Reject Form state
  const [rejectReason, setRejectReason] = useState('');
  const [rejectNotes, setRejectNotes] = useState('');

  const loadDetail = useCallback(() => {
    if (!id) return;
    setLoading(true);
    adminApi
      .getApplication(id)
      .then((res) => {
        setApplication(res.application);
        setPayment(res.payment);
        setBusiness(res.business);
        setSubscription(res.subscription);
        setAuditHistory(res.auditHistory);
        setPlans(res.plans);
        setSelectedPlanId(res.application.subscriptionSelection.planId);
        setBillingCycle(res.application.subscriptionSelection.billingCycle);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load dossier'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;
    setSubmitting(true);
    try {
      await adminApi.approveApplication(application.id, {
        reviewerNotes: approvalNotes,
        selectedPlanId,
        billingCycle,
        subscriptionStart: subStart,
        subscriptionEnd: subEnd,
        activateSubscriptionNow: activateSubNow,
        confirmChecklist,
      });
      toast.success('Application approved & business provisioned transactionally');
      setActiveActionModal('none');
      loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;
    setSubmitting(true);
    try {
      await adminApi.requestChanges(application.id, {
        requiredCorrections: correctionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        description: changesDesc,
        documentsRequested: docsRequestedText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        reviewerNotes: changesDesc,
      });
      toast.success('Requested changes sent to business owner');
      setActiveActionModal('none');
      loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;
    setSubmitting(true);
    try {
      await adminApi.rejectApplication(application.id, {
        reason: rejectReason,
        reviewerNotes: rejectNotes,
      });
      toast.success('Application rejected');
      setActiveActionModal('none');
      loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rejection failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !application) {
    return <div className="py-12 text-center text-xs text-slate-500">Loading application dossier...</div>;
  }

  const canReviewActions = !['Active', 'Rejected'].includes(application.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/admin/applications" className="text-xs font-bold text-[#FF5A00] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Applications
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">
              {application.businessInfo.businessName || application.id}
            </h1>
            <span className="text-xs font-mono font-bold text-slate-500">{application.id}</span>
            <span className="text-xs font-extrabold text-[#FF5A00]">{application.status}</span>
          </div>
        </div>

        {canReviewActions && (
          <div className="flex flex-wrap items-center gap-2.5">
            {hasPermission('approve_applications') && (
              <button
                type="button"
                onClick={() => setActiveActionModal('approve')}
                className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve</span>
              </button>
            )}
            {hasPermission('request_changes') && (
              <button
                type="button"
                onClick={() => setActiveActionModal('changes')}
                className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Request Changes
              </button>
            )}
            {hasPermission('reject_applications') && (
              <button
                type="button"
                onClick={() => setActiveActionModal('reject')}
                className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Inline Decision Forms */}
      {activeActionModal === 'approve' && (
        <form onSubmit={handleApprove} className="rounded-2xl border-2 border-emerald-500 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-extrabold text-[#14171F]">
              Transactional Business Approval &amp; Subscription Provisioning
            </h2>
            <button type="button" onClick={() => setActiveActionModal('none')} className="text-xs text-slate-500 cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <label className="space-y-1 font-semibold">
              <span>Selected Plan</span>
              <select
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (${p.monthlyPrice}/mo)
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>Billing Cycle</span>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              >
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
              </select>
            </label>
            <label className="space-y-1 font-semibold">
              <span>Subscription Start</span>
              <input
                type="date"
                value={subStart}
                onChange={(e) => setSubStart(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Subscription End</span>
              <input
                type="date"
                value={subEnd}
                onChange={(e) => setSubEnd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold">
            <span>Reviewer Notes</span>
            <textarea
              rows={2}
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              placeholder="Compliance verification summary..."
              className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
            />
          </label>

          <div className="flex flex-col gap-2 text-xs">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={activateSubNow}
                onChange={(e) => setActivateSubNow(e.target.checked)}
                className="accent-[#FF5A00]"
              />
              <span>
                Activate subscription entitlement now (requires Verified payment unless plan includes free trial; otherwise provisions as Approved / Pending Payment)
              </span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-emerald-800 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={confirmChecklist}
                onChange={(e) => setConfirmChecklist(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>
                I confirm owner verification, business registration details, and subscription terms are valid.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            {submitting ? 'Executing Transaction...' : 'Confirm & Provision Business'}
          </button>
        </form>
      )}

      {activeActionModal === 'changes' && (
        <form onSubmit={handleRequestChanges} className="rounded-2xl border-2 border-amber-400 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-extrabold text-[#14171F]">Request Application Changes</h2>
            <button type="button" onClick={() => setActiveActionModal('none')} className="text-xs text-slate-500 cursor-pointer">
              Close
            </button>
          </div>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Description for Owner *</span>
            <textarea
              required
              rows={3}
              value={changesDesc}
              onChange={(e) => setChangesDesc(e.target.value)}
              placeholder="Explain what needs correction..."
              className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1 font-semibold">
              <span>Required Corrections (one per line)</span>
              <textarea
                rows={3}
                value={correctionsText}
                onChange={(e) => setCorrectionsText(e.target.value)}
                placeholder="Update tax registration number&#10;Confirm branch address"
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              />
            </label>
            <label className="space-y-1 font-semibold">
              <span>Documents Requested (one per line)</span>
              <textarea
                rows={3}
                value={docsRequestedText}
                onChange={(e) => setDocsRequestedText(e.target.value)}
                placeholder="Clear copy of Trade License"
                className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Set Needs Changes & Notify Owner'}
          </button>
        </form>
      )}

      {activeActionModal === 'reject' && (
        <form onSubmit={handleReject} className="rounded-2xl border-2 border-red-500 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-extrabold text-[#14171F]">Reject Application</h2>
            <button type="button" onClick={() => setActiveActionModal('none')} className="text-xs text-slate-500 cursor-pointer">
              Close
            </button>
          </div>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Rejection Reason *</span>
            <input
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Unverifiable trade registration or duplicate submission"
              className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
            />
          </label>
          <label className="block space-y-1 text-xs font-semibold">
            <span>Internal Reviewer Notes</span>
            <textarea
              rows={2}
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
          >
            {submitting ? 'Rejecting...' : 'Confirm Rejection'}
          </button>
        </form>
      )}

      {/* 9-Tab Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#ECEEF2]">
        {DETAIL_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-2.5 text-xs font-bold whitespace-nowrap cursor-pointer border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-[#FF5A00] text-[#FF5A00]'
                : 'border-transparent text-slate-500 hover:text-[#14171F]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 text-xs space-y-4">
        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#ECEEF2] border border-[#ECEEF2] rounded-xl overflow-hidden">
            <div className="p-4 space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">Business &amp; Org Type</div>
              <div className="font-bold text-sm text-[#14171F]">{application.businessInfo.businessName}</div>
              <div className="text-slate-600">
                {application.organizationType} · {application.businessInfo.category}
              </div>
            </div>
            <div className="p-4 space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">Selected Subscription</div>
              <div className="font-bold text-sm text-[#FF5A00] tabular-nums">
                {application.subscriptionSelection.planName} ({application.subscriptionSelection.currency}{' '}
                {application.subscriptionSelection.totalPayable}/{application.subscriptionSelection.billingCycle})
              </div>
              <div className="text-slate-600">Payment: {application.paymentStatus}</div>
            </div>
            <div className="p-4 space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">Provisioned Entity</div>
              <div className="font-bold text-sm text-[#14171F]">
                {business ? `${business.id} (${business.status})` : 'Not provisioned yet'}
              </div>
              <div className="text-slate-600">
                {subscription ? `Sub ${subscription.id}: ${subscription.status}` : 'No active subscription'}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'Owner' && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#ECEEF2]">
            {[
              { label: 'Full Name', value: application.ownerSnapshot.fullName },
              { label: 'Owner ID', value: <span className="font-mono">{application.ownerId}</span> },
              { label: 'Phone', value: application.ownerSnapshot.phone },
              { label: 'Email', value: application.ownerSnapshot.email },
            ].map((row) => (
              <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                <dd className="text-[13px] font-semibold text-[#14171F]">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === 'Business Details' && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#ECEEF2]">
            {[
              { label: 'Business Name', value: application.businessInfo.businessName },
              { label: 'Legal Name', value: application.businessInfo.legalName || '—' },
              { label: 'Category', value: application.businessInfo.category },
              { label: 'Org Type', value: application.organizationType },
              { label: 'Registration Number', value: application.businessInfo.registrationNumber || '—' },
              { label: 'Tax Number', value: application.businessInfo.taxNumber || '—' },
              { label: 'Country & City', value: `${application.businessInfo.city}, ${application.businessInfo.country}` },
              { label: 'Operational Setup', value: `${application.operationalSetup.defaultCurrency} · ${application.operationalSetup.timezone} · ${application.operationalSetup.language.toUpperCase()}` },
            ].map((row) => (
              <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                <dd className="text-[13px] font-semibold text-[#14171F]">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === 'Branches' && (
          <div className="divide-y divide-[#ECEEF2]">
            {application.branches.map((br) => (
              <div key={br.id} className="py-3.5 flex flex-wrap justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold text-[#14171F]">{br.name}</div>
                  <div className="text-slate-500 mt-0.5">{br.address || '—'} · {br.city}, {br.country}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-[#14171F]">Manager: {br.manager || '—'}</div>
                  <div className="text-slate-500 mt-0.5">{br.phone}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Subscription' && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-[#ECEEF2]">
            {[
              { label: 'Plan', value: application.subscriptionSelection.planName },
              { label: 'Billing Cycle', value: application.subscriptionSelection.billingCycle },
              { label: 'Total Payable', value: <span className="tabular-nums">{application.subscriptionSelection.currency} {application.subscriptionSelection.totalPayable}</span> },
              { label: 'Trial Period', value: `${application.subscriptionSelection.trialDays} days` },
            ].map((row) => (
              <div key={row.label} className="py-3 px-2 border-b border-[#ECEEF2] flex flex-col gap-1">
                <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-400">{row.label}</dt>
                <dd className="text-[13px] font-semibold text-[#14171F]">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === 'Payment' && (
          payment ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-[#14171F]">{payment.invoiceNumber} · {payment.provider}</div>
                  <div className="text-slate-500 mt-0.5">Ref: <span className="font-mono">{payment.referenceNumber}</span> · Status: <strong>{payment.status}</strong></div>
                </div>
                <Link to={`/admin/payments/${payment.id}`} className="h-9 px-4 rounded-xl bg-[#FF5A00] text-white font-bold inline-flex items-center whitespace-nowrap">
                  Open Payment Verification
                </Link>
              </div>
              {payment.proofDataUrl && (
                <img src={payment.proofDataUrl} alt="Payment proof" className="max-h-72 rounded-xl border border-[#ECEEF2]" />
              )}
            </div>
          ) : (
            <div className="text-slate-500">No payment record submitted yet.</div>
          )
        )}

        {activeTab === 'Documents' && (
          application.documents.length > 0 ? (
            <div className="divide-y divide-[#ECEEF2]">
              {application.documents.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#14171F]">{doc.label}</div>
                    <div className="text-slate-500 mt-0.5">{doc.fileName}</div>
                  </div>
                  <span className="text-slate-400 tabular-nums">{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-slate-500">No supporting documents attached.</div>
          )
        )}

        {activeTab === 'Review History' && (
          <div className="divide-y divide-[#ECEEF2]">
            {application.reviewHistory.map((ev) => (
              <div key={ev.id} className="py-3.5 space-y-1">
                <div className="flex justify-between gap-3">
                  <span className="font-bold text-[#14171F]">{ev.action}</span>
                  <span className="text-slate-400 tabular-nums shrink-0">{new Date(ev.timestamp).toLocaleString()}</span>
                </div>
                <div className="text-slate-600">{ev.notes}</div>
                <div className="text-slate-400">{ev.actorName} ({ev.actorRole}) · {ev.fromStatus} → {ev.toStatus}</div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Audit History' && (
          <div className="divide-y divide-[#ECEEF2]">
            {auditHistory.map((log) => (
              <div key={log.id} className="py-3 flex justify-between gap-4">
                <div>
                  <div className="font-bold text-[#14171F]">{log.summary}</div>
                  <div className="text-slate-400 mt-0.5">{log.action} · {log.actorName}</div>
                </div>
                <div className="text-slate-400 shrink-0 tabular-nums">{new Date(log.timestamp).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
