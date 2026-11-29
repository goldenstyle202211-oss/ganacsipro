/**
 * platformStore.ts
 * Unified localStorage-backed store connecting Website, /admin, /business, and /mobile.
 */

import type {
  AdminPermission,
  AdminRole,
  AuditLogEntry,
  BusinessApplication,
  BusinessRecord,
  BusinessWorkspaceRecord,
  ContactInquiry,
  PaymentProvider,
  PaymentRecord,
  PaymentStatus,
  PlanRecord,
  PlatformNotification,
  PlatformSettings,
  PublicAdminDto,
  PublicOwnerDto,
  PublicStaffDto,
  StaffRole,
  SubscriptionRecord,
  SupportTicketRecord,
} from '@/src/lib/platformApi';
import { isSupabaseConfigured } from '@/src/lib/supabaseClient';
import {
  hydratePlatformDbFromSupabase,
  subscribeSupabaseRealtime,
  syncPlatformDbToSupabase,
} from '@/src/lib/supabaseSync';

const PLATFORM_DB_KEY = 'ganacsipro.platform.db.v3';

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'view_applications',
  'manage_applications',
  'approve_applications',
  'request_changes',
  'reject_applications',
  'view_payments',
  'verify_payments',
  'manage_businesses',
  'manage_subscriptions',
  'manage_plans',
  'manage_users_roles',
  'manage_support',
  'manage_notifications',
  'view_reports',
  'view_audit_logs',
  'manage_settings',
];

export const DEFAULT_PLANS: PlanRecord[] = [
  {
    id: 'plan-starter',
    slug: 'starter',
    name: 'Starter',
    tagline: 'For solo shops & kiosks',
    monthlyPrice: 0,
    annualPrice: 0,
    currency: 'USD',
    trialDays: 14,
    highlighted: false,
    active: true,
    displayOrder: 1,
    moduleKeys: [],
    supportLevel: 'Community',
    limits: { maxUsers: 3, maxBranches: 1, maxProducts: 500, maxWarehouses: 1, storageLimitMb: 256 },
    features: ['POS Terminal', 'Basic Inventory', 'Daily Reports', 'Receipt Printing'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan-growth',
    slug: 'growth',
    name: 'Growth',
    tagline: 'For growing retail & wholesale stores',
    monthlyPrice: 29,
    annualPrice: 290,
    currency: 'USD',
    trialDays: 14,
    highlighted: true,
    active: true,
    displayOrder: 2,
    moduleKeys: [],
    supportLevel: 'Email',
    limits: { maxUsers: 10, maxBranches: 3, maxProducts: 5000, maxWarehouses: 5, storageLimitMb: 2048 },
    features: ['Multi-branch', 'Wholesale & Retail', 'Debt Ledger', 'Accounting & P&L', 'PDF/Excel Exports'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'plan-enterprise',
    slug: 'enterprise',
    name: 'Enterprise Pro',
    tagline: 'Full ERP for multi-branch enterprises',
    monthlyPrice: 79,
    annualPrice: 790,
    currency: 'USD',
    trialDays: 30,
    highlighted: false,
    active: true,
    displayOrder: 3,
    moduleKeys: [],
    supportLevel: 'Priority',
    limits: { maxUsers: 50, maxBranches: 15, maxProducts: 50000, maxWarehouses: 20, storageLimitMb: 10240 },
    features: ['Unlimited Staff', 'Custom Templates', 'AI Insights', 'Priority Support', 'Full Audit Logs'],
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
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
    bankTransfer: { enabled: true, bankName: 'Dahabshiil Bank', accountNumber: '10045892', accountName: 'GanacsiPro', swiftCode: 'DHBS', instructions: 'Include invoice number' },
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
  rolesAndPermissionsNote: 'Unified local role permissions across Website, Admin, Business & Mobile.',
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
  systemConfig: { maxUploadSizeMb: 5, apiVersion: 'frontend-v2-unified', auditRetentionDays: 90 },
};

export interface PlatformDbState {
  owner: PublicOwnerDto;
  admins: PublicAdminDto[];
  roles: AdminRole[];
  plans: PlanRecord[];
  settings: PlatformSettings;
  applications: BusinessApplication[];
  businesses: BusinessRecord[];
  subscriptions: SubscriptionRecord[];
  payments: PaymentRecord[];
  tickets: SupportTicketRecord[];
  inquiries: ContactInquiry[];
  notifications: PlatformNotification[];
  auditLogs: AuditLogEntry[];
  staffMembers: PublicStaffDto[];
  workspace: BusinessWorkspaceRecord | null;
}

function nowIso() {
  return new Date().toISOString();
}

function seedPlatformDb(): PlatformDbState {
  const now = nowIso();
  const superAdmin: PublicAdminDto = {
    id: 'admin-local',
    name: 'Super Admin',
    email: 'admin@ganacsipro.com',
    phone: '+252612345678',
    roleId: 'role-super',
    roleName: 'Super Admin',
    status: 'Active',
    permissions: ALL_ADMIN_PERMISSIONS,
    createdAt: now,
  };

  const roles: AdminRole[] = [
    {
      id: 'role-super',
      name: 'Super Admin',
      description: 'Full platform access',
      permissions: ALL_ADMIN_PERMISSIONS,
      isSystem: true,
      createdAt: now,
    },
    {
      id: 'role-ops',
      name: 'Operations Reviewer',
      description: 'Reviews applications, payments, and support tickets',
      permissions: ['view_applications', 'manage_applications', 'approve_applications', 'view_payments', 'verify_payments', 'manage_support'],
      isSystem: false,
      createdAt: now,
    },
  ];

  const owner: PublicOwnerDto = {
    id: '',
    fullName: '',
    phone: '',
    email: '',
    phoneVerified: false,
    emailVerified: false,
    createdAt: now,
  };

  return {
    owner,
    admins: [superAdmin],
    roles,
    plans: DEFAULT_PLANS,
    settings: DEFAULT_PLATFORM_SETTINGS,
    applications: [],
    businesses: [],
    subscriptions: [],
    payments: [],
    tickets: [],
    inquiries: [],
    notifications: [],
    auditLogs: [],
    staffMembers: [],
    workspace: null,
  };
}

export function loadPlatformDb(): PlatformDbState {
  try {
    const raw = localStorage.getItem(PLATFORM_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformDbState>;
      const base = seedPlatformDb();
      const rawBusinesses = parsed.businesses && parsed.businesses.length > 0 ? parsed.businesses : base.businesses;
      const businesses: BusinessRecord[] = rawBusinesses.map((b, idx) => {
        const legacy = b as unknown as Record<string, unknown>;
        return {
          ...b,
          organizationId: b.organizationId || `org-${b.id || idx + 1}`,
          ownerName: b.ownerName || String(legacy.owner || 'Owner'),
          ownerEmail: b.ownerEmail || b.email || '',
          ownerPhone: b.ownerPhone || b.phone || '',
          address: b.address || b.city || '',
          currency: b.currency || 'USD',
          timezone: b.timezone || 'Africa/Mogadishu',
          language: b.language || 'en',
          branches: Array.isArray(b.branches) ? b.branches : [],
          usersCount: typeof b.usersCount === 'number' ? b.usersCount : 1,
          subscriptionId: b.subscriptionId || '',
        };
      });
      return {
        ...base,
        ...parsed,
        businesses,
        plans: parsed.plans && parsed.plans.length > 0 ? parsed.plans : base.plans,
        roles: parsed.roles && parsed.roles.length > 0 ? parsed.roles : base.roles,
        admins: parsed.admins && parsed.admins.length > 0 ? parsed.admins : base.admins,
        settings: parsed.settings ? { ...base.settings, ...parsed.settings } : base.settings,
      };
    }
  } catch {
    // ignore corrupted local storage
  }
  const seeded = seedPlatformDb();
  savePlatformDb(seeded);
  return seeded;
}

const SYNC_CHANNEL_NAME = 'ganacsipro.sync';

export function broadcastPlatformSync(source: 'platform' | 'workspace' = 'platform'): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ source, at: Date.now() });
      ch.close();
    }
    window.dispatchEvent(new CustomEvent('ganacsipro:sync', { detail: { source, at: Date.now() } }));
  } catch {
    // ignore broadcast errors
  }
}

export function subscribePlatformSync(onSync: (source: string) => void): () => void {
  const onCustom = (e: Event) => {
    const detail = (e as CustomEvent<{ source?: string }>).detail;
    onSync(detail?.source || 'platform');
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === PLATFORM_DB_KEY || e.key === 'ganacsipro.workspace.v1') {
      onSync(e.key === PLATFORM_DB_KEY ? 'platform' : 'workspace');
    }
  };
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.onmessage = (e) => onSync((e.data as { source?: string })?.source || 'platform');
    }
  } catch {
    // ignore
  }
  window.addEventListener('ganacsipro:sync', onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('ganacsipro:sync', onCustom);
    window.removeEventListener('storage', onStorage);
    ch?.close();
  };
}

export function savePlatformDb(db: PlatformDbState, prev?: PlatformDbState, skipRemoteSync = false): void {
  try {
    localStorage.setItem(PLATFORM_DB_KEY, JSON.stringify(db));
    broadcastPlatformSync('platform');
    if (!skipRemoteSync && isSupabaseConfigured()) {
      syncPlatformDbToSupabase(db, prev);
    }
  } catch {
    // ignore quota errors
  }
}

export function updatePlatformDb<T>(updater: (db: PlatformDbState) => T): T {
  const db = loadPlatformDb();
  const prev = isSupabaseConfigured() ? (JSON.parse(JSON.stringify(db)) as PlatformDbState) : undefined;
  const result = updater(db);
  savePlatformDb(db, prev);
  return result;
}

let supabaseSyncStarted = false;

export async function refreshPlatformDbFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const patch = await hydratePlatformDbFromSupabase();
  if (!patch) return;
  const current = loadPlatformDb();
  const merged: PlatformDbState = {
    ...current,
    ...patch,
    plans: patch.plans && patch.plans.length > 0 ? patch.plans : current.plans,
    roles: patch.roles && patch.roles.length > 0 ? patch.roles : current.roles,
    admins: patch.admins && patch.admins.length > 0 ? patch.admins : current.admins,
    settings: patch.settings ? { ...current.settings, ...patch.settings } : current.settings,
  };
  savePlatformDb(merged, undefined, true);
}

export function initPlatformSupabaseSync(): () => void {
  if (!isSupabaseConfigured() || supabaseSyncStarted) return () => {};
  supabaseSyncStarted = true;
  void refreshPlatformDbFromSupabase();
  return subscribeSupabaseRealtime(() => {
    void refreshPlatformDbFromSupabase();
  });
}

if (typeof window !== 'undefined' && isSupabaseConfigured()) {
  initPlatformSupabaseSync();
}

export function appendAudit(
  db: PlatformDbState,
  entry: {
    actorType: AuditLogEntry['actorType'];
    actorId: string;
    actorName: string;
    actorRole?: string;
    action: string;
    entityType?: AuditLogEntry['entityType'];
    entityId?: string;
    summary?: string;
    /** legacy aliases kept for callers */
    targetType?: string;
    targetId?: string;
    details?: string;
    metadata?: Record<string, string | number | boolean | null>;
  }
) {
  db.auditLogs.unshift({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso(),
    actorType: entry.actorType,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole || entry.actorType,
    action: entry.action,
    entityType: (entry.entityType || entry.targetType || 'settings') as AuditLogEntry['entityType'],
    entityId: entry.entityId || entry.targetId || '',
    summary: entry.summary || entry.details || entry.action,
    metadata: entry.metadata,
  });
  if (db.auditLogs.length > 200) db.auditLogs.length = 200;
}

export function makeDefaultApplication(id: string, payload: Record<string, unknown> = {}, owner?: PublicOwnerDto): BusinessApplication {
  const bi = (payload.businessInfo as Record<string, string>) || {};
  const now = nowIso();
  return {
    id,
    ownerId: owner?.id || 'owner-local',
    ownerSnapshot: {
      fullName: owner?.fullName || 'Local Owner',
      phone: owner?.phone || '+252612345678',
      email: owner?.email || 'owner@ganacsipro.com',
      phoneVerified: true,
      emailVerified: true,
    },
    currentStep: Number(payload.currentStep) || 1,
    status: 'Draft',
    businessInfo: {
      businessName: bi.businessName || 'My Business',
      legalName: bi.legalName || bi.businessName || 'My Business',
      logo: bi.logo || '',
      category: bi.category || 'Retail',
      description: bi.description || '',
      phone: bi.phone || owner?.phone || '+252612345678',
      email: bi.email || owner?.email || 'owner@ganacsipro.com',
      website: bi.website || '',
      registrationNumber: bi.registrationNumber || '',
      taxNumber: bi.taxNumber || '',
      country: bi.country || 'Somaliland',
      city: bi.city || 'Hargeisa',
      address: bi.address || '',
    },
    organizationType: (payload.organizationType as BusinessApplication['organizationType']) || 'Sole Proprietorship',
    branches: (payload.branches as BusinessApplication['branches']) || [],
    operationalSetup: (payload.operationalSetup as BusinessApplication['operationalSetup']) || {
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
    subscriptionSelection: (payload.subscriptionSelection as BusinessApplication['subscriptionSelection']) || {
      planId: 'plan-starter',
      planName: 'Starter',
      billingCycle: 'monthly',
      currency: 'USD',
      unitPrice: 0,
      totalPayable: 0,
      trialDays: 14,
    },
    paymentStatus: 'Pending',
    documents: (payload.documents as BusinessApplication['documents']) || [],
    reviewHistory: [],
    requestedChanges: null,
    createdAt: now,
    updatedAt: now,
  };
}
