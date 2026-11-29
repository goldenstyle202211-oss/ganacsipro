import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Check, ChevronLeft, LineChart, ShieldCheck, Sparkles, TrendingUp, Wifi } from 'lucide-react';
import { MobileFrame } from '@/src/components/layout/MobileFrame';
import { BrandMark } from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';

export function SplashScreen() {
  const navigate = useNavigate();
  const [progressStarted, setProgressStarted] = useState(false);

  useEffect(() => {
    const animTimer = setTimeout(() => setProgressStarted(true), 60);
    const navTimer = setTimeout(() => navigate('/mobile/welcome', { replace: true }), 1500);
    return () => {
      clearTimeout(animTimer);
      clearTimeout(navTimer);
    };
  }, [navigate]);

  const highlights = [
    { icon: ShieldCheck, label: 'Bank-grade' },
    { icon: Wifi, label: 'Offline ready' },
    { icon: Sparkles, label: 'AI insights' },
  ];

  return (
    <MobileFrame className="px-6 pt-10 pb-7 justify-between bg-white text-[#14171F] relative overflow-hidden">
      {/* Clean white canvas with subtle warm orange ambient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-white"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,var(--brand-primary-tint),transparent_48%),radial-gradient(circle_at_82%_34%,var(--brand-secondary-tint),transparent_52%)]"
      />

      {/* Top spacer for balanced vertical centering */}
      <div className="relative z-10 h-6" />

      {/* Center Brand Lockup & Loading Bar */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate('/mobile/welcome')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') navigate('/mobile/welcome');
        }}
        className="relative z-10 flex flex-col items-center text-center anim-pop cursor-pointer focus:outline-none"
      >
        <div className="w-[88px] h-[88px] rounded-[24px] bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] shadow-[0_22px_50px_-10px_var(--brand-primary-tint)] flex items-center justify-center">
          <div className="flex items-end gap-[7px]">
            <span className="w-[9px] h-[16px] rounded-[4px] bg-current opacity-75" />
            <span className="w-[9px] h-[26px] rounded-[4px] bg-current opacity-90" />
            <span className="w-[9px] h-[36px] rounded-[4px] bg-current" />
          </div>
        </div>

        <h1 className="font-heading text-[34px] font-extrabold tracking-tight mt-6 leading-none">
          <span className="text-[#14171F]">Ganacsi</span>
          <span className="text-primary">Pro</span>
        </h1>

        <p className="text-[11px] font-semibold tracking-[0.26em] text-slate-500 mt-3 uppercase">
          YOUR BUSINESS. UNDER CONTROL.
        </p>

        <div className="w-full max-w-[248px] mt-9 flex flex-col items-center gap-3">
          <div className="w-full h-[3px] rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full bg-[linear-gradient(90deg,var(--brand-primary),var(--brand-primary-light))] transition-all duration-1000 ease-out ${
                progressStarted ? 'w-full' : 'w-1/4'
              }`}
            />
          </div>
          <span className="text-[13px] text-slate-500">Securing your workspace</span>
        </div>
      </div>

      {/* Bottom Trust Cards & Footer Metadata */}
      <div className="relative z-10 w-full space-y-5">
        <div className="grid grid-cols-3 gap-2.5">
          {highlights.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-[14px] bg-[#FCFCFD] border border-[#ECEEF2] py-3.5 px-2 flex flex-col items-center justify-center gap-2 text-center shadow-xs"
              >
                <Icon className="w-[18px] h-[18px] text-primary" />
                <span className="text-[11.5px] font-medium text-slate-600 whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11.5px] text-slate-400 tabular-nums pt-1">
          <span>Version 1.0.0</span>
          <span>Somaliland · Somalia</span>
        </div>
      </div>
    </MobileFrame>
  );
}

export function WelcomeScreen() {
  const navigate = useNavigate();
  const { state, money, t } = useAppStore();
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const todaySalesCount = state.sales.filter((s) => s.date.startsWith(todayIso)).length;
  const monthPrefix = todayIso.slice(0, 7);
  const monthRev = state.sales.filter((s) => s.date.startsWith(monthPrefix)).reduce((acc, s) => acc + s.total, 0);
  const monthExp = state.expenses.filter((e) => e.date.startsWith(monthPrefix)).reduce((acc, e) => acc + e.amount, 0);
  const monthProfit = monthRev - monthExp;

  const dailyTotals = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    const iso = d.toISOString().slice(0, 10);
    return state.sales
      .filter((s) => s.status !== 'cancelled' && s.date.startsWith(iso))
      .reduce((acc, s) => acc + s.total, 0);
  });
  const maxDaily = Math.max(1, ...dailyTotals);
  const barHeightClass = (val: number) => {
    if (val <= 0) return 'h-[10%]';
    const pct = (val / maxDaily) * 100;
    if (pct < 25) return 'h-[24%]';
    if (pct < 45) return 'h-[42%]';
    if (pct < 65) return 'h-[62%]';
    if (pct < 85) return 'h-[80%]';
    return 'h-[96%]';
  };

  return (
    <MobileFrame className="px-5 pt-11 pb-6 justify-between">
      <div className="space-y-6 anim-rise">
        <BrandMark withText size="md" />

        <div className="rounded-[24px] bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] p-5 text-[var(--brand-primary-fg)] relative overflow-hidden shadow-float">
          <div className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-white/15 pointer-events-none" />
          <div className="text-[11px] font-bold tracking-[0.14em] opacity-80 uppercase">
            {state.business.name ? `${state.business.name} · WORKSPACE` : 'GANACSIPRO · BUSINESS OS'}
          </div>

          <div className="mt-3 rounded-2xl bg-white/15 ring-1 ring-white/20 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-[12px] opacity-90 font-medium">Net profit this month</span>
              <span className="rounded-full bg-white text-[var(--brand-accent-fg)] px-2.5 py-0.5 text-[11px] font-bold">
                Live
              </span>
            </div>
            <div className="tnum font-heading text-[28px] font-extrabold tracking-tight mt-1">
              {money(monthProfit)}
            </div>
            <div className="grid grid-cols-7 items-end gap-2 h-16 mt-4">
              {dailyTotals.map((val, i) => (
                <div key={i} className="h-full flex items-end">
                  <div
                    className={`w-full rounded-t-md bg-gradient-to-t from-current/40 to-current transition-all ${barHeightClass(val)}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-3">
            <div className="rounded-xl bg-white/15 ring-1 ring-white/20 px-3 py-2.5 flex items-center gap-2 text-[12px] font-semibold">
              <TrendingUp className="w-4 h-4" />
              <span>{todaySalesCount} sales today</span>
            </div>
            <div className="rounded-xl bg-white/15 ring-1 ring-white/20 px-3 py-2.5 flex items-center gap-2 text-[12px] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>POS · Stock · Books</span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <h1 className="font-heading text-[26px] font-extrabold tracking-tight text-foreground leading-[1.15]">
            {t('welcome.title')}
          </h1>
          <p className="text-[13.5px] text-muted-foreground leading-relaxed">
            {t('welcome.subtitle')}
          </p>
        </div>
      </div>

      <div className="space-y-4 pt-6">
        <button
          type="button"
          onClick={() => navigate('/mobile/language')}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold flex items-center justify-center gap-2 shadow-float press"
        >
          <span>{t('welcome.getStarted')}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/mobile/login?mode=retail')}
            className="py-2.5 px-3 rounded-xl border border-border bg-card text-foreground text-[12px] font-bold hover:border-primary/50 press"
          >
            Retail Login
          </button>
          <button
            type="button"
            onClick={() => navigate('/mobile/login?mode=wholesale')}
            className="py-2.5 px-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[12px] font-bold hover:border-amber-500 press"
          >
            Wholesale Login
          </button>
        </div>

        <div className="text-center text-[12.5px] text-muted-foreground">
          {t('welcome.alreadyAccount')}{' '}
          <Link to="/mobile/login" className="text-primary font-bold hover:underline">
            {t('welcome.signIn')}
          </Link>
        </div>

        <div className="text-center text-[11px] text-muted-foreground/80">
          {t('welcome.trusted')}
        </div>
      </div>
    </MobileFrame>
  );
}

export function LanguageScreen() {
  const navigate = useNavigate();
  const { state, setLanguage, t } = useAppStore();
  const lang = state.prefs.language;

  return (
    <MobileFrame className="px-5 pt-10 pb-6 justify-between">
      <div className="space-y-5 anim-rise">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shadow-sm press"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <BrandMark size="md" />

        <div>
          <h1 className="font-heading text-[23px] font-extrabold tracking-tight text-foreground">
            {t('lang.title')}
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1.5 leading-relaxed">
            {t('lang.subtitle')}
          </p>
        </div>

        <div className="space-y-3 pt-1">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`w-full rounded-[18px] p-4 border-2 flex items-center justify-between gap-3 text-left transition-all press ${
              lang === 'en' ? 'border-primary bg-primary/[0.03]' : 'border-border bg-card'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-muted flex items-center justify-center text-[20px]">
                🇬🇧
              </div>
              <div>
                <div className="font-heading text-[15px] font-bold text-foreground">English</div>
                <div className="text-[12px] text-muted-foreground">Manage your business</div>
              </div>
            </div>
            <div
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                lang === 'en' ? 'bg-primary border-primary text-primary-foreground' : 'border-input'
              }`}
            >
              {lang === 'en' && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLanguage('so')}
            className={`w-full rounded-[18px] p-4 border-2 flex items-center justify-between gap-3 text-left transition-all press ${
              lang === 'so' ? 'border-primary bg-primary/[0.03]' : 'border-border bg-card'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-muted flex items-center justify-center text-[20px]">
                🇸🇴
              </div>
              <div>
                <div className="font-heading text-[15px] font-bold text-foreground">Soomaali</div>
                <div className="text-[12px] text-muted-foreground">Maamul ganacsigaaga</div>
              </div>
            </div>
            <div
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                lang === 'so' ? 'bg-primary border-primary text-primary-foreground' : 'border-input'
              }`}
            >
              {lang === 'so' && <Check className="w-3.5 h-3.5" />}
            </div>
          </button>
        </div>

        <div className="rounded-2xl bg-muted/70 border border-border/60 p-4">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">PREVIEW</div>
          <p className="text-[13px] text-foreground mt-1.5 leading-relaxed font-medium">
            {lang === 'so'
              ? 'La soco iibka maalinlaha ah, bakhaarka, deymaha iyo xisaabaadka hal meel oo deggan.'
              : 'Track daily sales, stock levels, customer credit, and accounting in one calm workspace.'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate('/mobile/onboarding')}
        className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
      >
        {t('lang.continue')}
      </button>
    </MobileFrame>
  );
}

const SLIDES = [
  {
    title: 'Business Management',
    subtitle: 'Manage products, inventory, sales and purchases in one place.',
    gradient: 'bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-deep))] text-[var(--brand-primary-fg)]',
    icon: <Box className="w-7 h-7" />,
    bars: ['Products & stock', 'Fast POS', 'Purchases'],
  },
  {
    title: 'Financial Control',
    subtitle: 'Track income, expenses, debts and business performance.',
    gradient: 'bg-[linear-gradient(135deg,var(--brand-primary),var(--brand-primary-hero))] text-white',
    icon: <LineChart className="w-7 h-7" />,
    bars: ['Double-entry books', 'Debt ledger', 'Cash flow'],
  },
  {
    title: 'Business Growth',
    subtitle: 'Understand your business with analytics and AI-powered insights.',
    gradient: 'bg-[linear-gradient(135deg,#14171F,var(--brand-primary-deep))] text-white',
    icon: <Sparkles className="w-7 h-7" />,
    bars: ['AI assistant', 'Reports', 'Recommendations'],
  },
];

export function OnboardingScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];

  return (
    <MobileFrame className="px-5 pt-10 pb-6 justify-between">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStep(i)}
                aria-label={`Slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-primary' : 'w-1.5 bg-border'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/mobile/auth/login')}
            className="text-[12.5px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Skip
          </button>
        </div>

        <div
          key={step}
          className={`rounded-[26px] ${slide.gradient} p-6 relative overflow-hidden shadow-float anim-fade`}
        >
          <div className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white/10" />
          <div className="w-16 h-16 rounded-2xl bg-white/15 ring-1 ring-white/20 flex items-center justify-center mb-10">
            {slide.icon}
          </div>
          <div className="space-y-2.5">
            {slide.bars.map((bar, idx) => (
              <div
                key={bar}
                style={{ marginLeft: `${idx * 10}px` }}
                className="rounded-full bg-white/15 ring-1 ring-white/15 px-4 py-2.5 flex items-center justify-between text-[12.5px] font-semibold backdrop-blur-sm"
              >
                <span>{bar}</span>
                <span className="w-8 h-1.5 rounded-full bg-current opacity-40" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <h1 className="font-heading text-[24px] font-extrabold tracking-tight text-foreground">
            {slide.title}
          </h1>
          <p className="text-[13.5px] text-muted-foreground leading-relaxed">{slide.subtitle}</p>
        </div>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            if (step < SLIDES.length - 1) setStep(step + 1);
            else navigate('/mobile/auth/login');
          }}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold flex items-center justify-center gap-2 shadow-float press"
        >
          <span>{step === SLIDES.length - 1 ? 'Get Started' : 'Next'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <div className="text-center text-[11.5px] text-muted-foreground font-medium">
          Step {step + 1} of {SLIDES.length}
        </div>
      </div>
    </MobileFrame>
  );
}
