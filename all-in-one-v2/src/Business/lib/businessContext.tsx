import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '@/src/store/AppStore';
import { BizCurrency, bizMoney, BIZ_CURRENCY_RATES } from './format';
import { BizRole, canAccessModule, ModuleKey } from './nav';
import { PaymentMethod, SaleLineItem, UserRole } from '@/src/types/store';
import { getOwnerToken, ownerApi, PlanRecord, publicApi } from '@/src/lib/platformApi';
import { matchesBizBranch, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';

export interface BizOrg {
  id: string;
  name: string;
  city: string;
  plan: string;
  branchesCount: number;
  tagline: string;
}

export interface BizUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: BizRole;
  branch: string;
  status: 'active' | 'invited' | 'suspended';
}

export interface QuotationRecord {
  id: string;
  number: string;
  customer: string;
  customerId?: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  salesman?: string;
  saleMode?: 'retail' | 'wholesale';
  date: string;
  validUntil: string;
  items?: SaleLineItem[];
  grossSubtotal?: number;
  itemDiscountTotal?: number;
  subtotal?: number;
  discount?: number;
  tax?: number;
  shipping?: number;
  total: number;
  totalPurchaseCost?: number;
  expectedProfit?: number;
  status: 'draft' | 'sent' | 'accepted' | 'expired';
  branch: string;
  branchId?: string;
  notes?: string;
}

export interface BrandRecord {
  id: string;
  name: string;
  country: string;
  products: number;
  status: 'active' | 'inactive';
  notes?: string;
}

export interface PriceListRecord {
  id: string;
  name: string;
  channel: string;
  discountPct: number;
  itemsCount: number;
  status: 'active' | 'inactive';
}

export interface StockCountRecord {
  id: string;
  reference: string;
  warehouse: string;
  date: string;
  countedItems: number;
  variance: number;
  status: 'completed' | 'in_progress' | 'draft';
  branchId?: string;
}

export interface CashSessionRecord {
  id: string;
  code: string;
  branch: string;
  branchId?: string;
  cashier: string;
  openedAt: string;
  closedAt: string;
  openingFloat: number;
  cashSales: number;
  expectedCash: number;
  countedCash: number;
  status: 'open' | 'closed';
}

export interface LeaveRequestRecord {
  id: string;
  employee: string;
  department: string;
  type: 'Annual' | 'Sick' | 'Emergency' | 'Unpaid';
  from: string;
  to: string;
  days: number;
  status: 'pending' | 'approved' | 'rejected';
  branchId?: string;
}

export interface FinancialPeriodRecord {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  netResult: number;
  status: 'open' | 'closed';
}

export interface ExpenseApprovalRecord {
  id: string;
  reference: string;
  payee: string;
  category: string;
  amount: number;
  date: string;
  requestedBy: string;
  status: 'pending' | 'approved' | 'rejected';
  branchId?: string;
}

export interface ServiceOrderRecord {
  id: string;
  number: string;
  customer: string;
  service: string;
  staff: string;
  date: string;
  amount: number;
  status: 'completed' | 'in_progress' | 'scheduled' | 'cancelled';
  branchId?: string;
}

export interface InvitationRecord {
  id: string;
  email: string;
  role: BizRole;
  branch: string;
  branchId?: string;
  sentAt: string;
  status: 'pending' | 'accepted' | 'expired';
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actor: string;
  role: BizRole;
  action: string;
  module: string;
  details: string;
  branchId?: string;
}

export interface DepartmentRecord {
  id: string;
  name: string;
  head: string;
  staffCount: number;
  budget: number;
  branchId?: string;
}

export interface RoleDefinitionRecord {
  id: string;
  name: BizRole;
  users: number;
  scope: string;
  permissions: string[];
}

export interface PurchaseReturnRecord {
  id: string;
  number: string;
  purchaseId?: string;
  supplierId?: string;
  supplier: string;
  productId?: string;
  product: string;
  warehouseId?: string;
  qty: number;
  unitShort?: string;
  unitFactor?: number;
  baseQty?: number;
  amount: number;
  date: string;
  refundMethod?: PaymentMethod;
  accountId?: string;
  notes?: string;
  stockAdjusted?: boolean;
  accountingPosted?: boolean;
  status: 'completed' | 'pending' | 'cancelled';
  branchId?: string;
}

export interface SupplierGroupRecord {
  id: string;
  name: string;
  count: number;
  terms: string;
  discount: string;
}

export interface WidgetState {
  kpis: boolean;
  salesTrend: boolean;
  paymentMix: boolean;
  revenueVsExpenses: boolean;
  profitTrend: boolean;
  categories: boolean;
  topProducts: boolean;
  alerts: boolean;
  activity: boolean;
}

const SESSION_KEY = 'ganacsipro.session.v1';
const BIZ_DATA_KEY = 'ganacsipro.bizdata.v1';
const BIZ_OWNER_KEY = 'ganacsipro.biz_owner.v1';

const DEFAULT_ROLES: RoleDefinitionRecord[] = [
  { id: 'r-1', name: 'Business Owner', users: 0, scope: 'Full workspace & billing', permissions: ['*'] },
  { id: 'r-2', name: 'Business Admin', users: 0, scope: 'All modules except billing ownership', permissions: ['sales.view', 'sales.create', 'products.edit', 'inventory.adjust', 'team.manage', 'settings.manage'] },
  { id: 'r-3', name: 'Manager', users: 0, scope: 'Branch operations, sales, stock & team', permissions: ['sales.view', 'sales.create', 'pos.use', 'inventory.view', 'purchases.view', 'reports.view'] },
  { id: 'r-4', name: 'Accountant', users: 0, scope: 'Finance, accounting, debts & payroll', permissions: ['finance.view', 'finance.journal', 'debts.view', 'expenses.approve', 'payroll.view', 'reports.view'] },
  { id: 'r-5', name: 'Cashier', users: 0, scope: 'POS terminal & invoices', permissions: ['pos.use', 'pos.register', 'sales.create', 'customers.view'] },
  { id: 'r-6', name: 'Salesperson', users: 0, scope: 'Sales, quotes, customers & debts', permissions: ['sales.view', 'sales.create', 'customers.edit', 'debts.view'] },
  { id: 'r-7', name: 'Inventory Manager', users: 0, scope: 'Products, warehouses & suppliers', permissions: ['products.edit', 'inventory.adjust', 'inventory.transfer', 'purchases.receive'] },
  { id: 'r-8', name: 'HR Manager', users: 0, scope: 'Staff, attendance, leaves & payroll', permissions: ['employees.edit', 'attendance.manage', 'payroll.run'] },
  { id: 'r-9', name: 'Custom Role', users: 0, scope: 'Configurable branch specialist', permissions: ['sales.view', 'inventory.view', 'tasks.view'] },
];

interface StoredSession {
  authenticated: boolean;
  orgId: string;
  userEmail: string;
  currency: BizCurrency;
  dateRange: 'all' | '7' | '30' | '90';
  sidebarCollapsed: boolean;
  widgets: WidgetState;
}

const DEFAULT_STORED: StoredSession = {
  authenticated: false,
  orgId: 'org-default',
  userEmail: '',
  currency: 'USD',
  dateRange: 'all',
  sidebarCollapsed: false,
  widgets: {
    kpis: true,
    salesTrend: true,
    paymentMix: true,
    revenueVsExpenses: true,
    profitTrend: true,
    categories: true,
    topProducts: true,
    alerts: true,
    activity: true,
  },
};

interface StoredBizData {
  orgs: BizOrg[];
  users: BizUser[];
  brands: BrandRecord[];
  quotations: QuotationRecord[];
  priceLists: PriceListRecord[];
  stockCounts: StockCountRecord[];
  cashSessions: CashSessionRecord[];
  leaveRequests: LeaveRequestRecord[];
  financialPeriods: FinancialPeriodRecord[];
  expenseApprovals: ExpenseApprovalRecord[];
  serviceOrders: ServiceOrderRecord[];
  invitations: InvitationRecord[];
  departments: DepartmentRecord[];
  auditLogs: AuditLogRecord[];
  purchaseReturns: PurchaseReturnRecord[];
  supplierGroups: SupplierGroupRecord[];
  roleMatrix: RoleDefinitionRecord[];
  exchangeRates: Record<BizCurrency, number>;
}

const DEFAULT_BIZ_DATA: StoredBizData = {
  orgs: [],
  users: [],
  brands: [],
  quotations: [],
  priceLists: [],
  stockCounts: [],
  cashSessions: [],
  leaveRequests: [],
  financialPeriods: [],
  expenseApprovals: [],
  serviceOrders: [],
  invitations: [],
  departments: [],
  auditLogs: [],
  purchaseReturns: [],
  supplierGroups: [],
  roleMatrix: DEFAULT_ROLES,
  exchangeRates: BIZ_CURRENCY_RATES,
};

function loadSession(): StoredSession {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STORED,
        ...parsed,
        widgets: { ...DEFAULT_STORED.widgets, ...(parsed.widgets || {}) },
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_STORED;
}

function loadBizData(): StoredBizData {
  try {
    const raw = localStorage.getItem(BIZ_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_BIZ_DATA,
        ...parsed,
        exchangeRates: { ...BIZ_CURRENCY_RATES, ...(parsed.exchangeRates || {}) },
        roleMatrix: Array.isArray(parsed.roleMatrix) && parsed.roleMatrix.length ? parsed.roleMatrix : DEFAULT_ROLES,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_BIZ_DATA;
}

function mapAppRoleToBizRole(role?: string): BizRole {
  switch (role) {
    case 'admin':
      return 'Business Admin';
    case 'manager':
      return 'Manager';
    case 'accountant':
      return 'Accountant';
    case 'cashier':
      return 'Cashier';
    case 'inventory':
      return 'Inventory Manager';
    case 'sales':
      return 'Salesperson';
    default:
      return 'Business Owner';
  }
}

interface BusinessContextValue {
  app: ReturnType<typeof useAppStore>;
  authenticated: boolean;
  platformPlans: PlanRecord[];
  activeOrg: BizOrg;
  orgs: BizOrg[];
  activeUser: BizUser;
  users: BizUser[];
  currency: BizCurrency;
  exchangeRates: Record<BizCurrency, number>;
  dateRange: 'all' | '7' | '30' | '90';
  sidebarCollapsed: boolean;
  widgets: WidgetState;
  heldCart: { customerId: string; items: { productId: string; name: string; price: number; qty: number }[] } | null;
  brands: BrandRecord[];
  quotations: QuotationRecord[];
  priceLists: PriceListRecord[];
  stockCounts: StockCountRecord[];
  cashSessions: CashSessionRecord[];
  leaveRequests: LeaveRequestRecord[];
  financialPeriods: FinancialPeriodRecord[];
  expenseApprovals: ExpenseApprovalRecord[];
  serviceOrders: ServiceOrderRecord[];
  invitations: InvitationRecord[];
  departments: DepartmentRecord[];
  auditLogs: AuditLogRecord[];
  roleMatrix: RoleDefinitionRecord[];
  purchaseReturns: PurchaseReturnRecord[];
  supplierGroups: SupplierGroupRecord[];
  fm: (amountUsd: number) => string;
  tr: (en: string, so?: string) => string;
  canMod: (mod: ModuleKey) => boolean;
  loginUser: (emailOrPhone: string, name?: string, role?: UserRole) => void;
  registerBusinessAccount: (input: { name: string; businessName: string; email: string; phone?: string; password: string }) => { ok: boolean; error?: string };
  logoutUser: () => void;
  switchOrg: (orgId: string) => void;
  addOrg: (org: Omit<BizOrg, 'id'>) => void;
  switchRole: (role: BizRole) => void;
  setCurrency: (cur: BizCurrency) => void;
  setExchangeRate: (cur: BizCurrency, rate: number) => void;
  setDateRange: (r: 'all' | '7' | '30' | '90') => void;
  setSidebarCollapsed: (v: boolean) => void;
  toggleWidget: (k: keyof WidgetState) => void;
  setHeldCart: (c: BusinessContextValue['heldCart']) => void;
  addBrand: (b: Omit<BrandRecord, 'id'>) => void;
  updateBrand: (id: string, patch: Partial<BrandRecord>) => void;
  deleteBrand: (id: string) => void;
  addQuotation: (q: Omit<QuotationRecord, 'id'>) => QuotationRecord;
  updateQuotation: (id: string, patch: Partial<QuotationRecord>) => void;
  deleteQuotation: (id: string) => void;
  updateQuotationStatus: (id: string, status: QuotationRecord['status']) => void;
  addPriceList: (p: Omit<PriceListRecord, 'id'>) => void;
  updatePriceList: (id: string, patch: Partial<PriceListRecord>) => void;
  deletePriceList: (id: string) => void;
  addStockCount: (c: Omit<StockCountRecord, 'id'>) => void;
  updateStockCount: (id: string, patch: Partial<StockCountRecord>) => void;
  deleteStockCount: (id: string) => void;
  openCashRegister: (openingFloat: number, branch: string) => void;
  closeCashRegister: (id: string, countedCash: number) => void;
  updateCashSession: (id: string, patch: Partial<CashSessionRecord>) => void;
  deleteCashSession: (id: string) => void;
  updateLeaveStatus: (id: string, status: LeaveRequestRecord['status']) => void;
  addLeaveRequest: (l: Omit<LeaveRequestRecord, 'id'>) => void;
  updateLeaveRequest: (id: string, patch: Partial<LeaveRequestRecord>) => void;
  deleteLeaveRequest: (id: string) => void;
  togglePeriodStatus: (id: string) => void;
  addFinancialPeriod: (p: Omit<FinancialPeriodRecord, 'id'>) => void;
  updateFinancialPeriod: (id: string, patch: Partial<FinancialPeriodRecord>) => void;
  deleteFinancialPeriod: (id: string) => void;
  updateExpenseApproval: (id: string, status: ExpenseApprovalRecord['status']) => void;
  addExpenseApproval: (e: Omit<ExpenseApprovalRecord, 'id'>) => void;
  updateExpenseApprovalRecord: (id: string, patch: Partial<ExpenseApprovalRecord>) => void;
  deleteExpenseApproval: (id: string) => void;
  sendInvitation: (email: string, role: BizRole, branch: string) => void;
  updateInvitation: (id: string, patch: Partial<InvitationRecord>) => void;
  deleteInvitation: (id: string) => void;
  addServiceOrder: (o: Omit<ServiceOrderRecord, 'id'>) => void;
  updateServiceOrder: (id: string, patch: Partial<ServiceOrderRecord>) => void;
  deleteServiceOrder: (id: string) => void;
  addDepartment: (d: Omit<DepartmentRecord, 'id'>) => void;
  updateDepartment: (id: string, patch: Partial<DepartmentRecord>) => void;
  deleteDepartment: (id: string) => void;
  toggleRolePermission: (roleName: BizRole, perm: string) => void;
  addRoleDefinition: (r: Omit<RoleDefinitionRecord, 'id'>) => void;
  updateRoleDefinition: (id: string, patch: Partial<RoleDefinitionRecord>) => void;
  deleteRoleDefinition: (id: string) => void;
  logAudit: (action: string, module: string, details: string) => void;
  updateAuditLog: (id: string, patch: Partial<AuditLogRecord>) => void;
  deleteAuditLog: (id: string) => void;
  addQuickUser: (u: Omit<BizUser, 'id'>) => void;
  updateQuickUser: (id: string, patch: Partial<BizUser>) => void;
  deleteQuickUser: (id: string) => void;
  addPurchaseReturn: (pr: Omit<PurchaseReturnRecord, 'id'>) => void;
  updatePurchaseReturn: (id: string, patch: Partial<PurchaseReturnRecord>) => void;
  deletePurchaseReturn: (id: string) => void;
  addSupplierGroup: (sg: Omit<SupplierGroupRecord, 'id'>) => void;
  updateSupplierGroup: (id: string, patch: Partial<SupplierGroupRecord>) => void;
  deleteSupplierGroup: (id: string) => void;
  recordPosCheckout: (method: PaymentMethod, customerId: string) => string | null;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 7)}`;

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const app = useAppStore();
  const [session, setSession] = useState<StoredSession>(loadSession);
  const [bizData, setBizData] = useState<StoredBizData>(loadBizData);
  const [platformPlans, setPlatformPlans] = useState<PlanRecord[]>([]);
  const [heldCart, setHeldCart] = useState<BusinessContextValue['heldCart']>(null);

  const bizDataRef = useRef(bizData);
  bizDataRef.current = bizData;
  const bizSyncReadyRef = useRef(false);
  const lastBizSyncedJsonRef = useRef('');
  const lastBizRemoteUpdatedAtRef = useRef('');
  const pendingBizTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    publicApi
      .bootstrap()
      .then((res) => {
        if (active) setPlatformPlans(res.plans || []);
      })
      .catch(() => {
        // fallback handled by empty state
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }
  }, [session]);

  useEffect(() => {
    try {
      localStorage.setItem(BIZ_DATA_KEY, JSON.stringify(bizData));
    } catch {
      // ignore
    }
  }, [bizData]);

  // Hydrate and poll Business Portal data from Supabase when Owner session is active
  useEffect(() => {
    const ownerId = app.activeOwnerId;
    if (!ownerId || !getOwnerToken()) {
      bizSyncReadyRef.current = false;
      return;
    }

    let cancelled = false;
    bizSyncReadyRef.current = false;

    const hydrateBiz = async () => {
      try {
        let baseBiz = bizDataRef.current;
        try {
          const prevOwner = localStorage.getItem(BIZ_OWNER_KEY);
          if (prevOwner && prevOwner !== ownerId) {
            baseBiz = DEFAULT_BIZ_DATA;
            bizDataRef.current = DEFAULT_BIZ_DATA;
            setBizData(DEFAULT_BIZ_DATA);
          }
          localStorage.setItem(BIZ_OWNER_KEY, ownerId);
        } catch {
          // ignore storage errors
        }

        const res = await ownerApi.getWorkspace();
        if (cancelled) return;
        const remote = res.workspace;
        if (remote?.bizData && Object.keys(remote.bizData).length > 0) {
          const merged: StoredBizData = {
            ...DEFAULT_BIZ_DATA,
            ...(remote.bizData as Partial<StoredBizData>),
            exchangeRates: {
              ...BIZ_CURRENCY_RATES,
              ...((remote.bizData as Partial<StoredBizData>).exchangeRates || {}),
            },
            roleMatrix:
              Array.isArray((remote.bizData as Partial<StoredBizData>).roleMatrix) &&
              (remote.bizData as Partial<StoredBizData>).roleMatrix!.length > 0
                ? (remote.bizData as Partial<StoredBizData>).roleMatrix!
                : DEFAULT_ROLES,
          };
          lastBizSyncedJsonRef.current = JSON.stringify(merged);
          lastBizRemoteUpdatedAtRef.current = remote.updatedAt;
          setBizData(merged);
        } else {
          const initialJson = JSON.stringify(baseBiz);
          const saved = await ownerApi.saveWorkspace({
            bizData: baseBiz as unknown as Record<string, unknown>,
          });
          if (cancelled) return;
          lastBizSyncedJsonRef.current = initialJson;
          lastBizRemoteUpdatedAtRef.current = saved.workspace.updatedAt;
        }
      } catch {
        // Keep local cache operational
      } finally {
        if (!cancelled) {
          bizSyncReadyRef.current = true;
        }
      }
    };

    void hydrateBiz();

    const pullBiz = async () => {
      if (cancelled || !bizSyncReadyRef.current || pendingBizTimerRef.current !== null || !getOwnerToken()) return;
      try {
        const res = await ownerApi.getWorkspace();
        if (cancelled || !res.workspace?.bizData) return;
        if (res.workspace.updatedAt && res.workspace.updatedAt > lastBizRemoteUpdatedAtRef.current) {
          const merged: StoredBizData = {
            ...DEFAULT_BIZ_DATA,
            ...(res.workspace.bizData as Partial<StoredBizData>),
            exchangeRates: {
              ...BIZ_CURRENCY_RATES,
              ...((res.workspace.bizData as Partial<StoredBizData>).exchangeRates || {}),
            },
            roleMatrix:
              Array.isArray((res.workspace.bizData as Partial<StoredBizData>).roleMatrix) &&
              (res.workspace.bizData as Partial<StoredBizData>).roleMatrix!.length > 0
                ? (res.workspace.bizData as Partial<StoredBizData>).roleMatrix!
                : DEFAULT_ROLES,
          };
          const json = JSON.stringify(merged);
          if (json !== lastBizSyncedJsonRef.current) {
            lastBizSyncedJsonRef.current = json;
            lastBizRemoteUpdatedAtRef.current = res.workspace.updatedAt;
            setBizData(merged);
          }
        }
      } catch {
        // ignore background poll errors
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullBiz();
      }
    }, 10000);

    const onFocus = () => {
      void pullBiz();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [app.activeOwnerId]);

  // Debounced push of Business Portal mutations to Supabase via /api/workspace
  useEffect(() => {
    if (!app.activeOwnerId || !getOwnerToken() || !bizSyncReadyRef.current) return;
    const json = JSON.stringify(bizData);
    if (json === lastBizSyncedJsonRef.current) return;

    if (pendingBizTimerRef.current !== null) {
      window.clearTimeout(pendingBizTimerRef.current);
    }

    pendingBizTimerRef.current = window.setTimeout(() => {
      pendingBizTimerRef.current = null;
      if (!getOwnerToken()) return;
      ownerApi
        .saveWorkspace({ bizData: bizData as unknown as Record<string, unknown> })
        .then((res) => {
          lastBizSyncedJsonRef.current = json;
          lastBizRemoteUpdatedAtRef.current = res.workspace.updatedAt;
        })
        .catch(() => {
          // Local storage remains up-to-date
        });
    }, 700);

    const onPageHide = () => {
      if (pendingBizTimerRef.current !== null) {
        window.clearTimeout(pendingBizTimerRef.current);
        pendingBizTimerRef.current = null;
      }
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (pendingBizTimerRef.current !== null) {
        window.clearTimeout(pendingBizTimerRef.current);
        pendingBizTimerRef.current = null;
      }
    };
  }, [bizData, app.activeOwnerId]);

  const setField = <K extends keyof StoredBizData>(
    key: K,
    updater: StoredBizData[K] | ((prev: StoredBizData[K]) => StoredBizData[K])
  ) => {
    setBizData((prev) => ({
      ...prev,
      [key]: typeof updater === 'function' ? (updater as (p: StoredBizData[K]) => StoredBizData[K])(prev[key]) : updater,
    }));
  };

  // Migrate any legacy bizData.brands into shared app.state.brands once
  const migratedBrandsRef = useRef(false);
  useEffect(() => {
    if (migratedBrandsRef.current || !bizData.brands.length) return;
    migratedBrandsRef.current = true;
    const existingNames = new Set(app.state.brands.map((b) => b.name.toLowerCase()));
    bizData.brands.forEach((legacy) => {
      if (legacy.name && !existingNames.has(legacy.name.toLowerCase())) {
        app.upsertBrand({
          id: legacy.id,
          name: legacy.name,
          country: legacy.country || 'Somaliland',
          status: legacy.status || 'active',
        });
      }
    });
  }, [bizData.brands, app]);

  const scopedBranch = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const scopedWarehouseNames = useMemo(
    () => new Set(scopedBranch.scopedState.warehouses.map((w) => w.name.trim().toLowerCase())),
    [scopedBranch]
  );
  const targetBranchId = resolveTargetBranchId(app.state);
  const targetBranchName =
    app.state.branches.find((b) => b.id === targetBranchId)?.name || 'Main Branch';

  const brands = useMemo<BrandRecord[]>(
    () =>
      app.state.brands.map((b) => ({
        id: b.id,
        name: b.name,
        country: b.country,
        products: scopedBranch.scopedState.products.filter(
          (p) => (p.brand || '').trim().toLowerCase() === b.name.trim().toLowerCase()
        ).length,
        status: b.status,
        notes: b.notes,
      })),
    [app.state.brands, scopedBranch]
  );

  const scopedQuotations = useMemo(
    () => bizData.quotations.filter((q) => matchesBizBranch(q, app.state, scopedWarehouseNames)),
    [bizData.quotations, app.state, scopedWarehouseNames]
  );
  const scopedStockCounts = useMemo(
    () => bizData.stockCounts.filter((c) => matchesBizBranch(c, app.state, scopedWarehouseNames)),
    [bizData.stockCounts, app.state, scopedWarehouseNames]
  );
  const scopedCashSessions = useMemo(
    () => bizData.cashSessions.filter((cs) => matchesBizBranch(cs, app.state, scopedWarehouseNames)),
    [bizData.cashSessions, app.state, scopedWarehouseNames]
  );
  const scopedLeaveRequests = useMemo(
    () => bizData.leaveRequests.filter((l) => matchesBizBranch(l, app.state, scopedWarehouseNames)),
    [bizData.leaveRequests, app.state, scopedWarehouseNames]
  );
  const scopedExpenseApprovals = useMemo(
    () => bizData.expenseApprovals.filter((e) => matchesBizBranch(e, app.state, scopedWarehouseNames)),
    [bizData.expenseApprovals, app.state, scopedWarehouseNames]
  );
  const scopedServiceOrders = useMemo(
    () => bizData.serviceOrders.filter((o) => matchesBizBranch(o, app.state, scopedWarehouseNames)),
    [bizData.serviceOrders, app.state, scopedWarehouseNames]
  );
  const scopedInvitations = useMemo(
    () => bizData.invitations.filter((i) => matchesBizBranch(i, app.state, scopedWarehouseNames)),
    [bizData.invitations, app.state, scopedWarehouseNames]
  );
  const scopedDepartments = useMemo(
    () => bizData.departments.filter((d) => matchesBizBranch(d, app.state, scopedWarehouseNames)),
    [bizData.departments, app.state, scopedWarehouseNames]
  );
  const scopedAuditLogs = useMemo(
    () => bizData.auditLogs.filter((a) => matchesBizBranch(a, app.state, scopedWarehouseNames)),
    [bizData.auditLogs, app.state, scopedWarehouseNames]
  );
  const scopedPurchaseReturns = useMemo(
    () => bizData.purchaseReturns.filter((p) => matchesBizBranch(p, app.state, scopedWarehouseNames)),
    [bizData.purchaseReturns, app.state, scopedWarehouseNames]
  );

  const defaultOrg: BizOrg = useMemo(
    () => ({
      id: 'org-default',
      name: app.state.business.name || 'My Business',
      city: [app.state.business.city, app.state.business.country].filter(Boolean).join(', ') || 'Primary Location',
      plan: app.state.subscription.plan,
      branchesCount: Math.max(1, app.state.branches.length),
      tagline: app.state.business.brandTagline || app.state.business.category || 'Workspace',
    }),
    [app.state.business, app.state.subscription.plan, app.state.branches.length]
  );

  const orgs = useMemo<BizOrg[]>(() => {
    const rest = bizData.orgs.filter((o) => o.id !== 'org-default');
    return [defaultOrg, ...rest];
  }, [defaultOrg, bizData.orgs]);

  const activeOrg = useMemo(
    () => orgs.find((o) => o.id === session.orgId) || defaultOrg,
    [orgs, session.orgId, defaultOrg]
  );

  const users = useMemo<BizUser[]>(() => {
    const map = new Map<string, BizUser>();
    bizData.users.forEach((u) => {
      const k = (u.email || u.phone || u.id).toLowerCase();
      map.set(k, u);
    });
    app.accountsList.forEach((acc) => {
      const k = (acc.email || acc.phone || acc.id).toLowerCase();
      const branchName = acc.branchId
        ? app.state.branches.find((b) => b.id === acc.branchId)?.name || 'All branches'
        : 'All branches';
      map.set(k, {
        id: acc.id,
        name: acc.name,
        email: acc.email,
        phone: acc.phone,
        role: mapAppRoleToBizRole(acc.role),
        branch: branchName,
        status: acc.status === 'inactive' ? 'suspended' : 'active',
      });
    });
    if (app.state.session.email || app.state.session.phone) {
      const sessionKey = (app.state.session.email || app.state.session.phone).toLowerCase();
      if (!map.has(sessionKey)) {
        map.set(sessionKey, {
          id: 'session-user',
          name: app.state.session.name || 'Owner',
          email: app.state.session.email,
          phone: app.state.session.phone || '',
          role: mapAppRoleToBizRole(app.state.session.role),
          branch: 'All branches',
          status: 'active',
        });
      }
    }
    return [...map.values()];
  }, [bizData.users, app.accountsList, app.state.branches, app.state.session]);

  const activeUser: BizUser = useMemo(() => {
    const target = (session.userEmail || app.state.session.email || app.state.session.phone || '').toLowerCase();
    const matched = target
      ? users.find(
          (u) =>
            (u.email && u.email.toLowerCase() === target) ||
            (u.phone && u.phone.toLowerCase() === target)
        )
      : undefined;
    if (matched) return matched;
    if (users[0]) return users[0];
    return {
      id: 'current-user',
      name: app.state.session.name || 'Owner',
      email: app.state.session.email || '',
      phone: app.state.session.phone || '',
      role: mapAppRoleToBizRole(app.state.session.role),
      branch: 'All branches',
      status: 'active',
    };
  }, [users, session.userEmail, app.state.session]);

  const fm = (amountUsd: number) => bizMoney(amountUsd, session.currency, bizData.exchangeRates);
  const tr = (en: string, so?: string) => (app.state.prefs.language === 'so' && so ? so : en);
  const canMod = (mod: ModuleKey) => canAccessModule(activeUser.role, mod);

  const logAudit = (action: string, module: string, details: string) => {
    setField('auditLogs', (prev) => [
      {
        id: uid('aud'),
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        actor: activeUser.name,
        role: activeUser.role,
        action,
        module,
        details,
        branchId: resolveTargetBranchId(app.state),
      },
      ...prev,
    ]);
  };

  const loginUser = (emailOrPhone: string, name?: string, role?: UserRole) => {
    const clean = emailOrPhone.trim();
    const matched = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === clean.toLowerCase()) ||
        (u.phone && u.phone.toLowerCase() === clean.toLowerCase())
    );
    setSession((s) => ({
      ...s,
      authenticated: true,
      userEmail: matched ? matched.email || matched.phone : clean,
    }));
    app.signIn(clean, name || matched?.name, role);
  };

  const registerBusinessAccount = (input: { name: string; businessName: string; email: string; phone?: string; password: string }) => {
    const res = app.registerLocalUser({
      name: input.name,
      email: input.email,
      phone: input.phone,
      password: input.password,
      role: 'owner',
    });
    if (!res.ok) return { ok: false, error: res.error };

    if (input.businessName.trim()) {
      app.updateBusiness({
        name: input.businessName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone?.trim() || '',
      });
    }
    app.updatePrefs({ onboarded: true, authenticated: true });

    const bizUser: BizUser = {
      id: res.user?.id || uid('usr'),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone?.trim() || '',
      role: 'Business Owner',
      branch: 'All branches',
      status: 'active',
    };
    setField('users', (prev) => [bizUser, ...prev.filter((u) => u.email.toLowerCase() !== bizUser.email)]);
    setSession((s) => ({
      ...s,
      authenticated: true,
      orgId: 'org-default',
      userEmail: bizUser.email,
    }));
    return { ok: true };
  };

  const logoutUser = () => {
    setSession((s) => ({ ...s, authenticated: false }));
    app.signOut();
  };

  const switchOrg = (orgId: string) => {
    const target = orgs.find((o) => o.id === orgId);
    if (!target) return;
    setSession((s) => ({ ...s, orgId }));
    app.updateBusiness({ name: target.name });
    logAudit('Switched Organization', 'Workspace', `Active workspace changed to ${target.name}`);
  };

  const addOrg = (org: Omit<BizOrg, 'id'>) => {
    const created: BizOrg = { ...org, id: uid('org') };
    setField('orgs', (prev) => [...prev, created]);
    setSession((s) => ({ ...s, orgId: created.id }));
    app.updateBusiness({ name: created.name });
  };

  const switchRole = (role: BizRole) => {
    const matched = users.find((u) => u.role === role);
    if (matched) {
      setSession((s) => ({ ...s, userEmail: matched.email }));
    } else {
      setField('users', (prev) => {
        const exists = prev.some((u) => u.email.toLowerCase() === activeUser.email.toLowerCase());
        if (exists) {
          return prev.map((u) => (u.email.toLowerCase() === activeUser.email.toLowerCase() ? { ...u, role } : u));
        }
        return [{ ...activeUser, role }, ...prev];
      });
    }
  };

  const recordPosCheckout = (method: PaymentMethod, customerId: string) => {
    const channelCart = app.state.cart.filter((c) => (c.saleMode || 'retail') === app.workspaceChannel);
    const activeCart = channelCart.length > 0 ? channelCart : app.state.cart;
    if (!activeCart.length) return null;
    const todayIso = new Date().toISOString();
    const items = activeCart.map((c) => {
      const factor = c.unitFactor || 1;
      const prod = app.state.products.find((p) => p.id === c.productId);
      return {
        productId: c.productId,
        name: c.name,
        sku: prod?.sku,
        qty: c.qty,
        saleMode: app.workspaceChannel,
        unitCategory: prod?.unitCategory || 'Count',
        unitShort: c.unit || prod?.unit || 'pc',
        unitFactor: factor,
        baseQty: +(c.qty * factor).toFixed(4),
        price: c.price,
        discount: c.discount,
        total: +(c.qty * c.price - c.discount).toFixed(2),
      };
    });
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const total = Math.max(0, subtotal - app.state.cartDiscount);
    const accountId =
      method === 'zaad' ? 'acc-zaad' : method === 'edahab' ? 'acc-edahab' : method === 'bank' || method === 'card' ? 'acc-bank' : 'acc-cash';
    const created = app.createSale({
      customerId: customerId || 'walk-in',
      items,
      saleMode: app.workspaceChannel,
      discount: app.state.cartDiscount,
      tax: 0,
      payments: method === 'credit' ? [] : [{ method, amount: total, accountId, date: todayIso }],
      notes: `${app.workspaceChannel === 'wholesale' ? 'Wholesale' : 'Retail'} POS Terminal checkout`,
    });
    if (method === 'cash') {
      setField('cashSessions', (prev) => {
        const matchIdx = prev.findIndex(
          (cs) =>
            cs.status === 'open' &&
            (cs.branchId
              ? cs.branchId === targetBranchId
              : cs.branch.trim().toLowerCase() === targetBranchName.trim().toLowerCase())
        );
        const fallbackIdx = matchIdx >= 0 ? matchIdx : prev.findIndex((cs) => cs.status === 'open');
        if (fallbackIdx < 0) return prev;
        return prev.map((cs, idx) =>
          idx === fallbackIdx
            ? {
                ...cs,
                cashSales: +(cs.cashSales + total).toFixed(2),
                expectedCash: +(cs.expectedCash + total).toFixed(2),
                countedCash: +(cs.countedCash + total).toFixed(2),
              }
            : cs
        );
      });
    }
    app.clearCart();
    logAudit('POS Sale', 'Point of Sale', `Completed ${created.number} (${fm(created.total)}) via ${method.toUpperCase()}`);
    return created.id;
  };

  const sharedAuthenticated =
    session.authenticated ||
    (app.state.prefs.authenticated && Boolean(app.state.session.email || app.state.session.phone));

  return (
    <BusinessContext.Provider
      value={{
        app,
        authenticated: sharedAuthenticated,
        platformPlans,
        activeOrg,
        orgs,
        activeUser,
        users,
        currency: session.currency,
        exchangeRates: bizData.exchangeRates,
        dateRange: session.dateRange,
        sidebarCollapsed: session.sidebarCollapsed,
        widgets: session.widgets,
        heldCart,
        brands,
        quotations: scopedQuotations,
        priceLists: bizData.priceLists,
        stockCounts: scopedStockCounts,
        cashSessions: scopedCashSessions,
        leaveRequests: scopedLeaveRequests,
        financialPeriods: bizData.financialPeriods,
        expenseApprovals: scopedExpenseApprovals,
        serviceOrders: scopedServiceOrders,
        invitations: scopedInvitations,
        departments: scopedDepartments,
        auditLogs: scopedAuditLogs,
        roleMatrix: bizData.roleMatrix,
        purchaseReturns: scopedPurchaseReturns,
        supplierGroups: bizData.supplierGroups,
        fm,
        tr,
        canMod,
        loginUser,
        registerBusinessAccount,
        logoutUser,
        switchOrg,
        addOrg,
        switchRole,
        setCurrency: (currency) => setSession((s) => ({ ...s, currency })),
        setExchangeRate: (cur, rate) => setField('exchangeRates', (r) => ({ ...r, [cur]: rate })),
        setDateRange: (dateRange) => setSession((s) => ({ ...s, dateRange })),
        setSidebarCollapsed: (sidebarCollapsed) => setSession((s) => ({ ...s, sidebarCollapsed })),
        toggleWidget: (k) => setSession((s) => ({ ...s, widgets: { ...s.widgets, [k]: !s.widgets[k] } })),
        setHeldCart,
        addBrand: (b) => {
          app.upsertBrand({ name: b.name, country: b.country, status: b.status, notes: b.notes });
        },
        updateBrand: (id, patch) => {
          const cur = app.state.brands.find((x) => x.id === id);
          if (!cur) return;
          app.upsertBrand({
            id: cur.id,
            name: patch.name ?? cur.name,
            country: patch.country ?? cur.country,
            status: patch.status ?? cur.status,
            notes: patch.notes !== undefined ? patch.notes : cur.notes,
          });
        },
        deleteBrand: (id) => {
          app.deleteBrand(id);
        },
        addQuotation: (q) => {
          const created: QuotationRecord = {
            ...q,
            branchId: q.branchId || targetBranchId,
            branch: q.branch && q.branch !== 'All branches' ? q.branch : targetBranchName,
            id: uid('qt'),
          };
          setField('quotations', (prev) => [created, ...prev]);
          return created;
        },
        updateQuotation: (id, patch) => setField('quotations', (prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q))),
        deleteQuotation: (id) => setField('quotations', (prev) => prev.filter((q) => q.id !== id)),
        updateQuotationStatus: (id, status) => setField('quotations', (prev) => prev.map((q) => (q.id === id ? { ...q, status } : q))),
        addPriceList: (p) => setField('priceLists', (prev) => [{ ...p, id: uid('pl') }, ...prev]),
        updatePriceList: (id, patch) => setField('priceLists', (prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p))),
        deletePriceList: (id) => setField('priceLists', (prev) => prev.filter((p) => p.id !== id)),
        addStockCount: (c) =>
          setField('stockCounts', (prev) => [{ ...c, branchId: c.branchId || targetBranchId, id: uid('sc') }, ...prev]),
        updateStockCount: (id, patch) => setField('stockCounts', (prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c))),
        deleteStockCount: (id) => setField('stockCounts', (prev) => prev.filter((c) => c.id !== id)),
        openCashRegister: (openingFloat, branch) => {
          const matchedBr = app.state.branches.find(
            (b) => b.name.trim().toLowerCase() === (branch || '').trim().toLowerCase()
          );
          const brId = matchedBr?.id || targetBranchId;
          const brName = matchedBr?.name || (branch && branch !== 'All branches' ? branch : targetBranchName);
          setField('cashSessions', (prev) => [
            {
              id: uid('cs'),
              code: `REG-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`,
              branch: brName,
              branchId: brId,
              cashier: activeUser.name,
              openedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
              closedAt: '—',
              openingFloat,
              cashSales: 0,
              expectedCash: openingFloat,
              countedCash: openingFloat,
              status: 'open',
            },
            ...prev,
          ]);
        },
        closeCashRegister: (id, countedCash) =>
          setField('cashSessions', (prev) =>
            prev.map((cs) =>
              cs.id === id
                ? { ...cs, countedCash, closedAt: new Date().toISOString().slice(0, 16).replace('T', ' '), status: 'closed' }
                : cs
            )
          ),
        updateCashSession: (id, patch) => setField('cashSessions', (prev) => prev.map((cs) => (cs.id === id ? { ...cs, ...patch } : cs))),
        deleteCashSession: (id) => setField('cashSessions', (prev) => prev.filter((cs) => cs.id !== id)),
        updateLeaveStatus: (id, status) => setField('leaveRequests', (prev) => prev.map((l) => (l.id === id ? { ...l, status } : l))),
        addLeaveRequest: (l) =>
          setField('leaveRequests', (prev) => [{ ...l, branchId: l.branchId || targetBranchId, id: uid('lv') }, ...prev]),
        updateLeaveRequest: (id, patch) => setField('leaveRequests', (prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l))),
        deleteLeaveRequest: (id) => setField('leaveRequests', (prev) => prev.filter((l) => l.id !== id)),
        togglePeriodStatus: (id) =>
          setField('financialPeriods', (prev) =>
            prev.map((p) => (p.id === id ? { ...p, status: p.status === 'open' ? 'closed' : 'open' } : p))
          ),
        addFinancialPeriod: (p) => setField('financialPeriods', (prev) => [{ ...p, id: uid('fp') }, ...prev]),
        updateFinancialPeriod: (id, patch) => setField('financialPeriods', (prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p))),
        deleteFinancialPeriod: (id) => setField('financialPeriods', (prev) => prev.filter((p) => p.id !== id)),
        updateExpenseApproval: (id, status) =>
          setField('expenseApprovals', (prev) => prev.map((e) => (e.id === id ? { ...e, status } : e))),
        addExpenseApproval: (e) =>
          setField('expenseApprovals', (prev) => [{ ...e, branchId: e.branchId || targetBranchId, id: uid('ea') }, ...prev]),
        updateExpenseApprovalRecord: (id, patch) => setField('expenseApprovals', (prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e))),
        deleteExpenseApproval: (id) => setField('expenseApprovals', (prev) => prev.filter((e) => e.id !== id)),
        sendInvitation: (email, role, branch) => {
          const matchedBr = app.state.branches.find(
            (b) => b.name.trim().toLowerCase() === (branch || '').trim().toLowerCase()
          );
          setField('invitations', (prev) => [
            {
              id: uid('inv'),
              email,
              role,
              branch: matchedBr?.name || (branch && branch !== 'All branches' ? branch : targetBranchName),
              branchId: matchedBr?.id || targetBranchId,
              sentAt: new Date().toISOString().slice(0, 10),
              status: 'pending',
            },
            ...prev,
          ]);
        },
        updateInvitation: (id, patch) => setField('invitations', (prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i))),
        deleteInvitation: (id) => setField('invitations', (prev) => prev.filter((i) => i.id !== id)),
        addServiceOrder: (o) =>
          setField('serviceOrders', (prev) => [{ ...o, branchId: o.branchId || targetBranchId, id: uid('so') }, ...prev]),
        updateServiceOrder: (id, patch) => setField('serviceOrders', (prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o))),
        deleteServiceOrder: (id) => setField('serviceOrders', (prev) => prev.filter((o) => o.id !== id)),
        addDepartment: (d) =>
          setField('departments', (prev) => [{ ...d, branchId: d.branchId || targetBranchId, id: uid('dep') }, ...prev]),
        updateDepartment: (id, patch) => setField('departments', (prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d))),
        deleteDepartment: (id) => setField('departments', (prev) => prev.filter((d) => d.id !== id)),
        toggleRolePermission: (roleName, perm) =>
          setField('roleMatrix', (prev) =>
            prev.map((r) => {
              if (r.name !== roleName || r.permissions.includes('*')) return r;
              const exists = r.permissions.includes(perm);
              return { ...r, permissions: exists ? r.permissions.filter((x) => x !== perm) : [...r.permissions, perm] };
            })
          ),
        addRoleDefinition: (r) => setField('roleMatrix', (prev) => [{ ...r, id: uid('r') }, ...prev]),
        updateRoleDefinition: (id, patch) => setField('roleMatrix', (prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r))),
        deleteRoleDefinition: (id) => setField('roleMatrix', (prev) => prev.filter((r) => r.id !== id)),
        logAudit,
        updateAuditLog: (id, patch) => setField('auditLogs', (prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a))),
        deleteAuditLog: (id) => setField('auditLogs', (prev) => prev.filter((a) => a.id !== id)),
        addQuickUser: (u) => setField('users', (prev) => [{ ...u, id: uid('usr') }, ...prev]),
        updateQuickUser: (id, patch) => setField('users', (prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u))),
        deleteQuickUser: (id) => setField('users', (prev) => prev.filter((u) => u.id !== id)),
        addPurchaseReturn: (pr) => {
          const rec: PurchaseReturnRecord = {
            ...pr,
            branchId: pr.branchId || targetBranchId,
            id: uid('pr'),
            stockAdjusted: pr.status === 'completed',
            accountingPosted: pr.status === 'completed',
          };
          setField('purchaseReturns', (prev) => [rec, ...prev]);
          if (rec.status === 'completed') {
            app.recordPurchaseReturnEffect({
              id: rec.id,
              number: rec.number,
              purchaseId: rec.purchaseId,
              supplierId: rec.supplierId,
              supplier: rec.supplier,
              productId: rec.productId,
              product: rec.product,
              warehouseId: rec.warehouseId,
              qty: rec.qty,
              unitFactor: rec.unitFactor,
              baseQty: rec.baseQty,
              amount: rec.amount,
              date: rec.date,
              refundMethod: rec.refundMethod,
              accountId: rec.accountId,
              branchId: rec.branchId,
              notes: rec.notes,
            });
          }
        },
        updatePurchaseReturn: (id, patch) => {
          const existing = bizData.purchaseReturns.find((x) => x.id === id);
          if (!existing) return;
          const next: PurchaseReturnRecord = { ...existing, ...patch };
          const shouldPost = next.status === 'completed' && !existing.stockAdjusted;
          if (shouldPost) {
            next.stockAdjusted = true;
            next.accountingPosted = true;
          }
          setField('purchaseReturns', (prev) => prev.map((p) => (p.id === id ? next : p)));
          if (shouldPost) {
            app.recordPurchaseReturnEffect({
              id: next.id,
              number: next.number,
              purchaseId: next.purchaseId,
              supplierId: next.supplierId,
              supplier: next.supplier,
              productId: next.productId,
              product: next.product,
              warehouseId: next.warehouseId,
              qty: next.qty,
              unitFactor: next.unitFactor,
              baseQty: next.baseQty,
              amount: next.amount,
              date: next.date,
              refundMethod: next.refundMethod,
              accountId: next.accountId,
              branchId: next.branchId,
              notes: next.notes,
            });
          }
        },
        deletePurchaseReturn: (id) => setField('purchaseReturns', (prev) => prev.filter((p) => p.id !== id)),
        addSupplierGroup: (sg) => setField('supplierGroups', (prev) => [{ ...sg, id: uid('sg') }, ...prev]),
        updateSupplierGroup: (id, patch) => setField('supplierGroups', (prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g))),
        deleteSupplierGroup: (id) => setField('supplierGroups', (prev) => prev.filter((g) => g.id !== id)),
        recordPosCheckout,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness(): BusinessContextValue {
  const ctx = useContext(BusinessContext);
  if (!ctx) throw new Error('useBusiness must be used within BusinessProvider');
  return ctx;
}
