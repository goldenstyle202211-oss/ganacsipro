import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Globe,
  HelpCircle,
  Layers,
  Package,
  Printer,
  Rocket,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import { BillingCycle, PlanRecord, PublicMerchantSummary, publicApi } from '@/src/lib/platformApi';
import { WebsiteShell } from './WebsiteShell';
import { FAQ_ITEMS, WEBSITE_FEATURES, WEBSITE_SOLUTIONS } from './websiteData';
import { FEATURE_ICON_MAP, IconMedallion, SOLUTION_ICON_MAP } from './websiteIcons';

const HERO_SHOWCASE_IMAGE = '/assets/aistudio/C0E1216B-0869-4D3D-9967-34E79EF0BE71_747d3955.png';
const DETAIL_SHOWCASE_IMAGE = '/assets/aistudio/2A1C11DD-F6DE-427F-BFA0-CCB3A89445A4_c17466c3.png';

export function LandingWebsitePage() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [activeMerchants, setActiveMerchants] = useState<PublicMerchantSummary[]>([]);
  const [platformStats, setPlatformStats] = useState({ activeBusinesses: 0, totalBranches: 0 });
  const [plansLoading, setPlansLoading] = useState(true);
  const [billing, setBilling] = useState<BillingCycle>('monthly');
  const [activeDetailTab, setActiveDetailTab] = useState<string>('pos');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [opsImgFailed, setOpsImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    publicApi
      .bootstrap()
      .then((res) => {
        if (!active) return;
        setPlans(res.plans);
        setActiveMerchants(res.activeMerchants || []);
        if (res.stats) {
          setPlatformStats({
            activeBusinesses: res.stats.activeBusinesses,
            totalBranches: res.stats.totalBranches,
          });
        }
      })
      .catch(() => {
        if (active) setPlans([]);
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const detailFeature =
    WEBSITE_FEATURES.find((f) => f.slug === activeDetailTab) || WEBSITE_FEATURES[0];
  const DetailFeatureIcon = FEATURE_ICON_MAP[detailFeature.slug] || Layers;

  const handleSelectPlan = (planId: string) => {
    navigate(`/register?plan=${encodeURIComponent(planId)}&cycle=${billing}`);
  };

  return (
    <WebsiteShell>
      {/* 1. HERO */}
      <section className="relative overflow-hidden bg-white border-b border-[#ECEEF2]">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:block absolute top-0 right-0 w-[44%] h-[92%] rounded-bl-[150px] bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))]"
        />

        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase text-[var(--brand-primary)]">
                <Layers className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                <span>GanacsiPro Commerce Platform</span>
              </div>

              <h1 className="font-heading text-[clamp(2.25rem,4.1vw,3.5rem)] font-extrabold tracking-tight leading-[1.06] text-[#14171F] [text-wrap:balance]">
                Ganacsigaaga. <span className="text-[var(--brand-primary)]">Hal meel.</span> Xakameyn buuxda.
              </h1>

              <p className="text-[15.5px] sm:text-base leading-relaxed text-slate-600 max-w-[50ch]">
                GanacsiPro waa nidaam casri ah oo kuu suurtagelinaya inaad hal meel ka maamusho iibka, alaabta, daymaha, kharashaadka, shaqaalaha iyo dhammaan hawlaha ganacsigaaga.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-3 pl-6 pr-2.5 py-2.5 min-h-[48px] rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-sm font-bold shadow-[0_16px_32px_-12px_var(--brand-primary-tint)] transition-all duration-200 whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <span className="w-8 h-8 rounded-full bg-white text-[var(--brand-accent-fg)] flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
                  </span>
                </Link>

                <Link
                  to="/features"
                  className="inline-flex items-center justify-center px-6 py-3 min-h-[48px] rounded-full border border-[#E2E6EE] bg-white text-sm font-semibold text-[#14171F] hover:border-[var(--brand-primary)]/50 hover:text-[var(--brand-primary)] transition-colors duration-200 whitespace-nowrap shrink-0"
                >
                  Explore Features
                </Link>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 font-medium">
                <Link
                  to="/business/login"
                  className="inline-flex items-center gap-2 py-1 hover:text-[var(--brand-primary)] transition-colors whitespace-nowrap"
                >
                  <Building2 className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={2} />
                  <span>Business Portal Sign In →</span>
                </Link>
                <Link
                  to="/mobile"
                  className="inline-flex items-center gap-2 py-1 hover:text-[var(--brand-primary)] transition-colors whitespace-nowrap"
                >
                  <Smartphone className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={2} />
                  <span>Mobile POS Preview →</span>
                </Link>
              </div>
            </div>

            {/* Hero Showcase Image */}
            <div className="relative flex justify-center lg:justify-end">
              <div className="w-full max-w-[420px] sm:max-w-[460px] lg:max-w-[480px] aspect-[4/5] rounded-[28px] overflow-hidden bg-[var(--brand-primary)] shadow-[0_32px_70px_-20px_rgba(15,23,42,0.38)] ring-1 ring-black/10">
                {!heroImgFailed ? (
                  <img
                    src={HERO_SHOWCASE_IMAGE}
                    alt="GanacsiPro mobile app and laptop business management showcase"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] p-8 flex flex-col items-center justify-center text-center gap-4">
                    <IconMedallion icon={Smartphone} variant="glass" size="lg" />
                    <div className="font-heading text-xl font-extrabold">GanacsiPro Mobile &amp; Web</div>
                    <p className="text-xs opacity-85 max-w-xs">
                      Maamul ganacsigaaga si casri ah goob kasta ood joogto.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. WHAT YOU GET */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="space-y-2.5 max-w-2xl mb-10">
          <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
            WHAT YOU GET
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F] [text-wrap:balance]">
            Built to replace spreadsheets, notebooks, and guesswork.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-5 rounded-3xl bg-[#14171F] text-white p-7 sm:p-8 flex flex-col justify-between gap-8 shadow-[0_24px_50px_-24px_rgba(20,23,31,0.45)]">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <IconMedallion icon={ShieldCheck} variant="solid" size="lg" />
                <span className="font-heading text-xs font-bold tracking-widest text-slate-400 tabular-nums">
                  01
                </span>
              </div>
              <h3 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
                Control Your Business.
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Track every cashier, branch counter, stock transfer, and approval permission from one disciplined control center built for multi-branch trade.
              </p>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 text-xs font-bold text-[var(--brand-primary-light)] hover:text-white transition-colors w-fit"
            >
              <span>Launch your control center</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-5">
            <div className="group rounded-3xl border border-[#ECEEF2] bg-white p-6 sm:p-7 flex flex-col sm:flex-row lg:items-center gap-5 hover:border-[var(--brand-primary)]/45 transition-all duration-200">
              <IconMedallion icon={BarChart3} variant="soft" size="lg" interactive />
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-lg font-extrabold text-[#14171F]">
                    Know Your Numbers.
                  </h3>
                  <span className="font-heading text-xs font-bold text-slate-400 tabular-nums">02</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  See net profit, receivables, payables, tax liabilities, and multi-currency USD, SOS, and SLS balances updated automatically.
                </p>
              </div>
            </div>

            <div className="group rounded-3xl border border-[#ECEEF2] bg-white p-6 sm:p-7 flex flex-col sm:flex-row lg:items-center gap-5 hover:border-[var(--brand-primary)]/45 transition-all duration-200">
              <IconMedallion icon={TrendingUp} variant="soft" size="lg" interactive />
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-lg font-extrabold text-[#14171F]">
                    Grow Faster.
                  </h3>
                  <span className="font-heading text-xs font-bold text-slate-400 tabular-nums">03</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Open new branches on the same system, manage supplier purchase orders cleanly, and empower staff across mobile POS and desktop.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. WHO GANACSIPRO IS FOR */}
      <section className="border-t border-[#ECEEF2] bg-white">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                WHO GANACSIPRO IS FOR
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
                Tailored workflows for 11 commerce &amp; service sectors
              </h2>
            </div>
            <Link
              to="/solutions"
              className="text-xs font-bold text-[var(--brand-primary)] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap shrink-0"
            >
              <span>View All Solutions</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {WEBSITE_SOLUTIONS.map((sol) => {
              const Icon = SOLUTION_ICON_MAP[sol.slug] || Building2;
              return (
                <Link
                  key={sol.slug}
                  to={`/solutions/${sol.slug}`}
                  className="group rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] hover:bg-white hover:border-[var(--brand-primary)]/45 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(20,23,31,0.18)] p-5 flex flex-col justify-between gap-4 transition-all duration-200"
                >
                  <div className="space-y-3.5">
                    <IconMedallion icon={Icon} variant="soft" size="md" interactive />
                    <div className="space-y-1">
                      <div className="font-heading text-base font-bold text-[#14171F] group-hover:text-[var(--brand-primary)] transition-colors">
                        {sol.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{sol.tagline}</p>
                    </div>
                  </div>
                  <div className="text-[11px] font-bold text-[var(--brand-primary)] inline-flex items-center gap-1">
                    <span>Explore</span>
                    <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. FEATURES YOU'LL LOVE */}
      <section className="border-t border-[#ECEEF2] bg-[#FCFCFD]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                FEATURES YOU&apos;LL LOVE
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
                14 interconnected modules under one workspace
              </h2>
            </div>
            <Link
              to="/features"
              className="text-xs font-bold text-[var(--brand-primary)] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Browse All 14 Modules</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {WEBSITE_FEATURES.map((feat) => {
              const Icon = FEATURE_ICON_MAP[feat.slug] || Layers;
              return (
                <Link
                  key={feat.slug}
                  to={`/features/${feat.slug}`}
                  className="group rounded-2xl border border-[#ECEEF2] bg-white p-4 sm:p-5 hover:border-[var(--brand-primary)]/45 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-20px_rgba(20,23,31,0.16)] transition-all duration-200 space-y-3"
                >
                  <IconMedallion icon={Icon} variant="soft" size="sm" interactive />
                  <div className="space-y-1">
                    <div className="font-heading text-sm font-bold text-[#14171F] group-hover:text-[var(--brand-primary)] transition-colors">
                      {feat.title}
                    </div>
                    <p className="text-xs text-slate-500 leading-snug">{feat.tagline}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. DETAILED FEATURES */}
      <section className="border-t border-[#ECEEF2] bg-white">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="space-y-1.5 max-w-xl">
            <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
              DETAILED FEATURES
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
              Explore how each department runs smoothly
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
            <div className="flex lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
              {['pos', 'inventory', 'accounting', 'customers', 'payroll', 'ai-assistant'].map((slug) => {
                const f = WEBSITE_FEATURES.find((item) => item.slug === slug);
                if (!f) return null;
                const TabIcon = FEATURE_ICON_MAP[f.slug] || Layers;
                const active = activeDetailTab === f.slug;
                return (
                  <button
                    key={f.slug}
                    type="button"
                    onClick={() => setActiveDetailTab(f.slug)}
                    className={`px-4 py-3 min-h-[44px] rounded-xl text-left text-xs font-bold whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer flex items-center gap-2.5 ${
                      active
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] shadow-[0_10px_22px_-10px_var(--brand-primary-tint)]'
                        : 'bg-[#FCFCFD] border border-[#ECEEF2] text-[#14171F] hover:border-[var(--brand-primary)]/45 hover:text-[var(--brand-primary)]'
                    }`}
                  >
                    <TabIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span>{f.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-3xl border border-[#ECEEF2] bg-[#FCFCFD] p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-6 lg:gap-8 items-center">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <IconMedallion icon={DetailFeatureIcon} variant="solid" size="md" />
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    {detailFeature.metricsLabel}
                  </div>
                </div>
                <h3 className="font-heading text-2xl sm:text-[26px] font-extrabold text-[#14171F]">
                  {detailFeature.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">{detailFeature.summary}</p>
                <ul className="space-y-2.5 pt-1">
                  {detailFeature.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2.5 text-xs sm:text-[13px] font-semibold text-[#14171F]">
                      <span className="w-5 h-5 rounded-full bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                      </span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  <Link
                    to={`/features/${detailFeature.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline"
                  >
                    <span>Open {detailFeature.title} details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#ECEEF2] bg-white w-full max-w-[380px] mx-auto aspect-[4/5] relative shadow-xs">
                {!opsImgFailed ? (
                  <img
                    src={DETAIL_SHOWCASE_IMAGE}
                    alt="GanacsiPro All-in-One Business Management Platform mobile screens"
                    referrerPolicy="no-referrer"
                    onError={() => setOpsImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#14171F] text-white p-6 flex flex-col items-center justify-center text-center gap-3">
                    <IconMedallion icon={DetailFeatureIcon} variant="glass" size="lg" />
                    <div className="text-xs font-bold">{detailFeature.title} · Real-Time Sync</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS */}
      <section className="border-t border-[#ECEEF2] bg-[#FCFCFD]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                HOW IT WORKS
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
                From account setup to verified branch activation
              </h2>
            </div>
            <Link
              to="/how-it-works"
              className="text-xs font-bold text-[var(--brand-primary)] inline-flex items-center gap-1.5 hover:underline whitespace-nowrap shrink-0"
            >
              <span>Read Onboarding Guide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                icon: UserPlus,
                title: 'Create Owner Account',
                desc: 'Register your owner profile once and sync across Web, Business Portal, and Mobile POS.',
              },
              {
                step: '02',
                icon: Building2,
                title: 'Configure Business & Branches',
                desc: 'Upload your logo, select organization type, branches, USD/SOS/SLS, and operational setup.',
              },
              {
                step: '03',
                icon: CreditCard,
                title: 'Choose Plan & Submit Payment',
                desc: 'Pick a live plan and submit ZAAD, eDahab, or Bank Transfer reference & proof.',
              },
              {
                step: '04',
                icon: Rocket,
                title: 'Review & Portal Launch',
                desc: 'Finance verifies payment, compliance approves your business, and your workspace activates.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="group rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-4 hover:border-[var(--brand-primary)]/45 transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <IconMedallion icon={item.icon} variant="soft" size="md" interactive />
                  <span className="font-heading text-xl font-extrabold text-[var(--brand-primary)]/80 tabular-nums">
                    {item.step}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-heading text-base font-bold text-[#14171F]">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. VERIFIED MERCHANTS & PLATFORM NETWORK */}
      <section className="border-t border-[#ECEEF2] bg-white">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                LIVE PLATFORM NETWORK
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
                Verified businesses powered by GanacsiPro
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
              <Globe className="w-4 h-4 text-[var(--brand-primary)]" strokeWidth={2} />
              <span>
                {platformStats.activeBusinesses} active business{platformStats.activeBusinesses === 1 ? '' : 'es'} ·{' '}
                {platformStats.totalBranches} branch{platformStats.totalBranches === 1 ? '' : 'es'}
              </span>
            </div>
          </div>

          {activeMerchants.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#E2E6EE] bg-[#FCFCFD] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <IconMedallion icon={Building2} variant="soft" size="md" className="hidden sm:flex" />
                <div className="space-y-1.5">
                  <div className="font-heading text-base font-bold text-[#14171F]">
                    No approved merchant showcases published yet
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
                    Only verified, active businesses approved through Super Admin compliance appear here. Register your business to launch your workspace across Web Portal and Mobile App.
                  </p>
                </div>
              </div>
              <Link
                to="/register"
                className="px-5 py-3 min-h-[44px] rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 self-start sm:self-auto whitespace-nowrap"
              >
                <span>Register Your Business</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {activeMerchants.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-6 flex flex-col justify-between gap-5"
                >
                  <div className="flex items-center gap-3.5">
                    {m.logo ? (
                      <img
                        src={m.logo}
                        alt={m.name}
                        className="w-12 h-12 rounded-xl object-contain bg-white border border-[#ECEEF2] p-1 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[linear-gradient(135deg,var(--brand-surface-accent),var(--brand-primary-soft))] text-[var(--brand-accent-fg)] font-heading font-extrabold text-lg flex items-center justify-center shrink-0 ring-1 ring-[var(--brand-primary)]/20">
                        {m.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-heading text-sm font-bold text-[#14171F]">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.category}</div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[#ECEEF2] flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-600">
                      {[m.city, m.country].filter(Boolean).join(', ')}
                    </span>
                    {m.planName && (
                      <span className="font-bold text-[var(--brand-primary)]">{m.planName} Plan</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 8. TOOLS AND INTEGRATIONS */}
      <section className="border-t border-[#ECEEF2] bg-[#FCFCFD]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
              TOOLS AND INTEGRATIONS
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
              Connected to local payment rails and hardware
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { icon: Smartphone, name: 'ZAAD Service', desc: 'Mobile merchant payments' },
              { icon: CreditCard, name: 'eDahab', desc: 'Instant wallet settlements' },
              { icon: Building2, name: 'Bank Transfer', desc: 'Invoice & proof matching' },
              { icon: Printer, name: 'Thermal Printers', desc: '58mm & 80mm POS receipts' },
              { icon: Package, name: 'Barcode Scanners', desc: 'USB & camera scanning' },
              { icon: WifiOff, name: 'Offline Mobile', desc: 'Resilient store checkout' },
            ].map((tool) => (
              <div
                key={tool.name}
                className="group rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-3 hover:border-[var(--brand-primary)]/45 hover:-translate-y-0.5 transition-all duration-200"
              >
                <IconMedallion icon={tool.icon} variant="soft" size="md" interactive />
                <div className="space-y-1">
                  <div className="font-heading text-xs sm:text-sm font-bold text-[#14171F]">{tool.name}</div>
                  <div className="text-[11px] sm:text-xs text-slate-500">{tool.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. PRICING (Dynamically retrieved from Super Admin Backend) */}
      <section id="pricing" className="border-t border-[#ECEEF2] bg-white">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
                PRICING &amp; SUBSCRIPTIONS
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
                Transparent plans controlled in real time
              </h2>
              <p className="text-sm text-slate-600">
                All prices, billing cycles, trial periods, branch limits, and module entitlements are served dynamically from the Super Admin catalog.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-full border border-[#ECEEF2] bg-[#FCFCFD] shrink-0 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`px-4 py-2 min-h-[40px] rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  billing === 'monthly'
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]'
                    : 'text-slate-600 hover:text-[#14171F]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`px-4 py-2 min-h-[40px] rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  billing === 'annual'
                    ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]'
                    : 'text-slate-600 hover:text-[#14171F]'
                }`}
              >
                Annual Billing
              </button>
            </div>
          </div>

          {plansLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="rounded-2xl border border-[#ECEEF2] p-6 h-80 animate-pulse bg-slate-50" />
              ))}
            </div>
          ) : plans.length === 0 ? (
            <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-8 text-center text-sm text-slate-600">
              No active plans are currently published. Contact support or configure plans in Super Admin.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
              {plans.map((plan) => {
                const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                return (
                  <div
                    key={plan.id}
                    className={`rounded-3xl bg-white p-6 flex flex-col justify-between transition-all duration-200 ${
                      plan.highlighted
                        ? 'border-2 border-[var(--brand-primary)] shadow-[0_22px_50px_-24px_var(--brand-primary-tint)]'
                        : 'border border-[#ECEEF2] hover:border-[var(--brand-primary)]/40'
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-heading text-lg font-extrabold text-[#14171F]">{plan.name}</h3>
                        {plan.highlighted && (
                          <span className="text-[11px] font-bold text-[var(--brand-primary)]">Most Popular</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed min-h-[36px]">{plan.tagline}</p>

                      <div className="pt-3 border-t border-[#ECEEF2]">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-heading text-3xl font-extrabold text-[#14171F] tabular-nums">
                            {plan.currency} {price}
                          </span>
                          <span className="text-xs text-slate-500">
                            /{billing === 'annual' ? 'year' : 'month'}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--brand-primary)] mt-1 tabular-nums">
                          {plan.trialDays > 0 ? `${plan.trialDays}-day free trial` : 'Standard activation'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                          {plan.limits.maxBranches} branch(es) · {plan.limits.maxUsers} users ·{' '}
                          {plan.limits.maxProducts.toLocaleString()} SKUs
                        </div>
                      </div>

                      <ul className="space-y-2.5 pt-2">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-700">
                            <span className="w-4 h-4 rounded-full bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-2.5 h-2.5" strokeWidth={2.8} />
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-5 mt-5 border-t border-[#ECEEF2]">
                      <button
                        type="button"
                        onClick={() => handleSelectPlan(plan.id)}
                        className={`w-full py-2.5 px-4 min-h-[44px] rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          plan.highlighted
                            ? 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)]'
                            : 'border border-[#E2E6EE] bg-[#FCFCFD] text-[#14171F] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]'
                        }`}
                      >
                        <span>Select {plan.name}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 10. FAQ */}
      <section className="border-t border-[#ECEEF2] bg-[#FCFCFD]">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.12em] uppercase text-[var(--brand-primary)]">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>FAQ</span>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14171F]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.question} className="rounded-2xl border border-[#ECEEF2] bg-white overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 min-h-[52px] flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#FCFCFD] transition-colors"
                  >
                    <span className="font-heading text-sm font-bold text-[#14171F]">{item.question}</span>
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isOpen
                          ? 'bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)]'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-[#F4F5F7] pt-3">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 11. FINAL CTA */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="rounded-3xl bg-[linear-gradient(90deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] p-7 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8 shadow-[0_24px_60px_-20px_var(--brand-primary-tint)]">
          <div className="space-y-3.5 max-w-xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
              Diyaar ma u tahay inaad xakameyn buuxda u hesho ganacsigaaga?
            </h2>
            <p className="text-sm opacity-90 leading-relaxed">
              Bilow diiwaangelinta ganacsigaaga daqiiqado gudahood, xaqiiji akoonkaaga, dooro qorshaha ku habboon, oo ku shaqee Portal-ka iyo Mobile App-ka.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2.5 pl-5 pr-2.5 py-2.5 min-h-[44px] rounded-full bg-white text-[#14171F] text-xs font-extrabold hover:bg-white/95 transition-colors whitespace-nowrap"
              >
                <span>Get Started Now</span>
                <span className="w-6 h-6 rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] flex items-center justify-center">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-full border border-current/35 text-[var(--brand-primary-fg)] text-xs font-bold hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                Contact Sales
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-[340px]">
            <Link
              to="/business/login"
              className="rounded-2xl bg-white/15 border border-white/20 p-4 space-y-2.5 hover:bg-white/20 transition-colors"
            >
              <IconMedallion icon={Building2} variant="glass" size="sm" />
              <div>
                <div className="text-xs font-bold">Business Portal</div>
                <div className="text-[11px] opacity-80">Desktop Console</div>
              </div>
            </Link>
            <Link
              to="/mobile"
              className="rounded-2xl bg-white/15 border border-white/20 p-4 space-y-2.5 hover:bg-white/20 transition-colors"
            >
              <IconMedallion icon={Smartphone} variant="glass" size="sm" />
              <div>
                <div className="text-xs font-bold">Mobile App</div>
                <div className="text-[11px] opacity-80">Android &amp; iOS POS</div>
              </div>
            </Link>
            <Link
              to="/admin/login"
              className="col-span-2 rounded-2xl bg-white/15 border border-white/20 p-3.5 flex items-center justify-between hover:bg-white/20 transition-colors"
            >
              <div className="flex items-center gap-3">
                <IconMedallion icon={Users} variant="glass" size="sm" />
                <span className="text-xs font-bold">Super Admin Governance</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </section>
      {/* 12. Footer is rendered by WebsiteShell */}
    </WebsiteShell>
  );
}
