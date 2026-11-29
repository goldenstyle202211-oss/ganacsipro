import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Globe,
  HelpCircle,
  Layers,
  Mail,
  MapPin,
  Phone,
  Rocket,
  Send,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { BillingCycle, PlanRecord, publicApi } from '@/src/lib/platformApi';
import { WebsiteShell } from './WebsiteShell';
import { FAQ_ITEMS, WEBSITE_FEATURES, WEBSITE_SOLUTIONS } from './websiteData';
import { FEATURE_ICON_MAP, IconMedallion, SOLUTION_ICON_MAP } from './websiteIcons';

export function FeaturesCatalogPage() {
  const { slug } = useParams();
  const activeFeature = slug ? WEBSITE_FEATURES.find((f) => f.slug === slug) : null;

  return (
    <WebsiteShell>
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 space-y-10">
        {activeFeature ? (
          <div className="space-y-8">
            <Link to="/features" className="text-xs font-bold text-[var(--brand-primary)] hover:underline">
              ← Back to all 14 features
            </Link>

            <div className="rounded-3xl border border-[#ECEEF2] bg-white p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8 items-center">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <IconMedallion
                    icon={FEATURE_ICON_MAP[activeFeature.slug] || Layers}
                    variant="solid"
                    size="md"
                  />
                  <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                    GANACSIPRO MODULE
                  </div>
                </div>
                <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
                  {activeFeature.title}
                </h1>
                <p className="text-base text-slate-600 leading-relaxed">{activeFeature.summary}</p>
                <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeFeature.highlights.map((h) => (
                    <div key={h} className="flex items-center gap-2.5 text-xs font-semibold text-[#14171F]">
                      <span className="w-5 h-5 rounded-full bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                      </span>
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 flex flex-wrap gap-3">
                  <Link
                    to="/register"
                    className="px-6 py-3 min-h-[44px] rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2"
                  >
                    <span>Start With {activeFeature.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/pricing"
                    className="px-5 py-3 min-h-[44px] inline-flex items-center rounded-full border border-[#ECEEF2] bg-[#FCFCFD] text-xs font-bold text-[#14171F] hover:border-[var(--brand-primary)]/40"
                  >
                    Compare Plans
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-6 space-y-4">
                <IconMedallion
                  icon={FEATURE_ICON_MAP[activeFeature.slug] || Layers}
                  variant="soft"
                  size="lg"
                />
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {activeFeature.metricsLabel}
                </div>
                <div className="font-heading text-lg font-extrabold text-[#14171F]">
                  Included in Web Business Portal &amp; Mobile App
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Module availability scales cleanly by subscription tier and role permissions set by your business owner.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
            PLATFORM MODULES
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
            {activeFeature ? 'Explore other GanacsiPro features' : '14 Integrated Business Modules'}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Every sale, purchase, expense, payroll run, and stock adjustment flows cleanly into one synchronized system.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WEBSITE_FEATURES.map((feat) => {
            const Icon = FEATURE_ICON_MAP[feat.slug] || Layers;
            const isSelected = activeFeature?.slug === feat.slug;
            return (
              <Link
                key={feat.slug}
                to={`/features/${feat.slug}`}
                className={`group rounded-2xl border p-6 flex flex-col justify-between gap-4 transition-all duration-200 ${
                  isSelected
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-surface-accent)]'
                    : 'border-[#ECEEF2] bg-white hover:border-[var(--brand-primary)]/50 hover:-translate-y-0.5'
                }`}
              >
                <div className="space-y-3.5">
                  <IconMedallion icon={Icon} variant={isSelected ? 'solid' : 'soft'} size="md" interactive={!isSelected} />
                  <div className="space-y-1.5">
                    <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{feat.title}</h2>
                    <p className="text-xs font-semibold text-[var(--brand-primary)]">{feat.tagline}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{feat.summary}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[var(--brand-primary)] inline-flex items-center gap-1">
                  Explore {feat.title} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </WebsiteShell>
  );
}

export function SolutionsCatalogPage() {
  const { slug } = useParams();
  const activeSolution = slug ? WEBSITE_SOLUTIONS.find((s) => s.slug === slug) : null;

  return (
    <WebsiteShell>
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 space-y-10">
        {activeSolution ? (
          <div className="space-y-6">
            <Link to="/solutions" className="text-xs font-bold text-[var(--brand-primary)] hover:underline">
              ← Back to all 11 industry solutions
            </Link>
            <div className="rounded-3xl border border-[#ECEEF2] bg-white p-6 sm:p-10 space-y-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <IconMedallion
                    icon={SOLUTION_ICON_MAP[activeSolution.slug] || Building2}
                    variant="solid"
                    size="md"
                  />
                  <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                    INDUSTRY SOLUTION
                  </div>
                </div>
                <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
                  GanacsiPro for {activeSolution.title}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
                  {activeSolution.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-5 space-y-3">
                  <div className="font-heading text-sm font-bold text-[#14171F]">Daily Workflows Supported</div>
                  <ul className="space-y-2">
                    {activeSolution.workflows.map((w) => (
                      <li key={w} className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="w-5 h-5 rounded-full bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                        </span>
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-5 space-y-3">
                  <div className="font-heading text-sm font-bold text-[#14171F]">Recommended Modules</div>
                  <div className="flex flex-wrap gap-2">
                    {activeSolution.recommendedModules.map((mod) => (
                      <span
                        key={mod}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#ECEEF2] text-xs font-bold text-[#14171F]"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <Link
                  to="/register"
                  className="px-6 py-3 min-h-[44px] rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2"
                >
                  <span>Register a {activeSolution.title} Business</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        <div className="space-y-2">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
            SOLUTIONS BY SECTOR
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
            Purpose-built for 11 Business Categories
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {WEBSITE_SOLUTIONS.map((sol) => {
            const Icon = SOLUTION_ICON_MAP[sol.slug] || Building2;
            const isSelected = activeSolution?.slug === sol.slug;
            return (
              <Link
                key={sol.slug}
                to={`/solutions/${sol.slug}`}
                className={`group rounded-2xl border p-6 flex flex-col justify-between gap-4 transition-all duration-200 ${
                  isSelected
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-surface-accent)]'
                    : 'border-[#ECEEF2] bg-white hover:border-[var(--brand-primary)]/50 hover:-translate-y-0.5'
                }`}
              >
                <div className="space-y-3.5">
                  <IconMedallion icon={Icon} variant={isSelected ? 'solid' : 'soft'} size="md" interactive={!isSelected} />
                  <div className="space-y-1.5">
                    <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{sol.title}</h2>
                    <p className="text-xs font-semibold text-[var(--brand-primary)]">{sol.tagline}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{sol.summary}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[var(--brand-primary)] inline-flex items-center gap-1">
                  View Solution <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </WebsiteShell>
  );
}

export function PricingPage() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [billing, setBilling] = useState<BillingCycle>('monthly');

  useEffect(() => {
    publicApi
      .bootstrap()
      .then((res) => setPlans(res.plans))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <WebsiteShell>
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
              SUBSCRIPTION PLANS
            </div>
            <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
              Flexible pricing governed dynamically from Super Admin
            </h1>
            <p className="text-sm text-slate-600">
              Select a plan to begin the 10-step business registration process. Support for ZAAD, eDahab, and Bank Transfer.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-full border border-[#ECEEF2] bg-white self-start">
            <button
              type="button"
              onClick={() => setBilling('monthly')}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                billing === 'monthly' ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]' : 'text-slate-600'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBilling('annual')}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                billing === 'annual' ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]' : 'text-slate-600'
              }`}
            >
              Annual
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-96 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((plan) => {
              const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl bg-white p-6 flex flex-col justify-between ${
                    plan.highlighted ? 'border-2 border-[var(--brand-primary)]' : 'border border-[#ECEEF2]'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <h2 className="font-heading text-xl font-extrabold text-[#14171F]">{plan.name}</h2>
                      <p className="text-xs text-slate-500 mt-1">{plan.tagline}</p>
                    </div>
                    <div className="pt-3 border-t border-[#ECEEF2]">
                      <div className="font-heading text-3xl font-extrabold text-[#14171F] tabular-nums">
                        {plan.currency} {price}
                        <span className="text-xs font-normal text-slate-500">
                          /{billing === 'annual' ? 'yr' : 'mo'}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--brand-primary)] mt-1">
                        {plan.trialDays > 0 ? `${plan.trialDays}-day free trial` : 'No trial period'} · {plan.supportLevel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FCFCFD] border border-[#ECEEF2] p-3 text-[11px] space-y-1 text-slate-600 tabular-nums">
                      <div>Users: Up to {plan.limits.maxUsers}</div>
                      <div>Branches: Up to {plan.limits.maxBranches}</div>
                      <div>Warehouses: Up to {plan.limits.maxWarehouses}</div>
                      <div>Products: Up to {plan.limits.maxProducts.toLocaleString()}</div>
                    </div>
                    <ul className="space-y-2">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                          <Check className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/register?plan=${encodeURIComponent(plan.id)}&cycle=${billing}`)}
                    className={`mt-6 w-full py-2.5 rounded-full text-xs font-bold cursor-pointer ${
                      plan.highlighted
                        ? 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)]'
                        : 'border border-[#ECEEF2] bg-[#FCFCFD] text-[#14171F] hover:border-[var(--brand-primary)]'
                    }`}
                  >
                    Get Started with {plan.name}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </WebsiteShell>
  );
}

export function HowItWorksPage() {
  return (
    <WebsiteShell>
      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="space-y-2">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
            ONBOARDING WORKFLOW
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
            How GanacsiPro Registration, Payment &amp; Activation Works
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every business goes through structured identity verification, manual mobile-money/bank confirmation, and reviewer approval so merchants launch cleanly.
          </p>
        </div>

        <div className="space-y-4">
          {[
            {
              icon: UserPlus,
              title: '1. Owner Account Registration',
              body: 'Create your owner credentials once to sync seamlessly across the Website Wizard, Business Portal, and Mobile App.',
            },
            {
              icon: Building2,
              title: '2. Business & Branch Setup',
              body: 'Provide legal registration details, upload your logo, pick organization type, add branches up to plan limits, and choose USD/SOS/SLS and Africa/Mogadishu defaults.',
            },
            {
              icon: CreditCard,
              title: '3. Live Subscription Selection & Manual Payment',
              body: 'Select a database-backed plan, review the generated invoice, and submit your ZAAD, eDahab, or Bank Transfer transaction reference and proof upload.',
            },
            {
              icon: Rocket,
              title: '4. Finance Verification & Compliance Review',
              body: 'Our Finance Admin verifies your payment reference and an Application Reviewer approves your dossier—separate from subscription activation—before unlocking the Business Portal and Mobile App.',
            },
          ].map((step) => (
            <div key={step.title} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 flex flex-col sm:flex-row sm:items-start gap-4">
              <IconMedallion icon={step.icon} variant="soft" size="md" />
              <div className="space-y-1.5">
                <h2 className="font-heading text-lg font-bold text-[#14171F]">{step.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div>
          <Link
            to="/register"
            className="px-6 py-3 min-h-[44px] rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2"
          >
            Start 10-Step Registration <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </WebsiteShell>
  );
}

export function AboutPage() {
  return (
    <WebsiteShell>
      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-3">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">ABOUT US</div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#14171F]">
            Built for modern Somali commerce
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            GanacsiPro brings enterprise-grade POS, multi-warehouse inventory, customer credit tracking, ZAAD/eDahab/Bank settlements, double-entry accounting, and staff payroll to merchants across Somalia, Somaliland, and East Africa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Globe,
              title: 'Local Reality First',
              desc: 'Native USD, SOS, and configurable SLS handling with Africa/Mogadishu timezones and bilingual Somali/English workflows.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified Governance',
              desc: 'Structured owner onboarding, real manual payment verification, and immutable Super Admin audit trails.',
            },
            {
              icon: Smartphone,
              title: 'Every Device Synced',
              desc: 'Seamless operations whether cashiers ring sales on Android/iOS mobile screens or finance teams close books on desktop.',
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-3.5">
              <IconMedallion icon={item.icon} variant="soft" size="md" />
              <div className="space-y-1.5">
                <h2 className="font-heading text-base font-bold text-[#14171F]">{item.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </WebsiteShell>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [topic, setTopic] = useState('Sales & Plans');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await publicApi.submitContact({ name, email, phone, businessName, topic, message });
      setSubmittedId(res.inquiryId);
      toast.success('Inquiry sent to the GanacsiPro team');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WebsiteShell>
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10">
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">CONTACT US</div>
            <h1 className="font-heading text-3xl font-extrabold text-[#14171F]">
              Talk with our onboarding &amp; support team
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Questions about multi-branch migration, Enterprise pricing, or payment verification? Send a message directly to our platform support desk.
            </p>
          </div>

          <div className="space-y-3.5 text-xs text-slate-600">
            <div className="flex items-center gap-3.5">
              <IconMedallion icon={Mail} variant="soft" size="sm" />
              <span className="font-medium text-[#14171F]">support@ganacsipro.com</span>
            </div>
            <div className="flex items-center gap-3.5">
              <IconMedallion icon={Phone} variant="soft" size="sm" />
              <span className="font-medium text-[#14171F]">+252 63 4000100</span>
            </div>
            <div className="flex items-center gap-3.5">
              <IconMedallion icon={MapPin} variant="soft" size="sm" />
              <span className="font-medium text-[#14171F]">Mogadishu &amp; Hargeisa · Africa/Mogadishu</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 sm:p-8 space-y-4">
          {submittedId && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
              Message received (Ref: {submittedId}). Our team will follow up shortly.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-semibold">
              <span>Full Name *</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                placeholder="Ahmed Hassan"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Email Address *</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                placeholder="ahmed@business.so"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs font-semibold">
              <span>Phone / WhatsApp</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                placeholder="+252 61 ..."
              />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Topic</span>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
              >
                <option>Sales &amp; Plans</option>
                <option>Business Verification</option>
                <option>Payment Verification (ZAAD/eDahab)</option>
                <option>Technical Support</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold">
            <span>Business Name</span>
            <input
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
              placeholder="Optional business name"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold">
            <span>Message *</span>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
              placeholder="Tell us about your stores, branches, or question..."
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Sending...' : 'Send Message'}</span>
          </button>
        </form>
      </section>
    </WebsiteShell>
  );
}

export function FaqPage() {
  return (
    <WebsiteShell>
      <section className="max-w-[900px] mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>HELP CENTER</span>
          </div>
          <h1 className="font-heading text-3xl font-extrabold text-[#14171F]">Frequently Asked Questions</h1>
        </div>
        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <div key={item.question} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-2">
              <h2 className="font-heading text-base font-bold text-[#14171F]">{item.question}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.answer}</p>
            </div>
          ))}
        </div>
      </section>
    </WebsiteShell>
  );
}
