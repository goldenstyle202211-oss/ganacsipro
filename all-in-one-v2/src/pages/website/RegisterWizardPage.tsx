import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  ImagePlus,
  KeyRound,
  Lock,
  LogIn,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BillingCycle,
  BusinessApplication,
  OrganizationType,
  ownerApi,
  PaymentProvider,
  PaymentRecord,
  PlanRecord,
  publicApi,
  PublicBootstrapResponse,
  PublicOwnerDto,
} from '@/src/lib/platformApi';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { useAppStore } from '@/src/store/AppStore';
import { WEBSITE_SOLUTIONS } from './websiteData';
import { GanacsiProLogo } from './WebsiteShell';

const DRAFT_CACHE_KEY = 'ganacsipro.reg_wizard_cache.v2';

const STEP_META = [
  { step: 1, title: 'Create Owner Account', short: 'Owner' },
  { step: 2, title: 'Business Information', short: 'Business' },
  { step: 3, title: 'Organization Type', short: 'Org Type' },
  { step: 4, title: 'Branch & Location', short: 'Branches' },
  { step: 5, title: 'Operational Setup', short: 'Operations' },
  { step: 6, title: 'Subscription Plan', short: 'Plan' },
  { step: 7, title: 'Payment & Proof', short: 'Payment' },
  { step: 8, title: 'Review Application', short: 'Review' },
  { step: 9, title: 'Submit Application', short: 'Submit' },
  { step: 10, title: 'Application Status', short: 'Status' },
];

const ORGANIZATION_TYPES: { id: OrganizationType; desc: string }[] = [
  { id: 'Registered Company', desc: 'Incorporated PLC, Ltd, or licensed commercial company' },
  { id: 'Sole Proprietorship', desc: 'Single-owner retail shop, pharmacy, or local trade' },
  { id: 'Partnership', desc: 'Jointly owned trade or multi-partner distribution group' },
  { id: 'Association', desc: 'Cooperative, NGO supply unit, or community enterprise' },
  { id: 'Other', desc: 'Custom legal structure or specialized operation' },
];

interface WizardBranch {
  id: string;
  name: string;
  country: string;
  city: string;
  address: string;
  phone: string;
  manager: string;
}

interface WizardFormState {
  fullName: string;
  phone: string;
  email: string;
  acceptTerms: boolean;
  businessName: string;
  legalName: string;
  logo: string;
  category: string;
  description: string;
  bizPhone: string;
  bizEmail: string;
  website: string;
  registrationNumber: string;
  taxNumber: string;
  country: string;
  city: string;
  address: string;
  organizationType: OrganizationType;
  branches: WizardBranch[];
  businessModel: string;
  defaultCurrency: 'USD' | 'SOS' | 'SLS';
  secondaryCurrency: 'USD' | 'SOS' | 'SLS';
  timezone: string;
  language: 'so' | 'en';
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxInclusive: boolean;
  inventoryTracking: 'standard' | 'batch_expiry' | 'serial';
  allowNegativeStock: boolean;
  posReceiptSize: '58mm' | '80mm' | 'A4';
  posOfflineSync: boolean;
  fiscalYearStart: string;
  accountingBasis: 'accrual' | 'cash';
  planId: string;
  billingCycle: BillingCycle;
  paymentProvider: PaymentProvider;
  referenceNumber: string;
  payerAccount: string;
  proofFileName: string;
  proofDataUrl: string;
  documents: { id: string; label: string; fileName: string; dataUrl?: string; uploadedAt: string }[];
}

function defaultWizardForm(): WizardFormState {
  return {
    fullName: '',
    phone: '+252 ',
    email: '',
    acceptTerms: false,
    businessName: '',
    legalName: '',
    logo: '',
    category: 'Retail',
    description: '',
    bizPhone: '+252 ',
    bizEmail: '',
    website: '',
    registrationNumber: '',
    taxNumber: '',
    country: 'Somalia',
    city: 'Mogadishu',
    address: '',
    organizationType: 'Registered Company',
    branches: [
      {
        id: 'br_1',
        name: 'Main Branch',
        country: 'Somalia',
        city: 'Mogadishu',
        address: '',
        phone: '',
        manager: '',
      },
    ],
    businessModel: 'Retail & Counter POS',
    defaultCurrency: 'USD',
    secondaryCurrency: 'SOS',
    timezone: 'Africa/Mogadishu',
    language: 'so',
    taxEnabled: true,
    taxName: 'VAT',
    taxRate: 5,
    taxInclusive: false,
    inventoryTracking: 'standard',
    allowNegativeStock: false,
    posReceiptSize: '80mm',
    posOfflineSync: true,
    fiscalYearStart: 'January',
    accountingBasis: 'accrual',
    planId: '',
    billingCycle: 'monthly',
    paymentProvider: 'Zaad',
    referenceNumber: '',
    payerAccount: '',
    proofFileName: '',
    proofDataUrl: '',
    documents: [],
  };
}

function loadCachedForm(): Partial<WizardFormState> {
  try {
    const raw = sessionStorage.getItem(DRAFT_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<WizardFormState>;
  } catch {
    return {};
  }
}

export function RegisterWizardPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { syncBackendOwnerSession, updateBusiness } = useAppStore();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const [bootstrap, setBootstrap] = useState<PublicBootstrapResponse | null>(null);
  const [step, setStep] = useState<number>(1);
  const [owner, setOwner] = useState<PublicOwnerDto | null>(null);
  const [application, setApplication] = useState<BusinessApplication | null>(null);
  const [paymentRecord, setPaymentRecord] = useState<PaymentRecord | null>(null);

  // Non-persisted credential inputs (never written to sessionStorage/localStorage)
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [resubmitNotes, setResubmitNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState<WizardFormState>(() => {
    const base = defaultWizardForm();
    const cached = loadCachedForm();
    const queryPlan = searchParams.get('plan');
    const queryCycle = searchParams.get('cycle');
    return {
      ...base,
      ...cached,
      planId: queryPlan || cached.planId || '',
      billingCycle: queryCycle === 'annual' ? 'annual' : cached.billingCycle || 'monthly',
    };
  });

  // Save non-sensitive form inputs to sessionStorage for refresh resilience
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_CACHE_KEY, JSON.stringify({ ...form, logo: form.logo.slice(0, 120000) }));
    } catch {
      // Ignore quota errors on large base64 strings
    }
  }, [form]);

  // Load plans, payment instructions & check existing in-memory owner session
  useEffect(() => {
    let active = true;
    publicApi
      .bootstrap()
      .then((res) => {
        if (!active) return;
        setBootstrap(res);
        setForm((prev) => ({
          ...prev,
          planId:
            prev.planId && res.plans.some((p) => p.id === prev.planId)
              ? prev.planId
              : res.plans[1]?.id || res.plans[0]?.id || '',
        }));
      })
      .catch(() => {
        toast.error('Could not load platform configuration');
      });

    ownerApi
      .me()
      .then((res) => {
        if (!active) return;
        setOwner(res.owner);
        syncBackendOwnerSession({
          owner: res.owner,
          applications: res.applications,
          businesses: res.businesses,
          subscriptions: res.subscriptions,
          payments: res.payments,
          supportTickets: res.supportTickets,
        });
        if (res.applications.length > 0) {
          const latest = res.applications[0];
          hydrateFromApplication(latest, res.owner);
        } else {
          setStep(2);
        }
      })
      .catch(() => {
        // Not signed in yet — stay on Step 1
      });

    return () => {
      active = false;
    };
  }, []);

  const hydrateFromApplication = (app: BusinessApplication, own: PublicOwnerDto, pay?: PaymentRecord | null) => {
    setApplication(app);
    if (pay !== undefined) setPaymentRecord(pay);
    setForm((prev) => ({
      ...prev,
      fullName: own.fullName,
      phone: own.phone,
      email: own.email,
      acceptTerms: true,
      businessName: app.businessInfo.businessName || prev.businessName,
      legalName: app.businessInfo.legalName || prev.legalName,
      logo: app.businessInfo.logo || prev.logo,
      category: app.businessInfo.category || prev.category,
      description: app.businessInfo.description || prev.description,
      bizPhone: app.businessInfo.phone || prev.bizPhone,
      bizEmail: app.businessInfo.email || prev.bizEmail,
      website: app.businessInfo.website || prev.website,
      registrationNumber: app.businessInfo.registrationNumber || prev.registrationNumber,
      taxNumber: app.businessInfo.taxNumber || prev.taxNumber,
      country: app.businessInfo.country || prev.country,
      city: app.businessInfo.city || prev.city,
      address: app.businessInfo.address || prev.address,
      organizationType: app.organizationType || prev.organizationType,
      branches: app.branches.length > 0 ? app.branches : prev.branches,
      businessModel: app.operationalSetup.businessModel || prev.businessModel,
      defaultCurrency: app.operationalSetup.defaultCurrency || prev.defaultCurrency,
      secondaryCurrency: app.operationalSetup.secondaryCurrency || prev.secondaryCurrency,
      timezone: app.operationalSetup.timezone || prev.timezone,
      language: app.operationalSetup.language || prev.language,
      taxEnabled: app.operationalSetup.taxEnabled,
      taxName: app.operationalSetup.taxName,
      taxRate: app.operationalSetup.taxRate,
      taxInclusive: app.operationalSetup.taxInclusive,
      inventoryTracking: app.operationalSetup.inventoryTracking,
      allowNegativeStock: app.operationalSetup.allowNegativeStock,
      posReceiptSize: app.operationalSetup.posReceiptSize,
      posOfflineSync: app.operationalSetup.posOfflineSync,
      fiscalYearStart: app.operationalSetup.fiscalYearStart,
      accountingBasis: app.operationalSetup.accountingBasis,
      planId: app.subscriptionSelection.planId || prev.planId,
      billingCycle: app.subscriptionSelection.billingCycle || prev.billingCycle,
      documents: app.documents || [],
    }));
    if (app.status !== 'Draft') {
      setStep(10);
    } else {
      setStep(Math.max(2, Math.min(9, app.currentStep || 2)));
    }
  };

  const plans = bootstrap?.plans || [];
  const selectedPlan: PlanRecord | undefined =
    plans.find((p) => p.id === form.planId) || plans[0];
  const payableAmount = selectedPlan
    ? form.billingCycle === 'annual'
      ? selectedPlan.annualPrice
      : selectedPlan.monthlyPrice
    : 0;

  const updateField = <K extends keyof WizardFormState>(key: K, val: WizardFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const persistServerDraft = async (targetStep: number) => {
    if (!owner) return null;
    const res = await ownerApi.saveDraft({
      applicationId: application?.id,
      currentStep: targetStep,
      businessInfo: {
        businessName: form.businessName.trim(),
        legalName: form.legalName.trim(),
        logo: form.logo,
        category: form.category,
        description: form.description.trim(),
        phone: form.bizPhone.trim() || owner.phone,
        email: form.bizEmail.trim() || owner.email,
        website: form.website.trim(),
        registrationNumber: form.registrationNumber.trim(),
        taxNumber: form.taxNumber.trim(),
        country: form.country,
        city: form.city.trim(),
        address: form.address.trim(),
      },
      organizationType: form.organizationType,
      branches: form.branches,
      operationalSetup: {
        businessModel: form.businessModel,
        defaultCurrency: form.defaultCurrency,
        secondaryCurrency: form.secondaryCurrency,
        timezone: form.timezone,
        language: form.language,
        taxEnabled: form.taxEnabled,
        taxName: form.taxName,
        taxRate: Number(form.taxRate) || 0,
        taxInclusive: form.taxInclusive,
        inventoryTracking: form.inventoryTracking,
        allowNegativeStock: form.allowNegativeStock,
        posReceiptSize: form.posReceiptSize,
        posOfflineSync: form.posOfflineSync,
        fiscalYearStart: form.fiscalYearStart,
        accountingBasis: form.accountingBasis,
      },
      subscriptionSelection: {
        planId: selectedPlan?.id,
        billingCycle: form.billingCycle,
      },
      documents: form.documents,
    });
    setApplication(res.application);
    if (form.businessName.trim()) {
      updateBusiness({
        name: form.businessName.trim(),
        logo: form.logo || undefined,
        category: form.category,
        phone: form.bizPhone.trim() || owner.phone,
        email: form.bizEmail.trim() || owner.email,
        city: form.city.trim(),
        country: form.country,
        address: form.address.trim(),
      });
    }
    return res.application;
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    try {
      if (owner) {
        await persistServerDraft(step);
        toast.success('Application draft saved to your account');
      } else {
        toast.success('Local progress cached. Complete Step 1 to sync to your owner account.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setBusy(false);
    }
  };

  const handleContinueLater = async () => {
    await handleSaveDraft();
    navigate('/');
  };

  const handleStep1Register = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!form.acceptTerms) {
      toast.error('Please accept the Terms and Subscription Terms');
      return;
    }
    setBusy(true);
    try {
      const res = await ownerApi.registerOwner({
        fullName: form.fullName,
        phone: form.phone,
        email: form.email,
        password,
        acceptTerms: form.acceptTerms,
      });
      setOwner(res.owner);
      syncBackendOwnerSession({ owner: res.owner });
      setForm((prev) => ({
        ...prev,
        bizPhone: prev.bizPhone === '+252 ' ? res.owner.phone : prev.bizPhone,
        bizEmail: prev.bizEmail || res.owner.email,
        payerAccount: prev.payerAccount || res.owner.phone,
        branches: prev.branches.map((b, i) =>
          i === 0 ? { ...b, phone: b.phone || res.owner.phone, manager: b.manager || res.owner.fullName } : b
        ),
      }));
      toast.success('Owner account created. Complete your business details to proceed.');
      setStep(2);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStep1Login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await ownerApi.login({ identifier: loginIdentifier, password: loginPassword });
      setOwner(res.owner);
      syncBackendOwnerSession({
        owner: res.owner,
        applications: res.applications,
        businesses: res.businesses,
        subscriptions: res.subscriptions,
        payments: res.payments,
        supportTickets: res.supportTickets,
      });
      toast.success(`Welcome back, ${res.owner.fullName}`);
      if (res.applications.length > 0) {
        const latest = res.applications[0];
        const detail = await ownerApi.getApplication(latest.id);
        hydrateFromApplication(detail.application, res.owner, detail.payment);
      } else {
        setStep(2);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file, 480);
      updateField('logo', dataUrl);
      toast.success('Business logo uploaded');
    } catch {
      toast.error('Failed to process logo file');
    }
    e.target.value = '';
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsDataUrl(file, 960);
      setForm((prev) => ({ ...prev, proofFileName: file.name, proofDataUrl: dataUrl }));
      toast.success('Payment proof attached');
    } catch {
      toast.error('Failed to attach proof image');
    }
    e.target.value = '';
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = file.type.startsWith('image/') ? await readImageAsDataUrl(file, 900) : undefined;
      setForm((prev) => ({
        ...prev,
        documents: [
          ...prev.documents,
          {
            id: `doc_${Date.now()}`,
            label: 'Supporting Business Document',
            fileName: file.name,
            dataUrl,
            uploadedAt: new Date().toISOString(),
          },
        ],
      }));
      toast.success(`${file.name} attached`);
    } catch {
      toast.error('Could not attach document');
    }
    e.target.value = '';
  };

  const handleSubmitPaymentProof = async () => {
    if (!form.referenceNumber.trim()) {
      toast.error('Enter your payment transaction reference number');
      return;
    }
    setBusy(true);
    try {
      const app = await persistServerDraft(7);
      if (!app) throw new Error('Application draft could not be saved.');
      const res = await ownerApi.submitPayment(app.id, {
        provider: form.paymentProvider,
        referenceNumber: form.referenceNumber.trim(),
        payerAccount: form.payerAccount.trim() || owner?.phone || '',
        proofFileName: form.proofFileName,
        proofDataUrl: form.proofDataUrl,
      });
      setApplication(res.application);
      setPaymentRecord(res.payment);
      toast.success('Payment reference submitted for Finance verification');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payment submission failed');
    } finally {
      setBusy(false);
    }
  };

  const handleNext = async () => {
    if (step === 2) {
      if (!form.businessName.trim() || !form.city.trim()) {
        toast.error('Business name and city are required');
        return;
      }
    }

    if (step === 4) {
      if (form.branches.length === 0 || !form.branches[0].name.trim()) {
        toast.error('At least one primary branch is required');
        return;
      }
      if (selectedPlan && form.branches.length > selectedPlan.limits.maxBranches) {
        toast.error(
          `Your current plan allows ${selectedPlan.limits.maxBranches} branch(es). Remove extra branches or upgrade in Step 6.`
        );
        return;
      }
    }

    if (step === 6 && !selectedPlan) {
      toast.error('Please choose a subscription plan');
      return;
    }

    setBusy(true);
    try {
      const nextStep = Math.min(10, step + 1);
      await persistServerDraft(nextStep);
      setStep(nextStep);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save step');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalSubmit = async () => {
    setBusy(true);
    try {
      const app = await persistServerDraft(9);
      if (!app) throw new Error('Save draft first');
      const res = await ownerApi.submitApplication(app.id);
      setApplication(res.application);
      setStep(10);
      toast.success(`Application ${res.application.id} submitted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setBusy(false);
    }
  };

  const handleResubmitChanges = async () => {
    if (!application) return;
    setBusy(true);
    try {
      await persistServerDraft(10);
      const res = await ownerApi.resubmitApplication(application.id, resubmitNotes);
      setApplication(res.application);
      setResubmitNotes('');
      toast.success('Application corrections resubmitted for review');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Resubmission failed');
    } finally {
      setBusy(false);
    }
  };

  const refreshStatus = async () => {
    if (!application) return;
    setBusy(true);
    try {
      const detail = await ownerApi.getApplication(application.id);
      setApplication(detail.application);
      setPaymentRecord(detail.payment);
      toast.success('Status refreshed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refresh failed');
    } finally {
      setBusy(false);
    }
  };

  const addBranch = () => {
    const limit = selectedPlan?.limits.maxBranches ?? 50;
    if (form.branches.length >= limit) {
      toast.error(`Selected plan (${selectedPlan?.name}) allows maximum ${limit} branch(es)`);
      return;
    }
    updateField('branches', [
      ...form.branches,
      {
        id: `br_${Date.now()}`,
        name: `Branch ${form.branches.length + 1}`,
        country: form.country,
        city: form.city,
        address: '',
        phone: form.bizPhone,
        manager: form.fullName,
      },
    ]);
  };

  const progressPercent = Math.round(((step - 1) / 9) * 100);
  const canEditSubmitted = application?.status === 'Needs Changes' || !application || application.status === 'Draft';

  return (
    <div className="min-h-screen bg-[#FCFCFD] text-[#14171F] flex flex-col">
      {/* Top Wizard Header */}
      <header className="sticky top-0 z-30 border-b border-[#ECEEF2] bg-white/95 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="GanacsiPro Home" className="inline-flex items-center shrink-0">
            <GanacsiProLogo size="sm" />
          </Link>

          <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
            <span>Step {step} of 10</span>
            <span>·</span>
            <span className="text-[#14171F]">{STEP_META[step - 1]?.title}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {step >= 2 && step <= 9 && (
              <>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={busy}
                  className="px-3.5 py-2 rounded-full border border-[#ECEEF2] bg-white text-xs font-semibold text-[#14171F] hover:border-[var(--brand-primary)]/50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                  <span className="hidden sm:inline">Save Draft</span>
                </button>
                <button
                  type="button"
                  onClick={handleContinueLater}
                  className="px-3.5 py-2 rounded-full border border-[#ECEEF2] bg-white text-xs font-semibold text-slate-600 hover:text-[#14171F] cursor-pointer"
                >
                  Continue Later
                </button>
              </>
            )}
            <Link to="/login" className="text-xs font-bold text-[var(--brand-primary)] hover:underline whitespace-nowrap">
              {owner ? owner.fullName.split(' ')[0] : 'Sign In'}
            </Link>
          </div>
        </div>

        {/* 10-Step Horizontal Progress Stepper */}
        <div className="border-t border-[#F2F4F7] bg-white">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3">
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
              {STEP_META.map((s) => {
                const isActive = s.step === step;
                const isDone = s.step < step;
                const clickable = s.step >= 2 && s.step <= 8 && Boolean(owner) && canEditSubmitted;
                return (
                  <button
                    key={s.step}
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && setStep(s.step)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]'
                        : isDone
                          ? 'bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)]'
                          : 'bg-[#F7F8FA] text-slate-400'
                    } ${clickable ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
                  >
                    <span className="tabular-nums">{isDone ? '✓' : s.step}</span>
                    <span className="hidden xl:inline">{s.short}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Two-Column Desktop / Full-Width Mobile Registration Body */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 lg:py-10 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 items-start">
        {/* LEFT PANEL — Active Step Form */}
        <div className="rounded-3xl border border-[#ECEEF2] bg-white p-6 sm:p-8 space-y-6 shadow-xs">
          {/* Needs Changes Banner when returning for edits */}
          {application?.status === 'Needs Changes' && application.requestedChanges && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Reviewer Requested Changes</span>
              </div>
              <p className="text-xs text-amber-800">{application.requestedChanges.description}</p>
              {application.requestedChanges.requiredCorrections.length > 0 && (
                <ul className="list-disc pl-5 text-xs text-amber-800 space-y-0.5">
                  {application.requestedChanges.requiredCorrections.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* STEP 1 — CREATE OWNER ACCOUNT */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    STEP 1 OF 10 · OWNER ACCOUNT
                  </div>
                  <h1 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                    {authMode === 'register' ? 'Create your Owner Account' : 'Sign in to resume registration'}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}
                  className="text-xs font-bold text-[var(--brand-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authMode === 'register' ? 'Already have an account? Sign In' : 'Create new account'}</span>
                </button>
              </div>

              {authMode === 'register' ? (
                <form onSubmit={handleStep1Register} className="space-y-4">
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Full Name *</span>
                    <input
                      required
                      value={form.fullName}
                      onChange={(e) => updateField('fullName', e.target.value)}
                      placeholder="Axmed Maxamed Cabdi"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>Phone Number *</span>
                      <input
                        required
                        value={form.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="+252 63 4400112"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                      />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>Email Address *</span>
                      <input
                        required
                        type="email"
                        value={form.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="owner@company.so"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>Password * (min 8 chars)</span>
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                      />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>Confirm Password *</span>
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                      />
                    </label>
                  </div>

                  <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.acceptTerms}
                      onChange={(e) => updateField('acceptTerms', e.target.checked)}
                      className="mt-0.5 accent-[var(--brand-primary)]"
                    />
                    <span>
                      I accept the{' '}
                      <Link to="/terms" className="text-[var(--brand-primary)] font-semibold underline">
                        Terms of Service
                      </Link>
                      ,{' '}
                      <Link to="/privacy" className="text-[var(--brand-primary)] font-semibold underline">
                        Privacy Policy
                      </Link>
                      , and{' '}
                      <Link to="/subscription-terms" className="text-[var(--brand-primary)] font-semibold underline">
                        Subscription Terms
                      </Link>
                      .
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full sm:w-auto px-7 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{busy ? 'Creating Account...' : 'Create Owner Account & Continue'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleStep1Login} className="space-y-4">
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Email or Phone</span>
                    <input
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="owner@company.so"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Password</span>
                    <input
                      required
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-7 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>{busy ? 'Signing in...' : 'Sign In & Resume'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>
          )}

          {/* STEP 2 — BUSINESS INFORMATION */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 2 OF 10 · BUSINESS INFORMATION
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Business Profile &amp; Brand Logo
                </h2>
              </div>

              {/* Logo Upload */}
              <div className="rounded-2xl border border-dashed border-[#E2E6EE] bg-[#FCFCFD] p-4 flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl border border-[#ECEEF2] bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {form.logo ? (
                    <img src={form.logo} alt="Business logo preview" className="w-full h-full object-contain" />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="text-xs font-bold text-[#14171F]">Upload Business Logo</div>
                  <div className="text-[11px] text-slate-500">Shown on POS receipts, A4 PDF invoices &amp; portal header</div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-full bg-white border border-[#ECEEF2] hover:border-[var(--brand-primary)] text-xs font-bold cursor-pointer"
                    >
                      {form.logo ? 'Replace Logo' : 'Choose Image'}
                    </button>
                    {form.logo && (
                      <button
                        type="button"
                        onClick={() => updateField('logo', '')}
                        className="text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Business Display Name *</span>
                  <input
                    value={form.businessName}
                    onChange={(e) => updateField('businessName', e.target.value)}
                    placeholder="Enter business display name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Registered Legal Name</span>
                  <input
                    value={form.legalName}
                    onChange={(e) => updateField('legalName', e.target.value)}
                    placeholder="Enter registered legal name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Category *</span>
                  <select
                    value={form.category}
                    onChange={(e) => updateField('category', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    {WEBSITE_SOLUTIONS.map((s) => (
                      <option key={s.slug} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Business Phone</span>
                  <input
                    value={form.bizPhone}
                    onChange={(e) => updateField('bizPhone', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Business Email</span>
                  <input
                    type="email"
                    value={form.bizEmail}
                    onChange={(e) => updateField('bizEmail', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Website</span>
                  <input
                    value={form.website}
                    onChange={(e) => updateField('website', e.target.value)}
                    placeholder="https://example.so"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Registration Number</span>
                  <input
                    value={form.registrationNumber}
                    onChange={(e) => updateField('registrationNumber', e.target.value)}
                    placeholder="COM-2026-8841"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Tax Number (TIN)</span>
                  <input
                    value={form.taxNumber}
                    onChange={(e) => updateField('taxNumber', e.target.value)}
                    placeholder="TIN-00412"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Country *</span>
                  <select
                    value={form.country}
                    onChange={(e) => updateField('country', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    {(bootstrap?.localization.supportedCountries || ['Somalia', 'Somaliland', 'Djibouti']).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>City *</span>
                  <input
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="Mogadishu / Hargeisa"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Street Address</span>
                  <input
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder="District, Street / Market"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Business Description</span>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe products or services offered..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
            </div>
          )}

          {/* STEP 3 — ORGANIZATION TYPE */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 3 OF 10 · ORGANIZATION TYPE
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Choose Legal Organization Structure
                </h2>
              </div>

              <div className="space-y-3">
                {ORGANIZATION_TYPES.map((org) => {
                  const selected = form.organizationType === org.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => updateField('organizationType', org.id)}
                      className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                        selected ? 'border-[var(--brand-primary)] bg-[var(--brand-surface-accent)]' : 'border-[#ECEEF2] bg-[#FCFCFD] hover:border-[var(--brand-primary)]/40'
                      }`}
                    >
                      <div>
                        <div className="font-heading text-sm font-bold text-[#14171F]">{org.id}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{org.desc}</div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          selected ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]' : 'border border-slate-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4 — BRANCH & LOCATION */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    STEP 4 OF 10 · BRANCHES &amp; LOCATIONS
                  </div>
                  <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                    Configure Store &amp; Depot Branches
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Current plan allows up to {selectedPlan?.limits.maxBranches ?? 1} branch(es) · Using{' '}
                    {form.branches.length}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addBranch}
                  className="px-4 py-2 rounded-full bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] hover:opacity-90 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Branch</span>
                </button>
              </div>

              <div className="space-y-4">
                {form.branches.map((br, idx) => (
                  <div key={br.id} className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14171F]">
                        {idx === 0 ? 'Primary Branch' : `Branch #${idx + 1}`}
                      </span>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'branches',
                              form.branches.filter((item) => item.id !== br.id)
                            )
                          }
                          className="text-xs text-red-600 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        value={br.name}
                        onChange={(e) =>
                          updateField(
                            'branches',
                            form.branches.map((item) => (item.id === br.id ? { ...item, name: e.target.value } : item))
                          )
                        }
                        placeholder="Branch Name *"
                        className="px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-white text-xs"
                      />
                      <input
                        value={br.manager}
                        onChange={(e) =>
                          updateField(
                            'branches',
                            form.branches.map((item) => (item.id === br.id ? { ...item, manager: e.target.value } : item))
                          )
                        }
                        placeholder="Branch Manager Name"
                        className="px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-white text-xs"
                      />
                      <input
                        value={br.city}
                        onChange={(e) =>
                          updateField(
                            'branches',
                            form.branches.map((item) => (item.id === br.id ? { ...item, city: e.target.value } : item))
                          )
                        }
                        placeholder="City"
                        className="px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-white text-xs"
                      />
                      <input
                        value={br.phone}
                        onChange={(e) =>
                          updateField(
                            'branches',
                            form.branches.map((item) => (item.id === br.id ? { ...item, phone: e.target.value } : item))
                          )
                        }
                        placeholder="Branch Phone"
                        className="px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-white text-xs"
                      />
                    </div>
                    <input
                      value={br.address}
                      onChange={(e) =>
                        updateField(
                          'branches',
                          form.branches.map((item) => (item.id === br.id ? { ...item, address: e.target.value } : item))
                        )
                      }
                      placeholder="Street Address & Landmark"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-white text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5 — OPERATIONAL SETUP */}
          {step === 5 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 5 OF 10 · OPERATIONAL SETUP
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Regional Currency, Language &amp; Module Preferences
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Business Model</span>
                  <select
                    value={form.businessModel}
                    onChange={(e) => updateField('businessModel', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option>Retail &amp; Counter POS</option>
                    <option>Wholesale &amp; Bulk Credit</option>
                    <option>Hybrid Retail + Distribution</option>
                    <option>Food &amp; Hospitality Service</option>
                    <option>Medical &amp; Pharmacy</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>Language</span>
                  <select
                    value={form.language}
                    onChange={(e) => updateField('language', e.target.value as 'so' | 'en')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="so">Somali (Af-Soomaali)</option>
                    <option value="en">English</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>Default Currency</span>
                  <select
                    value={form.defaultCurrency}
                    onChange={(e) => updateField('defaultCurrency', e.target.value as 'USD' | 'SOS' | 'SLS')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="USD">USD — US Dollar ($)</option>
                    <option value="SOS">SOS — Somali Shilling</option>
                    <option value="SLS">SLS — Somaliland Shilling (Configurable)</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>Timezone</span>
                  <select
                    value={form.timezone}
                    onChange={(e) => updateField('timezone', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="Africa/Mogadishu">Africa/Mogadishu (EAT +03:00)</option>
                    <option value="Africa/Nairobi">Africa/Nairobi (EAT +03:00)</option>
                    <option value="Africa/Djibouti">Africa/Djibouti (EAT +03:00)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECEEF2]">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Inventory Tracking Mode</span>
                  <select
                    value={form.inventoryTracking}
                    onChange={(e) =>
                      updateField('inventoryTracking', e.target.value as 'standard' | 'batch_expiry' | 'serial')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="standard">Standard Stock Quantity</option>
                    <option value="batch_expiry">Batch &amp; Expiry Tracking (Pharmacies/Food)</option>
                    <option value="serial">Serial / IMEI Tracking (Electronics)</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>POS Receipt Paper Size</span>
                  <select
                    value={form.posReceiptSize}
                    onChange={(e) => updateField('posReceiptSize', e.target.value as '58mm' | '80mm' | 'A4')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="80mm">80mm Thermal Roll</option>
                    <option value="58mm">58mm Compact Thermal</option>
                    <option value="A4">A4 Branded Tax Invoice</option>
                  </select>
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>Sales Tax Rate (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={form.taxRate}
                    onChange={(e) => updateField('taxRate', Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>

                <label className="block space-y-1 text-xs font-semibold">
                  <span>Accounting Basis</span>
                  <select
                    value={form.accountingBasis}
                    onChange={(e) => updateField('accountingBasis', e.target.value as 'accrual' | 'cash')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  >
                    <option value="accrual">Accrual Double-Entry</option>
                    <option value="cash">Cash Basis</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* STEP 6 — SUBSCRIPTION PLAN */}
          {step === 6 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    STEP 6 OF 10 · SUBSCRIPTION PLAN
                  </div>
                  <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                    Select Database-Backed Subscription Plan
                  </h2>
                </div>
                <div className="inline-flex items-center p-1 rounded-full border border-[#ECEEF2] bg-[#FCFCFD]">
                  <button
                    type="button"
                    onClick={() => updateField('billingCycle', 'monthly')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      form.billingCycle === 'monthly' ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]' : 'text-slate-600'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField('billingCycle', 'annual')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      form.billingCycle === 'annual' ? 'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]' : 'text-slate-600'
                    }`}
                  >
                    Annual
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {plans.map((p) => {
                  const selected = selectedPlan?.id === p.id;
                  const price = form.billingCycle === 'annual' ? p.annualPrice : p.monthlyPrice;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => updateField('planId', p.id)}
                      className={`text-left rounded-2xl border p-5 space-y-3 transition-all cursor-pointer ${
                        selected ? 'border-2 border-[var(--brand-primary)] bg-[var(--brand-surface-accent)]' : 'border-[#ECEEF2] bg-[#FCFCFD]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-heading text-lg font-extrabold text-[#14171F]">{p.name}</span>
                        <span className="font-heading text-lg font-extrabold text-[var(--brand-primary)] tabular-nums">
                          {p.currency} {price}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 tabular-nums">
                        Trial: {p.trialDays} days · Max {p.limits.maxBranches} branch(es) · {p.limits.maxUsers} users
                      </div>
                      <ul className="space-y-1 text-[11px] text-slate-700">
                        {p.features.slice(0, 3).map((f) => (
                          <li key={f} className="flex items-center gap-1.5">
                            <Check className="w-3 h-3 text-[var(--brand-primary)] shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 7 — PAYMENT (Manual ZAAD / eDahab / Bank Proof — No Simulation!) */}
          {step === 7 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 7 OF 10 · PAYMENT &amp; MANUAL PROOF
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Submit Payment Reference &amp; Proof
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Payments are verified manually by a Finance Admin before paid subscription activation.
                </p>
              </div>

              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#14171F]">
                    Invoice for {selectedPlan?.name} ({form.billingCycle})
                  </div>
                  <div className="text-slate-500">
                    {paymentRecord ? `Invoice ${paymentRecord.invoiceNumber} · Status: ${paymentRecord.status}` : 'Pending submission'}
                  </div>
                </div>
                <div className="font-heading text-xl font-extrabold text-[var(--brand-primary)] tabular-nums">
                  {selectedPlan?.currency || 'USD'} {payableAmount}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {(['Zaad', 'eDahab', 'Bank Transfer'] as PaymentProvider[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updateField('paymentProvider', m)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      form.paymentProvider === m
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)]'
                        : 'border-[#ECEEF2] bg-white text-[#14171F]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Provider Instructions */}
              {bootstrap?.paymentInstructions && (
                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 text-xs space-y-1.5">
                  <div className="font-bold text-[#14171F]">{form.paymentProvider} Instructions</div>
                  {form.paymentProvider === 'Zaad' && (
                    <>
                      <div className="font-mono text-[var(--brand-primary)] font-bold">
                        {bootstrap.paymentInstructions.zaad.merchantNumber}
                      </div>
                      <div className="text-slate-600">{bootstrap.paymentInstructions.zaad.instructions}</div>
                    </>
                  )}
                  {form.paymentProvider === 'eDahab' && (
                    <>
                      <div className="font-mono text-[var(--brand-primary)] font-bold">
                        {bootstrap.paymentInstructions.edahab.merchantNumber}
                      </div>
                      <div className="text-slate-600">{bootstrap.paymentInstructions.edahab.instructions}</div>
                    </>
                  )}
                  {form.paymentProvider === 'Bank Transfer' && (
                    <>
                      <div className="font-semibold text-[#14171F]">
                        {bootstrap.paymentInstructions.bankTransfer.bankName} · Acct:{' '}
                        <span className="font-mono">{bootstrap.paymentInstructions.bankTransfer.accountNumber}</span>
                      </div>
                      <div className="text-slate-600">{bootstrap.paymentInstructions.bankTransfer.instructions}</div>
                    </>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Transaction Reference Number *</span>
                  <input
                    value={form.referenceNumber}
                    onChange={(e) => updateField('referenceNumber', e.target.value)}
                    placeholder="e.g. ZAAD-9940128"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm font-mono"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Sender Phone / Bank Account</span>
                  <input
                    value={form.payerAccount}
                    onChange={(e) => updateField('payerAccount', e.target.value)}
                    placeholder="+252 63 ..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-dashed border-[#E2E6EE] p-4 flex items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-bold text-[#14171F]">Payment Screenshot / Receipt Proof</div>
                  <div className="text-slate-500">{form.proofFileName || 'Attach screenshot or receipt photo'}</div>
                </div>
                <input ref={proofInputRef} type="file" accept="image/*" onChange={handleProofUpload} className="hidden" />
                <button
                  type="button"
                  onClick={() => proofInputRef.current?.click()}
                  className="px-4 py-2 rounded-full border border-[#ECEEF2] bg-white text-xs font-bold hover:border-[var(--brand-primary)] cursor-pointer"
                >
                  Upload Proof
                </button>
              </div>

              <button
                type="button"
                onClick={handleSubmitPaymentProof}
                disabled={busy}
                className="px-6 py-2.5 rounded-full bg-[#14171F] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{paymentRecord ? 'Update Payment Reference' : 'Record Payment Proof'}</span>
              </button>
            </div>
          )}

          {/* STEP 8 — REVIEW & DOCUMENTS */}
          {step === 8 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 8 OF 10 · REVIEW &amp; DOCUMENTS
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Review All Submitted Information
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-1">
                  <div className="flex justify-between font-bold text-[#14171F]">
                    <span>Owner Details</span>
                    <span className="text-emerald-600">Registered</span>
                  </div>
                  <div className="text-slate-600">{owner?.fullName}</div>
                  <div className="text-slate-500">{owner?.phone} · {owner?.email}</div>
                </div>

                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-1">
                  <div className="flex justify-between font-bold text-[#14171F]">
                    <span>Business Info</span>
                    <button type="button" onClick={() => setStep(2)} className="text-[var(--brand-primary)] underline cursor-pointer">
                      Edit
                    </button>
                  </div>
                  <div className="text-slate-600">{form.businessName || 'Not set'} ({form.organizationType})</div>
                  <div className="text-slate-500">{form.category} · {form.city}, {form.country}</div>
                </div>

                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-1">
                  <div className="flex justify-between font-bold text-[#14171F]">
                    <span>Branches ({form.branches.length})</span>
                    <button type="button" onClick={() => setStep(4)} className="text-[var(--brand-primary)] underline cursor-pointer">
                      Edit
                    </button>
                  </div>
                  {form.branches.map((b) => (
                    <div key={b.id} className="text-slate-600">{b.name} — {b.city}</div>
                  ))}
                </div>

                <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-1">
                  <div className="flex justify-between font-bold text-[#14171F]">
                    <span>Plan &amp; Payment</span>
                    <button type="button" onClick={() => setStep(7)} className="text-[var(--brand-primary)] underline cursor-pointer">
                      Edit
                    </button>
                  </div>
                  <div className="text-slate-600">
                    {selectedPlan?.name} ({form.billingCycle}) — {selectedPlan?.currency} {payableAmount}
                  </div>
                  <div className="text-slate-500">
                    {paymentRecord
                      ? `${paymentRecord.provider} Ref: ${paymentRecord.referenceNumber} (${paymentRecord.status})`
                      : 'No payment proof uploaded yet'}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#14171F]">Supporting Documents (Trade License / ID)</span>
                  <input ref={docInputRef} type="file" onChange={handleDocumentUpload} className="hidden" />
                  <button
                    type="button"
                    onClick={() => docInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#ECEEF2] text-xs font-bold hover:border-[var(--brand-primary)] cursor-pointer"
                  >
                    + Attach Document
                  </button>
                </div>
                {form.documents.length === 0 ? (
                  <div className="text-xs text-slate-500">No extra documents uploaded yet.</div>
                ) : (
                  <div className="space-y-1">
                    {form.documents.map((d) => (
                      <div key={d.id} className="text-xs text-slate-700 flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-[#ECEEF2]">
                        <span>{d.fileName}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'documents',
                              form.documents.filter((item) => item.id !== d.id)
                            )
                          }
                          className="text-red-500 text-[11px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 9 — SUBMIT */}
          {step === 9 && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  STEP 9 OF 10 · SUBMIT APPLICATION
                </div>
                <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                  Submit Business Registration Dossier
                </h2>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Submitting locks your initial application snapshot and routes it to Finance &amp; Compliance Reviewers while preserving complete review history.
                </p>
              </div>

              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FCFCFD] p-5 space-y-2 text-xs text-slate-700">
                <div>• Business: <strong>{form.businessName}</strong></div>
                <div>• Owner Account: <strong>{owner?.fullName} ({owner?.phone})</strong></div>
                <div>• Plan: <strong>{selectedPlan?.name} ({selectedPlan?.currency} {payableAmount}/{form.billingCycle})</strong></div>
                <div>• Payment Status: <strong>{paymentRecord?.status || 'Pending Payment'}</strong></div>
              </div>

              {application?.status === 'Needs Changes' ? (
                <div className="space-y-3">
                  <textarea
                    rows={3}
                    value={resubmitNotes}
                    onChange={(e) => setResubmitNotes(e.target.value)}
                    placeholder="Optional note explaining corrections made..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleResubmitChanges}
                    disabled={busy}
                    className="px-7 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold cursor-pointer"
                  >
                    {busy ? 'Resubmitting...' : 'Resubmit Corrected Application'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={busy}
                  className="px-7 py-3 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{busy ? 'Submitting...' : 'Submit Official Application'}</span>
                </button>
              )}
            </div>
          )}

          {/* STEP 10 — APPLICATION STATUS */}
          {step === 10 && application && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    STEP 10 OF 10 · LIVE APPLICATION STATUS
                  </div>
                  <h2 className="font-heading text-2xl font-extrabold text-[#14171F] mt-1">
                    {application.id}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={refreshStatus}
                  disabled={busy}
                  className="px-4 py-2 rounded-full border border-[#ECEEF2] bg-[#FCFCFD] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Status</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3">
                  <div className="text-slate-400">Application Status</div>
                  <div className="font-heading font-extrabold text-[var(--brand-primary)] mt-1">{application.status}</div>
                </div>
                <div className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3">
                  <div className="text-slate-400">Payment Status</div>
                  <div className="font-heading font-extrabold text-[#14171F] mt-1">{application.paymentStatus}</div>
                </div>
                <div className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3">
                  <div className="text-slate-400">Selected Plan</div>
                  <div className="font-heading font-extrabold text-[#14171F] mt-1">
                    {application.subscriptionSelection.planName}
                  </div>
                </div>
                <div className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3">
                  <div className="text-slate-400">Submitted Date</div>
                  <div className="font-semibold text-[#14171F] mt-1 tabular-nums">
                    {application.submittedAt ? new Date(application.submittedAt).toLocaleDateString() : 'Draft'}
                  </div>
                </div>
              </div>

              {application.status === 'Rejected' && application.rejectionReason && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-1">
                  <div className="font-bold">Rejection Reason</div>
                  <div>{application.rejectionReason}</div>
                </div>
              )}

              {application.status === 'Needs Changes' && (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-xs font-bold cursor-pointer"
                  >
                    Edit Application Details &amp; Resubmit
                  </button>
                </div>
              )}

              {application.status === 'Active' && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-emerald-900 space-y-1">
                    <div className="font-bold text-sm">Workspace Approved &amp; Subscription Active</div>
                    <div>Your organization is provisioned and ready across Web Portal and Mobile App.</div>
                  </div>
                  <div className="flex gap-2">
                    <Link to="/business/login" className="px-4 py-2 rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-xs font-bold">
                      Open Business Portal
                    </Link>
                    <Link to="/mobile" className="px-4 py-2 rounded-full bg-[#14171F] text-white text-xs font-bold">
                      Open Mobile App
                    </Link>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Review &amp; Activity History
                </div>
                <div className="space-y-2">
                  {application.reviewHistory.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#14171F]">{ev.action}</span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(ev.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-slate-600">{ev.notes}</div>
                      <div className="text-[11px] text-slate-400">
                        By {ev.actorName} ({ev.actorRole}) · {ev.fromStatus} → {ev.toStatus}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Stepper Navigation */}
          {step >= 2 && step <= 8 && (
            <div className="pt-5 border-t border-[#ECEEF2] flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(Math.max(1, step - 1))}
                className="px-5 py-2.5 rounded-full border border-[#ECEEF2] bg-white text-xs font-bold text-[#14171F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={busy}
                className="px-6 py-2.5 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] disabled:opacity-50 text-[var(--brand-primary-fg)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{busy ? 'Saving...' : 'Next Step'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* RIGHT PANEL — Desktop Illustration & Live Application Summary */}
        <aside className="space-y-5 lg:sticky lg:top-32">
          <div className="rounded-3xl bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] p-7 space-y-4 shadow-[0_24px_60px_-24px_var(--brand-primary-tint)]">
            <div className="flex items-center justify-between text-xs font-bold opacity-80">
              <span>GANACSIPRO ONBOARDING</span>
              <span className="tabular-nums">{progressPercent}% COMPLETE</span>
            </div>
            <h2 className="font-heading text-xl font-extrabold leading-snug">
              Structured business verification built for merchant trust.
            </h2>
            <p className="text-xs opacity-90 leading-relaxed">
              Structured business onboarding, manual ZAAD/eDahab/Bank verification, and Super Admin compliance approval keep your business workspace authentic.
            </p>
            <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className={`h-full bg-current rounded-full transition-all duration-300 ${
                  step <= 2
                    ? 'w-1/6'
                    : step <= 4
                      ? 'w-2/6'
                      : step <= 5
                        ? 'w-3/6'
                        : step <= 7
                          ? 'w-4/6'
                          : step <= 9
                            ? 'w-5/6'
                            : 'w-full'
                }`}
              />
            </div>
          </div>

          <div className="rounded-3xl border border-[#ECEEF2] bg-white p-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              LIVE APPLICATION SUMMARY
            </div>

            <div className="flex items-center gap-3 pb-3 border-b border-[#ECEEF2]">
              <div className="w-12 h-12 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] flex items-center justify-center overflow-hidden shrink-0">
                {form.logo ? (
                  <img src={form.logo} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <Building2 className="w-5 h-5 text-[var(--brand-primary)]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-heading text-sm font-extrabold text-[#14171F] truncate">
                  {form.businessName || 'New Business Workspace'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {form.category} · {form.city}, {form.country}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Owner</span>
                <span className="font-semibold text-[#14171F]">{owner?.fullName || form.fullName || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Org Type</span>
                <span className="font-semibold text-[#14171F]">{form.organizationType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Branches</span>
                <span className="font-semibold text-[#14171F] tabular-nums">{form.branches.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Locale</span>
                <span className="font-semibold text-[#14171F]">
                  {form.defaultCurrency} · {form.language.toUpperCase()} · {form.timezone}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#ECEEF2]">
                <span className="text-slate-500">Selected Plan</span>
                <span className="font-bold text-[var(--brand-primary)] tabular-nums">
                  {selectedPlan ? `${selectedPlan.name} (${selectedPlan.currency} ${payableAmount})` : 'Loading...'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment</span>
                <span className="font-semibold text-[#14171F]">
                  {paymentRecord ? `${paymentRecord.provider} · ${paymentRecord.status}` : `${form.paymentProvider} · Pending`}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
