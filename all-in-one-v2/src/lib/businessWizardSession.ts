import { useCallback, useEffect, useState } from 'react';
import { AppState, CurrencyCode, UserRole } from '@/src/types/store';

export type SubscriptionTier = string;
export type BillingCycle = 'monthly' | 'annual';

export interface WizardTeamMember {
  id: string;
  name: string;
  contact: string;
  role: UserRole;
  password?: string;
}

export interface BusinessWizardDraft {
  selectedPlan: SubscriptionTier;
  billingCycle: BillingCycle;
  currentStep: number;
  maxStepReached: number;
  completedSteps: number[];
  // Step 1: Business Profile & Logo
  logo: string;
  name: string;
  phone: string;
  email: string;
  website: string;
  regNo: string;
  description: string;
  // Step 2: Category
  category: string;
  // Step 3: Location
  country: string;
  region: string;
  city: string;
  address: string;
  pinnedLocation: boolean;
  // Step 4: Currency & Tax
  currency: CurrencyCode;
  secondaryCurrency: CurrencyCode;
  taxName: string;
  taxRate: string;
  taxInclusive: boolean;
  dateFormat: string;
  numberFormat: string;
  fyStart: string;
  // Step 5: First Branch & Warehouse
  branchName: string;
  branchLocation: string;
  branchPhone: string;
  warehouseName: string;
  // Step 6: Team Members
  invited: WizardTeamMember[];
  // Step 7: Owner Account & Subscription Launch
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerPassword: string;
  paymentMethod: 'ZAAD' | 'eDahab' | 'Card';
  updatedAt: string;
}

export const WIZARD_SESSION_KEY = 'ganacsipro.businessWizard.v1';

export interface WizardStepMeta {
  step: number;
  slug: string;
  shortLabel: string;
  title: string;
  kicker: string;
  subtitle: string;
}

export const WIZARD_STEPS: WizardStepMeta[] = [
  {
    step: 1,
    slug: 'business',
    shortLabel: 'Business',
    title: 'Tell us about your business',
    kicker: 'BUSINESS PROFILE',
    subtitle: 'Upload your business logo and details shown on invoices, receipts, and reports.',
  },
  {
    step: 2,
    slug: 'category',
    shortLabel: 'Category',
    title: 'What kind of business is this?',
    kicker: 'CATEGORY',
    subtitle: 'We pre-configure stock units, tax defaults, and reporting templates for your industry.',
  },
  {
    step: 3,
    slug: 'location',
    shortLabel: 'Location',
    title: 'Where do you operate?',
    kicker: 'LOCATION',
    subtitle: 'Used for regional compliance, branch defaults, and delivery receipts.',
  },
  {
    step: 4,
    slug: 'currency',
    shortLabel: 'Currency',
    title: 'Financial preferences',
    kicker: 'CURRENCY & TAX',
    subtitle: 'Choose your reporting currency, local secondary currency, and sales tax behavior.',
  },
  {
    step: 5,
    slug: 'branch',
    shortLabel: 'Branch',
    title: 'Set up your first branch',
    kicker: 'BRANCH & WAREHOUSE',
    subtitle: 'Branches track counter sales while warehouses hold physical inventory.',
  },
  {
    step: 6,
    slug: 'team',
    shortLabel: 'Team',
    title: 'Invite your team',
    kicker: 'TEAM & ROLES',
    subtitle: 'Add staff members and assign role permissions for POS and Business Portal access.',
  },
  {
    step: 7,
    slug: 'complete',
    shortLabel: 'Launch',
    title: 'Review & launch workspace',
    kicker: 'CONFIRM & LAUNCH',
    subtitle: 'Verify your subscription, set owner login credentials, and launch your business.',
  },
];

export function buildDefaultDraft(appState?: AppState): BusinessWizardDraft {
  const biz = appState?.business;
  const mainBranch = appState?.branches?.[0];
  const mainWh = appState?.warehouses?.[0];
  return {
    selectedPlan: appState?.subscription?.plan || 'Starter',
    billingCycle: 'monthly',
    currentStep: 1,
    maxStepReached: 1,
    completedSteps: [],
    logo: biz?.logo || '',
    name: biz?.name || '',
    phone: biz?.phone || '',
    email: biz?.email || '',
    website: biz?.website || '',
    regNo: biz?.regNo || '',
    description: biz?.description || '',
    category: biz?.category || 'Retail Shop',
    country: biz?.country || 'Somaliland',
    region: biz?.region || 'Maroodi Jeex',
    city: biz?.city || 'Hargeisa',
    address: biz?.address || '',
    pinnedLocation: false,
    currency: biz?.currency || 'USD',
    secondaryCurrency: biz?.secondaryCurrency || 'SOS',
    taxName: biz?.taxName || 'VAT',
    taxRate: String(biz?.taxRate ?? 5),
    taxInclusive: biz?.taxInclusive ?? false,
    dateFormat: biz?.dateFormat || 'DD MMM YYYY',
    numberFormat: biz?.numberFormat || '1,234.56',
    fyStart: biz?.fyStart || 'January',
    branchName: mainBranch?.name || 'Main Branch',
    branchLocation: mainBranch?.location || biz?.city || '',
    branchPhone: mainBranch?.phone || biz?.phone || '',
    warehouseName: mainWh?.name || 'Main Warehouse',
    invited: [],
    ownerName: appState?.session?.name || '',
    ownerEmail: appState?.session?.email || biz?.email || '',
    ownerPhone: appState?.session?.phone || biz?.phone || '',
    ownerPassword: '',
    paymentMethod: 'ZAAD',
    updatedAt: new Date().toISOString(),
  };
}

export function loadWizardDraft(): Partial<BusinessWizardDraft> | null {
  try {
    const raw = sessionStorage.getItem(WIZARD_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Partial<BusinessWizardDraft>;
    }
  } catch {
    // ignore storage parse failures
  }
  return null;
}

export function saveWizardDraft(draft: BusinessWizardDraft) {
  try {
    sessionStorage.setItem(
      WIZARD_SESSION_KEY,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
  } catch {
    // If logo data URL exceeds sessionStorage quota, persist text/metadata fields without failing
    try {
      sessionStorage.setItem(
        WIZARD_SESSION_KEY,
        JSON.stringify({ ...draft, logo: '', updatedAt: new Date().toISOString() })
      );
    } catch {
      // ignore
    }
  }
}

export function clearWizardDraft() {
  try {
    sessionStorage.removeItem(WIZARD_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function getSavedDraftSummary(): { exists: boolean; currentStep: number; plan: SubscriptionTier; businessName: string } {
  const saved = loadWizardDraft();
  if (!saved) {
    return { exists: false, currentStep: 1, plan: 'Business', businessName: '' };
  }
  return {
    exists: true,
    currentStep: Math.min(7, Math.max(1, Number(saved.currentStep) || 1)),
    plan: (saved.selectedPlan as SubscriptionTier) || 'Business',
    businessName: String(saved.name || ''),
  };
}

export function useBusinessWizardDraft(appState?: AppState) {
  const [draft, setDraft] = useState<BusinessWizardDraft>(() => {
    const base = buildDefaultDraft(appState);
    const saved = loadWizardDraft();
    if (!saved) return base;
    return {
      ...base,
      ...saved,
      completedSteps: Array.isArray(saved.completedSteps) ? saved.completedSteps : base.completedSteps,
      invited: Array.isArray(saved.invited) ? saved.invited : base.invited,
    };
  });

  useEffect(() => {
    saveWizardDraft(draft);
  }, [draft]);

  const updateDraft = useCallback(
    (patch: Partial<BusinessWizardDraft> | ((prev: BusinessWizardDraft) => BusinessWizardDraft)) => {
      setDraft((prev) => {
        const next = typeof patch === 'function' ? patch(prev) : { ...prev, ...patch };
        saveWizardDraft(next);
        return next;
      });
    },
    []
  );

  const markStepCompleted = useCallback((stepNum: number, nextStep?: number) => {
    setDraft((prev) => {
      const completed = prev.completedSteps.includes(stepNum)
        ? prev.completedSteps
        : [...prev.completedSteps, stepNum];
      const targetStep = nextStep ?? prev.currentStep;
      const next: BusinessWizardDraft = {
        ...prev,
        completedSteps: completed,
        currentStep: targetStep,
        maxStepReached: Math.max(prev.maxStepReached, targetStep),
      };
      saveWizardDraft(next);
      return next;
    });
  }, []);

  const resetDraft = useCallback(
    (plan?: SubscriptionTier, cycle?: BillingCycle) => {
      clearWizardDraft();
      const fresh = buildDefaultDraft(appState);
      if (plan) fresh.selectedPlan = plan;
      if (cycle) fresh.billingCycle = cycle;
      saveWizardDraft(fresh);
      setDraft(fresh);
    },
    [appState]
  );

  return { draft, updateDraft, markStepCompleted, resetDraft };
}
