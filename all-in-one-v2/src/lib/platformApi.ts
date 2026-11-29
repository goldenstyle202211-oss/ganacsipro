/**
 * platformApi.ts – Frontend-Only Version (100% exact type & signature parity)
 *
 * Dhammaan types-ka iyo API methods-ka waa kuwa asalka ah, laakiin waxay ku
 * shaqeeyaan kaliya frontend (localStorage + mock responses) iyada oo aan
 * backend/server waxba loo baahnayn.
 */

// ─── Exact Types (from server/types.ts) ───────────────────────────────────────

export type BillingCycle = 'monthly' | 'annual';

export type OrganizationType =
  | 'Registered Company'
  | 'Sole Proprietorship'
  | 'Partnership'
  | 'Association'
  | 'Other';

export type ApplicationStatus =
  | 'Draft'
  | 'Submitted'
  | 'Pending Payment'
  | 'Payment Submitted'
  | 'Payment Verified'
  | 'Under Review'
  | 'Needs Changes'
  | 'Approved'
  | 'Rejected'
  | 'Active';

export type PaymentStatus =
  | 'Pending'
  | 'Submitted'
  | 'Processing'
  | 'Verified'
  | 'Failed'
  | 'Rejected'
  | 'Refunded'
  | 'Cancelled';

export type PaymentProvider = 'Zaad' | 'eDahab' | 'Bank Transfer';

export type SubscriptionStatus =
  | 'Pending'
  | 'Pending Payment'
  | 'Trialing'
  | 'Active'
  | 'Past Due'
  | 'Grace Period'
  | 'Expired'
  | 'Cancelled'
  | 'Suspended';

export type BusinessStatus = 'Active' | 'Suspended' | 'Pending Activation';

export type AdminPermission =
  | 'view_applications'
  | 'manage_applications'
  | 'approve_applications'
  | 'request_changes'
  | 'reject_applications'
  | 'view_payments'
  | 'verify_payments'
  | 'manage_businesses'
  | 'manage_subscriptions'
  | 'manage_plans'
  | 'manage_users_roles'
  | 'manage_support'
  | 'manage_notifications'
  | 'view_reports'
  | 'view_audit_logs'
  | 'manage_settings';

export type AdminRoleName =
  | 'Super Admin'
  | 'Platform Admin'
  | 'Finance Admin'
  | 'Application Reviewer'
  | 'Support Admin';

export interface AdminRole {
  id: string;
  name: AdminRoleName | string;
  description: string;
  permissions: AdminPermission[];
  isSystem: boolean;
  createdAt: string;
}

export interface PlanLimits {
  maxUsers: number;
  maxBranches: number;
  maxProducts: number;
  maxWarehouses: number;
  storageLimitMb: number;
}

export interface PlanRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  currency: string;
  monthlyPrice: number;
  annualPrice: number;
  trialDays: number;
  limits: PlanLimits;
  features: string[];
  moduleKeys: string[];
  supportLevel: string;
  highlighted: boolean;
  active: boolean;
  displayOrder: number;
  updatedAt: string;
}

export interface ApplicationBranch {
  id: string;
  name: string;
  country: string;
  city: string;
  address: string;
  phone: string;
  manager: string;
}

export interface ApplicationDocument {
  id: string;
  label: string;
  fileName: string;
  dataUrl?: string;
  uploadedAt: string;
}

export interface ApplicationReviewEvent {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  fromStatus: ApplicationStatus;
  toStatus: ApplicationStatus;
  notes: string;
  requiredCorrections?: string[];
  requestedDocuments?: string[];
}

export interface BusinessApplication {
  id: string;
  ownerId: string;
  ownerSnapshot: {
    fullName: string;
    phone: string;
    email: string;
    phoneVerified: boolean;
    emailVerified: boolean;
  };
  currentStep: number;
  status: ApplicationStatus;
  businessInfo: {
    businessName: string;
    legalName: string;
    logo: string;
    category: string;
    description: string;
    phone: string;
    email: string;
    website: string;
    registrationNumber: string;
    taxNumber: string;
    country: string;
    city: string;
    address: string;
  };
  organizationType: OrganizationType;
  branches: ApplicationBranch[];
  operationalSetup: {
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
  };
  subscriptionSelection: {
    planId: string;
    planName: string;
    billingCycle: BillingCycle;
    currency: string;
    unitPrice: number;
    totalPayable: number;
    trialDays: number;
  };
  paymentId?: string;
  paymentStatus: PaymentStatus;
  documents: ApplicationDocument[];
  reviewHistory: ApplicationReviewEvent[];
  requestedChanges: {
    requiredCorrections: string[];
    description: string;
    documentsRequested: string[];
    requestedAt: string;
    requestedBy: string;
  } | null;
  rejectionReason?: string;
  businessId?: string;
  submittedAt?: string;
  approvedAt?: string;
  activatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  invoiceNumber: string;
  applicationId: string;
  businessId?: string;
  businessName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  provider: PaymentProvider;
  referenceNumber: string;
  payerAccount: string;
  proofFileName?: string;
  proofDataUrl?: string;
  status: PaymentStatus;
  verificationMethod: 'Manual Review' | 'Provider Webhook' | 'Unverified';
  verifiedBy?: string;
  verifiedById?: string;
  verifiedAt?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessRecord {
  id: string;
  organizationId: string;
  applicationId: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  name: string;
  legalName: string;
  logo: string;
  category: string;
  organizationType: OrganizationType;
  country: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  currency: 'USD' | 'SOS' | 'SLS';
  timezone: string;
  language: 'so' | 'en';
  branches: ApplicationBranch[];
  usersCount: number;
  status: BusinessStatus;
  subscriptionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionRecord {
  id: string;
  businessId: string;
  businessName: string;
  applicationId: string;
  planId: string;
  planName: string;
  billingCycle: BillingCycle;
  currency: string;
  amount: number;
  status: SubscriptionStatus;
  trialEndsAt?: string;
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  lastPaymentId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketReply {
  id: string;
  senderType: 'owner' | 'admin';
  senderName: string;
  message: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  businessId?: string;
  businessName: string;
  requesterName: string;
  requesterEmail: string;
  subject: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  status: 'Open' | 'In Progress' | 'Waiting' | 'Resolved' | 'Closed';
  assignedToId?: string;
  assignedToName?: string;
  replies: SupportTicketReply[];
  createdAt: string;
  updatedAt: string;
}

export interface PlatformNotification {
  id: string;
  audience: 'admin' | 'owner' | 'broadcast';
  targetOwnerId?: string;
  channel: 'in_app' | 'email' | 'sms';
  title: string;
  message: string;
  read: boolean;
  link?: string;
  createdBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorType: 'admin' | 'owner' | 'staff' | 'system';
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType:
    | 'application'
    | 'payment'
    | 'business'
    | 'subscription'
    | 'plan'
    | 'admin_user'
    | 'role'
    | 'support'
    | 'settings'
    | 'auth'
    | 'sale'
    | 'purchase'
    | 'goods_received'
    | 'purchase_return'
    | 'product'
    | 'debt'
    | 'z_report'
    | 'staff'
    | 'ai';
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export type StaffRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'cashier'
  | 'accountant'
  | 'inventory'
  | 'sales';

export interface MethodTotals {
  cash: number;
  zaad: number;
  edahab: number;
  bank: number;
}

export interface CashRegisterShift {
  id: string;
  ownerId: string;
  businessId?: string;
  code: string;
  branchId: string;
  branchName: string;
  cashierId: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  openingFloat: number;
  expectedByMethod: MethodTotals;
  countedByMethod: MethodTotals;
  expectedTotal: number;
  countedTotal: number;
  variance: number;
  salesCount: number;
  totalSales: number;
  totalExpenses: number;
  notes?: string;
  status: 'open' | 'closed';
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  topic: string;
  message: string;
  createdAt: string;
}

export interface CurrencyConfig {
  code: 'USD' | 'SOS' | 'SLS';
  name: string;
  symbol: string;
  rateToUsd: number;
  enabled: boolean;
}

export interface PlatformSettings {
  platform: {
    brandName: string;
    supportEmail: string;
    supportPhone: string;
    defaultTimezone: string;
    maintenanceMode: boolean;
  };
  registration: {
    requirePhoneVerification: boolean;
    requireEmailVerification: boolean;
    allowDraftSave: boolean;
    autoAssignReviewer: boolean;
  };
  payments: {
    requireVerifiedPaymentBeforeActivation: boolean;
    zaad: { enabled: boolean; merchantNumber: string; accountName: string; instructions: string };
    edahab: { enabled: boolean; merchantNumber: string; accountName: string; instructions: string };
    bankTransfer: {
      enabled: boolean;
      bankName: string;
      accountNumber: string;
      accountName: string;
      swiftCode: string;
      instructions: string;
    };
  };
  subscriptions: {
    gracePeriodDays: number;
    expiryReminderDaysBefore: number;
    allowSelfServiceTrial: boolean;
  };
  notifications: {
    notifyOnNewApplication: boolean;
    notifyOnPaymentSubmitted: boolean;
    notifyOnApproval: boolean;
  };
  emailTemplates: {
    verificationSubject: string;
    approvalSubject: string;
    changesRequestedSubject: string;
    rejectionSubject: string;
  };
  smsSettings: {
    senderId: string;
    providerLabel: string;
    otpTemplate: string;
  };
  securitySettings: {
    otpExpiryMinutes: number;
    otpMaxAttempts: number;
    sessionTtlHours: number;
    enforceStrongPasswords: boolean;
  };
  rolesAndPermissionsNote: string;
  languages: {
    defaultLanguage: 'so' | 'en';
    supported: { code: 'so' | 'en'; name: string; nativeName: string; enabled: boolean }[];
  };
  currencies: {
    defaultCurrency: 'USD' | 'SOS' | 'SLS';
    items: CurrencyConfig[];
  };
  localization: {
    defaultCountry: string;
    supportedCountries: string[];
    defaultTimezone: string;
    dateFormat: string;
  };
  systemConfig: {
    maxUploadSizeMb: number;
    apiVersion: string;
    auditRetentionDays: number;
  };
}

export interface BusinessWorkspaceRecord {
  id: string;
  ownerId: string;
  businessId?: string;
  updatedAt: string;
  appState?: Record<string, unknown>;
  bizData?: Record<string, unknown>;
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface PublicStaffDto {
  id: string;
  ownerId: string;
  businessId?: string;
  name: string;
  email: string;
  phone: string;
  role: StaffRole;
  branchId?: string;
  status: 'active' | 'inactive';
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScannedReceiptItem {
  name: string;
  sku?: string;
  qty: number;
  unit?: string;
  unitCost: number;
  lineTotal?: number;
}

export interface ScannedReceiptDto {
  supplierName?: string;
  invoiceNumber?: string;
  date?: string;
  currency?: string;
  discount?: number;
  tax?: number;
  shipping?: number;
  total?: number;
  items: ScannedReceiptItem[];
}

export interface PublicOwnerDto {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  phoneVerifiedAt?: string;
  emailVerifiedAt?: string;
  organizationId?: string;
  createdAt: string;
}

export interface PublicAdminDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleId: string;
  roleName: string;
  status: 'Active' | 'Suspended';
  permissions: AdminPermission[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface PublicMerchantSummary {
  id: string;
  name: string;
  category: string;
  city: string;
  country: string;
  logo?: string;
  planName: string;
}

export interface PublicBootstrapResponse {
  plans: PlanRecord[];
  paymentInstructions: PlatformSettings['payments'];
  currencies: PlatformSettings['currencies'];
  languages: PlatformSettings['languages'];
  localization: PlatformSettings['localization'];
  registrationConfig: PlatformSettings['registration'];
  platform: {
    brandName: string;
    supportEmail: string;
    supportPhone: string;
    defaultTimezone: string;
  };
  stats?: {
    activeBusinesses: number;
    totalBranches: number;
    registeredBusinesses: number;
  };
  activeMerchants?: PublicMerchantSummary[];
}

// ─── Token Memory ─────────────────────────────────────────────────────────────

let ownerMemoryToken: string | null = null;
let adminMemoryToken: string | null = null;

export function getOwnerToken(): string | null {
  return ownerMemoryToken;
}
export function setOwnerToken(token: string | null): void {
  ownerMemoryToken = token;
}
export function getAdminToken(): string | null {
  return adminMemoryToken;
}
export function setAdminToken(token: string | null): void {
  adminMemoryToken = token;
}

// ─── Shared Mock Data ─────────────────────────────────────────────────────────

const nowIso = () => new Date().toISOString();

export const MOCK_PLANS: PlanRecord[] = [
  {
    id: 'plan-starter',
    slug: 'starter',
    name: 'Starter',
    tagline: 'For solo shops & single-branch retail counters',
    currency: 'USD',
    monthlyPrice: 0,
    annualPrice: 0,
    trialDays: 14,
    limits: { maxUsers: 3, maxBranches: 1, maxProducts: 500, maxWarehouses: 1, storageLimitMb: 256 },
    features: ['POS Counter', 'Inventory Tracking', 'Basic Reports', 'Customer Ledger'],
    moduleKeys: ['pos', 'inventory', 'sales', 'customers'],
    supportLevel: 'Email',
    highlighted: false,
    active: true,
    displayOrder: 1,
    updatedAt: nowIso(),
  },
  {
    id: 'plan-growth',
    slug: 'growth',
    name: 'Growth',
    tagline: 'Multi-branch retail, wholesale & accounting OS',
    currency: 'USD',
    monthlyPrice: 29,
    annualPrice: 290,
    trialDays: 14,
    limits: { maxUsers: 10, maxBranches: 3, maxProducts: 5000, maxWarehouses: 5, storageLimitMb: 2048 },
    features: ['Everything in Starter', 'Multi-Branch Sync', 'Wholesale Mode', 'AI Insights', 'WhatsApp Receipts'],
    moduleKeys: ['pos', 'inventory', 'sales', 'purchases', 'finance', 'customers', 'ai'],
    supportLevel: 'Priority WhatsApp',
    highlighted: true,
    active: true,
    displayOrder: 2,
    updatedAt: nowIso(),
  },
  {
    id: 'plan-pro',
    slug: 'pro',
    name: 'Enterprise Pro',
    tagline: 'Unlimited scale, HR & custom document branding',
    currency: 'USD',
    monthlyPrice: 79,
    annualPrice: 790,
    trialDays: 30,
    limits: { maxUsers: 50, maxBranches: 15, maxProducts: 50000, maxWarehouses: 20, storageLimitMb: 10240 },
    features: ['Everything in Growth', 'HR & Payroll', 'Custom Templates', 'Audit Logs', 'Dedicated Support'],
    moduleKeys: ['pos', 'inventory', 'sales', 'purchases', 'finance', 'team', 'assets', 'ai'],
    supportLevel: 'Dedicated 24/7',
    highlighted: false,
    active: true,
    displayOrder: 3,
    updatedAt: nowIso(),
  },
];

export const MOCK_SETTINGS: PlatformSettings = {
  platform: {
    brandName: 'GanacsiPro',
    supportEmail: 'support@ganacsipro.com',
    supportPhone: '+252612345678',
    defaultTimezone: 'Africa/Mogadishu',
    maintenanceMode: false,
  },
  registration: {
    requirePhoneVerification: false,
    requireEmailVerification: false,
    allowDraftSave: true,
    autoAssignReviewer: true,
  },
  payments: {
    requireVerifiedPaymentBeforeActivation: false,
    zaad: { enabled: true, merchantNumber: '0612345678', accountName: 'GanacsiPro', instructions: 'Send to Zaad merchant number' },
    edahab: { enabled: true, merchantNumber: '0652345678', accountName: 'GanacsiPro', instructions: 'Send to eDahab merchant number' },
    bankTransfer: { enabled: false, bankName: 'Dahabshiil Bank', accountNumber: '000000', accountName: 'GanacsiPro', swiftCode: 'DHBS', instructions: 'Include invoice number' },
  },
  subscriptions: { gracePeriodDays: 7, expiryReminderDaysBefore: 5, allowSelfServiceTrial: true },
  notifications: { notifyOnNewApplication: true, notifyOnPaymentSubmitted: true, notifyOnApproval: true },
  emailTemplates: {
    verificationSubject: 'Verify your GanacsiPro account',
    approvalSubject: 'Your GanacsiPro workspace is approved',
    changesRequestedSubject: 'Action needed on your GanacsiPro application',
    rejectionSubject: 'Update on your GanacsiPro application',
  },
  smsSettings: { senderId: 'GanacsiPro', providerLabel: 'Local Gateway', otpTemplate: 'Your code is {{code}}' },
  securitySettings: { otpExpiryMinutes: 10, otpMaxAttempts: 5, sessionTtlHours: 72, enforceStrongPasswords: true },
  rolesAndPermissionsNote: 'Frontend-only local role permissions.',
  languages: {
    defaultLanguage: 'so',
    supported: [
      { code: 'so', name: 'Somali', nativeName: 'Af Soomaali', enabled: true },
      { code: 'en', name: 'English', nativeName: 'English', enabled: true },
    ],
  },
  currencies: {
    defaultCurrency: 'USD',
    items: [
      { code: 'USD', name: 'US Dollar', symbol: '$', rateToUsd: 1, enabled: true },
      { code: 'SOS', name: 'Somali Shilling', symbol: 'Sh', rateToUsd: 26000, enabled: true },
      { code: 'SLS', name: 'Somaliland Shilling', symbol: 'Sl', rateToUsd: 8500, enabled: true },
    ],
  },
  localization: {
    defaultCountry: 'Somaliland',
    supportedCountries: ['Somaliland', 'Somalia', 'Djibouti', 'Ethiopia', 'Kenya'],
    defaultTimezone: 'Africa/Mogadishu',
    dateFormat: 'DD/MM/YYYY',
  },
  systemConfig: { maxUploadSizeMb: 5, apiVersion: 'frontend-v2', auditRetentionDays: 90 },
};

const MOCK_BOOTSTRAP: PublicBootstrapResponse = {
  plans: MOCK_PLANS,
  paymentInstructions: MOCK_SETTINGS.payments,
  currencies: MOCK_SETTINGS.currencies,
  languages: MOCK_SETTINGS.languages,
  localization: MOCK_SETTINGS.localization,
  registrationConfig: MOCK_SETTINGS.registration,
  platform: {
    brandName: 'GanacsiPro',
    supportEmail: 'support@ganacsipro.com',
    supportPhone: '+252612345678',
    defaultTimezone: 'Africa/Mogadishu',
  },
  stats: { activeBusinesses: 0, totalBranches: 0, registeredBusinesses: 0 },
  activeMerchants: [],
};

function makeLocalOwner(identifier = 'owner@ganacsipro.com', fullName = 'Local Owner'): PublicOwnerDto {
  return {
    id: 'owner-local',
    fullName,
    phone: '+252612345678',
    email: identifier,
    phoneVerified: true,
    emailVerified: true,
    createdAt: nowIso(),
  };
}

function makeMockApplication(id: string, payload: Record<string, unknown> = {}): BusinessApplication {
  const bi = (payload.businessInfo as Record<string, string>) || {};
  return {
    id,
    ownerId: 'owner-local',
    ownerSnapshot: {
      fullName: 'Local Owner',
      phone: '+252612345678',
      email: 'owner@ganacsipro.com',
      phoneVerified: true,
      emailVerified: true,
    },
    currentStep: Number(payload.currentStep) || 1,
    status: 'Draft',
    businessInfo: {
      businessName: bi.businessName || 'My Business',
      legalName: bi.legalName || 'My Business',
      logo: bi.logo || '',
      category: bi.category || 'Retail',
      description: bi.description || '',
      phone: bi.phone || '+252612345678',
      email: bi.email || 'owner@ganacsipro.com',
      website: bi.website || '',
      registrationNumber: bi.registrationNumber || '',
      taxNumber: bi.taxNumber || '',
      country: bi.country || 'Somaliland',
      city: bi.city || 'Hargeisa',
      address: bi.address || '',
    },
    organizationType: (payload.organizationType as OrganizationType) || 'Sole Proprietorship',
    branches: (payload.branches as ApplicationBranch[]) || [],
    operationalSetup: {
      businessModel: 'retail',
      defaultCurrency: 'USD',
      secondaryCurrency: 'SLS',
      timezone: 'Africa/Mogadishu',
      language: 'so',
      taxEnabled: false,
      taxName: 'VAT',
      taxRate: 0,
      taxInclusive: false,
      inventoryTracking: 'standard',
      allowNegativeStock: false,
      posReceiptSize: '80mm',
      posOfflineSync: true,
      fiscalYearStart: 'January',
      accountingBasis: 'cash',
    },
    subscriptionSelection: {
      planId: 'plan-starter',
      planName: 'Starter',
      billingCycle: 'monthly',
      currency: 'USD',
      unitPrice: 0,
      totalPayable: 0,
      trialDays: 14,
    },
    paymentStatus: 'Pending',
    documents: [],
    reviewHistory: [],
    requestedChanges: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

import {
  appendAudit,
  loadPlatformDb,
  makeDefaultApplication,
  updatePlatformDb,
} from '@/src/lib/platformStore';
import { isSupabaseConfigured } from '@/src/lib/supabaseClient';
import { fetchWorkspaceFromSupabase, saveWorkspaceToSupabase } from '@/src/lib/supabaseSync';

export const publicApi = {
  bootstrap: async (): Promise<PublicBootstrapResponse> => {
    const db = loadPlatformDb();
    const activeBusinesses = db.businesses.filter((b) => b.status === 'Active');
    return {
      plans: db.plans.filter((p) => p.active),
      paymentInstructions: db.settings.payments,
      currencies: db.settings.currencies,
      languages: db.settings.languages,
      localization: db.settings.localization,
      registrationConfig: db.settings.registration,
      platform: {
        brandName: db.settings.platform.brandName || 'GanacsiPro',
        supportEmail: db.settings.platform.supportEmail || 'support@ganacsipro.com',
        supportPhone: db.settings.platform.supportPhone || '+252612345678',
        defaultTimezone: db.settings.localization.defaultTimezone || 'Africa/Mogadishu',
      },
      stats: {
        activeBusinesses: activeBusinesses.length,
        totalBranches: db.businesses.reduce((sum, b) => sum + (b.branches?.length || 1), 0),
        registeredBusinesses: db.businesses.length + db.applications.length,
      },
      activeMerchants: activeBusinesses.map((b) => {
        const sub = db.subscriptions.find((s) => s.businessId === b.id);
        return {
          id: b.id,
          name: b.name,
          category: b.category,
          city: b.city,
          country: b.country,
          planName: sub?.planName || 'Starter',
        };
      }),
    };
  },
  submitContact: async (payload: {
    name: string;
    email: string;
    phone?: string;
    businessName?: string;
    topic?: string;
    message: string;
  }): Promise<{ ok: boolean; inquiryId: string }> => {
    const inquiryId = updatePlatformDb((db) => {
      const id = `inq-${Date.now()}`;
      db.inquiries.unshift({
        id,
        name: payload.name,
        email: payload.email,
        phone: payload.phone || '',
        businessName: payload.businessName || '',
        topic: payload.topic || 'General',
        message: payload.message,
        createdAt: nowIso(),
      });
      appendAudit(db, {
        actorType: 'system',
        actorId: 'website',
        actorName: payload.name,
        action: 'CONTACT_INQUIRY_SUBMITTED',
        targetType: 'inquiry',
        targetId: id,
        details: `${payload.name} (${payload.email}): ${payload.topic || 'General'}`,
      });
      return id;
    });
    return { ok: true, inquiryId };
  },
};

// ─── Owner API ────────────────────────────────────────────────────────────────

export const ownerApi = {
  registerOwner: async (payload: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    acceptTerms: boolean;
  }) => {
    const token = `local-token-${Date.now()}`;
    setOwnerToken(token);
    const owner = updatePlatformDb((db) => {
      const nextOwner: PublicOwnerDto = {
        id: `owner-${Date.now()}`,
        fullName: payload.fullName,
        phone: payload.phone,
        email: payload.email,
        phoneVerified: true,
        emailVerified: true,
        createdAt: nowIso(),
      };
      db.owner = nextOwner;
      appendAudit(db, {
        actorType: 'owner',
        actorId: nextOwner.id,
        actorName: nextOwner.fullName,
        action: 'OWNER_REGISTERED',
        targetType: 'owner',
        targetId: nextOwner.id,
        details: `Registered from Website: ${nextOwner.email}`,
      });
      return nextOwner;
    });
    return { token, owner };
  },

  login: async (payload: { identifier: string; password: string }) => {
    const token = `local-token-${Date.now()}`;
    setOwnerToken(token);
    const db = loadPlatformDb();
    const owner =
      db.owner.email.toLowerCase() === payload.identifier.trim().toLowerCase()
        ? db.owner
        : {
            ...db.owner,
            email: payload.identifier,
            fullName: payload.identifier.split('@')[0] || db.owner.fullName,
          };
    return {
      token,
      owner,
      applications: db.applications,
      businesses: db.businesses,
      subscriptions: db.subscriptions,
      payments: db.payments,
      supportTickets: db.tickets,
    };
  },

  me: async () => {
    const db = loadPlatformDb();
    return {
      token: ownerMemoryToken || undefined,
      owner: db.owner,
      applications: db.applications,
      businesses: db.businesses,
      subscriptions: db.subscriptions,
      payments: db.payments,
      supportTickets: db.tickets,
      notifications: db.notifications,
    };
  },

  logout: async () => {
    setOwnerToken(null);
    return { ok: true };
  },

  submitSupportTicket: async (payload: {
    subject: string;
    category?: string;
    priority?: 'Low' | 'Medium' | 'High' | 'Urgent';
    message: string;
  }): Promise<{ ticket: SupportTicketRecord }> => {
    const ticket = updatePlatformDb((db) => {
      const biz = db.businesses[0];
      const t: SupportTicketRecord = {
        id: `ticket-${Date.now()}`,
        businessId: biz?.id,
        businessName: biz?.name || 'My Business',
        requesterName: db.owner.fullName,
        requesterEmail: db.owner.email,
        subject: payload.subject,
        category: payload.category || 'General',
        priority: payload.priority || 'Medium',
        status: 'Open',
        replies: [
          {
            id: `rep-${Date.now()}`,
            senderType: 'owner',
            senderName: db.owner.fullName,
            message: payload.message,
            createdAt: nowIso(),
          },
        ],
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      db.tickets.unshift(t);
      appendAudit(db, {
        actorType: 'owner',
        actorId: db.owner.id,
        actorName: db.owner.fullName,
        action: 'SUPPORT_TICKET_CREATED',
        targetType: 'ticket',
        targetId: t.id,
        details: t.subject,
      });
      return t;
    });
    return { ticket };
  },

  myApplications: async (): Promise<{ applications: BusinessApplication[]; payments: PaymentRecord[] }> => {
    const db = loadPlatformDb();
    return { applications: db.applications, payments: db.payments };
  },

  getWorkspace: async (): Promise<{
    workspace: BusinessWorkspaceRecord | null;
    storage: string;
    workspaceTableReady: boolean;
  }> => {
    const db = loadPlatformDb();
    const ownerId = db.owner?.id;
    if (isSupabaseConfigured() && ownerId) {
      const remoteWs = await fetchWorkspaceFromSupabase(ownerId);
      if (remoteWs) {
        updatePlatformDb((d) => {
          d.workspace = remoteWs;
        });
        return {
          workspace: remoteWs,
          storage: 'supabase',
          workspaceTableReady: true,
        };
      }
    }
    return {
      workspace: db.workspace,
      storage: isSupabaseConfigured() ? 'supabase' : 'localStorage',
      workspaceTableReady: true,
    };
  },

  saveWorkspace: async (payload: { appState?: Record<string, unknown>; bizData?: Record<string, unknown> }): Promise<{
    workspace: BusinessWorkspaceRecord;
    storage: string;
    workspaceTableReady: boolean;
  }> => {
    const workspace = updatePlatformDb((db) => {
      const prev = db.workspace;
      const ownerId = db.owner?.id || prev?.ownerId || 'owner-local';
      const ws: BusinessWorkspaceRecord = {
        id: prev?.id || `ws-${ownerId}`,
        ownerId,
        businessId: prev?.businessId,
        updatedAt: nowIso(),
        appState: payload.appState ?? prev?.appState,
        bizData: payload.bizData ?? prev?.bizData,
      };
      db.workspace = ws;
      return ws;
    });
    if (isSupabaseConfigured() && workspace.ownerId) {
      await saveWorkspaceToSupabase(workspace);
    }
    return {
      workspace,
      storage: isSupabaseConfigured() ? 'supabase' : 'localStorage',
      workspaceTableReady: true,
    };
  },

  getApplication: async (id: string) => {
    const db = loadPlatformDb();
    const application = db.applications.find((a) => a.id === id) || makeDefaultApplication(id, {}, db.owner);
    const payment = db.payments.find((p) => p.applicationId === application.id) || null;
    const business = db.businesses.find((b) => b.applicationId === application.id) || null;
    const subscription = business ? db.subscriptions.find((s) => s.businessId === business.id) || null : null;
    return { application, payment, business, subscription };
  },

  saveDraft: async (payload: Record<string, unknown>) => {
    const application = updatePlatformDb((db) => {
      const id = (payload.id as string) || `app-${Date.now()}`;
      const idx = db.applications.findIndex((a) => a.id === id);
      const existing = idx >= 0 ? db.applications[idx] : makeDefaultApplication(id, payload, db.owner);
      const updated: BusinessApplication = {
        ...existing,
        ...(payload as Partial<BusinessApplication>),
        id,
        updatedAt: nowIso(),
      };
      if (idx >= 0) db.applications[idx] = updated;
      else db.applications.unshift(updated);
      return updated;
    });
    return { application };
  },

  submitPayment: async (
    applicationId: string,
    payload: {
      provider: PaymentProvider;
      referenceNumber: string;
      payerAccount: string;
      proofFileName?: string;
      proofDataUrl?: string;
    }
  ): Promise<{ application: BusinessApplication; payment: PaymentRecord }> => {
    return updatePlatformDb((db) => {
      const appIdx = db.applications.findIndex((a) => a.id === applicationId);
      const application =
        appIdx >= 0
          ? db.applications[appIdx]
          : makeDefaultApplication(applicationId, {}, db.owner);
      const payment: PaymentRecord = {
        id: `pay-${Date.now()}`,
        invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
        applicationId,
        businessName: application.businessInfo.businessName || 'My Business',
        ownerName: db.owner.fullName,
        ownerEmail: db.owner.email,
        ownerPhone: db.owner.phone,
        planId: application.subscriptionSelection.planId,
        planName: application.subscriptionSelection.planName,
        billingCycle: application.subscriptionSelection.billingCycle,
        amount: application.subscriptionSelection.totalPayable,
        currency: application.subscriptionSelection.currency || 'USD',
        provider: payload.provider,
        referenceNumber: payload.referenceNumber,
        payerAccount: payload.payerAccount,
        proofFileName: payload.proofFileName,
        proofDataUrl: payload.proofDataUrl,
        status: 'Submitted',
        verificationMethod: 'Manual Review',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      application.paymentId = payment.id;
      application.paymentStatus = 'Submitted';
      application.updatedAt = nowIso();
      if (appIdx >= 0) db.applications[appIdx] = application;
      else db.applications.unshift(application);
      db.payments.unshift(payment);
      appendAudit(db, {
        actorType: 'owner',
        actorId: db.owner.id,
        actorName: db.owner.fullName,
        action: 'PAYMENT_SUBMITTED',
        targetType: 'payment',
        targetId: payment.id,
        details: `${payment.businessName} submitted ${payment.provider} ref ${payment.referenceNumber}`,
      });
      return { application, payment };
    });
  },

  submitApplication: async (applicationId: string) => {
    const application = updatePlatformDb((db) => {
      const idx = db.applications.findIndex((a) => a.id === applicationId);
      const app = idx >= 0 ? db.applications[idx] : makeDefaultApplication(applicationId, {}, db.owner);
      app.status = 'Submitted';
      app.submittedAt = nowIso();
      app.updatedAt = nowIso();
      if (idx >= 0) db.applications[idx] = app;
      else db.applications.unshift(app);
      appendAudit(db, {
        actorType: 'owner',
        actorId: db.owner.id,
        actorName: db.owner.fullName,
        action: 'APPLICATION_SUBMITTED',
        targetType: 'application',
        targetId: app.id,
        details: `${app.businessInfo.businessName} submitted for review`,
      });
      return app;
    });
    return { application };
  },

  resubmitApplication: async (applicationId: string, responseNotes?: string) => {
    const application = updatePlatformDb((db) => {
      const idx = db.applications.findIndex((a) => a.id === applicationId);
      const app = idx >= 0 ? db.applications[idx] : makeDefaultApplication(applicationId, {}, db.owner);
      const prevStatus = app.status;
      app.status = 'Submitted';
      app.updatedAt = nowIso();
      if (responseNotes) {
        app.reviewHistory.unshift({
          id: `rev-${Date.now()}`,
          timestamp: nowIso(),
          actorId: db.owner.id,
          actorName: db.owner.fullName,
          actorRole: 'owner',
          action: 'Resubmitted',
          fromStatus: prevStatus,
          toStatus: 'Submitted',
          notes: responseNotes,
        });
      }
      if (idx >= 0) db.applications[idx] = app;
      else db.applications.unshift(app);
      return app;
    });
    return { application };
  },
};

// ─── Staff API ────────────────────────────────────────────────────────────────

export const staffApi = {
  login: async (payload: { identifier: string; password: string }) => {
    const token = `staff-token-${Date.now()}`;
    setOwnerToken(token);
    const db = loadPlatformDb();
    const matched =
      db.staffMembers.find(
        (m) =>
          m.email.toLowerCase() === payload.identifier.trim().toLowerCase() ||
          m.phone === payload.identifier.trim()
      ) || {
        id: 'staff-local',
        ownerId: db.owner.id,
        name: payload.identifier.split('@')[0] || 'Staff User',
        email: payload.identifier,
        phone: '',
        role: 'cashier' as StaffRole,
        status: 'active' as const,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
    return {
      token,
      staff: matched,
      owner: db.owner,
      businesses: db.businesses,
      applications: db.applications,
      subscriptions: db.subscriptions,
    };
  },

  me: async () => {
    const db = loadPlatformDb();
    return {
      token: ownerMemoryToken || '',
      actorType: 'owner' as 'owner' | 'staff',
      role: 'owner' as StaffRole,
      staff: null as PublicStaffDto | null,
      owner: db.owner,
      businesses: db.businesses,
      applications: db.applications,
      subscriptions: db.subscriptions,
    };
  },

  listMembers: async (): Promise<{ members: PublicStaffDto[] }> => {
    const db = loadPlatformDb();
    return { members: db.staffMembers };
  },

  upsertMember: async (payload: {
    id?: string;
    name: string;
    email?: string;
    phone?: string;
    password?: string;
    role: StaffRole;
    branchId?: string;
    status?: 'active' | 'inactive';
  }): Promise<{ member: PublicStaffDto }> => {
    const member = updatePlatformDb((db) => {
      const id = payload.id || `staff-${Date.now()}`;
      const idx = db.staffMembers.findIndex((m) => m.id === id);
      const next: PublicStaffDto = {
        id,
        ownerId: db.owner.id,
        name: payload.name,
        email: payload.email || '',
        phone: payload.phone || '',
        role: payload.role,
        branchId: payload.branchId,
        status: payload.status || 'active',
        createdAt: idx >= 0 ? db.staffMembers[idx].createdAt : nowIso(),
        updatedAt: nowIso(),
      };
      if (idx >= 0) db.staffMembers[idx] = next;
      else db.staffMembers.push(next);
      return next;
    });
    return { member };
  },

  deleteMember: async (id: string): Promise<{ ok: boolean }> => {
    updatePlatformDb((db) => {
      db.staffMembers = db.staffMembers.filter((m) => m.id !== id);
    });
    return { ok: true };
  },
};

// ─── ERP API ──────────────────────────────────────────────────────────────────

const Z_REPORTS_KEY = 'ganacsipro.z_reports.v1';

function loadLocalShifts(): CashRegisterShift[] {
  try {
    const raw = localStorage.getItem(Z_REPORTS_KEY);
    return raw ? (JSON.parse(raw) as CashRegisterShift[]) : [];
  } catch {
    return [];
  }
}

function saveLocalShifts(shifts: CashRegisterShift[]) {
  try {
    localStorage.setItem(Z_REPORTS_KEY, JSON.stringify(shifts));
  } catch {
    // ignore
  }
}

export const erpApi = {
  recordSale: async (sale: Record<string, unknown>) => ({
    sale,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  recordPurchase: async (purchase: Record<string, unknown>) => ({
    purchase,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  receivePurchase: async (_payload: { purchaseId: string; grn: Record<string, unknown>; postStockToInventory?: boolean }) => ({
    ok: true,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  recordPurchasePayment: async (_payload: { purchaseId: string; payment: Record<string, unknown> }) => ({
    ok: true,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  recordPurchaseReturn: async (_payload: { purchaseReturn: Record<string, unknown> }) => ({
    ok: true,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  recordDebtPayment: async (_payload: {
    debtId: string;
    amount: number;
    accountId: string;
    method: string;
    date: string;
    note?: string;
    paymentId?: string;
  }) => ({ ok: true, updatedAt: nowIso() }),
  saveProduct: async (payload: {
    product: Record<string, unknown>;
    openingMovement?: Record<string, unknown> | null;
    initialBatch?: Record<string, unknown> | null;
  }) => ({
    product: payload.product,
    deduplicated: false,
    updatedAt: nowIso(),
  }),
  listAuditLogs: async (): Promise<{ auditLogs: AuditLogEntry[] }> => ({ auditLogs: [] }),
  listZReports: async (): Promise<{ shifts: CashRegisterShift[] }> => ({
    shifts: loadLocalShifts(),
  }),
  openZReport: async (payload: { openingFloat: number; branchId: string; branchName: string }): Promise<{ shift: CashRegisterShift }> => {
    const shift: CashRegisterShift = {
      id: `shift-${Date.now()}`,
      ownerId: 'owner-local',
      code: `Z-${Date.now().toString().slice(-4)}`,
      branchId: payload.branchId,
      branchName: payload.branchName,
      cashierId: 'owner-local',
      cashierName: 'Local Cashier',
      openedAt: nowIso(),
      openingFloat: payload.openingFloat,
      expectedByMethod: { cash: payload.openingFloat, zaad: 0, edahab: 0, bank: 0 },
      countedByMethod: { cash: payload.openingFloat, zaad: 0, edahab: 0, bank: 0 },
      expectedTotal: payload.openingFloat,
      countedTotal: payload.openingFloat,
      variance: 0,
      salesCount: 0,
      totalSales: 0,
      totalExpenses: 0,
      status: 'open',
    };
    const all = [shift, ...loadLocalShifts()];
    saveLocalShifts(all);
    return { shift };
  },
  closeZReport: async (payload: {
    shiftId?: string;
    branchId: string;
    branchName: string;
    openedAt?: string;
    openingFloat: number;
    expectedByMethod: MethodTotals;
    countedByMethod: MethodTotals;
    salesCount: number;
    totalSales: number;
    totalExpenses: number;
    notes?: string;
  }): Promise<{ shift: CashRegisterShift }> => {
    const expectedTotal =
      payload.expectedByMethod.cash + payload.expectedByMethod.zaad + payload.expectedByMethod.edahab + payload.expectedByMethod.bank;
    const countedTotal =
      payload.countedByMethod.cash + payload.countedByMethod.zaad + payload.countedByMethod.edahab + payload.countedByMethod.bank;
    const shift: CashRegisterShift = {
      id: payload.shiftId || `shift-${Date.now()}`,
      ownerId: 'owner-local',
      code: `Z-${Date.now().toString().slice(-4)}`,
      branchId: payload.branchId,
      branchName: payload.branchName,
      cashierId: 'owner-local',
      cashierName: 'Local Cashier',
      openedAt: payload.openedAt || nowIso(),
      closedAt: nowIso(),
      openingFloat: payload.openingFloat,
      expectedByMethod: payload.expectedByMethod,
      countedByMethod: payload.countedByMethod,
      expectedTotal,
      countedTotal,
      variance: countedTotal - expectedTotal,
      salesCount: payload.salesCount,
      totalSales: payload.totalSales,
      totalExpenses: payload.totalExpenses,
      notes: payload.notes,
      status: 'closed',
    };
    const existing = loadLocalShifts().filter((s) => s.id !== shift.id);
    saveLocalShifts([shift, ...existing]);
    return { shift };
  },
};

// ─── AI API ───────────────────────────────────────────────────────────────────

export const aiApi = {
  scanReceipt: async (_payload: { imageBase64: string; mimeType: string; catalogNames?: string[] }): Promise<{
    extracted: ScannedReceiptDto;
  }> => ({
    extracted: {
      supplierName: 'Local Supplier',
      invoiceNumber: `INV-${Date.now().toString().slice(-4)}`,
      date: nowIso().slice(0, 10),
      currency: 'USD',
      items: [],
      total: 0,
    },
  }),
  insights: async (payload: { prompt: string; summaryContext: Record<string, unknown> }): Promise<{ answer: string }> => ({
    answer: `Frontend AI Assistant: Based on your local business data, "${payload.prompt.slice(0, 80)}" — your sales, inventory, and cashflow are tracked locally in real time.`,
  }),
};

export { adminApi } from '@/src/lib/adminApi';
