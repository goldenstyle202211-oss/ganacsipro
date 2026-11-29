import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { ownerApi } from '@/src/lib/platformApi';
import { useAppStore } from '@/src/store/AppStore';
import { WebsiteShell } from './WebsiteShell';

export function WebsiteLoginPage() {
  const navigate = useNavigate();
  const { syncBackendOwnerSession } = useAppStore();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await ownerApi.login({ identifier, password });
      syncBackendOwnerSession({
        owner: res.owner,
        applications: res.applications,
        businesses: res.businesses,
        subscriptions: res.subscriptions,
        payments: res.payments,
        supportTickets: res.supportTickets,
      });
      toast.success(`Welcome back, ${res.owner.fullName}`);
      navigate('/business/dashboard');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <WebsiteShell>
      <section className="max-w-[1040px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div className="rounded-3xl border border-[#ECEEF2] bg-white p-7 sm:p-9 space-y-6">
          <div className="space-y-1.5">
            <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
              OWNER &amp; APPLICATION ACCESS
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#14171F]">
              Sign in to GanacsiPro
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              Continue a saved business registration, check review status, or enter your active workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5 text-xs font-semibold text-[#14171F]">
              <span>Registered Email or Phone</span>
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="owner@business.so or +252 63 ..."
                className="w-full px-4 py-3 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-[#14171F]">
              <span>Password</span>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-3 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{loading ? 'Signing in...' : 'Sign In & Check Status'}</span>
            </button>
          </form>

          <div className="pt-4 border-t border-[#ECEEF2] flex items-center justify-between text-xs text-slate-600">
            <span>New merchant?</span>
            <Link to="/register" className="font-bold text-[var(--brand-primary)] hover:underline">
              Start 10-Step Registration →
            </Link>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-[var(--brand-primary)]" />
              <h2 className="font-heading text-base font-bold text-[#14171F]">Business Web Portal</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Staff and owners of active workspaces can sign directly into POS, inventory, accounting, and branch management.
            </p>
            <Link
              to="/business/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              Open Business Portal Login <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-[var(--brand-primary)]" />
              <h2 className="font-heading text-base font-bold text-[#14171F]">Mobile POS &amp; Store App</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Launch the Android/iOS mobile app interface for cashiers, stock counters, and field managers.
            </p>
            <Link
              to="/mobile"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              Launch Mobile App <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-primary)]" />
              <h2 className="font-heading text-base font-bold text-[#14171F]">Super Admin Console</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Platform reviewers, finance verifiers, and super administrators manage applications, payments, and live plan pricing.
            </p>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline"
            >
              Open Super Admin Sign In <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </WebsiteShell>
  );
}

interface LegalDocProps {
  type: 'terms' | 'privacy' | 'subscription-terms' | 'refund-policy';
}

const LEGAL_COPY: Record<
  LegalDocProps['type'],
  { kicker: string; title: string; updated: string; sections: { heading: string; body: string }[] }
> = {
  terms: {
    kicker: 'LEGAL AGREEMENT',
    title: 'Terms of Service',
    updated: 'Effective 2026',
    sections: [
      {
        heading: '1. Platform Access & Organization Accounts',
        body: 'GanacsiPro provides cloud and mobile business operations software subject to verified owner identity, compliance review, and an active subscription plan.',
      },
      {
        heading: '2. Accurate Business Registration',
        body: 'Business owners must submit truthful legal details, valid contact channels, and legitimate trade licenses or registration identifiers where requested.',
      },
      {
        heading: '3. Acceptable Use & Multi-User Access',
        body: 'Owners are responsible for role permissions granted to cashiers, accountants, and branch managers within their provisioned organization.',
      },
    ],
  },
  privacy: {
    kicker: 'DATA GOVERNANCE',
    title: 'Privacy Policy',
    updated: 'Effective 2026',
    sections: [
      {
        heading: '1. Data We Collect',
        body: 'We process owner registration details, verification timestamps, business branch records, and payment proof submissions strictly to operate and secure your workspace.',
      },
      {
        heading: '2. Security & Audit Integrity',
        body: 'Administrative actions, payment verifications, and approvals are logged in an immutable audit trail with least-privilege RBAC enforcement.',
      },
    ],
  },
  'subscription-terms': {
    kicker: 'BILLING & ENTITLEMENTS',
    title: 'Subscription Terms',
    updated: 'Effective 2026',
    sections: [
      {
        heading: '1. Plan Pricing & Limits',
        body: 'Subscription fees, trial durations, user seats, branch limits, and module entitlements are governed by the active plan configured in the platform catalog at registration or renewal.',
      },
      {
        heading: '2. Approval vs Activation',
        body: 'Application approval provisions your organization identity. Paid subscription entitlements activate only once manual ZAAD, eDahab, or Bank Transfer verification is confirmed by Finance.',
      },
      {
        heading: '3. Grace Periods & Suspension',
        body: 'Expired invoices enter the configured grace period before workspace suspension. Data remains preserved while renewals are completed.',
      },
    ],
  },
  'refund-policy': {
    kicker: 'PAYMENTS & REFUNDS',
    title: 'Refund Policy',
    updated: 'Effective 2026',
    sections: [
      {
        heading: '1. Unapproved or Rejected Applications',
        body: 'If a paid registration application is rejected during compliance review prior to workspace activation, Finance Admins process a manual refund back via the original ZAAD, eDahab, or Bank channel.',
      },
      {
        heading: '2. Duplicate Transfers',
        body: 'Verified duplicate subscription transfers are eligible for full manual refund or credit balance allocation to upcoming billing cycles.',
      },
    ],
  },
};

export function LegalDocumentPage({ type }: LegalDocProps) {
  const doc = LEGAL_COPY[type];
  return (
    <WebsiteShell>
      <section className="max-w-[860px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2 pb-6 border-b border-[#ECEEF2]">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">{doc.kicker}</div>
          <h1 className="font-heading text-3xl font-extrabold text-[#14171F]">{doc.title}</h1>
          <div className="text-xs text-slate-500">{doc.updated}</div>
        </div>

        <div className="space-y-6">
          {doc.sections.map((s) => (
            <div key={s.heading} className="space-y-2">
              <h2 className="font-heading text-lg font-bold text-[#14171F]">{s.heading}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
    </WebsiteShell>
  );
}
