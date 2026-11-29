import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  Account, ActivityItem, Advance, AppPrefs, AppState, Asset, AttendanceRecord,
  Batch, Booking, Branch, Brand, BrandThemeConfig, BusinessProfile, Category, Customer, CustomerGroup,
  Debt, Employee, Expense, ExpenseCategory, GoodsReceivedItem, GoodsReceivedNote, InspectionStatus,
  JournalEntry, LanguageCode, MaintenanceRecord, NotificationItem, PaymentMethod, PayrollRun, Product,
  Purchase, PurchasePaymentEntry, ReminderItem, Sale, SaleLineItem, SalePayment, SaleReturn,
  ServiceItem, Session, Shift, StockAdjustment, StockMovement, StockReceivingStatus, StockTransfer,
  Supplier, SupplierLedgerEntry, SupportTicket, TaskItem, Transaction, Unit, UserRole, Warehouse,
  WholesalePackUnit, WorkspaceChannel,
} from '@/src/types/store';

export function isProductInChannel(p: Product, channel: WorkspaceChannel): boolean {
  if (channel === 'wholesale') return p.sellingType !== 'retail';
  return p.sellingType !== 'wholesale';
}

export function isSaleInChannel(sale: Sale, channel: WorkspaceChannel): boolean {
  const mode = sale.saleMode || 'retail';
  if (channel === 'wholesale') return mode === 'wholesale';
  return mode !== 'wholesale';
}
import { DEFAULT_BRAND_THEME, DEFAULT_DOCUMENT_TEMPLATE, SEED_STATE } from '@/src/data/seed';
import {
  isAllBranchesSelected,
  resolveBranchWarehouse,
  resolveTargetBranchId,
  scopeStateToBranch,
} from '@/src/lib/branchFilter';
import { applyBrandThemeToDocument, resolveBrandTheme } from '@/src/lib/brandTheme';
import { formatMoney, getStockState, hasPermission } from '@/src/lib/format';
import {
  computePurchasePaymentStatus,
  deriveLegacyPurchaseStatus,
  round2,
  round4,
} from '@/src/lib/purchaseCalculations';
import { resolveWholesaleBasePrice } from '@/src/lib/productPricing';
import { translate } from '@/src/lib/i18n';
import {
  aiApi,
  erpApi,
  getOwnerToken,
  ownerApi,
  PaymentRecord,
  PublicOwnerDto,
  PublicStaffDto,
  staffApi,
  SubscriptionRecord,
  SupportTicketRecord,
  setOwnerToken,
  type BusinessApplication,
  type BusinessRecord,
} from '@/src/lib/platformApi';

const WORKSPACE_KEY = 'ganacsipro.workspace.v1';
const PREFS_KEY = 'ganacsipro.prefs';
const ACCOUNTS_KEY = 'ganacsipro.accounts.v1';
const OFFLINE_QUEUE_KEY = 'ganacsipro.offline_queue.v1';
const BRAND_THEMES_KEY = 'ganacsipro.brand_themes.v1';
const LAST_OWNER_KEY = 'ganacsipro.last_owner.v1';

function loadBrandThemeMap(): Record<string, BrandThemeConfig> {
  try {
    const raw = localStorage.getItem(BRAND_THEMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function getBrandThemeKeys(opts: { ownerId?: string | null; email?: string; phone?: string }): string[] {
  const keys: string[] = [];
  if (opts.ownerId && opts.ownerId.trim()) keys.push(`owner:${opts.ownerId.trim().toLowerCase()}`);
  if (opts.email && opts.email.trim()) keys.push(`email:${opts.email.trim().toLowerCase()}`);
  if (opts.phone && opts.phone.trim()) keys.push(`phone:${opts.phone.trim().toLowerCase()}`);
  return keys;
}

function lookupAccountBrandTheme(opts: { ownerId?: string | null; email?: string; phone?: string }): BrandThemeConfig | null {
  const map = loadBrandThemeMap();
  for (const k of getBrandThemeKeys(opts)) {
    if (map[k]) return resolveBrandTheme(map[k]);
  }
  return null;
}

function saveAccountBrandTheme(
  theme: BrandThemeConfig,
  opts: { ownerId?: string | null; email?: string; phone?: string }
) {
  const keys = getBrandThemeKeys(opts);
  if (!keys.length) return;
  try {
    const map = loadBrandThemeMap();
    const resolved = resolveBrandTheme(theme);
    keys.forEach((k) => {
      map[k] = resolved;
    });
    localStorage.setItem(BRAND_THEMES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function isSwitchingAccount(
  prevSession: Session,
  next: { email?: string; phone?: string }
): boolean {
  const prevEmail = (prevSession.email || '').trim().toLowerCase();
  const prevPhone = (prevSession.phone || '').trim().toLowerCase();
  const nextEmail = (next.email || '').trim().toLowerCase();
  const nextPhone = (next.phone || '').trim().toLowerCase();
  if (!prevEmail && !prevPhone) return false;
  if (nextEmail && prevEmail && nextEmail === prevEmail) return false;
  if (nextPhone && prevPhone && nextPhone === prevPhone) return false;
  return Boolean(nextEmail || nextPhone);
}

export type OfflineQueueItem =
  | { id: string; kind: 'sale'; payload: Record<string, unknown>; createdAt: string }
  | { id: string; kind: 'purchase'; payload: Record<string, unknown>; createdAt: string }
  | {
      id: string;
      kind: 'purchase_receive';
      payload: {
        purchaseId: string;
        grn: Record<string, unknown>;
        postStockToInventory?: boolean;
      };
      createdAt: string;
    }
  | {
      id: string;
      kind: 'purchase_payment';
      payload: {
        purchaseId: string;
        payment: Record<string, unknown>;
      };
      createdAt: string;
    }
  | {
      id: string;
      kind: 'purchase_return';
      payload: {
        purchaseReturn: Record<string, unknown>;
      };
      createdAt: string;
    }
  | {
      id: string;
      kind: 'debt_payment';
      payload: {
        debtId: string;
        amount: number;
        accountId: string;
        method: string;
        date: string;
        note?: string;
        paymentId?: string;
      };
      createdAt: string;
    }
  | {
      id: string;
      kind: 'product';
      payload: {
        product: Record<string, unknown>;
        openingMovement?: Record<string, unknown> | null;
        initialBatch?: Record<string, unknown> | null;
      };
      createdAt: string;
    };

function loadOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveOfflineQueue(items: OfflineQueueItem[]) {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export interface LocalAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  branchId?: string;
  status?: 'active' | 'inactive';
  createdAt: string;
}

function loadLocalAccounts(): LocalAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveLocalAccounts(list: LocalAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function loadInitialState(): AppState {
  try {
    const rawWorkspace = localStorage.getItem(WORKSPACE_KEY);
    if (rawWorkspace) {
      const parsed = JSON.parse(rawWorkspace);
      return {
        ...SEED_STATE,
        ...parsed,
        session: { ...SEED_STATE.session, ...(parsed?.session || {}) },
        prefs: {
          ...SEED_STATE.prefs,
          ...(parsed?.prefs || {}),
          dashboardWidgets: {
            ...SEED_STATE.prefs.dashboardWidgets,
            ...(parsed?.prefs?.dashboardWidgets || {}),
          },
          biometricRequireOn: {
            ...SEED_STATE.prefs.biometricRequireOn,
            ...(parsed?.prefs?.biometricRequireOn || {}),
          },
        },
        brands: Array.isArray(parsed?.brands) ? parsed.brands : SEED_STATE.brands,
        wholesalePackUnits: Array.isArray(parsed?.wholesalePackUnits)
          ? parsed.wholesalePackUnits
          : SEED_STATE.wholesalePackUnits,
        goodsReceivedNotes: Array.isArray(parsed?.goodsReceivedNotes) ? parsed.goodsReceivedNotes : [],
        supplierLedger: Array.isArray(parsed?.supplierLedger) ? parsed.supplierLedger : [],
        units: Array.isArray(parsed?.units)
          ? parsed.units.map((u: Partial<Unit>) => ({
              id: u.id || `u-${Math.random().toString(36).slice(2, 7)}`,
              name: u.name || 'Piece',
              short: u.short || 'pc',
              factor: Math.max(1, Number(u.factor) || 1),
              unitCategory: u.unitCategory || 'Count',
              status: u.status || 'active',
            }))
          : SEED_STATE.units,
        business: {
          ...SEED_STATE.business,
          ...(parsed?.business || {}),
          documentTemplate: {
            ...DEFAULT_DOCUMENT_TEMPLATE,
            ...(parsed?.business?.documentTemplate || {}),
          },
          brandTheme: resolveBrandTheme(parsed?.business?.brandTheme),
          enabledPaymentMethods: {
            ...SEED_STATE.business.enabledPaymentMethods,
            ...(parsed?.business?.enabledPaymentMethods || {}),
          },
        },
      };
    }
    const rawPrefs = localStorage.getItem(PREFS_KEY);
    if (rawPrefs) {
      return { ...SEED_STATE, prefs: { ...SEED_STATE.prefs, ...JSON.parse(rawPrefs) } };
    }
  } catch {
    // ignore storage errors
  }
  return SEED_STATE;
}

function computeAiAnswer(prompt: string, rawState: AppState): string {
  const { scopedState: state, branchLabel } = scopeStateToBranch(rawState);
  const q = prompt.toLowerCase();
  const cur = state.prefs.displayCurrency;
  const bizName = `${state.business.name || 'Your Business'} (${branchLabel})`;
  const activeSales = state.sales.filter((s) => s.status !== 'cancelled');
  const totalSales = activeSales.reduce((sum, s) => sum + s.total, 0);
  const totalPaid = activeSales.reduce((sum, s) => sum + s.paid, 0);
  const totalExpenses = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const receivables = state.debts
    .filter((d) => d.type === 'receivable')
    .reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0);
  const payables = state.debts
    .filter((d) => d.type === 'payable')
    .reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0);
  const lowProducts = state.products.filter((p) => getStockState(p) !== 'in');
  const totalCash = state.accounts.reduce((sum, a) => sum + a.openingBalance, 0);

  if (q.includes('stock') || q.includes('reorder') || q.includes('low') || q.includes('inventory') || q.includes('kayd')) {
    if (!state.products.length) {
      return 'Your product catalog is currently empty. Add products in Products → Add Product to start tracking stock levels.';
    }
    if (!lowProducts.length) {
      return `All ${state.products.length} catalog products are healthy and above reorder thresholds.`;
    }
    const names = lowProducts.slice(0, 6).map((p) => `• ${p.name}: ${p.stock} ${p.unit} left`).join('\n');
    return `You currently have ${lowProducts.length} items needing restock:\n${names}\n\nRecommended action: Create a Purchase Order to restock ${lowProducts[0].name}.`;
  }
  if (q.includes('debt') || q.includes('owe') || q.includes('receivable') || q.includes('deyn')) {
    const topDebts = state.debts
      .filter((d) => d.type === 'receivable' && d.original - d.paid > 0)
      .slice(0, 5)
      .map((d) => `• ${d.partyName} (${d.reference}): ${formatMoney(d.original - d.paid, cur)} due ${d.dueDate}`)
      .join('\n');
    return `Outstanding customer receivables total ${formatMoney(receivables, cur)}, and supplier payables total ${formatMoney(payables, cur)}.\n\nOpen customer balances:\n${topDebts || 'No open customer debts recorded.'}`;
  }
  if (q.includes('profit') || q.includes('expense') || q.includes('cash') || q.includes('faa')) {
    const catTotals = new Map<string, number>();
    state.expenses.forEach((e) => {
      const cat = state.expenseCategories.find((c) => c.id === e.categoryId)?.name || 'Other';
      catTotals.set(cat, (catTotals.get(cat) || 0) + e.amount);
    });
    const topCat = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
    return `Here is your live financial snapshot:\n• Total Sales: ${formatMoney(totalSales, cur)} (${activeSales.length} invoices)\n• Collected Cash: ${formatMoney(totalPaid, cur)}\n• Total Expenses: ${formatMoney(totalExpenses, cur)}\n• Cash & Wallets Balance: ${formatMoney(totalCash, cur)}\n\n${topCat ? `Top expense category: ${topCat[0]} (${formatMoney(topCat[1], cur)}).` : 'No expenses recorded yet.'}`;
  }
  if (q.includes('top') || q.includes('best') || q.includes('product') || q.includes('sale') || q.includes('iib')) {
    const counts = new Map<string, number>();
    activeSales.forEach((s) =>
      s.items.forEach((it) => counts.set(it.name, (counts.get(it.name) || 0) + it.total))
    );
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!top.length) {
      return 'No sales recorded yet. Complete a POS checkout or invoice to see top selling products.';
    }
    return `Total sales across ${activeSales.length} invoices are ${formatMoney(totalSales, cur)}.\n\nTop revenue products:\n${top
      .map(([n, v], i) => `${i + 1}. ${n} — ${formatMoney(v, cur)}`)
      .join('\n')}`;
  }
  return `${bizName} Live Summary:\n• Sales (${activeSales.length} invoices): ${formatMoney(totalSales, cur)}\n• Expenses: ${formatMoney(totalExpenses, cur)}\n• Low/Out of Stock items: ${lowProducts.length}\n• Customer Receivables: ${formatMoney(receivables, cur)}\n• Cash & Wallets: ${formatMoney(totalCash, cur)}\n\nAsk about "low stock", "customer debts", "top products", or "profit & expenses".`;
}

export interface CreateSaleInput {
  customerId: string;
  items: SaleLineItem[];
  discount: number;
  tax: number;
  shipping?: number;
  payments: SalePayment[];
  notes?: string;
  number?: string;
  date?: string;
  supplierId?: string;
  supplierName?: string;
  branchId?: string;
  employee?: string;
  createdBy?: string;
  saleMode?: 'retail' | 'wholesale' | 'mixed';
  grossSubtotal?: number;
  itemDiscountTotal?: number;
  totalPurchaseCost?: number;
  expectedProfit?: number;
  orderStatus?: 'completed' | 'confirmed' | 'pending' | 'draft' | 'cancelled';
}

interface AppContextValue {
  state: AppState;
  activeOwnerId: string | null;
  pendingSyncCount: number;
  isSyncingQueue: boolean;
  flushOfflineQueue: () => Promise<void>;
  workspaceChannel: WorkspaceChannel;
  t: (key: string, fallback?: string) => string;
  money: (amountUsd: number) => string;
  can: (perm: string) => boolean;
  setLanguage: (lang: LanguageCode) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setCurrency: (currency: AppPrefs['displayCurrency']) => void;
  setActiveBranch: (branchId: string) => void;
  setWorkspaceChannel: (channel: WorkspaceChannel) => void;
  updatePrefs: (patch: Partial<AppPrefs>) => void;
  updateSession: (patch: Partial<Session>) => void;
  updateBusiness: (patch: Partial<BusinessProfile>) => void;
  signIn: (emailOrPhone: string, name?: string, role?: UserRole) => void;
  signOut: () => void;
  syncBackendOwnerSession: (payload: {
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
    payments?: PaymentRecord[];
    supportTickets?: SupportTicketRecord[];
  }) => void;
  syncBackendStaffSession: (payload: {
    staff: PublicStaffDto;
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
  }) => void;
  accountsList: LocalAccount[];
  hasRegisteredAccount: boolean;
  registerLocalUser: (input: { name: string; email: string; phone?: string; password: string; role?: UserRole }) => { ok: boolean; error?: string; user?: LocalAccount };
  createLocalUserAccount: (input: { name: string; email?: string; phone?: string; password: string; role: UserRole; branchId?: string; status?: 'active' | 'inactive' }) => { ok: boolean; error?: string; user?: LocalAccount };
  updateLocalUserAccount: (id: string, patch: { name?: string; email?: string; phone?: string; password?: string; role?: UserRole; branchId?: string; status?: 'active' | 'inactive' }) => { ok: boolean; error?: string; user?: LocalAccount };
  deleteLocalUserAccount: (id: string) => void;
  authenticateLocalUser: (identifier: string, password: string) => { ok: boolean; error?: string; user?: LocalAccount };
  changeLocalPassword: (currentPassword: string, newPassword: string) => { ok: boolean; error?: string };
  resetLocalPassword: (identifier: string, newPassword: string) => { ok: boolean; error?: string };
  addToCart: (
    product: Product,
    qty?: number,
    opts?: { saleMode?: 'retail' | 'wholesale'; unit?: string; unitFactor?: number; price?: number }
  ) => void;
  updateCartQty: (productId: string, delta: number, unit?: string, saleMode?: 'retail' | 'wholesale') => void;
  removeFromCart: (productId: string, unit?: string, saleMode?: 'retail' | 'wholesale') => void;
  setCartItemUnit: (
    productId: string,
    prevUnit: string | undefined,
    next: { unit: string; saleMode?: 'retail' | 'wholesale'; unitFactor?: number; price: number },
    prevSaleMode?: 'retail' | 'wholesale'
  ) => void;
  clearCart: () => void;
  setCartCustomer: (customerId: string) => void;
  setCartDiscount: (discount: number) => void;
  createSale: (input: CreateSaleInput) => Sale;
  updateSale: (id: string, patch: Partial<Sale>) => void;
  cancelSale: (id: string) => void;
  deleteSale: (id: string) => void;
  recordSalePayment: (saleId: string, payment: SalePayment) => void;
  createSaleReturn: (ret: Omit<SaleReturn, 'id' | 'date'>) => void;
  updateSaleReturn: (id: string, patch: Partial<SaleReturn>) => void;
  deleteSaleReturn: (id: string) => void;
  upsertProduct: (product: Omit<Product, 'id'> & { id?: string }) => Product;
  saveProductTransaction: (input: {
    product: Omit<Product, 'id'> & { id?: string };
    openingStockBaseQty?: number;
    openingStockNote?: string;
    initialBatch?: { batchNo: string; expiry?: string; notes?: string };
  }) => { ok: true; product: Product } | { ok: false; error: string };
  deleteProduct: (id: string) => void;
  adjustStock: (input: { productId: string; type: StockAdjustment['type']; qty: number; reason: string }) => void;
  updateStockAdjustment: (id: string, patch: Partial<StockAdjustment>) => void;
  deleteStockAdjustment: (id: string) => void;
  transferStock: (input: { fromWarehouseId: string; toWarehouseId: string; productId: string; qty: number }) => void;
  updateStockTransfer: (id: string, patch: Partial<StockTransfer>) => void;
  deleteStockTransfer: (id: string) => void;
  addStockMovement: (m: Omit<StockMovement, 'id'>) => void;
  deleteStockMovement: (id: string) => void;
  upsertBatch: (b: Omit<Batch, 'id'> & { id?: string }) => void;
  deleteBatch: (id: string) => void;
  upsertCategory: (cat: Omit<Category, 'id'> & { id?: string }) => void;
  deleteCategory: (id: string) => void;
  upsertBrand: (brand: Omit<Brand, 'id'> & { id?: string }) => Brand;
  deleteBrand: (id: string) => void;
  upsertUnit: (unit: Omit<Unit, 'id'> & { id?: string }) => void;
  deleteUnit: (id: string) => void;
  upsertWholesalePackUnit: (pack: Omit<WholesalePackUnit, 'id'> & { id?: string }) => WholesalePackUnit;
  deleteWholesalePackUnit: (id: string) => void;
  upsertWarehouse: (wh: Omit<Warehouse, 'id'> & { id?: string }) => void;
  deleteWarehouse: (id: string) => void;
  upsertBranch: (br: Omit<Branch, 'id'> & { id?: string }) => void;
  deleteBranch: (id: string) => void;
  upsertCustomer: (c: Omit<Customer, 'id'> & { id?: string }) => Customer;
  deleteCustomer: (id: string) => void;
  upsertCustomerGroup: (g: Omit<CustomerGroup, 'id'> & { id?: string }) => void;
  deleteCustomerGroup: (id: string) => void;
  upsertSupplier: (s: Omit<Supplier, 'id'> & { id?: string }) => Supplier;
  deleteSupplier: (id: string) => void;
  createPurchase: (p: Omit<Purchase, 'id' | 'number'> & { number?: string }) => Purchase;
  updatePurchase: (id: string, patch: Partial<Purchase>) => void;
  deletePurchase: (id: string) => void;
  receivePurchase: (
    id: string,
    options?: {
      receivedDate?: string;
      receivedBy?: string;
      inspectionStatus?: InspectionStatus;
      receivingStatus?: StockReceivingStatus;
      postStockToInventory?: boolean;
      notes?: string;
      batchNumber?: string;
      manufacturingDate?: string;
      expiryDate?: string;
      items?: Array<{
        productId: string;
        receivedQty: number;
        bonusQty?: number;
        damagedQty?: number;
        shortageQty?: number;
        batchNumber?: string;
        manufacturingDate?: string;
        expiryDate?: string;
      }>;
    }
  ) => GoodsReceivedNote | null;
  recordPurchasePayment: (
    purchaseId: string,
    payment: {
      id?: string;
      amount: number;
      method: PaymentMethod;
      accountId: string;
      date: string;
      reference?: string;
      note?: string;
      recordedBy?: string;
    }
  ) => void;
  recordPurchaseReturnEffect: (input: {
    id: string;
    number: string;
    purchaseId?: string;
    supplierId?: string;
    supplier: string;
    productId?: string;
    product: string;
    warehouseId?: string;
    qty: number;
    unitFactor?: number;
    baseQty?: number;
    amount: number;
    date: string;
    refundMethod?: PaymentMethod;
    accountId?: string;
    branchId?: string;
    notes?: string;
  }) => void;
  upsertDebt: (d: Omit<Debt, 'id'> & { id?: string }) => void;
  deleteDebt: (id: string) => void;
  recordDebtPayment: (input: { debtId: string; amount: number; accountId: string; method: PaymentMethod; date: string; note?: string }) => void;
  addExpense: (exp: Omit<Expense, 'id'>) => Expense;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  addExpenseCategory: (cat: Omit<ExpenseCategory, 'id'>) => void;
  upsertExpenseCategory: (cat: Omit<ExpenseCategory, 'id'> & { id?: string }) => void;
  deleteExpenseCategory: (id: string) => void;
  upsertAccount: (acc: Omit<Account, 'id'> & { id?: string }) => void;
  deleteAccount: (id: string) => void;
  addTransaction: (tx: Omit<Transaction, 'id'>) => void;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  transferFunds: (input: { fromAccountId: string; toAccountId: string; amount: number; note: string }) => void;
  addJournalEntry: (je: Omit<JournalEntry, 'id'>) => void;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;
  upsertEmployee: (emp: Omit<Employee, 'id'> & { id?: string }) => void;
  deleteEmployee: (id: string) => void;
  markAttendance: (employeeId: string, status: AttendanceRecord['status']) => void;
  upsertAttendance: (rec: Omit<AttendanceRecord, 'id'> & { id?: string }) => void;
  deleteAttendance: (id: string) => void;
  checkInOutSelf: () => void;
  addShift: (sh: Omit<Shift, 'id'>) => void;
  upsertShift: (sh: Omit<Shift, 'id'> & { id?: string }) => void;
  deleteShift: (id: string) => void;
  createPayrollRun: (period: string) => PayrollRun;
  updatePayrollRun: (id: string, patch: Partial<PayrollRun>) => void;
  deletePayrollRun: (id: string) => void;
  addAdvance: (adv: Omit<Advance, 'id'>) => void;
  upsertAdvance: (adv: Omit<Advance, 'id'> & { id?: string }) => void;
  deleteAdvance: (id: string) => void;
  upsertCommission: (c: Omit<AppState['commissions'][number], 'id'> & { id?: string }) => void;
  deleteCommission: (id: string) => void;
  updateRolePermissions: (role: UserRole, perms: string[]) => void;
  upsertAsset: (asset: Omit<Asset, 'id'> & { id?: string }) => void;
  deleteAsset: (id: string) => void;
  addMaintenance: (rec: Omit<MaintenanceRecord, 'id'>) => void;
  upsertMaintenance: (rec: Omit<MaintenanceRecord, 'id'> & { id?: string }) => void;
  deleteMaintenance: (id: string) => void;
  upsertService: (srv: Omit<ServiceItem, 'id'> & { id?: string }) => void;
  deleteService: (id: string) => void;
  upsertBooking: (bk: Omit<Booking, 'id'> & { id?: string }) => void;
  deleteBooking: (id: string) => void;
  upsertTask: (t: Omit<TaskItem, 'id'> & { id?: string }) => void;
  deleteTask: (id: string) => void;
  addReminder: (r: Omit<ReminderItem, 'id' | 'completed'>) => void;
  upsertReminder: (r: Omit<ReminderItem, 'id'> & { id?: string }) => void;
  deleteReminder: (id: string) => void;
  toggleReminder: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addTicket: (t: { subject: string; category: string; message: string }) => SupportTicket;
  replyTicket: (id: string, text: string) => void;
  askAi: (prompt: string) => void;
  revokeSession: (id: string) => void;
  updateSubscriptionPlan: (plan: string, options?: { amount?: number; method?: string }) => void;
  importWorkspaceData: (nextState: Partial<AppState>) => void;
  clearWorkspaceData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

function extractSyncableAppState(s: AppState): Record<string, unknown> {
  const {
    cart: _cart,
    cartCustomerId: _cartCustomerId,
    cartDiscount: _cartDiscount,
    lastSaleId: _lastSaleId,
    sessions: _sessions,
    ...rest
  } = s;
  return {
    ...rest,
    prefs: {
      language: s.prefs.language,
      theme: s.prefs.theme,
      displayCurrency: s.prefs.displayCurrency,
      onboarded: s.prefs.onboarded,
      activeBranchId: s.prefs.activeBranchId,
      workspaceChannel: s.prefs.workspaceChannel || 'retail',
      dashboardWidgets: s.prefs.dashboardWidgets,
      autoBackup: s.prefs.autoBackup,
    },
  };
}

function mergeRemoteAppState(prev: AppState, remote: Partial<AppState>): AppState {
  const remotePrefs = (remote.prefs || {}) as Partial<AppPrefs>;
  return {
    ...prev,
    ...remote,
    brands: remote.brands ?? prev.brands,
    wholesalePackUnits: remote.wholesalePackUnits ?? prev.wholesalePackUnits,
    goodsReceivedNotes: remote.goodsReceivedNotes ?? prev.goodsReceivedNotes ?? [],
    supplierLedger: remote.supplierLedger ?? prev.supplierLedger ?? [],
    session: prev.session,
    cart: prev.cart,
    cartCustomerId: prev.cartCustomerId,
    cartDiscount: prev.cartDiscount,
    lastSaleId: prev.lastSaleId,
    sessions: prev.sessions,
    prefs: {
      ...prev.prefs,
      language: remotePrefs.language ?? prev.prefs.language,
      theme: remotePrefs.theme ?? prev.prefs.theme,
      displayCurrency: remotePrefs.displayCurrency ?? prev.prefs.displayCurrency,
      onboarded: remotePrefs.onboarded ?? prev.prefs.onboarded,
      activeBranchId: remotePrefs.activeBranchId ?? prev.prefs.activeBranchId,
      workspaceChannel: prev.prefs.workspaceChannel ?? remotePrefs.workspaceChannel ?? 'retail',
      dashboardWidgets: remotePrefs.dashboardWidgets ?? prev.prefs.dashboardWidgets,
      autoBackup: remotePrefs.autoBackup ?? prev.prefs.autoBackup,
    },
    business: {
      ...prev.business,
      ...(remote.business || {}),
      documentTemplate: {
        ...DEFAULT_DOCUMENT_TEMPLATE,
        ...(prev.business.documentTemplate || {}),
        ...(remote.business?.documentTemplate || {}),
      },
      brandTheme: resolveBrandTheme(remote.business?.brandTheme ?? prev.business.brandTheme),
      enabledPaymentMethods: {
        ...prev.business.enabledPaymentMethods,
        ...(remote.business?.enabledPaymentMethods || {}),
      },
    },
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [accountsList, setAccountsList] = useState<LocalAccount[]>(() => loadLocalAccounts());
  const [activeOwnerId, setActiveOwnerId] = useState<string | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => loadOfflineQueue());
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const offlineQueueRef = useRef(offlineQueue);
  offlineQueueRef.current = offlineQueue;
  const syncingQueueRef = useRef(false);
  const syncReadyRef = useRef(false);
  const lastSyncedJsonRef = useRef('');
  const lastRemoteUpdatedAtRef = useRef('');
  const pendingSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('ganacsipro.sync');
        ch.postMessage({ source: 'workspace', at: Date.now() });
        ch.close();
      }
    } catch {
      // ignore
    }
    document.documentElement.lang = state.prefs.language;
    if (state.prefs.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    applyBrandThemeToDocument(state.business.brandTheme, {
      authenticated: state.prefs.authenticated,
      darkMode: state.prefs.theme === 'dark',
    });
  }, [state]);

  useEffect(() => {
    saveLocalAccounts(accountsList);
  }, [accountsList]);

  useEffect(() => {
    saveOfflineQueue(offlineQueue);
  }, [offlineQueue]);

  const flushOfflineQueue = async () => {
    if (syncingQueueRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!getOwnerToken()) return;
    const items = offlineQueueRef.current;
    if (!items.length) return;

    syncingQueueRef.current = true;
    setIsSyncingQueue(true);
    try {
      const remaining = [...items];
      while (remaining.length > 0) {
        const head = remaining[0];
        try {
          if (head.kind === 'sale') {
            await erpApi.recordSale(head.payload);
          } else if (head.kind === 'purchase') {
            await erpApi.recordPurchase(head.payload);
          } else if (head.kind === 'purchase_receive') {
            await erpApi.receivePurchase(head.payload);
          } else if (head.kind === 'purchase_payment') {
            await erpApi.recordPurchasePayment(head.payload);
          } else if (head.kind === 'purchase_return') {
            await erpApi.recordPurchaseReturn(head.payload);
          } else if (head.kind === 'debt_payment') {
            await erpApi.recordDebtPayment(head.payload);
          } else if (head.kind === 'product') {
            await erpApi.saveProduct(head.payload);
          }
          remaining.shift();
          setOfflineQueue([...remaining]);
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          // Stop flushing on transient/network or auth failure; discard permanent 4xx validation errors? Keep safe: break on network/5xx/401
          if (!msg || /network|fetch|timeout|401|403|50\d/i.test(msg)) {
            break;
          }
          // Non-retryable payload error
          remaining.shift();
          setOfflineQueue([...remaining]);
        }
      }
    } finally {
      syncingQueueRef.current = false;
      setIsSyncingQueue(false);
    }
  };

  const enqueueAndSyncErp = (item: OfflineQueueItem) => {
    setOfflineQueue((prev) => {
      const next = [...prev, item];
      offlineQueueRef.current = next;
      return next;
    });
    if (typeof navigator === 'undefined' || navigator.onLine) {
      if (getOwnerToken()) {
        void flushOfflineQueue();
      }
    }
  };

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (activeOwnerId && getOwnerToken()) {
      void flushOfflineQueue();
    }
  }, [activeOwnerId]);

  const latestSyncOwnerRef = useRef<(payload: {
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
    payments?: PaymentRecord[];
    supportTickets?: SupportTicketRecord[];
  }) => void>(() => {});

  const latestSyncStaffRef = useRef<(payload: {
    staff: PublicStaffDto;
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
  }) => void>(() => {});

  // Restore Owner or Staff session from HttpOnly cookie across page reloads / new tabs
  useEffect(() => {
    let cancelled = false;
    staffApi
      .me()
      .then((res) => {
        if (cancelled || !res?.owner) return;
        if (res.token) {
          setOwnerToken(res.token);
        }
        if (res.actorType === 'staff' && res.staff) {
          latestSyncStaffRef.current({
            staff: res.staff,
            owner: res.owner,
            applications: res.applications,
            businesses: res.businesses,
            subscriptions: res.subscriptions,
          });
          return;
        }
        // Owner actor: also fetch payments & tickets from /api/owner/me
        return ownerApi
          .me()
          .then((ownerRes) => {
            if (cancelled || !ownerRes?.owner) return;
            if (ownerRes.token) setOwnerToken(ownerRes.token);
            latestSyncOwnerRef.current({
              owner: ownerRes.owner,
              applications: ownerRes.applications,
              businesses: ownerRes.businesses,
              subscriptions: ownerRes.subscriptions,
              payments: ownerRes.payments,
              supportTickets: ownerRes.supportTickets,
            });
          })
          .catch(() => {
            latestSyncOwnerRef.current({
              owner: res.owner,
              applications: res.applications,
              businesses: res.businesses,
              subscriptions: res.subscriptions,
            });
          });
      })
      .catch(() => {
        // Guest visitor or expired cookie; remain in local mode silently
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate and poll ERP workspace state from Supabase when Owner session is active
  useEffect(() => {
    if (!activeOwnerId || !getOwnerToken()) {
      syncReadyRef.current = false;
      return;
    }

    let cancelled = false;
    syncReadyRef.current = false;

    const hydrate = async () => {
      try {
        let baseState = stateRef.current;
        try {
          const prevOwner = localStorage.getItem(LAST_OWNER_KEY);
          if (prevOwner && prevOwner !== activeOwnerId) {
            baseState = {
              ...SEED_STATE,
              session: stateRef.current.session,
              prefs: {
                ...SEED_STATE.prefs,
                language: stateRef.current.prefs.language,
                theme: stateRef.current.prefs.theme,
                authenticated: true,
                onboarded: stateRef.current.prefs.onboarded,
              },
              business: {
                ...SEED_STATE.business,
                name: stateRef.current.business.name,
                email: stateRef.current.business.email,
                phone: stateRef.current.business.phone,
              },
            };
            stateRef.current = baseState;
            setState(baseState);
          }
          localStorage.setItem(LAST_OWNER_KEY, activeOwnerId);
        } catch {
          // ignore storage access issues
        }

        const res = await ownerApi.getWorkspace();
        if (cancelled) return;
        const remote = res.workspace;
        if (remote?.appState && Object.keys(remote.appState).length > 0) {
          const merged = mergeRemoteAppState(baseState, remote.appState as Partial<AppState>);
          if (merged.business.brandTheme) {
            saveAccountBrandTheme(merged.business.brandTheme, {
              ownerId: activeOwnerId,
              email: merged.session.email,
              phone: merged.session.phone,
            });
          }
          lastSyncedJsonRef.current = JSON.stringify(extractSyncableAppState(merged));
          lastRemoteUpdatedAtRef.current = remote.updatedAt;
          setState(merged);
        } else {
          const initialPayload = extractSyncableAppState(baseState);
          const initialJson = JSON.stringify(initialPayload);
          const saved = await ownerApi.saveWorkspace({ appState: initialPayload });
          if (cancelled) return;
          lastSyncedJsonRef.current = initialJson;
          lastRemoteUpdatedAtRef.current = saved.workspace.updatedAt;
        }
      } catch {
        // Keep local cache operational if network/workspace sync temporarily unavailable
      } finally {
        if (!cancelled) {
          syncReadyRef.current = true;
        }
      }
    };

    void hydrate();

    const pullUpdates = async () => {
      if (cancelled || !syncReadyRef.current || pendingSaveTimerRef.current !== null || !getOwnerToken()) return;
      try {
        const res = await ownerApi.getWorkspace();
        if (cancelled || !res.workspace?.appState) return;
        if (
          res.workspace.updatedAt &&
          res.workspace.updatedAt > lastRemoteUpdatedAtRef.current
        ) {
          const remoteJson = JSON.stringify(res.workspace.appState);
          if (remoteJson !== lastSyncedJsonRef.current) {
            const merged = mergeRemoteAppState(stateRef.current, res.workspace.appState as Partial<AppState>);
            if (merged.business.brandTheme) {
              saveAccountBrandTheme(merged.business.brandTheme, {
                ownerId: activeOwnerId,
                email: merged.session.email,
                phone: merged.session.phone,
              });
            }
            lastSyncedJsonRef.current = JSON.stringify(extractSyncableAppState(merged));
            lastRemoteUpdatedAtRef.current = res.workspace.updatedAt;
            setState(merged);
          }
        }
      } catch {
        // ignore background poll errors
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullUpdates();
      }
    }, 10000);

    const onFocus = () => {
      void pullUpdates();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [activeOwnerId]);

  // Debounced push of ERP workspace mutations to Supabase via /api/workspace
  useEffect(() => {
    if (!activeOwnerId || !getOwnerToken() || !syncReadyRef.current) return;
    const payload = extractSyncableAppState(state);
    const json = JSON.stringify(payload);
    if (json === lastSyncedJsonRef.current) return;

    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
    }

    const flushSave = () => {
      pendingSaveTimerRef.current = null;
      const tok = getOwnerToken();
      if (!tok) return;
      ownerApi
        .saveWorkspace({ appState: payload })
        .then((res) => {
          lastSyncedJsonRef.current = json;
          lastRemoteUpdatedAtRef.current = res.workspace.updatedAt;
        })
        .catch(() => {
          // Local storage remains up-to-date even if offline
        });
    };

    pendingSaveTimerRef.current = window.setTimeout(flushSave, 400);

    const onPageHide = () => {
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
        pendingSaveTimerRef.current = null;
      }
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
        pendingSaveTimerRef.current = null;
      }
    };
  }, [state, activeOwnerId]);

  const t = (key: string, fallback?: string) => translate(key, state.prefs.language, fallback);
  const money = (amountUsd: number) => formatMoney(amountUsd, state.prefs.displayCurrency);
  const can = (perm: string) => hasPermission(state.session.role, perm, state.rolePermissions);

  const updatePrefs = (patch: Partial<AppPrefs>) =>
    setState((s) => ({ ...s, prefs: { ...s.prefs, ...patch } }));

  const setLanguage = (language: LanguageCode) => updatePrefs({ language });
  const setTheme = (theme: 'light' | 'dark') => updatePrefs({ theme });
  const setCurrency = (displayCurrency: AppPrefs['displayCurrency']) => updatePrefs({ displayCurrency });
  const setActiveBranch = (activeBranchId: string) => updatePrefs({ activeBranchId });
  const setWorkspaceChannel = (channel: WorkspaceChannel) =>
    setState((s) => ({
      ...s,
      prefs: { ...s.prefs, workspaceChannel: channel },
      cart: s.cart.filter((c) => (c.saleMode || 'retail') === channel),
    }));
  const workspaceChannel: WorkspaceChannel = state.prefs.workspaceChannel || 'retail';

  const updateSession = (patch: Partial<Session>) =>
    setState((s) => ({ ...s, session: { ...s.session, ...patch } }));

  const updateBusiness = (patch: Partial<BusinessProfile>) => {
    setState((s) => {
      const nextBrandTheme = patch.brandTheme
        ? resolveBrandTheme({
            ...(s.business.brandTheme || DEFAULT_BRAND_THEME),
            ...patch.brandTheme,
          })
        : resolveBrandTheme(s.business.brandTheme);
      if (patch.brandTheme && s.prefs.authenticated) {
        saveAccountBrandTheme(nextBrandTheme, {
          ownerId: activeOwnerId,
          email: s.session.email,
          phone: s.session.phone,
        });
      }
      return {
        ...s,
        business: {
          ...s.business,
          ...patch,
          brandTheme: nextBrandTheme,
          documentTemplate: patch.documentTemplate
            ? {
                ...DEFAULT_DOCUMENT_TEMPLATE,
                ...(s.business.documentTemplate || {}),
                ...patch.documentTemplate,
              }
            : {
                ...DEFAULT_DOCUMENT_TEMPLATE,
                ...(s.business.documentTemplate || {}),
              },
        },
      };
    });
  };

  const signIn = (emailOrPhone: string, name?: string, role?: UserRole) =>
    setState((s) => {
      const incomingEmail = emailOrPhone.includes('@') ? emailOrPhone.trim().toLowerCase() : s.session.email;
      const incomingPhone = !emailOrPhone.includes('@') ? emailOrPhone.trim() : s.session.phone;
      const cachedTheme = lookupAccountBrandTheme({
        ownerId: activeOwnerId,
        email: incomingEmail,
        phone: incomingPhone,
      });
      const switching = isSwitchingAccount(s.session, { email: incomingEmail, phone: incomingPhone });
      const nextBrandTheme = cachedTheme
        ? cachedTheme
        : switching
          ? DEFAULT_BRAND_THEME
          : resolveBrandTheme(s.business.brandTheme);
      return {
        ...s,
        session: {
          ...s.session,
          email: incomingEmail,
          phone: incomingPhone,
          name: name || s.session.name || 'Owner',
          role: role || s.session.role || 'owner',
        },
        business: {
          ...s.business,
          brandTheme: nextBrandTheme,
        },
        prefs: { ...s.prefs, authenticated: true },
      };
    });

  const signOut = () => {
    setOwnerToken(null);
    setActiveOwnerId(null);
    updatePrefs({ authenticated: false });
    void ownerApi.logout().catch(() => undefined);
  };

  const syncBackendOwnerSession = (payload: {
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
    payments?: PaymentRecord[];
    supportTickets?: SupportTicketRecord[];
  }) => {
    setActiveOwnerId(payload.owner.id || payload.owner.email);
    const {
      owner,
      applications = [],
      businesses = [],
      subscriptions = [],
      payments = [],
      supportTickets = [],
    } = payload;
    const cleanEmail = owner.email.trim().toLowerCase();
    const cleanPhone = owner.phone.trim();

    setAccountsList((prev) => {
      const existingIdx = prev.findIndex(
        (a) =>
          (cleanEmail && a.email.toLowerCase() === cleanEmail) ||
          (cleanPhone && a.phone && a.phone.toLowerCase() === cleanPhone.toLowerCase())
      );
      if (existingIdx >= 0) {
        return prev.map((a, idx) =>
          idx === existingIdx
            ? { ...a, name: owner.fullName, email: cleanEmail, phone: cleanPhone, role: 'owner', status: 'active' }
            : a
        );
      }
      const synced: LocalAccount = {
        id: owner.id || uid('usr'),
        name: owner.fullName,
        email: cleanEmail,
        phone: cleanPhone,
        password: '',
        role: 'owner',
        branchId: resolveTargetBranchId(stateRef.current),
        status: 'active',
        createdAt: owner.createdAt || new Date().toISOString(),
      };
      return [synced, ...prev];
    });

    const activeBiz = businesses[0];
    const latestApp = applications[0];
    const activeSub = subscriptions[0];

    setState((s) => {
      const bizName = activeBiz?.name || latestApp?.businessInfo.businessName || s.business.name;
      const bizLogo = activeBiz?.logo || latestApp?.businessInfo.logo || s.business.logo;
      const bizCat = activeBiz?.category || latestApp?.businessInfo.category || s.business.category;
      const bizCity = activeBiz?.city || latestApp?.businessInfo.city || s.business.city;
      const bizCountry = activeBiz?.country || latestApp?.businessInfo.country || s.business.country;
      const bizPhone = activeBiz?.phone || latestApp?.businessInfo.phone || cleanPhone || s.business.phone;
      const bizEmail = activeBiz?.email || latestApp?.businessInfo.email || cleanEmail || s.business.email;
      const bizAddr = activeBiz?.address || latestApp?.businessInfo.address || s.business.address;

      const op = latestApp?.operationalSetup;
      const appCur = activeBiz?.currency || op?.defaultCurrency;
      const nextCur: AppState['prefs']['displayCurrency'] =
        appCur === 'USD' || appCur === 'SOS' || appCur === 'SLS' ? appCur : s.prefs.displayCurrency;
      const secCur = op?.secondaryCurrency;
      const nextSecCur: AppState['business']['secondaryCurrency'] =
        secCur === 'USD' || secCur === 'SOS' || secCur === 'SLS' ? secCur : s.business.secondaryCurrency;
      const appLang = activeBiz?.language || op?.language;
      const nextLang: LanguageCode = appLang === 'so' || appLang === 'en' ? appLang : s.prefs.language;

      const sourceBranches =
        activeBiz?.branches && activeBiz.branches.length > 0
          ? activeBiz.branches
          : latestApp?.branches && latestApp.branches.length > 0
            ? latestApp.branches
            : [];

      const shouldReplaceBranches =
        sourceBranches.length > 0 && (s.branches.length <= 1 && (!s.branches[0]?.name || s.branches[0].name === 'Main Branch'));
      const mappedBranches: Branch[] = shouldReplaceBranches
        ? sourceBranches.map((b, i) => {
            const brId = b.id || `br-${i + 1}`;
            return {
              id: brId,
              name: b.name,
              location: [b.city, b.address].filter(Boolean).join(', ') || b.country || 'Main',
              phone: b.phone || bizPhone,
              manager: b.manager || owner.fullName,
              warehouseId: i === 0 ? s.warehouses[0]?.id || 'wh-1' : `wh-${brId}`,
              isMain: i === 0,
            };
          })
        : s.branches;
      const mappedWarehouses: Warehouse[] = shouldReplaceBranches
        ? mappedBranches.reduce<Warehouse[]>((acc, br, idx) => {
            const existing = acc.find((w) => w.id === br.warehouseId || w.branchId === br.id);
            if (existing) {
              return acc.map((w) => (w.id === existing.id && idx === 0 ? { ...w, branchId: br.id } : w));
            }
            return [
              ...acc,
              {
                id: br.warehouseId,
                name: `${br.name} Warehouse`,
                location: br.location || 'Main',
                manager: br.manager || owner.fullName,
                branchId: br.id,
                phone: br.phone || bizPhone,
                status: 'active',
              },
            ];
          }, [...s.warehouses])
        : s.warehouses;

      const nextPlan =
        activeSub?.planName ||
        latestApp?.subscriptionSelection?.planName ||
        s.subscription.plan;

      const mappedSubStatus: AppState['subscription']['status'] = activeSub
        ? activeSub.status === 'Suspended'
          ? 'suspended'
        : activeSub.status === 'Expired' || activeSub.status === 'Cancelled'
          ? 'expired'
          : activeSub.status === 'Trialing'
            ? 'trial'
            : activeSub.status === 'Pending' || activeSub.status === 'Pending Payment'
              ? 'pending'
              : 'active'
        : latestApp && latestApp.status !== 'Active'
          ? 'pending'
          : s.subscription.status;

      const mappedInvoices =
        payments.length > 0
          ? payments.map((p) => ({
              id: p.id,
              number: p.invoiceNumber,
              plan: p.planName,
              amount: p.amount,
              date: p.createdAt.slice(0, 10),
              method: p.provider,
              status: (
                p.status === 'Verified'
                  ? 'paid'
                  : p.status === 'Rejected' || p.status === 'Failed'
                    ? 'failed'
                    : p.status === 'Submitted' || p.status === 'Processing'
                      ? 'submitted'
                      : 'pending'
              ) as AppState['subscription']['invoices'][number]['status'],
            }))
          : s.subscription.invoices;

      const mappedTickets: SupportTicket[] =
        supportTickets.length > 0
          ? supportTickets.map((t) => ({
              id: t.id,
              subject: t.subject,
              category: t.category,
              message: t.replies[0]?.message || '',
              status: t.status === 'Resolved' || t.status === 'Closed' ? 'resolved' : 'open',
              date: t.createdAt.slice(0, 10),
              thread: t.replies.map((r) => ({
                id: r.id,
                sender: r.senderType === 'admin' ? 'support' : 'user',
                text: r.message,
                date: r.createdAt.slice(0, 16).replace('T', ' '),
              })),
            }))
          : [];

      const existingIds = new Set(mappedTickets.map((t) => t.id));
      const mergedTickets =
        mappedTickets.length > 0
          ? [...mappedTickets, ...s.tickets.filter((t) => !existingIds.has(t.id))]
          : s.tickets;

      const cachedTheme = lookupAccountBrandTheme({
        ownerId: owner.id,
        email: cleanEmail,
        phone: cleanPhone,
      });
      const switching = isSwitchingAccount(s.session, { email: cleanEmail, phone: cleanPhone });
      const nextBrandTheme = cachedTheme
        ? cachedTheme
        : switching
          ? DEFAULT_BRAND_THEME
          : resolveBrandTheme(s.business.brandTheme);

      return {
        ...s,
        session: {
          ...s.session,
          name: owner.fullName,
          email: cleanEmail,
          phone: cleanPhone,
          role: 'owner',
        },
        business: {
          ...s.business,
          name: bizName,
          logo: bizLogo,
          category: bizCat,
          city: bizCity,
          country: bizCountry,
          phone: bizPhone,
          email: bizEmail,
          address: bizAddr,
          currency: nextCur,
          secondaryCurrency: nextSecCur,
          taxName: op ? op.taxName : s.business.taxName,
          taxRate: op ? (op.taxEnabled ? op.taxRate : 0) : s.business.taxRate,
          taxInclusive: op ? op.taxInclusive : s.business.taxInclusive,
          allowNegativeStock: op?.allowNegativeStock ?? s.business.allowNegativeStock ?? false,
          receiptSize: op?.posReceiptSize || s.business.receiptSize,
          fyStart: op?.fiscalYearStart || s.business.fyStart,
          brandTheme: nextBrandTheme,
        },
        branches: mappedBranches,
        warehouses: mappedWarehouses,
        subscription: {
          plan: nextPlan,
          status: mappedSubStatus,
          renewalDate: activeSub?.endDate ? activeSub.endDate.slice(0, 10) : s.subscription.renewalDate,
          invoices: mappedInvoices,
        },
        tickets: mergedTickets,
        prefs: {
          ...s.prefs,
          authenticated: true,
          onboarded: Boolean(activeBiz || latestApp?.businessInfo.businessName || s.prefs.onboarded),
          displayCurrency: nextCur,
          language: nextLang,
          activeBranchId: mappedBranches[0]?.id || s.prefs.activeBranchId,
        },
      };
    });
  };
  latestSyncOwnerRef.current = syncBackendOwnerSession;

  const syncBackendStaffSession = (payload: {
    staff: PublicStaffDto;
    owner: PublicOwnerDto;
    applications?: BusinessApplication[];
    businesses?: BusinessRecord[];
    subscriptions?: SubscriptionRecord[];
  }) => {
    syncBackendOwnerSession({
      owner: payload.owner,
      applications: payload.applications,
      businesses: payload.businesses,
      subscriptions: payload.subscriptions,
    });
    const staffRole: UserRole =
      payload.staff.role === 'owner'
        ? 'owner'
        : payload.staff.role === 'admin' ||
          payload.staff.role === 'manager' ||
          payload.staff.role === 'cashier' ||
          payload.staff.role === 'accountant' ||
          payload.staff.role === 'inventory' ||
          payload.staff.role === 'sales'
        ? payload.staff.role
        : 'cashier';
    setState((s) => ({
      ...s,
      session: {
        ...s.session,
        name: payload.staff.name,
        email: payload.staff.email || s.session.email,
        phone: payload.staff.phone || s.session.phone,
        role: staffRole,
      },
      prefs: {
        ...s.prefs,
        authenticated: true,
        activeBranchId: payload.staff.branchId || s.prefs.activeBranchId,
      },
    }));
  };
  latestSyncStaffRef.current = syncBackendStaffSession;

  const registerLocalUser = (input: { name: string; email: string; phone?: string; password: string; role?: UserRole }) => {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = (input.phone || '').trim();
    if (!input.name.trim()) return { ok: false, error: 'Full name is required' };
    if (!cleanEmail && !cleanPhone) return { ok: false, error: 'Email or phone number is required' };
    if (input.password.length < 4) return { ok: false, error: 'Password must be at least 4 characters' };

    const exists = accountsList.find(
      (a) =>
        (cleanEmail && a.email.toLowerCase() === cleanEmail) ||
        (cleanPhone && a.phone && a.phone === cleanPhone)
    );
    if (exists) {
      return { ok: false, error: 'An account with this email or phone already exists' };
    }
    const created: LocalAccount = {
      id: uid('usr'),
      name: input.name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: input.password,
      role: input.role || 'owner',
      branchId: resolveTargetBranchId(stateRef.current),
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...accountsList];
    setAccountsList(next);
    saveLocalAccounts(next);
    setState((s) => ({
      ...s,
      session: {
        ...s.session,
        name: created.name,
        email: created.email,
        phone: created.phone,
        role: created.role,
      },
      business: {
        ...s.business,
        brandTheme: { ...DEFAULT_BRAND_THEME },
      },
      prefs: { ...s.prefs, authenticated: true },
    }));
    return { ok: true, user: created };
  };

  const createLocalUserAccount = (input: {
    name: string;
    email?: string;
    phone?: string;
    password: string;
    role: UserRole;
    branchId?: string;
    status?: 'active' | 'inactive';
  }) => {
    const cleanEmail = (input.email || '').trim().toLowerCase();
    const cleanPhone = (input.phone || '').trim();
    if (!input.name.trim()) return { ok: false, error: 'Full name is required' };
    if (!cleanEmail && !cleanPhone) return { ok: false, error: 'Email or phone number is required' };
    if (input.password.length < 4) return { ok: false, error: 'Password must be at least 4 characters' };

    const exists = accountsList.find(
      (a) =>
        (cleanEmail && a.email.toLowerCase() === cleanEmail) ||
        (cleanPhone && a.phone && a.phone.toLowerCase() === cleanPhone.toLowerCase())
    );
    if (exists) {
      return { ok: false, error: 'A user with this email or phone already exists' };
    }

    const created: LocalAccount = {
      id: uid('usr'),
      name: input.name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: input.password,
      role: input.role || 'cashier',
      branchId: resolveTargetBranchId(stateRef.current, input.branchId),
      status: input.status || 'active',
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...accountsList];
    setAccountsList(next);
    saveLocalAccounts(next);
    if (getOwnerToken()) {
      void staffApi
        .upsertMember({
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          password: created.password,
          role: created.role,
          branchId: created.branchId,
          status: created.status,
        })
        .catch(() => undefined);
    }
    return { ok: true, user: created };
  };

  const updateLocalUserAccount = (
    id: string,
    patch: {
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
      role?: UserRole;
      branchId?: string;
      status?: 'active' | 'inactive';
    }
  ) => {
    const existing = accountsList.find((a) => a.id === id);
    if (!existing) return { ok: false, error: 'User account not found' };

    const cleanEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : existing.email;
    const cleanPhone = patch.phone !== undefined ? patch.phone.trim() : existing.phone;
    const cleanName = patch.name !== undefined ? patch.name.trim() : existing.name;

    if (!cleanName) return { ok: false, error: 'Full name is required' };
    if (!cleanEmail && !cleanPhone) return { ok: false, error: 'Email or phone number is required' };
    if (patch.password !== undefined && patch.password !== '' && patch.password.length < 4) {
      return { ok: false, error: 'Password must be at least 4 characters' };
    }

    const conflict = accountsList.find(
      (a) =>
        a.id !== id &&
        ((cleanEmail && a.email.toLowerCase() === cleanEmail) ||
          (cleanPhone && a.phone && a.phone.toLowerCase() === cleanPhone.toLowerCase()))
    );
    if (conflict) {
      return { ok: false, error: 'Another user already has this email or phone' };
    }

    const updated: LocalAccount = {
      ...existing,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password: patch.password ? patch.password : existing.password,
      role: patch.role ?? existing.role,
      branchId: patch.branchId ?? existing.branchId,
      status: patch.status ?? existing.status ?? 'active',
    };
    const next = accountsList.map((a) => (a.id === id ? updated : a));
    setAccountsList(next);
    saveLocalAccounts(next);

    if (getOwnerToken()) {
      void staffApi
        .upsertMember({
          id: updated.id,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          password: patch.password || undefined,
          role: updated.role,
          branchId: updated.branchId,
          status: updated.status,
        })
        .catch(() => undefined);
    }

    // Keep current session synchronized if editing the currently logged-in user
    if (
      (state.session.email && existing.email && state.session.email.toLowerCase() === existing.email.toLowerCase()) ||
      (state.session.phone && existing.phone && state.session.phone === existing.phone)
    ) {
      setState((s) => ({
        ...s,
        session: {
          ...s.session,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          role: updated.role,
        },
      }));
    }

    return { ok: true, user: updated };
  };

  const deleteLocalUserAccount = (id: string) => {
    const next = accountsList.filter((a) => a.id !== id);
    setAccountsList(next);
    saveLocalAccounts(next);
    if (getOwnerToken()) {
      void staffApi.deleteMember(id).catch(() => undefined);
    }
  };

  const authenticateLocalUser = (identifier: string, password: string) => {
    const q = identifier.trim().toLowerCase();
    if (!q || !password) return { ok: false, error: 'Enter your email/phone and password' };
    const matched = accountsList.find(
      (a) => a.email.toLowerCase() === q || (a.phone && a.phone.toLowerCase() === q)
    );
    if (!matched) {
      return { ok: false, error: accountsList.length ? 'No matching account found' : 'No user accounts created yet — add a user in the Mobile App first' };
    }
    if (matched.status === 'inactive') {
      return { ok: false, error: 'This user account has been disabled by an administrator' };
    }
    if (matched.password !== password) {
      return { ok: false, error: 'Incorrect password' };
    }
    setState((s) => {
      const cachedTheme = lookupAccountBrandTheme({
        email: matched.email,
        phone: matched.phone,
      });
      const switching = isSwitchingAccount(s.session, { email: matched.email, phone: matched.phone });
      const nextBrandTheme = cachedTheme
        ? cachedTheme
        : switching
          ? DEFAULT_BRAND_THEME
          : resolveBrandTheme(s.business.brandTheme);
      return {
        ...s,
        session: {
          ...s.session,
          name: matched.name,
          email: matched.email,
          phone: matched.phone,
          role: matched.role,
        },
        business: {
          ...s.business,
          brandTheme: nextBrandTheme,
        },
        prefs: {
          ...s.prefs,
          authenticated: true,
          activeBranchId: matched.branchId || s.prefs.activeBranchId,
        },
      };
    });
    return { ok: true, user: matched };
  };

  const changeLocalPassword = (currentPassword: string, newPassword: string) => {
    if (newPassword.length < 4) return { ok: false, error: 'New password must be at least 4 characters' };
    const q = (state.session.email || state.session.phone || '').toLowerCase();
    const idx = accountsList.findIndex((a) => a.email.toLowerCase() === q || a.phone.toLowerCase() === q);
    if (idx === -1) {
      // Create password entry for current session if missing
      const created: LocalAccount = {
        id: uid('usr'),
        name: state.session.name || 'Owner',
        email: state.session.email || '',
        phone: state.session.phone || '',
        password: newPassword,
        role: state.session.role,
        createdAt: new Date().toISOString(),
      };
      setAccountsList([created, ...accountsList]);
      return { ok: true };
    }
    if (accountsList[idx].password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect' };
    }
    const next = accountsList.map((a, i) => (i === idx ? { ...a, password: newPassword } : a));
    setAccountsList(next);
    return { ok: true };
  };

  const resetLocalPassword = (identifier: string, newPassword: string) => {
    if (newPassword.length < 4) return { ok: false, error: 'Password must be at least 4 characters' };
    const q = identifier.trim().toLowerCase();
    const idx = accountsList.findIndex((a) => a.email.toLowerCase() === q || a.phone.toLowerCase() === q);
    if (idx === -1) return { ok: false, error: 'No account found with that email or phone' };
    const next = accountsList.map((a, i) => (i === idx ? { ...a, password: newPassword } : a));
    setAccountsList(next);
    return { ok: true };
  };

  const addToCart = (
    product: Product,
    qty = 1,
    opts?: { saleMode?: 'retail' | 'wholesale'; unit?: string; unitFactor?: number; price?: number }
  ) => {
    const mode = opts?.saleMode || 'retail';
    const unit = opts?.unit || product.unit;
    const unitFactor = opts?.unitFactor || 1;

    setState((s) => {
      const existing = s.cart.find(
        (c) => c.productId === product.id && (c.unit || product.unit) === unit && (c.saleMode || 'retail') === mode
      );
      const nextQty = (existing?.qty || 0) + qty;
      const allowNeg = Boolean(s.business.allowNegativeStock);
      if (!allowNeg && product.trackInventory !== false) {
        const otherBaseQty = s.cart
          .filter((c) => c.productId === product.id && !((c.unit || product.unit) === unit && (c.saleMode || 'retail') === mode))
          .reduce((sum, c) => sum + c.qty * (c.unitFactor || 1), 0);
        if (otherBaseQty + nextQty * unitFactor > product.stock + 0.0001) {
          return s;
        }
      }
      const nextBaseQty = nextQty * unitFactor;
      const resolvedBasePrice =
        mode === 'wholesale'
          ? resolveWholesaleBasePrice(product, nextBaseQty)
          : product.price;
      const unitPrice = opts?.price ?? +(resolvedBasePrice * unitFactor).toFixed(2);

      const nextCart = existing
        ? s.cart.map((c) =>
            c.productId === product.id && (c.unit || product.unit) === unit && (c.saleMode || 'retail') === mode
              ? { ...c, qty: nextQty, price: opts?.price ?? unitPrice }
              : c
          )
        : [
            ...s.cart,
            {
              productId: product.id,
              name: product.name,
              price: unitPrice,
              qty,
              discount: 0,
              emoji: product.emoji,
              unit,
              saleMode: mode,
              unitFactor,
            },
          ];
      return { ...s, cart: nextCart };
    });
  };

  const updateCartQty = (
    productId: string,
    delta: number,
    unit?: string,
    saleMode?: 'retail' | 'wholesale'
  ) => {
    setState((s) => {
      const prod = s.products.find((p) => p.id === productId);
      const allowNeg = Boolean(s.business.allowNegativeStock);
      return {
        ...s,
        cart: s.cart
          .map((c) => {
            const match =
              c.productId === productId &&
              (!unit || c.unit === unit) &&
              (!saleMode || (c.saleMode || 'retail') === saleMode);
            if (!match) return c;
            const nextQty = c.qty + delta;
            if (nextQty <= 0) return { ...c, qty: 0 };
            const factor = c.unitFactor || 1;
            if (delta > 0 && prod && !allowNeg && prod.trackInventory !== false) {
              const otherBase = s.cart
                .filter((x) => x !== c && x.productId === productId)
                .reduce((sum, x) => sum + x.qty * (x.unitFactor || 1), 0);
              if (otherBase + nextQty * factor > prod.stock + 0.0001) {
                return c;
              }
            }
            const nextPrice =
              prod && (c.saleMode || 'retail') === 'wholesale' && prod.allowQuantityPricing
                ? +(resolveWholesaleBasePrice(prod, nextQty * factor) * factor).toFixed(2)
                : c.price;
            return { ...c, qty: nextQty, price: nextPrice };
          })
          .filter((c) => c.qty > 0),
      };
    });
  };

  const removeFromCart = (productId: string, unit?: string, saleMode?: 'retail' | 'wholesale') =>
    setState((s) => ({
      ...s,
      cart: s.cart.filter(
        (c) =>
          !(
            c.productId === productId &&
            (!unit || c.unit === unit) &&
            (!saleMode || (c.saleMode || 'retail') === saleMode)
          )
      ),
    }));

  const setCartItemUnit = (
    productId: string,
    prevUnit: string | undefined,
    next: { unit: string; saleMode?: 'retail' | 'wholesale'; unitFactor?: number; price: number },
    prevSaleMode?: 'retail' | 'wholesale'
  ) => {
    setState((s) => ({
      ...s,
      cart: s.cart.map((c) => {
        const match =
          c.productId === productId &&
          (!prevUnit || c.unit === prevUnit) &&
          (!prevSaleMode || (c.saleMode || 'retail') === prevSaleMode);
        if (!match) return c;
        return {
          ...c,
          unit: next.unit,
          saleMode: next.saleMode ?? c.saleMode ?? 'retail',
          unitFactor: next.unitFactor ?? 1,
          price: next.price,
        };
      }),
    }));
  };

  const clearCart = () => setState((s) => ({ ...s, cart: [], cartCustomerId: '', cartDiscount: 0 }));
  const setCartCustomer = (cartCustomerId: string) => setState((s) => ({ ...s, cartCustomerId }));
  const setCartDiscount = (cartDiscount: number) => setState((s) => ({ ...s, cartDiscount }));

  const createSale = (input: CreateSaleInput): Sale => {
    const curState = stateRef.current;
    const subtotal = +(input.items.reduce((sum, it) => sum + (it.qty * it.price - it.discount), 0)).toFixed(2);
    const shipping = Math.max(0, Number(input.shipping) || 0);
    const total = +Math.max(0, subtotal - input.discount + input.tax + shipping).toFixed(2);
    const paid = +input.payments.reduce((sum, p) => sum + p.amount, 0).toFixed(2);
    const isCancelled = input.orderStatus === 'cancelled';
    const status: Sale['status'] = isCancelled
      ? 'cancelled'
      : paid >= total - 0.005
      ? 'paid'
      : paid > 0
      ? 'partial'
      : 'unpaid';

    const maxNum = curState.sales.reduce((max, sale) => {
      const m = parseInt(sale.number.replace(/\D/g, ''), 10);
      return Number.isFinite(m) && m > max ? m : max;
    }, 1000);
    const autoNumber = `${curState.business.invoicePrefix || 'INV'}-${maxNum + 1}`;
    const candidateNumber = input.number?.trim();
    const number =
      candidateNumber && !curState.sales.some((s) => s.number.toLowerCase() === candidateNumber.toLowerCase())
        ? candidateNumber
        : autoNumber;
    const customer = curState.customers.find((c) => c.id === input.customerId);
    const supplier = input.supplierId ? curState.suppliers.find((sp) => sp.id === input.supplierId) : undefined;
    const nowIso = input.date
      ? input.date.length === 10
        ? new Date(`${input.date}T${new Date().toISOString().slice(11)}`).toISOString()
        : input.date
      : new Date().toISOString();
    const actorName = input.employee || curState.session.name || 'Owner';
    const shouldAffectStock = input.orderStatus !== 'draft' && input.orderStatus !== 'cancelled';

    const resolvedBranchId = resolveTargetBranchId(curState, input.branchId);
    const branchWarehouse = resolveBranchWarehouse(curState, resolvedBranchId);

    const createdSale: Sale = {
      id: uid('sale'),
      number,
      customerId: input.customerId || 'walk-in',
      customerName: customer?.name || 'Walk-in customer',
      customerPhone: customer?.phone,
      supplierId: supplier?.id || input.supplierId || undefined,
      supplierName: supplier?.company || supplier?.name || input.supplierName || undefined,
      date: nowIso,
      branchId: resolvedBranchId,
      employee: actorName,
      createdBy: input.createdBy || curState.session.name || actorName,
      saleMode: input.saleMode,
      items: input.items,
      grossSubtotal: input.grossSubtotal,
      itemDiscountTotal: input.itemDiscountTotal,
      subtotal,
      discount: input.discount,
      tax: input.tax,
      shipping: shipping > 0 ? shipping : undefined,
      total,
      totalPurchaseCost: input.totalPurchaseCost,
      expectedProfit: input.expectedProfit,
      paid,
      payments: input.payments,
      status,
      orderStatus: input.orderStatus || 'completed',
      notes: input.notes || '',
    };

    setState((s) => {
      const allowNeg = Boolean(s.business.allowNegativeStock);
      const nextProducts = shouldAffectStock
        ? s.products.map((p) => {
            if (p.trackInventory === false) return p;
            const totalBaseQtyForProduct = input.items
              .filter((it) => it.productId === p.id)
              .reduce((sum, it) => sum + (it.baseQty ?? it.qty * (it.unitFactor || 1)), 0);
            if (totalBaseQtyForProduct <= 0) return p;
            const rawNext = +(p.stock - totalBaseQtyForProduct).toFixed(4);
            return { ...p, stock: allowNeg ? rawNext : Math.max(0, rawNext) };
          })
        : s.products;

      const newMovements: StockMovement[] = shouldAffectStock
        ? input.items.map((it) => {
            const baseQty = it.baseQty ?? it.qty * (it.unitFactor || 1);
            return {
              id: uid('sm'),
              productId: it.productId,
              productName: it.name,
              date: nowIso,
              type: 'sale',
              qty: -baseQty,
              warehouse: branchWarehouse?.name || s.warehouses[0]?.name || 'Main Warehouse',
              reference: it.unitShort && (it.unitFactor || 1) > 1 ? `${number} (${it.qty} ${it.unitShort})` : number,
              user: s.session.name,
              branchId: resolvedBranchId,
            };
          })
        : [];

      const newTxs: Transaction[] = isCancelled
        ? []
        : input.payments
            .filter((p) => p.amount > 0 && p.method !== 'credit')
            .map((p) => ({
              id: uid('tx'),
              date: nowIso,
              description: `Sale ${number} · ${createdSale.customerName}`,
              accountId: p.accountId,
              type: 'income',
              amount: p.amount,
              reference: number,
              category: 'Sales',
              branchId: resolvedBranchId,
            }));

      const nextAccounts = isCancelled
        ? s.accounts
        : s.accounts.map((acc) => {
            const added = input.payments
              .filter((p) => p.accountId === acc.id && p.method !== 'credit')
              .reduce((sum, p) => sum + p.amount, 0);
            return added ? { ...acc, openingBalance: acc.openingBalance + added } : acc;
          });

      const nextDebts = [...s.debts];
      if (!isCancelled && input.orderStatus !== 'draft' && total - paid > 0.01) {
        nextDebts.unshift({
          id: uid('debt'),
          type: 'receivable',
          partyId: createdSale.customerId,
          partyName: createdSale.customerName,
          reference: number,
          original: total,
          paid,
          dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
          branchId: resolvedBranchId,
          notes: input.notes || 'Auto-created from sale balance',
          payments: [],
        });
      }

      const newAct: ActivityItem = {
        id: uid('act'),
        actor: s.session.name,
        action: `Sale ${number} ${input.orderStatus === 'draft' ? 'saved as draft' : 'completed'}`,
        target: number,
        subtitle: `${createdSale.customerName} · ${formatMoney(total, s.prefs.displayCurrency)}`,
        type: 'sale',
        date: nowIso,
        branchId: resolvedBranchId,
      };

      const newNotif: NotificationItem = {
        id: uid('not'),
        type: 'sale',
        title: `Sale ${number} recorded`,
        body: `${createdSale.customerName} · ${formatMoney(total, s.prefs.displayCurrency)}`,
        date: nowIso,
        read: false,
        link: `/mobile/app/sales/detail/${createdSale.id}`,
        branchId: resolvedBranchId,
      };

      return {
        ...s,
        sales: [createdSale, ...s.sales],
        products: nextProducts,
        stockMovements: [...newMovements, ...s.stockMovements],
        transactions: [...newTxs, ...s.transactions],
        accounts: nextAccounts,
        debts: nextDebts,
        activity: [newAct, ...s.activity],
        notifications: [newNotif, ...s.notifications],
        cart: [],
        cartCustomerId: '',
        cartDiscount: 0,
        lastSaleId: createdSale.id,
      };
    });
    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'sale',
      payload: createdSale as unknown as Record<string, unknown>,
      createdAt: nowIso,
    });
    return createdSale;
  };

  const updateSale = (id: string, patch: Partial<Sale>) =>
    setState((s) => ({ ...s, sales: s.sales.map((sale) => (sale.id === id ? { ...sale, ...patch } : sale)) }));

  const cancelSale = (id: string) =>
    setState((s) => ({
      ...s,
      sales: s.sales.map((sale) => (sale.id === id ? { ...sale, status: 'cancelled' } : sale)),
    }));

  const recordSalePayment = (saleId: string, payment: SalePayment) => {
    setState((s) => {
      const nextSales = s.sales.map((sale) => {
        if (sale.id !== saleId) return sale;
        const paid = sale.paid + payment.amount;
        const status: Sale['status'] = paid >= sale.total - 0.005 ? 'paid' : 'partial';
        return { ...sale, paid, status, payments: [...sale.payments, payment] };
      });
      const sale = s.sales.find((x) => x.id === saleId);
      const nextDebts = s.debts.map((d) =>
        sale && d.reference === sale.number ? { ...d, paid: Math.min(d.original, d.paid + payment.amount) } : d
      );
      const nextAccounts = s.accounts.map((a) =>
        a.id === payment.accountId ? { ...a, openingBalance: a.openingBalance + payment.amount } : a
      );
      return {
        ...s,
        sales: nextSales,
        debts: nextDebts,
        accounts: nextAccounts,
        transactions: [
          {
            id: uid('tx'),
            date: payment.date,
            description: `Payment ${sale?.number || ''}`,
            accountId: payment.accountId,
            type: 'income',
            amount: payment.amount,
            reference: sale?.number || '',
            category: 'Receivables',
            branchId: sale?.branchId || resolveTargetBranchId(s),
          },
          ...s.transactions,
        ],
      };
    });
  };

  const createSaleReturn = (ret: Omit<SaleReturn, 'id' | 'date'>) => {
    const nowIso = new Date().toISOString();
    setState((s) => {
      const linkedSale = s.sales.find((x) => x.id === ret.saleId);
      const branchId = resolveTargetBranchId(s, ret.branchId || linkedSale?.branchId);
      return {
        ...s,
        saleReturns: [{ ...ret, branchId, id: uid('ret'), date: nowIso }, ...s.saleReturns],
        products: s.products.map((p) => (p.id === ret.productId ? { ...p, stock: p.stock + ret.qty } : p)),
      };
    });
  };

  const upsertProduct = (input: Omit<Product, 'id'> & { id?: string }): Product => {
    const cur = stateRef.current;
    const resolvedStoreId = resolveTargetBranchId(cur, input.storeId);
    const resolvedWh = resolveBranchWarehouse(cur, resolvedStoreId, input.warehouseId);
    const prod: Product = {
      ...input,
      id: input.id || uid('p'),
      storeId: resolvedStoreId,
      warehouseId: input.warehouseId || resolvedWh?.id || 'wh-1',
      createdBy: input.createdBy || cur.session.name || 'Owner',
      createdAt: input.createdAt || new Date().toISOString(),
    };
    setState((s) => {
      const exists = s.products.some((p) => p.id === prod.id);
      return {
        ...s,
        products: exists ? s.products.map((p) => (p.id === prod.id ? prod : p)) : [prod, ...s.products],
      };
    });
    return prod;
  };

  const saveProductTransaction = (input: {
    product: Omit<Product, 'id'> & { id?: string };
    openingStockBaseQty?: number;
    openingStockNote?: string;
    initialBatch?: { batchNo: string; expiry?: string; notes?: string };
  }): { ok: true; product: Product } | { ok: false; error: string } => {
    const cur = stateRef.current;
    const cleanSku = (input.product.sku || '').trim().toLowerCase();
    const cleanBarcode = (input.product.barcode || '').trim().toLowerCase();
    const editId = input.product.id;

    if (!input.product.name?.trim()) {
      return { ok: false, error: 'Product Name is required' };
    }
    if (!cleanSku) {
      return { ok: false, error: 'SKU is required' };
    }
    if (cur.products.some((p) => p.id !== editId && p.sku.trim().toLowerCase() === cleanSku)) {
      return { ok: false, error: `SKU "${input.product.sku}" already exists. Use a unique SKU.` };
    }
    if (
      cleanBarcode &&
      cur.products.some((p) => p.id !== editId && (p.barcode || '').trim().toLowerCase() === cleanBarcode)
    ) {
      return { ok: false, error: `Barcode "${input.product.barcode}" is already assigned to another product.` };
    }

    const nowIso = new Date().toISOString();
    const resolvedStoreId = resolveTargetBranchId(cur, input.product.storeId);
    const resolvedWh = resolveBranchWarehouse(cur, resolvedStoreId, input.product.warehouseId);
    const resolvedWhId = input.product.warehouseId || resolvedWh?.id || 'wh-1';
    const whName =
      cur.warehouses.find((w) => w.id === resolvedWhId)?.name || resolvedWh?.name || 'Main Warehouse';

    const isNew = !editId;
    const prod: Product = {
      ...input.product,
      id: editId || uid('p'),
      storeId: resolvedStoreId,
      warehouseId: resolvedWhId,
      createdBy: input.product.createdBy || cur.session.name || 'Owner',
      createdAt: input.product.createdAt || nowIso,
    };

    const openingQty = Number(input.openingStockBaseQty ?? prod.stock) || 0;
    const openingMovement: StockMovement | null =
      isNew && prod.trackInventory !== false && openingQty > 0
        ? {
            id: uid('sm'),
            productId: prod.id,
            productName: prod.name,
            date: nowIso,
            type: 'opening',
            qty: openingQty,
            warehouse: whName,
            reference: `OPEN-${prod.sku}${input.openingStockNote ? ` · ${input.openingStockNote}` : ''}`,
            user: cur.session.name || 'Owner',
            branchId: resolvedStoreId,
          }
        : null;

    const initialBatchRecord: Batch | null =
      prod.batch && input.initialBatch?.batchNo?.trim()
        ? {
            id: uid('bat'),
            batchNo: input.initialBatch.batchNo.trim(),
            productId: prod.id,
            productName: prod.name,
            qty: Math.max(0, openingQty || prod.stock),
            expiry: input.initialBatch.expiry || prod.expiryDate || '',
            supplier: cur.suppliers.find((sup) => sup.id === prod.supplierId)?.name || 'Direct / Opening Stock',
            branchId: resolvedStoreId,
          }
        : null;

    setState((s) => {
      const exists = s.products.some((p) => p.id === prod.id);
      const nextProducts = exists ? s.products.map((p) => (p.id === prod.id ? prod : p)) : [prod, ...s.products];
      const nextMovements = openingMovement ? [openingMovement, ...s.stockMovements] : s.stockMovements;
      const nextBatches = initialBatchRecord ? [initialBatchRecord, ...s.batches] : s.batches;
      const newAct: ActivityItem = {
        id: uid('act'),
        actor: s.session.name || 'Owner',
        action: isNew ? `Product ${prod.name} created` : `Product ${prod.name} updated`,
        target: prod.sku,
        subtitle: openingMovement
          ? `Opening stock +${openingQty} ${prod.unit} in ${whName}`
          : `${prod.sellingType || 'both'} catalog update`,
        type: 'purchase',
        date: nowIso,
        branchId: resolvedStoreId,
      };
      return {
        ...s,
        products: nextProducts,
        stockMovements: nextMovements,
        batches: nextBatches,
        activity: [newAct, ...s.activity].slice(0, 60),
      };
    });

    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'product',
      payload: {
        product: prod as unknown as Record<string, unknown>,
        openingMovement: openingMovement as unknown as Record<string, unknown> | null,
        initialBatch: initialBatchRecord as unknown as Record<string, unknown> | null,
      },
      createdAt: nowIso,
    });

    return { ok: true, product: prod };
  };

  const deleteProduct = (id: string) =>
    setState((s) => ({ ...s, products: s.products.filter((p) => p.id !== id) }));

  const adjustStock = (input: { productId: string; type: StockAdjustment['type']; qty: number; reason: string }) => {
    const nowIso = new Date().toISOString();
    setState((s) => {
      const prod = s.products.find((p) => p.id === input.productId);
      if (!prod) return s;
      const ref = `ADJ-${Math.floor(100 + Math.random() * 899)}`;
      const branchId = resolveTargetBranchId(s, prod.storeId);
      const whName =
        resolveBranchWarehouse(s, branchId, prod.warehouseId)?.name ||
        s.warehouses[0]?.name ||
        'Main Warehouse';
      const allowNeg = Boolean(s.business.allowNegativeStock);
      const rawNextStock = +(prod.stock + input.qty).toFixed(4);
      const nextStock = allowNeg ? rawNextStock : Math.max(0, rawNextStock);
      return {
        ...s,
        products: s.products.map((p) =>
          p.id === input.productId ? { ...p, stock: nextStock } : p
        ),
        stockAdjustments: [
          {
            id: uid('adj'),
            reference: ref,
            productId: prod.id,
            productName: prod.name,
            type: input.type,
            qty: input.qty,
            reason: input.reason,
            date: nowIso,
            user: s.session.name,
            branchId,
          },
          ...s.stockAdjustments,
        ],
        stockMovements: [
          {
            id: uid('sm'),
            productId: prod.id,
            productName: prod.name,
            date: nowIso,
            type: input.type === 'correction' ? 'count' : input.type,
            qty: input.qty,
            warehouse: whName,
            reference: ref,
            user: s.session.name,
            branchId,
          },
          ...s.stockMovements,
        ],
      };
    });
  };

  const transferStock = (input: { fromWarehouseId: string; toWarehouseId: string; productId: string; qty: number }) => {
    const nowIso = new Date().toISOString();
    setState((s) => {
      const prod = s.products.find((p) => p.id === input.productId);
      if (!prod) return s;
      const ref = `TR-${Math.floor(50 + Math.random() * 900)}`;
      return {
        ...s,
        stockTransfers: [
          {
            id: uid('tr'),
            reference: ref,
            fromWarehouseId: input.fromWarehouseId,
            toWarehouseId: input.toWarehouseId,
            productId: prod.id,
            productName: prod.name,
            qty: input.qty,
            date: nowIso,
            status: 'completed',
          },
          ...s.stockTransfers,
        ],
        stockMovements: [
          {
            id: uid('sm'),
            productId: prod.id,
            productName: prod.name,
            date: nowIso,
            type: 'transfer',
            qty: input.qty,
            warehouse: s.warehouses.find((w) => w.id === input.toWarehouseId)?.name || 'Warehouse',
            reference: ref,
            user: s.session.name,
          },
          ...s.stockMovements,
        ],
      };
    });
  };

  const upsertCategory = (cat: Omit<Category, 'id'> & { id?: string }) => {
    const item: Category = { ...cat, id: cat.id || uid('cat') };
    setState((s) => ({
      ...s,
      categories: s.categories.some((c) => c.id === item.id)
        ? s.categories.map((c) => (c.id === item.id ? item : c))
        : [...s.categories, item],
    }));
  };

  const deleteCategory = (id: string) =>
    setState((s) => ({ ...s, categories: s.categories.filter((c) => c.id !== id) }));

  const upsertBrand = (brand: Omit<Brand, 'id'> & { id?: string }): Brand => {
    const item: Brand = {
      id: brand.id || uid('brd'),
      name: brand.name.trim(),
      country: brand.country.trim() || 'Somaliland',
      status: brand.status || 'active',
      notes: brand.notes,
    };
    setState((s) => ({
      ...s,
      brands: s.brands.some((b) => b.id === item.id)
        ? s.brands.map((b) => (b.id === item.id ? item : b))
        : [item, ...s.brands],
    }));
    return item;
  };

  const deleteBrand = (id: string) =>
    setState((s) => ({ ...s, brands: s.brands.filter((b) => b.id !== id) }));

  const upsertUnit = (unit: Omit<Unit, 'id'> & { id?: string }) => {
    const item: Unit = {
      ...unit,
      id: unit.id || uid('u'),
      unitCategory: unit.unitCategory || 'Count',
      status: unit.status || 'active',
    };
    setState((s) => ({
      ...s,
      units: s.units.some((u) => u.id === item.id) ? s.units.map((u) => (u.id === item.id ? item : u)) : [...s.units, item],
    }));
  };

  const upsertWholesalePackUnit = (
    pack: Omit<WholesalePackUnit, 'id'> & { id?: string }
  ): WholesalePackUnit => {
    const item: WholesalePackUnit = {
      id: pack.id || uid('wp'),
      name: pack.name.trim(),
      short: pack.short.trim().toLowerCase(),
      unitCategory: pack.unitCategory.trim() || 'Wholesale Packaging',
      baseUnitShort: pack.baseUnitShort.trim() || 'pc',
      factor: Math.max(1, Number(pack.factor) || 1),
      status: pack.status || 'active',
    };
    setState((s) => ({
      ...s,
      wholesalePackUnits: s.wholesalePackUnits.some((p) => p.id === item.id)
        ? s.wholesalePackUnits.map((p) => (p.id === item.id ? item : p))
        : [...s.wholesalePackUnits, item],
    }));
    return item;
  };

  const deleteWholesalePackUnit = (id: string) =>
    setState((s) => ({
      ...s,
      wholesalePackUnits: s.wholesalePackUnits.filter((p) => p.id !== id),
    }));

  const upsertWarehouse = (wh: Omit<Warehouse, 'id'> & { id?: string }) => {
    const resolvedBranchId = resolveTargetBranchId(stateRef.current, wh.branchId);
    const item: Warehouse = { ...wh, branchId: resolvedBranchId, id: wh.id || uid('wh') };
    setState((s) => ({
      ...s,
      warehouses: s.warehouses.some((w) => w.id === item.id)
        ? s.warehouses.map((w) => (w.id === item.id ? item : w))
        : [...s.warehouses, item],
    }));
  };

  const upsertBranch = (br: Omit<Branch, 'id'> & { id?: string }) => {
    const branchId = br.id || uid('br');
    setState((s) => {
      const exists = s.branches.some((b) => b.id === branchId);
      const hasDedicatedWarehouse = s.warehouses.some((w) => w.branchId === branchId);
      const warehouseAlreadyOwnedByOther =
        Boolean(br.warehouseId) &&
        s.branches.some((b) => b.id !== branchId && b.warehouseId === br.warehouseId);
      let nextWarehouseId = br.warehouseId;
      let nextWarehouses = s.warehouses;

      if (!exists && (!nextWarehouseId || (!hasDedicatedWarehouse && warehouseAlreadyOwnedByOther))) {
        nextWarehouseId = `wh-${branchId}`;
        nextWarehouses = [
          ...s.warehouses,
          {
            id: nextWarehouseId,
            name: `${br.name} Warehouse`,
            location: br.location || 'Main',
            manager: br.manager || s.session.name || 'Manager',
            branchId,
            phone: br.phone || s.business.phone || '',
            status: 'active',
          },
        ];
      }

      const item: Branch = { ...br, id: branchId, warehouseId: nextWarehouseId || s.warehouses[0]?.id || 'wh-1' };
      return {
        ...s,
        branches: exists ? s.branches.map((b) => (b.id === item.id ? item : b)) : [...s.branches, item],
        warehouses: nextWarehouses,
      };
    });
  };

  const deleteBranch = (id: string) =>
    setState((s) => ({ ...s, branches: s.branches.filter((b) => b.id !== id || b.isMain) }));

  const upsertCustomer = (c: Omit<Customer, 'id'> & { id?: string }): Customer => {
    const item: Customer = { ...c, id: c.id || uid('cust') };
    setState((s) => ({
      ...s,
      customers: s.customers.some((x) => x.id === item.id)
        ? s.customers.map((x) => (x.id === item.id ? item : x))
        : [item, ...s.customers],
    }));
    return item;
  };

  const deleteCustomer = (id: string) =>
    setState((s) => ({ ...s, customers: s.customers.filter((c) => c.id !== id) }));

  const upsertCustomerGroup = (g: Omit<CustomerGroup, 'id'> & { id?: string }) => {
    const item: CustomerGroup = { ...g, id: g.id || uid('cg') };
    setState((s) => ({
      ...s,
      customerGroups: s.customerGroups.some((x) => x.id === item.id)
        ? s.customerGroups.map((x) => (x.id === item.id ? item : x))
        : [...s.customerGroups, item],
    }));
  };

  const upsertSupplier = (sup: Omit<Supplier, 'id'> & { id?: string }): Supplier => {
    const item: Supplier = { ...sup, id: sup.id || uid('sup') };
    setState((s) => ({
      ...s,
      suppliers: s.suppliers.some((x) => x.id === item.id)
        ? s.suppliers.map((x) => (x.id === item.id ? item : x))
        : [item, ...s.suppliers],
    }));
    return item;
  };

  const deleteSupplier = (id: string) =>
    setState((s) => ({ ...s, suppliers: s.suppliers.filter((sup) => sup.id !== id) }));

  const createPurchase = (p: Omit<Purchase, 'id' | 'number'> & { number?: string }): Purchase => {
    const curState = stateRef.current;
    const maxPo = curState.purchases.reduce((max, po) => {
      const m = parseInt(po.number.replace(/\D/g, ''), 10);
      return Number.isFinite(m) && m > max ? m : max;
    }, 1000);
    const autoNumber = `PO-${maxPo + 1}`;
    const customNum = p.number?.trim();
    const number =
      customNum && !curState.purchases.some((po) => po.number.toLowerCase() === customNum.toLowerCase())
        ? customNum
        : autoNumber;
    const resolvedBranchId = resolveTargetBranchId(curState, p.branchId);
    const branchWarehouse = resolveBranchWarehouse(curState, resolvedBranchId, p.warehouseId);
    const resolvedWarehouseId = p.warehouseId || branchWarehouse?.id || curState.warehouses[0]?.id || 'wh-1';
    const whName = curState.warehouses.find((w) => w.id === resolvedWarehouseId)?.name || 'Main Warehouse';

    const poStatus = p.poStatus || (p.status === 'draft' ? 'draft' : p.status === 'received' ? 'fully_received' : 'ordered');
    const receivingStatus: StockReceivingStatus =
      p.receivingStatus ||
      (p.status === 'received' && poStatus !== 'draft' ? 'stock_posted' : 'pending_delivery');
    const inspectionStatus: InspectionStatus = p.inspectionStatus || (receivingStatus === 'stock_posted' ? 'passed' : 'pending');
    const shouldPostStockNow =
      poStatus !== 'draft' &&
      poStatus !== 'cancelled' &&
      receivingStatus === 'stock_posted' &&
      inspectionStatus !== 'failed';

    const cleanTotal = Math.max(0, round2(p.total));
    const cleanPaid = p.paymentMethod === 'credit' ? 0 : Math.min(cleanTotal, Math.max(0, round2(p.paid)));
    const paymentStatus = computePurchasePaymentStatus(cleanPaid, cleanTotal);
    const derivedStatus = deriveLegacyPurchaseStatus({
      poStatus,
      receivingStatus,
      paymentStatus,
    });

    const normalizedItems = p.items.map((it) => {
      const orderedQty = Math.max(0, it.orderedQty ?? it.qty);
      const factor = Math.max(0.0001, it.conversionFactor ?? it.unitFactor ?? 1);
      const rawRec = shouldPostStockNow
        ? Math.min(orderedQty, Math.max(0, it.receivedQty ?? orderedQty))
        : Math.min(orderedQty, Math.max(0, it.receivedQty ?? 0));
      const bonusQty = Math.max(0, it.bonusQty ?? 0);
      const damagedQty = Math.min(rawRec, Math.max(0, it.damagedQty ?? 0));
      const remainingQty = Math.max(0, round4(orderedQty - rawRec));
      const baseQty = round4(orderedQty * factor);
      const receivedBaseQty = round4(rawRec * factor);
      return {
        ...it,
        qty: orderedQty,
        orderedQty,
        receivedQty: rawRec,
        remainingQty,
        bonusQty,
        damagedQty,
        shortageQty: it.shortageQty ?? remainingQty,
        purchaseUnit: it.purchaseUnit || it.unitShort || 'pc',
        unitShort: it.unitShort || it.purchaseUnit || 'pc',
        baseUnit: it.baseUnit || 'pc',
        conversionFactor: factor,
        unitFactor: factor,
        baseQty,
        receivedBaseQty,
      };
    });

    const orderedBaseUnits = round2(normalizedItems.reduce((sum, it) => sum + (it.baseQty || 0), 0));
    const receivedBaseUnits = round2(normalizedItems.reduce((sum, it) => sum + (it.receivedBaseQty || 0), 0));
    const remainingBaseUnits = Math.max(0, round2(orderedBaseUnits - receivedBaseUnits));

    const paidAccId =
      p.paymentAccountId ||
      (p.paymentMethod === 'zaad'
        ? 'acc-zaad'
        : p.paymentMethod === 'edahab'
        ? 'acc-edahab'
        : p.paymentMethod === 'bank' || p.paymentMethod === 'card'
        ? 'acc-bank'
        : 'acc-cash');

    const initialPayments: PurchasePaymentEntry[] =
      Array.isArray(p.payments) && p.payments.length > 0
        ? p.payments
        : cleanPaid > 0 && p.paymentMethod !== 'credit'
        ? [
            {
              id: uid('popay'),
              date: p.paymentDate || p.date || new Date().toISOString().slice(0, 10),
              amount: cleanPaid,
              method: p.paymentMethod || 'cash',
              accountId: paidAccId,
              reference: p.transactionReference || number,
              note: 'Initial purchase payment',
              recordedBy: p.createdBy || p.purchaser || curState.session.name,
            },
          ]
        : [];

    const created: Purchase = {
      ...p,
      id: uid('po'),
      number,
      branchId: resolvedBranchId,
      warehouseId: resolvedWarehouseId,
      createdBy: p.createdBy || curState.session.name || 'Owner',
      receivedBy: p.receivedBy || '',
      purchaser: p.createdBy || p.purchaser || curState.session.name || 'Owner',
      items: normalizedItems,
      total: cleanTotal,
      paid: cleanPaid,
      paymentAccountId: paidAccId,
      payments: initialPayments,
      orderedBaseUnits,
      receivedBaseUnits,
      remainingBaseUnits,
      poStatus,
      receivingStatus,
      paymentStatus,
      inspectionStatus,
      stockPosted: shouldPostStockNow,
      accountingPosted: poStatus !== 'draft' && poStatus !== 'cancelled',
      status: derivedStatus,
    };

    const nextGrnId = uid('grn');
    const grnNumber = `GRN-${1001 + (curState.goodsReceivedNotes?.length || 0)}`;
    const grnItems: GoodsReceivedItem[] = shouldPostStockNow
      ? normalizedItems
          .filter((it) => (it.receivedQty || 0) > 0 || (it.bonusQty || 0) > 0)
          .map((it) => {
            const factor = it.conversionFactor ?? it.unitFactor ?? 1;
            const rec = it.receivedQty || 0;
            const bonus = it.bonusQty || 0;
            const dmg = it.damagedQty || 0;
            const sellableBase = round4((Math.max(0, rec - dmg) + bonus) * factor);
            return {
              productId: it.productId,
              productName: it.name,
              sku: it.sku,
              purchaseUnit: it.purchaseUnit || it.unitShort || 'pc',
              baseUnit: it.baseUnit || 'pc',
              conversionFactor: factor,
              orderedQty: it.orderedQty ?? it.qty,
              receivedQty: rec,
              bonusQty: bonus,
              damagedQty: dmg,
              shortageQty: it.shortageQty ?? 0,
              remainingQty: it.remainingQty ?? 0,
              postedBaseQty: sellableBase,
              finalCostPerBaseUnit: it.finalCostPerBaseUnit,
              batchNumber: it.batchNumber || p.batchNumber,
              manufacturingDate: it.manufacturingDate || p.manufacturingDate,
              expiryDate: it.expiryDate || p.expiryDate,
            };
          })
      : [];

    setState((s) => {
      const isPostedToBooks = poStatus !== 'draft' && poStatus !== 'cancelled';
      const nextDebts = [...s.debts];
      if (isPostedToBooks && cleanTotal - cleanPaid > 0.01) {
        nextDebts.unshift({
          id: uid('debt'),
          type: 'payable',
          partyId: created.supplierId,
          partyName: created.supplierName,
          reference: number,
          original: cleanTotal,
          paid: cleanPaid,
          dueDate: p.dueDate || p.expectedDeliveryDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
          branchId: resolvedBranchId,
          notes: p.notes || 'Supplier purchase balance',
          payments: initialPayments.map((ip) => ({
            id: ip.id,
            date: ip.date,
            amount: ip.amount,
            method: ip.method,
            accountId: ip.accountId,
            note: ip.note,
          })),
        });
      }

      // Inventory increases ONLY when receivingStatus === 'stock_posted' and inspection passed
      const nextProducts = shouldPostStockNow
        ? s.products.map((prod) => {
            const addedQty = grnItems
              .filter((i) => i.productId === prod.id)
              .reduce((sum, i) => sum + i.postedBaseQty, 0);
            return addedQty > 0 ? { ...prod, stock: +(prod.stock + addedQty).toFixed(4) } : prod;
          })
        : s.products;

      const newMovements: StockMovement[] = shouldPostStockNow
        ? grnItems
            .filter((i) => i.postedBaseQty > 0)
            .map((it) => ({
              id: uid('sm'),
              productId: it.productId,
              productName: it.productName,
              date: p.receivedDate || p.date || new Date().toISOString(),
              type: 'purchase',
              qty: it.postedBaseQty,
              warehouse: whName,
              reference:
                it.conversionFactor > 1
                  ? `${number} / ${grnNumber} (${it.receivedQty}+${it.bonusQty} ${it.purchaseUnit})`
                  : `${number} / ${grnNumber}`,
              user: p.receivedBy || p.createdBy || s.session.name,
              branchId: resolvedBranchId,
            }))
        : [];

      const newBatches: Batch[] = shouldPostStockNow
        ? grnItems
            .filter((i) => i.postedBaseQty > 0 && Boolean(i.batchNumber))
            .map((it) => ({
              id: uid('bat'),
              batchNo: it.batchNumber!,
              productId: it.productId,
              productName: it.productName,
              qty: it.postedBaseQty,
              expiry: it.expiryDate || '',
              supplier: created.supplierName,
              branchId: resolvedBranchId,
            }))
        : [];

      const nextGrns: GoodsReceivedNote[] =
        shouldPostStockNow && grnItems.length > 0
          ? [
              {
                id: nextGrnId,
                grnNumber,
                purchaseId: created.id,
                poNumber: number,
                supplierId: created.supplierId,
                supplierName: created.supplierName,
                warehouseId: resolvedWarehouseId,
                warehouseName: whName,
                branchId: resolvedBranchId,
                receivedDate: p.receivedDate || p.date || new Date().toISOString().slice(0, 10),
                receivedBy: p.receivedBy || p.createdBy || s.session.name || 'Warehouse',
                receivingStatus,
                inspectionStatus,
                stockPosted: true,
                notes: p.receivingNotes,
                items: grnItems,
                createdAt: new Date().toISOString(),
              },
              ...(s.goodsReceivedNotes || []),
            ]
          : s.goodsReceivedNotes || [];

      const nextAccounts =
        cleanPaid > 0 && p.paymentMethod !== 'credit'
          ? s.accounts.map((a) => (a.id === paidAccId ? { ...a, openingBalance: +(a.openingBalance - cleanPaid).toFixed(2) } : a))
          : s.accounts;

      const newTxs: Transaction[] =
        cleanPaid > 0 && p.paymentMethod !== 'credit'
          ? [
              {
                id: uid('tx'),
                date: p.paymentDate || p.date || new Date().toISOString(),
                description: `Purchase ${number} · ${created.supplierName}`,
                accountId: paidAccId,
                type: 'expense',
                amount: cleanPaid,
                reference: number,
                category: 'Purchases',
                branchId: resolvedBranchId,
              },
              ...s.transactions,
            ]
          : s.transactions;

      const ledgerAdds: SupplierLedgerEntry[] = [];
      if (isPostedToBooks && cleanTotal > 0) {
        ledgerAdds.push({
          id: uid('sl'),
          supplierId: created.supplierId,
          supplierName: created.supplierName,
          date: p.date || new Date().toISOString().slice(0, 10),
          type: 'purchase_bill',
          reference: number,
          purchaseId: created.id,
          description: `Purchase bill ${number}${created.reference ? ` (Inv ${created.reference})` : ''}`,
          debit: 0,
          credit: cleanTotal,
          branchId: resolvedBranchId,
        });
      }
      if (isPostedToBooks && cleanPaid > 0 && p.paymentMethod !== 'credit') {
        ledgerAdds.push({
          id: uid('sl'),
          supplierId: created.supplierId,
          supplierName: created.supplierName,
          date: p.paymentDate || p.date || new Date().toISOString().slice(0, 10),
          type: 'payment',
          reference: p.transactionReference || number,
          purchaseId: created.id,
          description: `Supplier payment on ${number} via ${(p.paymentMethod || 'cash').toUpperCase()}`,
          debit: cleanPaid,
          credit: 0,
          branchId: resolvedBranchId,
        });
      }

      // Balanced Accounting Journal Entries (Inventory + Tax -> AP; and Payment AP -> Cash/Bank), no expense double-counting
      const journalAdds: JournalEntry[] = [];
      if (isPostedToBooks && cleanTotal > 0) {
        const taxAmt = Math.max(0, round2(p.tax || 0));
        const inventoryCost = Math.max(0, round2(cleanTotal - taxAmt));
        const billLines = [
          { account: '1300 · Inventory Asset', debit: inventoryCost, credit: 0 },
          ...(taxAmt > 0 ? [{ account: '1400 · Input VAT / Purchase Tax', debit: taxAmt, credit: 0 }] : []),
          { account: `2000 · Accounts Payable (${created.supplierName})`, debit: 0, credit: cleanTotal },
        ];
        journalAdds.push({
          id: uid('je'),
          date: p.date || new Date().toISOString().slice(0, 10),
          reference: number,
          memo: `Purchase ${number} · ${created.supplierName} (incl. landed costs, no duplicate expense)`,
          lines: billLines,
          posted: true,
          branchId: resolvedBranchId,
        });

        if (cleanPaid > 0 && p.paymentMethod !== 'credit') {
          const accName = s.accounts.find((a) => a.id === paidAccId)?.name || (p.paymentMethod || 'Cash').toUpperCase();
          journalAdds.push({
            id: uid('je'),
            date: p.paymentDate || p.date || new Date().toISOString().slice(0, 10),
            reference: `${number}-PAY1`,
            memo: `Supplier payment ${number} · ${created.supplierName}`,
            lines: [
              { account: `2000 · Accounts Payable (${created.supplierName})`, debit: cleanPaid, credit: 0 },
              { account: `1010 · ${accName}`, debit: 0, credit: cleanPaid },
            ],
            posted: true,
            branchId: resolvedBranchId,
          });
        }
      }

      return {
        ...s,
        purchases: [created, ...s.purchases],
        goodsReceivedNotes: nextGrns,
        supplierLedger: [...ledgerAdds, ...(s.supplierLedger || [])],
        debts: nextDebts,
        products: nextProducts,
        stockMovements: [...newMovements, ...s.stockMovements],
        batches: [...newBatches, ...s.batches],
        accounts: nextAccounts,
        transactions: newTxs,
        journalEntries: [...journalAdds, ...s.journalEntries],
      };
    });

    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'purchase',
      payload: created as unknown as Record<string, unknown>,
      createdAt: new Date().toISOString(),
    });
    return created;
  };

  const receivePurchase = (
    id: string,
    options?: {
      receivedDate?: string;
      receivedBy?: string;
      inspectionStatus?: InspectionStatus;
      receivingStatus?: StockReceivingStatus;
      postStockToInventory?: boolean;
      notes?: string;
      batchNumber?: string;
      manufacturingDate?: string;
      expiryDate?: string;
      items?: Array<{
        productId: string;
        receivedQty: number;
        bonusQty?: number;
        damagedQty?: number;
        shortageQty?: number;
        batchNumber?: string;
        manufacturingDate?: string;
        expiryDate?: string;
      }>;
    }
  ): GoodsReceivedNote | null => {
    const curState = stateRef.current;
    const po = curState.purchases.find((p) => p.id === id);
    if (!po || po.poStatus === 'cancelled') return null;

    const whName =
      curState.warehouses.find((w) => w.id === po.warehouseId)?.name ||
      curState.warehouses[0]?.name ||
      'Main Warehouse';
    const branchId = resolveTargetBranchId(curState, po.branchId);
    const receivedDate = options?.receivedDate || new Date().toISOString().slice(0, 10);
    const receivedBy = options?.receivedBy || curState.session.name || 'Warehouse Receiver';
    const inspectionStatus: InspectionStatus = options?.inspectionStatus || 'passed';
    const canPostStock = options?.postStockToInventory !== false && inspectionStatus !== 'failed';

    const grnNumber = `GRN-${1001 + (curState.goodsReceivedNotes?.length || 0)}`;
    const grnItems: GoodsReceivedItem[] = [];

    const updatedPoItems = po.items.map((it) => {
      const factor = Math.max(0.0001, it.conversionFactor ?? it.unitFactor ?? 1);
      const orderedQty = Math.max(0, it.orderedQty ?? it.qty);
      const prevRec = Math.max(0, it.receivedQty ?? (po.stockPosted ? orderedQty : 0));
      const remBefore = Math.max(0, round4(orderedQty - prevRec));

      const override = options?.items?.find((x) => x.productId === it.productId);
      const incomingRec = override ? Math.min(remBefore, Math.max(0, override.receivedQty)) : remBefore;
      const incomingBonus = override ? Math.max(0, override.bonusQty ?? 0) : it.bonusQty ?? 0;
      const incomingDmg = override ? Math.min(incomingRec, Math.max(0, override.damagedQty ?? 0)) : 0;
      const nextRec = round4(prevRec + incomingRec);
      const nextRem = Math.max(0, round4(orderedQty - nextRec));
      const shortageQty = override?.shortageQty ?? nextRem;
      const sellableBaseQty = canPostStock ? round4((Math.max(0, incomingRec - incomingDmg) + incomingBonus) * factor) : 0;

      if (incomingRec > 0 || incomingBonus > 0 || incomingDmg > 0) {
        grnItems.push({
          productId: it.productId,
          productName: it.name,
          sku: it.sku,
          purchaseUnit: it.purchaseUnit || it.unitShort || 'pc',
          baseUnit: it.baseUnit || 'pc',
          conversionFactor: factor,
          orderedQty,
          receivedQty: incomingRec,
          bonusQty: incomingBonus,
          damagedQty: incomingDmg,
          shortageQty,
          remainingQty: nextRem,
          postedBaseQty: sellableBaseQty,
          finalCostPerBaseUnit: it.finalCostPerBaseUnit,
          batchNumber: override?.batchNumber || options?.batchNumber || it.batchNumber,
          manufacturingDate: override?.manufacturingDate || options?.manufacturingDate || it.manufacturingDate,
          expiryDate: override?.expiryDate || options?.expiryDate || it.expiryDate,
        });
      }

      return {
        ...it,
        orderedQty,
        receivedQty: nextRec,
        remainingQty: nextRem,
        bonusQty: round4((it.bonusQty || 0) + (override ? incomingBonus : 0)),
        damagedQty: round4((it.damagedQty || 0) + incomingDmg),
        shortageQty,
        receivedBaseQty: round4(nextRec * factor),
        batchNumber: override?.batchNumber || it.batchNumber,
        manufacturingDate: override?.manufacturingDate || it.manufacturingDate,
        expiryDate: override?.expiryDate || it.expiryDate,
      };
    });

    if (grnItems.length === 0) return null;

    const allFullyReceived = updatedPoItems.every((it) => (it.remainingQty ?? 0) <= 0.0001);
    const anyReceived = updatedPoItems.some((it) => (it.receivedQty ?? 0) > 0);
    const nextReceivingStatus: StockReceivingStatus =
      options?.receivingStatus ||
      (canPostStock
        ? allFullyReceived
          ? 'stock_posted'
          : 'partially_received'
        : inspectionStatus === 'passed' || inspectionStatus === 'partial_damage'
        ? 'inspected'
        : allFullyReceived
        ? 'received'
        : 'partially_received');
    const nextPoStatus = allFullyReceived
      ? 'fully_received'
      : anyReceived
      ? 'partially_received'
      : po.poStatus || 'ordered';
    const nextPaymentStatus = computePurchasePaymentStatus(po.paid, po.total);
    const nextLegacyStatus = deriveLegacyPurchaseStatus({
      poStatus: nextPoStatus,
      receivingStatus: nextReceivingStatus,
      paymentStatus: nextPaymentStatus,
    });

    const orderedBaseUnits = round2(updatedPoItems.reduce((s, it) => s + (it.baseQty ?? it.qty * (it.unitFactor || 1)), 0));
    const receivedBaseUnits = round2(updatedPoItems.reduce((s, it) => s + (it.receivedBaseQty ?? 0), 0));
    const remainingBaseUnits = Math.max(0, round2(orderedBaseUnits - receivedBaseUnits));

    const grn: GoodsReceivedNote = {
      id: uid('grn'),
      grnNumber,
      purchaseId: po.id,
      poNumber: po.number,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      warehouseId: po.warehouseId,
      warehouseName: whName,
      branchId,
      receivedDate,
      receivedBy,
      receivingStatus: nextReceivingStatus,
      inspectionStatus,
      stockPosted: canPostStock,
      notes: options?.notes,
      items: grnItems,
      createdAt: new Date().toISOString(),
    };

    setState((s) => {
      const target = s.purchases.find((p) => p.id === id);
      if (!target) return s;

      const newMovements: StockMovement[] = canPostStock
        ? grnItems
            .filter((it) => it.postedBaseQty > 0)
            .map((it) => ({
              id: uid('sm'),
              productId: it.productId,
              productName: it.productName,
              date: new Date().toISOString(),
              type: 'purchase',
              qty: it.postedBaseQty,
              warehouse: whName,
              reference:
                it.conversionFactor > 1
                  ? `${po.number} / ${grnNumber} (${it.receivedQty}+${it.bonusQty} ${it.purchaseUnit})`
                  : `${po.number} / ${grnNumber}`,
              user: receivedBy,
              branchId,
            }))
        : [];

      const newBatches: Batch[] = canPostStock
        ? grnItems
            .filter((it) => it.postedBaseQty > 0 && Boolean(it.batchNumber))
            .map((it) => ({
              id: uid('bat'),
              batchNo: it.batchNumber!,
              productId: it.productId,
              productName: it.productName,
              qty: it.postedBaseQty,
              expiry: it.expiryDate || '',
              supplier: po.supplierName,
              branchId,
            }))
        : [];

      const nextProducts = canPostStock
        ? s.products.map((prod) => {
            const addedQty = grnItems
              .filter((i) => i.productId === prod.id)
              .reduce((sum, i) => sum + i.postedBaseQty, 0);
            return addedQty > 0 ? { ...prod, stock: +(prod.stock + addedQty).toFixed(4) } : prod;
          })
        : s.products;

      return {
        ...s,
        purchases: s.purchases.map((p) =>
          p.id === id
            ? {
                ...p,
                items: updatedPoItems,
                receivedDate,
                receivedBy,
                inspectionStatus,
                receivingStatus: nextReceivingStatus,
                poStatus: nextPoStatus,
                paymentStatus: nextPaymentStatus,
                status: nextLegacyStatus,
                orderedBaseUnits,
                receivedBaseUnits,
                remainingBaseUnits,
                stockPosted: Boolean(p.stockPosted) || canPostStock,
              }
            : p
        ),
        goodsReceivedNotes: [grn, ...(s.goodsReceivedNotes || [])],
        products: nextProducts,
        stockMovements: [...newMovements, ...s.stockMovements],
        batches: [...newBatches, ...s.batches],
      };
    });

    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'purchase_receive',
      payload: {
        purchaseId: po.id,
        grn: grn as unknown as Record<string, unknown>,
        postStockToInventory: canPostStock,
      },
      createdAt: new Date().toISOString(),
    });
    return grn;
  };

  const recordPurchasePayment = (
    purchaseId: string,
    payment: {
      id?: string;
      amount: number;
      method: PaymentMethod;
      accountId: string;
      date: string;
      reference?: string;
      note?: string;
      recordedBy?: string;
    }
  ) => {
    const paymentId = payment.id || uid('popay');
    const curPo = stateRef.current.purchases.find((x) => x.id === purchaseId);
    if (!curPo || payment.amount <= 0) return;

    const paymentEntry: PurchasePaymentEntry = {
      id: paymentId,
      date: payment.date || new Date().toISOString().slice(0, 10),
      amount: round2(payment.amount),
      method: payment.method,
      accountId: payment.accountId,
      reference: payment.reference || curPo.number,
      note: payment.note,
      recordedBy: payment.recordedBy || stateRef.current.session.name,
    };

    setState((s) => {
      const po = s.purchases.find((x) => x.id === purchaseId);
      if (!po) return s;
      const existingPayments = Array.isArray(po.payments) ? po.payments : [];
      if (existingPayments.some((pm) => pm.id === paymentId)) return s;

      const appliedAmt = Math.min(Math.max(0, round2(po.total - po.paid)), round2(payment.amount));
      if (appliedAmt <= 0) return s;
      const nextPaid = Math.min(po.total, round2(po.paid + appliedAmt));
      const nextPayStatus = computePurchasePaymentStatus(nextPaid, po.total);
      const nextPoStatus = po.poStatus || (po.status === 'received' ? 'fully_received' : 'ordered');
      const nextRecStatus = po.receivingStatus || (po.stockPosted ? 'stock_posted' : 'pending_delivery');
      const nextLegacyStatus = deriveLegacyPurchaseStatus({
        poStatus: nextPoStatus,
        receivingStatus: nextRecStatus,
        paymentStatus: nextPayStatus,
      });
      const branchId = resolveTargetBranchId(s, po.branchId);
      const accName = s.accounts.find((a) => a.id === payment.accountId)?.name || payment.method.toUpperCase();

      return {
        ...s,
        purchases: s.purchases.map((p) =>
          p.id === purchaseId
            ? {
                ...p,
                paid: nextPaid,
                paymentMethod: payment.method,
                paymentAccountId: payment.accountId,
                paymentDate: paymentEntry.date,
                transactionReference: paymentEntry.reference,
                paymentStatus: nextPayStatus,
                status: nextLegacyStatus,
                payments: [...existingPayments, { ...paymentEntry, amount: appliedAmt }],
              }
            : p
        ),
        debts: s.debts.map((d) =>
          d.reference === po.number && d.type === 'payable'
            ? {
                ...d,
                paid: Math.min(d.original, round2(d.paid + appliedAmt)),
                payments: [
                  ...(d.payments || []),
                  {
                    id: paymentId,
                    date: paymentEntry.date,
                    amount: appliedAmt,
                    method: payment.method,
                    accountId: payment.accountId,
                    note: payment.note || `PO ${po.number}`,
                  },
                ],
              }
            : d
        ),
        accounts: s.accounts.map((a) =>
          a.id === payment.accountId ? { ...a, openingBalance: +(a.openingBalance - appliedAmt).toFixed(2) } : a
        ),
        transactions: [
          {
            id: uid('tx'),
            date: paymentEntry.date,
            description: `Supplier Payment ${po.number} · ${po.supplierName}`,
            accountId: payment.accountId,
            type: 'expense',
            amount: appliedAmt,
            reference: paymentEntry.reference || po.number,
            category: 'Payables',
            branchId,
          },
          ...s.transactions,
        ],
        supplierLedger: [
          {
            id: uid('sl'),
            supplierId: po.supplierId,
            supplierName: po.supplierName,
            date: paymentEntry.date,
            type: 'payment',
            reference: paymentEntry.reference || po.number,
            purchaseId: po.id,
            description: `Payment on ${po.number} via ${payment.method.toUpperCase()}`,
            debit: appliedAmt,
            credit: 0,
            branchId,
          },
          ...(s.supplierLedger || []),
        ],
        journalEntries: [
          {
            id: uid('je'),
            date: paymentEntry.date,
            reference: `${po.number}-PAY`,
            memo: `Supplier payment ${po.number} · ${po.supplierName}`,
            lines: [
              { account: `2000 · Accounts Payable (${po.supplierName})`, debit: appliedAmt, credit: 0 },
              { account: `1010 · ${accName}`, debit: 0, credit: appliedAmt },
            ],
            posted: true,
            branchId,
          },
          ...s.journalEntries,
        ],
      };
    });

    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'purchase_payment',
      payload: {
        purchaseId,
        payment: paymentEntry as unknown as Record<string, unknown>,
      },
      createdAt: new Date().toISOString(),
    });
  };

  const recordPurchaseReturnEffect = (input: {
    id: string;
    number: string;
    purchaseId?: string;
    supplierId?: string;
    supplier: string;
    productId?: string;
    product: string;
    warehouseId?: string;
    qty: number;
    unitFactor?: number;
    baseQty?: number;
    amount: number;
    date: string;
    refundMethod?: PaymentMethod;
    accountId?: string;
    branchId?: string;
    notes?: string;
  }) => {
    const baseQty = round4(input.baseQty ?? input.qty * (input.unitFactor || 1));
    const cleanAmt = Math.max(0, round2(input.amount));

    setState((s) => {
      // Prevent duplicate posting for the same return number
      const alreadyPosted =
        (s.supplierLedger || []).some((l) => l.type === 'purchase_return' && l.reference === input.number) ||
        s.stockMovements.some((m) => m.reference === input.number);
      if (alreadyPosted) return s;

      const branchId = resolveTargetBranchId(s, input.branchId);
      const matchedSup =
        (input.supplierId && s.suppliers.find((sp) => sp.id === input.supplierId)) ||
        s.suppliers.find(
          (sp) =>
            (sp.company || '').toLowerCase() === input.supplier.toLowerCase() ||
            sp.name.toLowerCase() === input.supplier.toLowerCase()
        );
      const matchedProd =
        (input.productId && s.products.find((p) => p.id === input.productId)) ||
        s.products.find((p) => p.name.toLowerCase() === input.product.toLowerCase());
      const whName =
        (input.warehouseId && s.warehouses.find((w) => w.id === input.warehouseId)?.name) ||
        s.warehouses[0]?.name ||
        'Main Warehouse';
      const allowNeg = Boolean(s.business.allowNegativeStock);

      const nextProducts =
        matchedProd && baseQty > 0
          ? s.products.map((p) => {
              if (p.id !== matchedProd.id) return p;
              const nextStock = +(p.stock - baseQty).toFixed(4);
              return { ...p, stock: allowNeg ? nextStock : Math.max(0, nextStock) };
            })
          : s.products;

      const nextMovements: StockMovement[] =
        matchedProd && baseQty > 0
          ? [
              {
                id: uid('sm'),
                productId: matchedProd.id,
                productName: matchedProd.name,
                date: input.date || new Date().toISOString().slice(0, 10),
                type: 'damage',
                qty: -baseQty,
                warehouse: whName,
                reference: input.number,
                user: s.session.name,
                branchId,
              },
              ...s.stockMovements,
            ]
          : s.stockMovements;

      const refundToAccount = Boolean(input.refundMethod && input.refundMethod !== 'credit' && input.accountId);
      const nextAccounts =
        refundToAccount && cleanAmt > 0
          ? s.accounts.map((a) => (a.id === input.accountId ? { ...a, openingBalance: +(a.openingBalance + cleanAmt).toFixed(2) } : a))
          : s.accounts;
      const nextTransactions =
        refundToAccount && cleanAmt > 0
          ? [
              {
                id: uid('tx'),
                date: input.date || new Date().toISOString().slice(0, 10),
                description: `Supplier Refund ${input.number} · ${input.supplier}`,
                accountId: input.accountId!,
                type: 'income' as const,
                amount: cleanAmt,
                reference: input.number,
                category: 'Purchase Returns',
                branchId,
              },
              ...s.transactions,
            ]
          : s.transactions;

      let remainingCreditToApply = !refundToAccount ? cleanAmt : 0;
      const nextDebts = s.debts.map((d) => {
        if (remainingCreditToApply <= 0 || d.type !== 'payable') return d;
        const sameParty =
          (matchedSup && d.partyId === matchedSup.id) ||
          d.partyName.toLowerCase() === input.supplier.toLowerCase();
        if (!sameParty) return d;
        const openBal = Math.max(0, round2(d.original - d.paid));
        if (openBal <= 0) return d;
        const apply = Math.min(openBal, remainingCreditToApply);
        remainingCreditToApply = round2(remainingCreditToApply - apply);
        return { ...d, paid: round2(d.paid + apply) };
      });

      const debitAccLabel = refundToAccount
        ? `1010 · ${s.accounts.find((a) => a.id === input.accountId)?.name || 'Cash/Bank'}`
        : `2000 · Accounts Payable (${input.supplier})`;

      return {
        ...s,
        products: nextProducts,
        stockMovements: nextMovements,
        accounts: nextAccounts,
        transactions: nextTransactions,
        debts: nextDebts,
        supplierLedger: [
          {
            id: uid('sl'),
            supplierId: matchedSup?.id || input.supplierId || input.supplier,
            supplierName: matchedSup?.company || matchedSup?.name || input.supplier,
            date: input.date || new Date().toISOString().slice(0, 10),
            type: 'purchase_return',
            reference: input.number,
            purchaseId: input.purchaseId,
            description: `Purchase return ${input.number}: ${input.qty} × ${input.product}`,
            debit: cleanAmt,
            credit: 0,
            branchId,
          },
          ...(s.supplierLedger || []),
        ],
        journalEntries: [
          {
            id: uid('je'),
            date: input.date || new Date().toISOString().slice(0, 10),
            reference: input.number,
            memo: `Purchase Return ${input.number} · ${input.supplier}`,
            lines: [
              { account: debitAccLabel, debit: cleanAmt, credit: 0 },
              { account: '1300 · Inventory Asset', debit: 0, credit: cleanAmt },
            ],
            posted: true,
            branchId,
          },
          ...s.journalEntries,
        ],
      };
    });

    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'purchase_return',
      payload: { purchaseReturn: input as unknown as Record<string, unknown> },
      createdAt: new Date().toISOString(),
    });
  };

  const recordDebtPayment = (input: {
    debtId: string;
    amount: number;
    accountId: string;
    method: PaymentMethod;
    date: string;
    note?: string;
  }) => {
    const paymentId = uid('dp');
    setState((s) => {
      const debt = s.debts.find((d) => d.id === input.debtId);
      if (!debt) return s;
      const isRecv = debt.type === 'receivable';
      return {
        ...s,
        debts: s.debts.map((d) =>
          d.id === input.debtId
            ? {
                ...d,
                paid: Math.min(d.original, d.paid + input.amount),
                payments: [
                  ...(d.payments || []),
                  { id: paymentId, date: input.date, amount: input.amount, method: input.method, accountId: input.accountId, note: input.note },
                ],
              }
            : d
        ),
        accounts: s.accounts.map((a) =>
          a.id === input.accountId
            ? { ...a, openingBalance: a.openingBalance + (isRecv ? input.amount : -input.amount) }
            : a
        ),
        transactions: [
          {
            id: uid('tx'),
            date: input.date,
            description: `${isRecv ? 'Debt collected' : 'Supplier paid'} · ${debt.partyName}`,
            accountId: input.accountId,
            type: isRecv ? 'income' : 'expense',
            amount: input.amount,
            reference: debt.reference,
            category: isRecv ? 'Receivables' : 'Payables',
            branchId: resolveTargetBranchId(s, debt.branchId),
          },
          ...s.transactions,
        ],
        activity: [
          {
            id: uid('act'),
            actor: s.session.name,
            action: isRecv ? 'Payment received' : 'Supplier payment sent',
            target: debt.reference,
            subtitle: `${debt.partyName} · ${formatMoney(input.amount, s.prefs.displayCurrency)} via ${input.method}`,
            type: 'payment',
            date: new Date().toISOString(),
            branchId: resolveTargetBranchId(s, debt.branchId),
          },
          ...s.activity,
        ],
      };
    });
    enqueueAndSyncErp({
      id: uid('oq'),
      kind: 'debt_payment',
      payload: {
        debtId: input.debtId,
        amount: input.amount,
        accountId: input.accountId,
        method: input.method,
        date: input.date,
        note: input.note,
        paymentId,
      },
      createdAt: new Date().toISOString(),
    });
  };

  const addExpense = (exp: Omit<Expense, 'id'>): Expense => {
    const branchId = resolveTargetBranchId(stateRef.current, exp.branchId);
    const item: Expense = { ...exp, branchId, id: uid('exp') };
    setState((s) => ({
      ...s,
      expenses: [item, ...s.expenses],
      accounts: s.accounts.map((a) =>
        a.id === exp.accountId ? { ...a, openingBalance: a.openingBalance - exp.amount } : a
      ),
      transactions: [
        {
          id: uid('tx'),
          date: exp.date,
          description: `${exp.payee} · ${exp.note || 'Expense'}`,
          accountId: exp.accountId,
          type: 'expense',
          amount: exp.amount,
          reference: item.id.toUpperCase(),
          category: s.expenseCategories.find((c) => c.id === exp.categoryId)?.name || 'Expense',
          branchId,
        },
        ...s.transactions,
      ],
      activity: [
        {
          id: uid('act'),
          actor: s.session.name,
          action: 'Expense recorded',
          target: item.id.toUpperCase(),
          subtitle: `${exp.payee} · ${formatMoney(exp.amount, s.prefs.displayCurrency)}`,
          type: 'expense',
          date: new Date().toISOString(),
          branchId,
        },
        ...s.activity,
      ],
    }));
    return item;
  };

  const deleteExpense = (id: string) =>
    setState((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));

  const addExpenseCategory = (cat: Omit<ExpenseCategory, 'id'>) =>
    setState((s) => ({ ...s, expenseCategories: [...s.expenseCategories, { ...cat, id: uid('ec') }] }));

  const upsertAccount = (acc: Omit<Account, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, acc.branchId);
    const item: Account = { ...acc, branchId, id: acc.id || uid('acc') };
    setState((s) => ({
      ...s,
      accounts: s.accounts.some((a) => a.id === item.id)
        ? s.accounts.map((a) => (a.id === item.id ? item : a))
        : [...s.accounts, item],
    }));
  };

  const transferFunds = (input: { fromAccountId: string; toAccountId: string; amount: number; note: string }) => {
    setState((s) => ({
      ...s,
      accounts: s.accounts.map((a) => {
        if (a.id === input.fromAccountId) return { ...a, openingBalance: a.openingBalance - input.amount };
        if (a.id === input.toAccountId) return { ...a, openingBalance: a.openingBalance + input.amount };
        return a;
      }),
      transactions: [
        {
          id: uid('tx'),
          date: new Date().toISOString(),
          description: input.note || 'Internal fund transfer',
          accountId: input.fromAccountId,
          type: 'transfer',
          amount: input.amount,
          reference: `TRF-${Math.floor(100 + Math.random() * 899)}`,
          category: 'Transfer',
          branchId: resolveTargetBranchId(s),
        },
        ...s.transactions,
      ],
    }));
  };

  const addJournalEntry = (je: Omit<JournalEntry, 'id'>) => {
    const branchId = resolveTargetBranchId(stateRef.current, je.branchId);
    setState((s) => ({ ...s, journalEntries: [{ ...je, branchId, id: uid('je') }, ...s.journalEntries] }));
  };

  const upsertEmployee = (emp: Omit<Employee, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, emp.branchId);
    const item: Employee = { ...emp, branchId, id: emp.id || uid('emp') };
    setState((s) => ({
      ...s,
      employees: s.employees.some((e) => e.id === item.id)
        ? s.employees.map((e) => (e.id === item.id ? item : e))
        : [...s.employees, item],
    }));
  };

  const markAttendance = (employeeId: string, status: AttendanceRecord['status']) => {
    const today = new Date().toISOString().slice(0, 10);
    setState((s) => {
      const exists = s.attendance.some((a) => a.employeeId === employeeId && a.date === today);
      return {
        ...s,
        attendance: exists
          ? s.attendance.map((a) => (a.employeeId === employeeId && a.date === today ? { ...a, status } : a))
          : [{ id: uid('att'), employeeId, date: today, checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), checkOut: '—', status }, ...s.attendance],
      };
    });
  };

  const checkInOutSelf = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setState((s) => {
      const selfEmp =
        s.employees.find(
          (e) =>
            (s.session.email && e.email.toLowerCase() === s.session.email.toLowerCase()) ||
            (s.session.name && e.name === s.session.name)
        ) || s.employees[0];
      const selfId = selfEmp?.id || 'owner-self';
      const mine = s.attendance.find((a) => a.employeeId === selfId && a.date === today);
      if (!mine) {
        return {
          ...s,
          attendance: [{ id: uid('att'), employeeId: selfId, date: today, checkIn: nowTime, checkOut: '—', status: 'present' }, ...s.attendance],
        };
      }
      return {
        ...s,
        attendance: s.attendance.map((a) =>
          a.id === mine.id ? { ...a, checkOut: a.checkOut === '—' ? nowTime : '—' } : a
        ),
      };
    });
  };

  const addShift = (sh: Omit<Shift, 'id'>) => {
    const branchId = resolveTargetBranchId(stateRef.current, sh.branchId);
    setState((s) => ({ ...s, shifts: [...s.shifts, { ...sh, branchId, id: uid('sh') }] }));
  };

  const createPayrollRun = (period: string): PayrollRun => {
    const curState = stateRef.current;
    const { scopedState } = scopeStateToBranch(curState);
    const lines = scopedState.employees
      .filter((e) => e.status === 'active')
      .map((e) => ({
        employeeId: e.id,
        employeeName: e.name,
        basic: e.salary,
        allowances: e.allowances,
        advances: 0,
        commission: 0,
        deductions: 0,
        net: e.salary + e.allowances,
      }));
    const gross = lines.reduce((sum, l) => sum + l.basic + l.allowances, 0);
    const run: PayrollRun = {
      id: uid('pr'),
      period,
      employees: lines.length,
      gross,
      deductions: 0,
      net: gross,
      status: 'paid',
      date: new Date().toISOString().slice(0, 10),
      lines,
      branchId: isAllBranchesSelected(curState.prefs.activeBranchId) ? undefined : curState.prefs.activeBranchId,
    };
    setState((s) => ({ ...s, payrollRuns: [run, ...s.payrollRuns] }));
    return run;
  };

  const addAdvance = (adv: Omit<Advance, 'id'>) =>
    setState((s) => ({ ...s, advances: [{ ...adv, id: uid('adv') }, ...s.advances] }));

  const updateRolePermissions = (role: UserRole, perms: string[]) =>
    setState((s) => ({ ...s, rolePermissions: { ...s.rolePermissions, [role]: perms } }));

  const upsertAsset = (asset: Omit<Asset, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, asset.branchId);
    const item: Asset = { ...asset, branchId, id: asset.id || uid('as') };
    setState((s) => ({
      ...s,
      assets: s.assets.some((a) => a.id === item.id) ? s.assets.map((a) => (a.id === item.id ? item : a)) : [item, ...s.assets],
    }));
  };

  const addMaintenance = (rec: Omit<MaintenanceRecord, 'id'>) =>
    setState((s) => ({ ...s, maintenance: [{ ...rec, id: uid('m') }, ...s.maintenance] }));

  const upsertService = (srv: Omit<ServiceItem, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, srv.branchId);
    const item: ServiceItem = { ...srv, branchId, id: srv.id || uid('srv') };
    setState((s) => ({
      ...s,
      services: s.services.some((x) => x.id === item.id) ? s.services.map((x) => (x.id === item.id ? item : x)) : [item, ...s.services],
    }));
  };

  const upsertBooking = (bk: Omit<Booking, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, bk.branchId);
    const item: Booking = { ...bk, branchId, id: bk.id || uid('bk') };
    setState((s) => ({
      ...s,
      bookings: s.bookings.some((x) => x.id === item.id) ? s.bookings.map((x) => (x.id === item.id ? item : x)) : [item, ...s.bookings],
    }));
  };

  const upsertTask = (task: Omit<TaskItem, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, task.branchId);
    const item: TaskItem = { ...task, branchId, id: task.id || uid('tsk') };
    setState((s) => ({
      ...s,
      tasks: s.tasks.some((x) => x.id === item.id) ? s.tasks.map((x) => (x.id === item.id ? item : x)) : [item, ...s.tasks],
    }));
  };

  const addReminder = (r: Omit<ReminderItem, 'id' | 'completed'>) => {
    const branchId = resolveTargetBranchId(stateRef.current, r.branchId);
    setState((s) => ({ ...s, reminders: [{ ...r, branchId, id: uid('rem'), completed: false }, ...s.reminders] }));
  };

  const toggleReminder = (id: string) =>
    setState((s) => ({
      ...s,
      reminders: s.reminders.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r)),
    }));

  const markNotificationRead = (id: string) =>
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));

  const markAllNotificationsRead = () =>
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));

  const addTicket = (input: { subject: string; category: string; message: string }): SupportTicket => {
    const tkt: SupportTicket = {
      id: uid('tkt'),
      subject: input.subject,
      category: input.category,
      message: input.message,
      status: 'open',
      date: new Date().toISOString().slice(0, 10),
      thread: [{ id: uid('th'), sender: 'user', text: input.message, date: 'Just now' }],
    };
    setState((s) => ({ ...s, tickets: [tkt, ...s.tickets] }));
    return tkt;
  };

  const replyTicket = (id: string, text: string) =>
    setState((s) => ({
      ...s,
      tickets: s.tickets.map((tkt) =>
        tkt.id === id
          ? {
              ...tkt,
              thread: [...tkt.thread, { id: uid('th'), sender: 'user', text, date: 'Just now' }],
            }
          : tkt
      ),
    }));

  const askAi = (prompt: string) => {
    const nowIso = new Date().toISOString();
    const userMsg = { id: uid('ai'), role: 'user' as const, text: prompt, date: nowIso };
    const token = getOwnerToken();
    const isOnline = typeof navigator === 'undefined' || navigator.onLine;

    if (!token || !isOnline) {
      const reply = computeAiAnswer(prompt, stateRef.current);
      const botMsg = { id: uid('ai'), role: 'assistant' as const, text: reply, date: nowIso };
      setState((s) => ({ ...s, aiMessages: [...s.aiMessages, userMsg, botMsg] }));
      return;
    }

    const pendingBotId = uid('ai');
    const thinkingMsg = { id: pendingBotId, role: 'assistant' as const, text: 'Analyzing live business metrics with Gemini AI...', date: nowIso };
    setState((s) => ({ ...s, aiMessages: [...s.aiMessages, userMsg, thinkingMsg] }));

    const { scopedState: cur, branchLabel } = scopeStateToBranch(stateRef.current);
    const activeSales = cur.sales.filter((s) => s.status !== 'cancelled');
    const summaryContext = {
      businessName: cur.business.name,
      branchScope: branchLabel,
      currency: cur.prefs.displayCurrency,
      totalSales: +activeSales.reduce((sum, s) => sum + s.total, 0).toFixed(2),
      salesCount: activeSales.length,
      totalExpenses: +cur.expenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2),
      receivables: +cur.debts.filter((d) => d.type === 'receivable').reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0).toFixed(2),
      payables: +cur.debts.filter((d) => d.type === 'payable').reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0).toFixed(2),
      lowStockItems: cur.products.filter((p) => getStockState(p) !== 'in').slice(0, 10).map((p) => ({ name: p.name, stock: p.stock, unit: p.unit })),
      cashBalances: cur.accounts.map((a) => ({ name: a.name, balance: a.openingBalance })),
    };

    void aiApi
      .insights({ prompt, summaryContext })
      .then((res) => {
        setState((s) => ({
          ...s,
          aiMessages: s.aiMessages.map((m) => (m.id === pendingBotId ? { ...m, text: res.answer } : m)),
        }));
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Gemini AI request failed';
        setState((s) => ({
          ...s,
          aiMessages: s.aiMessages.map((m) => (m.id === pendingBotId ? { ...m, text: `AI Assistant Notice: ${msg}` } : m)),
        }));
      });
  };

  const revokeSession = (id: string) =>
    setState((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) }));

  const updateSubscriptionPlan = (plan: string, options?: { amount?: number; method?: string }) =>
    setState((s) => ({
      ...s,
      subscription: {
        ...s.subscription,
        plan,
        invoices:
          options?.amount !== undefined
            ? [
                {
                  id: uid('inv'),
                  number: `INV-${new Date().toISOString().slice(0, 7).replace('-', '')}-${String(s.subscription.invoices.length + 1).padStart(3, '0')}`,
                  plan,
                  amount: options.amount,
                  date: new Date().toISOString().slice(0, 10),
                  method: options.method || 'Manual',
                  status: 'pending',
                },
                ...s.subscription.invoices,
              ]
            : s.subscription.invoices,
      },
    }));

  const deleteSale = (id: string) =>
    setState((s) => ({ ...s, sales: s.sales.filter((sale) => sale.id !== id) }));

  const updateSaleReturn = (id: string, patch: Partial<SaleReturn>) =>
    setState((s) => ({ ...s, saleReturns: s.saleReturns.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));

  const deleteSaleReturn = (id: string) =>
    setState((s) => ({ ...s, saleReturns: s.saleReturns.filter((r) => r.id !== id) }));

  const updateStockAdjustment = (id: string, patch: Partial<StockAdjustment>) =>
    setState((s) => ({ ...s, stockAdjustments: s.stockAdjustments.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

  const deleteStockAdjustment = (id: string) =>
    setState((s) => ({ ...s, stockAdjustments: s.stockAdjustments.filter((a) => a.id !== id) }));

  const updateStockTransfer = (id: string, patch: Partial<StockTransfer>) =>
    setState((s) => ({ ...s, stockTransfers: s.stockTransfers.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const deleteStockTransfer = (id: string) =>
    setState((s) => ({ ...s, stockTransfers: s.stockTransfers.filter((t) => t.id !== id) }));

  const addStockMovement = (m: Omit<StockMovement, 'id'>) => {
    const branchId = resolveTargetBranchId(stateRef.current, m.branchId);
    setState((s) => ({ ...s, stockMovements: [{ ...m, branchId, id: uid('sm') }, ...s.stockMovements] }));
  };

  const deleteStockMovement = (id: string) =>
    setState((s) => ({ ...s, stockMovements: s.stockMovements.filter((m) => m.id !== id) }));

  const upsertBatch = (b: Omit<Batch, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, b.branchId);
    const item: Batch = { ...b, branchId, id: b.id || uid('bat') };
    setState((s) => ({
      ...s,
      batches: s.batches.some((x) => x.id === item.id) ? s.batches.map((x) => (x.id === item.id ? item : x)) : [item, ...s.batches],
    }));
  };

  const deleteBatch = (id: string) =>
    setState((s) => ({ ...s, batches: s.batches.filter((b) => b.id !== id) }));

  const deleteUnit = (id: string) =>
    setState((s) => ({ ...s, units: s.units.filter((u) => u.id !== id) }));

  const deleteWarehouse = (id: string) =>
    setState((s) => ({ ...s, warehouses: s.warehouses.filter((w) => w.id !== id) }));

  const deleteCustomerGroup = (id: string) =>
    setState((s) => ({ ...s, customerGroups: s.customerGroups.filter((g) => g.id !== id) }));

  const updatePurchase = (id: string, patch: Partial<Purchase>) =>
    setState((s) => ({
      ...s,
      purchases: s.purchases.map((p) => {
        if (p.id !== id) return p;
        const merged = { ...p, ...patch };
        const nextPayStatus = computePurchasePaymentStatus(merged.paid, merged.total);
        const nextPoStatus = merged.poStatus || (merged.status === 'received' ? 'fully_received' : merged.status === 'draft' ? 'draft' : 'ordered');
        const nextRecStatus = merged.receivingStatus || (merged.stockPosted ? 'stock_posted' : 'pending_delivery');
        return {
          ...merged,
          paymentStatus: nextPayStatus,
          status: patch.status ?? deriveLegacyPurchaseStatus({
            poStatus: nextPoStatus,
            receivingStatus: nextRecStatus,
            paymentStatus: nextPayStatus,
          }),
        };
      }),
    }));

  const deletePurchase = (id: string) =>
    setState((s) => ({ ...s, purchases: s.purchases.filter((p) => p.id !== id) }));

  const upsertDebt = (d: Omit<Debt, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, d.branchId);
    const item: Debt = { ...d, branchId, id: d.id || uid('debt') };
    setState((s) => ({
      ...s,
      debts: s.debts.some((x) => x.id === item.id) ? s.debts.map((x) => (x.id === item.id ? item : x)) : [item, ...s.debts],
    }));
  };

  const deleteDebt = (id: string) =>
    setState((s) => ({ ...s, debts: s.debts.filter((d) => d.id !== id) }));

  const updateExpense = (id: string, patch: Partial<Expense>) =>
    setState((s) => ({ ...s, expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));

  const upsertExpenseCategory = (cat: Omit<ExpenseCategory, 'id'> & { id?: string }) => {
    const item: ExpenseCategory = { ...cat, id: cat.id || uid('ec') };
    setState((s) => ({
      ...s,
      expenseCategories: s.expenseCategories.some((c) => c.id === item.id)
        ? s.expenseCategories.map((c) => (c.id === item.id ? item : c))
        : [...s.expenseCategories, item],
    }));
  };

  const deleteExpenseCategory = (id: string) =>
    setState((s) => ({ ...s, expenseCategories: s.expenseCategories.filter((c) => c.id !== id) }));

  const deleteAccount = (id: string) =>
    setState((s) => ({ ...s, accounts: s.accounts.filter((a) => a.id !== id) }));

  const addTransaction = (tx: Omit<Transaction, 'id'>) => {
    const branchId = resolveTargetBranchId(stateRef.current, tx.branchId);
    setState((s) => ({ ...s, transactions: [{ ...tx, branchId, id: uid('tx') }, ...s.transactions] }));
  };

  const updateTransaction = (id: string, patch: Partial<Transaction>) =>
    setState((s) => ({ ...s, transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const deleteTransaction = (id: string) =>
    setState((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== id) }));

  const updateJournalEntry = (id: string, patch: Partial<JournalEntry>) =>
    setState((s) => ({ ...s, journalEntries: s.journalEntries.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));

  const deleteJournalEntry = (id: string) =>
    setState((s) => ({ ...s, journalEntries: s.journalEntries.filter((j) => j.id !== id) }));

  const deleteEmployee = (id: string) =>
    setState((s) => ({ ...s, employees: s.employees.filter((e) => e.id !== id) }));

  const upsertAttendance = (rec: Omit<AttendanceRecord, 'id'> & { id?: string }) => {
    const item: AttendanceRecord = { ...rec, id: rec.id || uid('att') };
    setState((s) => ({
      ...s,
      attendance: s.attendance.some((a) => a.id === item.id) ? s.attendance.map((a) => (a.id === item.id ? item : a)) : [item, ...s.attendance],
    }));
  };

  const deleteAttendance = (id: string) =>
    setState((s) => ({ ...s, attendance: s.attendance.filter((a) => a.id !== id) }));

  const upsertShift = (sh: Omit<Shift, 'id'> & { id?: string }) => {
    const branchId = resolveTargetBranchId(stateRef.current, sh.branchId);
    const item: Shift = { ...sh, branchId, id: sh.id || uid('sh') };
    setState((s) => ({
      ...s,
      shifts: s.shifts.some((x) => x.id === item.id) ? s.shifts.map((x) => (x.id === item.id ? item : x)) : [...s.shifts, item],
    }));
  };

  const deleteShift = (id: string) =>
    setState((s) => ({ ...s, shifts: s.shifts.filter((x) => x.id !== id) }));

  const updatePayrollRun = (id: string, patch: Partial<PayrollRun>) =>
    setState((s) => ({ ...s, payrollRuns: s.payrollRuns.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  const deletePayrollRun = (id: string) =>
    setState((s) => ({ ...s, payrollRuns: s.payrollRuns.filter((p) => p.id !== id) }));

  const upsertAdvance = (adv: Omit<Advance, 'id'> & { id?: string }) => {
    const item: Advance = { ...adv, id: adv.id || uid('adv') };
    setState((s) => ({
      ...s,
      advances: s.advances.some((a) => a.id === item.id) ? s.advances.map((a) => (a.id === item.id ? item : a)) : [item, ...s.advances],
    }));
  };

  const deleteAdvance = (id: string) =>
    setState((s) => ({ ...s, advances: s.advances.filter((a) => a.id !== id) }));

  const upsertCommission = (c: Omit<AppState['commissions'][number], 'id'> & { id?: string }) => {
    const item = { ...c, id: c.id || uid('com') };
    setState((s) => ({
      ...s,
      commissions: s.commissions.some((x) => x.id === item.id) ? s.commissions.map((x) => (x.id === item.id ? item : x)) : [item, ...s.commissions],
    }));
  };

  const deleteCommission = (id: string) =>
    setState((s) => ({ ...s, commissions: s.commissions.filter((x) => x.id !== id) }));

  const deleteAsset = (id: string) =>
    setState((s) => ({ ...s, assets: s.assets.filter((a) => a.id !== id) }));

  const upsertMaintenance = (rec: Omit<MaintenanceRecord, 'id'> & { id?: string }) => {
    const item: MaintenanceRecord = { ...rec, id: rec.id || uid('m') };
    setState((s) => ({
      ...s,
      maintenance: s.maintenance.some((m) => m.id === item.id) ? s.maintenance.map((m) => (m.id === item.id ? item : m)) : [item, ...s.maintenance],
    }));
  };

  const deleteMaintenance = (id: string) =>
    setState((s) => ({ ...s, maintenance: s.maintenance.filter((m) => m.id !== id) }));

  const deleteService = (id: string) =>
    setState((s) => ({ ...s, services: s.services.filter((x) => x.id !== id) }));

  const deleteBooking = (id: string) =>
    setState((s) => ({ ...s, bookings: s.bookings.filter((b) => b.id !== id) }));

  const deleteTask = (id: string) =>
    setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));

  const upsertReminder = (r: Omit<ReminderItem, 'id'> & { id?: string }) => {
    const item: ReminderItem = { ...r, id: r.id || uid('rem') };
    setState((s) => ({
      ...s,
      reminders: s.reminders.some((x) => x.id === item.id) ? s.reminders.map((x) => (x.id === item.id ? item : x)) : [item, ...s.reminders],
    }));
  };

  const deleteReminder = (id: string) =>
    setState((s) => ({ ...s, reminders: s.reminders.filter((r) => r.id !== id) }));

  const importWorkspaceData = (nextState: Partial<AppState>) => {
    setState((prev) => ({
      ...SEED_STATE,
      ...nextState,
      session: { ...prev.session, ...(nextState.session || {}) },
      prefs: {
        ...prev.prefs,
        ...(nextState.prefs || {}),
        authenticated: true,
        onboarded: true,
      },
      business: {
        ...SEED_STATE.business,
        ...(nextState.business || {}),
        brandTheme: resolveBrandTheme(nextState.business?.brandTheme),
      },
    }));
  };

  const clearWorkspaceData = () => {
    localStorage.removeItem(WORKSPACE_KEY);
    localStorage.removeItem(PREFS_KEY);
    localStorage.removeItem(LAST_OWNER_KEY);
    localStorage.removeItem('ganacsipro.session.v1');
    localStorage.removeItem('ganacsipro.bizdata.v1');
    localStorage.removeItem('ganacsipro.biz_owner.v1');
    setState(SEED_STATE);
  };

  return (
    <AppContext.Provider
      value={{
        state, activeOwnerId, pendingSyncCount: offlineQueue.length, isSyncingQueue, flushOfflineQueue,
        workspaceChannel, t, money, can,
        setLanguage, setTheme, setCurrency, setActiveBranch, setWorkspaceChannel, updatePrefs, updateSession, updateBusiness,
        signIn, signOut, syncBackendOwnerSession, syncBackendStaffSession, accountsList, hasRegisteredAccount: accountsList.length > 0,
        registerLocalUser, createLocalUserAccount, updateLocalUserAccount, deleteLocalUserAccount, authenticateLocalUser, changeLocalPassword, resetLocalPassword,
        addToCart, updateCartQty, removeFromCart, setCartItemUnit, clearCart, setCartCustomer, setCartDiscount,
        createSale, updateSale, cancelSale, deleteSale, recordSalePayment, createSaleReturn, updateSaleReturn, deleteSaleReturn,
        upsertProduct, saveProductTransaction, deleteProduct, adjustStock, updateStockAdjustment, deleteStockAdjustment, transferStock, updateStockTransfer, deleteStockTransfer,
        addStockMovement, deleteStockMovement, upsertBatch, deleteBatch, upsertCategory, deleteCategory, upsertBrand, deleteBrand, upsertUnit, deleteUnit, upsertWholesalePackUnit, deleteWholesalePackUnit,
        upsertWarehouse, deleteWarehouse, upsertBranch, deleteBranch,
        upsertCustomer, deleteCustomer, upsertCustomerGroup, deleteCustomerGroup, upsertSupplier, deleteSupplier,
        createPurchase, updatePurchase, deletePurchase, receivePurchase, recordPurchasePayment, recordPurchaseReturnEffect, upsertDebt, deleteDebt, recordDebtPayment,
        addExpense, updateExpense, deleteExpense, addExpenseCategory, upsertExpenseCategory, deleteExpenseCategory,
        upsertAccount, deleteAccount, addTransaction, updateTransaction, deleteTransaction, transferFunds,
        addJournalEntry, updateJournalEntry, deleteJournalEntry,
        upsertEmployee, deleteEmployee, markAttendance, upsertAttendance, deleteAttendance, checkInOutSelf,
        addShift, upsertShift, deleteShift, createPayrollRun, updatePayrollRun, deletePayrollRun,
        addAdvance, upsertAdvance, deleteAdvance, upsertCommission, deleteCommission, updateRolePermissions,
        upsertAsset, deleteAsset, addMaintenance, upsertMaintenance, deleteMaintenance, upsertService, deleteService,
        upsertBooking, deleteBooking, upsertTask, deleteTask, addReminder, upsertReminder, deleteReminder, toggleReminder,
        markNotificationRead, markAllNotificationsRead, addTicket, replyTicket, askAi, revokeSession,
        updateSubscriptionPlan, importWorkspaceData, clearWorkspaceData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppProvider');
  return ctx;
}
