import React, { useMemo, useState } from 'react';
import {
  Calendar, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Filter, Printer, RotateCcw, Search, Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import {
  bizDate, exportCsv, exportExcelWithLogo, exportFullBusinessReportPdf, exportMultiSectionCsv, getAgeingBucket,
} from '@/src/Business/lib/format';
import type { FullReportPdfSection } from '@/src/lib/pdfReports';
import { getStockState } from '@/src/lib/format';
import { isProductInChannel, isSaleInChannel } from '@/src/store/AppStore';
import { BizButton, PageHeader, StatusBadge } from '@/src/Business/components/ui/Primitives';

type ReportScope =
  | 'all'
  | 'sales'
  | 'quotations'
  | 'purchases'
  | 'inventory'
  | 'debts'
  | 'expenses'
  | 'finance'
  | 'customers'
  | 'suppliers'
  | 'employees';

type PresetKey = 'today' | 'yesterday' | '7d' | 'month' | '30d' | '90d' | 'year' | 'all' | 'custom';

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function inStartEndRange(iso: string | undefined, startDate: string, endDate: string): boolean {
  if (!startDate && !endDate) return true;
  if (!iso) return false;
  const day = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return true;
    const norm = toIsoDate(parsed);
    if (startDate && norm < startDate) return false;
    if (endDate && norm > endDate) return false;
    return true;
  }
  if (startDate && day < startDate) return false;
  if (endDate && day > endDate) return false;
  return true;
}

const SCOPE_OPTIONS: { value: ReportScope; label: string }[] = [
  { value: 'all', label: 'Full Executive Report (All Information)' },
  { value: 'sales', label: 'Sales & Invoices' },
  { value: 'quotations', label: 'Quotations' },
  { value: 'purchases', label: 'Purchases & Vendor Bills' },
  { value: 'inventory', label: 'Inventory & Stock Valuation' },
  { value: 'debts', label: 'Debts (Receivables & Payables)' },
  { value: 'expenses', label: 'Operating Expenses' },
  { value: 'finance', label: 'Treasury, Accounts & P&L' },
  { value: 'customers', label: 'Customers Summary' },
  { value: 'suppliers', label: 'Suppliers Summary' },
  { value: 'employees', label: 'Employees & Payroll' },
];

export function GeneratedReportsPage() {
  const { app, fm, activeOrg, activeUser, quotations } = useBusiness();
  const s = app.state;

  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const [scope, setScope] = useState<ReportScope>('all');
  const [preset, setPreset] = useState<PresetKey>('today');
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [branchFilter, setBranchFilter] = useState<string>(
    s.prefs.activeBranchId && s.prefs.activeBranchId !== 'all' ? s.prefs.activeBranchId : 'all'
  );
  const [channelFilter, setChannelFilter] = useState<'all' | 'retail' | 'wholesale'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const applyPreset = (p: PresetKey) => {
    setPreset(p);
    const now = new Date();
    const today = toIsoDate(now);
    if (p === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (p === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (p === 'yesterday') {
      const yest = new Date(now.getTime() - 86400000);
      const yestIso = toIsoDate(yest);
      setStartDate(yestIso);
      setEndDate(yestIso);
    } else if (p === '7d') {
      const from = new Date(now.getTime() - 6 * 86400000);
      setStartDate(toIsoDate(from));
      setEndDate(today);
    } else if (p === 'month') {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toIsoDate(from));
      setEndDate(today);
    } else if (p === '30d') {
      const from = new Date(now.getTime() - 29 * 86400000);
      setStartDate(toIsoDate(from));
      setEndDate(today);
    } else if (p === '90d') {
      const from = new Date(now.getTime() - 89 * 86400000);
      setStartDate(toIsoDate(from));
      setEndDate(today);
    } else if (p === 'year') {
      setStartDate(`${now.getFullYear()}-01-01`);
      setEndDate(today);
    }
  };

  const shiftDay = (deltaDays: number) => {
    const base = startDate ? new Date(`${startDate}T12:00:00`) : new Date();
    const next = new Date(base.getTime() + deltaDays * 86400000);
    const iso = toIsoDate(next);
    setStartDate(iso);
    setEndDate(iso);
    setPreset(iso === todayIso ? 'today' : 'custom');
  };

  const resetFilters = () => {
    setScope('all');
    setPreset('today');
    setStartDate(todayIso);
    setEndDate(todayIso);
    setBranchFilter('all');
    setChannelFilter('all');
    setStatusFilter('all');
    setMethodFilter('all');
    setSearch('');
  };

  const branchName = (branchId?: string) =>
    s.branches.find((b) => b.id === branchId)?.name || 'Main Branch';
  const categoryMap = useMemo(() => new Map(s.categories.map((c) => [c.id, c.name])), [s.categories]);
  const warehouseMap = useMemo(() => new Map(s.warehouses.map((w) => [w.id, w.name])), [s.warehouses]);
  const expCategoryMap = useMemo(
    () => new Map(s.expenseCategories.map((c) => [c.id, c.name])),
    [s.expenseCategories]
  );
  const accountMap = useMemo(() => new Map(s.accounts.map((a) => [a.id, a])), [s.accounts]);

  const q = search.trim().toLowerCase();

  const matchesStatus = (raw: string) => {
    if (statusFilter === 'all') return true;
    const v = (raw || '').toLowerCase();
    if (statusFilter === 'settled') return ['paid', 'received', 'accepted', 'active', 'in', 'completed'].includes(v);
    if (statusFilter === 'partial') return ['partial', 'ordered', 'sent', 'in_progress'].includes(v);
    if (statusFilter === 'unpaid') return ['unpaid', 'overdue', 'pending', 'low', 'onleave'].includes(v);
    if (statusFilter === 'cancelled') return ['cancelled', 'expired', 'out', 'inactive'].includes(v);
    if (statusFilter === 'draft') return v === 'draft';
    return v === statusFilter;
  };

  const filteredData = useMemo(() => {
    // 1. Sales
    const sales = s.sales.filter((sale) => {
      if (!inStartEndRange(sale.date, startDate, endDate)) return false;
      if (branchFilter !== 'all' && sale.branchId !== branchFilter) return false;
      if (channelFilter !== 'all' && !isSaleInChannel(sale, channelFilter)) return false;
      if (!matchesStatus(sale.status)) return false;
      if (methodFilter !== 'all' && !sale.payments.some((p) => p.method === methodFilter)) return false;
      if (q) {
        const hay = `${sale.number} ${sale.customerName} ${sale.customerPhone || ''} ${sale.employee} ${sale.items
          .map((i) => i.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 2. Quotations
    const filteredQuotes = quotations.filter((qt) => {
      if (!inStartEndRange(qt.date, startDate, endDate)) return false;
      const bMatch =
        branchFilter === 'all' ||
        qt.branchId === branchFilter ||
        qt.branch === branchName(branchFilter);
      if (!bMatch) return false;
      if (channelFilter !== 'all' && (qt.saleMode || 'retail') !== channelFilter) return false;
      if (!matchesStatus(qt.status)) return false;
      if (q) {
        const hay = `${qt.number} ${qt.customer} ${qt.salesman || ''} ${qt.branch}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 3. Purchases
    const purchases = s.purchases.filter((po) => {
      if (!inStartEndRange(po.date, startDate, endDate)) return false;
      const wh = s.warehouses.find((w) => w.id === po.warehouseId);
      const poBranchId = po.branchId || wh?.branchId;
      if (branchFilter !== 'all' && poBranchId && poBranchId !== branchFilter) return false;
      if (!matchesStatus(po.status)) return false;
      if (methodFilter !== 'all' && po.paymentMethod && po.paymentMethod !== methodFilter) return false;
      if (q) {
        const hay = `${po.number} ${po.supplierName} ${po.reference || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 4. Inventory / Products
    const products = s.products.filter((p) => {
      const wh = s.warehouses.find((w) => w.id === p.warehouseId);
      if (branchFilter !== 'all' && wh?.branchId && wh.branchId !== branchFilter) return false;
      if (channelFilter !== 'all' && !isProductInChannel(p, channelFilter)) return false;
      const st = getStockState(p);
      if (!matchesStatus(st)) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 5. Debts
    const debts = s.debts.filter((d) => {
      if (!inStartEndRange(d.dueDate, startDate, endDate)) return false;
      if (branchFilter !== 'all' && d.branchId && d.branchId !== branchFilter) return false;
      const bal = Math.max(0, d.original - d.paid);
      const st = bal <= 0 ? 'paid' : d.paid > 0 ? 'partial' : 'overdue';
      if (!matchesStatus(st)) return false;
      if (q) {
        const hay = `${d.reference} ${d.partyName} ${d.type} ${d.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 6. Expenses
    const expenses = s.expenses.filter((ex) => {
      if (!inStartEndRange(ex.date, startDate, endDate)) return false;
      if (branchFilter !== 'all' && ex.branchId && ex.branchId !== branchFilter) return false;
      const acc = accountMap.get(ex.accountId);
      if (methodFilter !== 'all' && acc && acc.type !== methodFilter) return false;
      if (q) {
        const cat = expCategoryMap.get(ex.categoryId) || '';
        const hay = `${ex.payee} ${ex.note} ${cat}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 7. Accounts & Transactions
    const accounts = s.accounts.filter((a) => branchFilter === 'all' || a.branchId === branchFilter);
    const transactions = s.transactions.filter((tx) => {
      if (!inStartEndRange(tx.date, startDate, endDate)) return false;
      if (branchFilter !== 'all' && tx.branchId && tx.branchId !== branchFilter) return false;
      const acc = accountMap.get(tx.accountId);
      if (methodFilter !== 'all' && acc && acc.type !== methodFilter) return false;
      if (q) {
        const hay = `${tx.reference} ${tx.description} ${tx.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 8. Customers
    const customers = s.customers.filter((c) => {
      if (q) {
        const hay = `${c.name} ${c.phone} ${c.email} ${c.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 9. Suppliers
    const suppliers = s.suppliers.filter((sup) => {
      if (q) {
        const hay = `${sup.name} ${sup.company} ${sup.phone} ${sup.email}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 10. Employees & Payroll
    const employees = s.employees.filter((emp) => {
      if (branchFilter !== 'all' && emp.branchId !== branchFilter) return false;
      if (!matchesStatus(emp.status)) return false;
      if (q) {
        const hay = `${emp.name} ${emp.jobTitle} ${emp.phone} ${emp.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const payrollRuns = s.payrollRuns.filter((pr) => {
      if (!inStartEndRange(pr.date, startDate, endDate)) return false;
      if (branchFilter !== 'all' && pr.branchId && pr.branchId !== branchFilter) return false;
      if (!matchesStatus(pr.status)) return false;
      if (q && !pr.period.toLowerCase().includes(q)) return false;
      return true;
    });

    return {
      sales,
      quotations: filteredQuotes,
      purchases,
      products,
      debts,
      expenses,
      accounts,
      transactions,
      customers,
      suppliers,
      employees,
      payrollRuns,
    };
  }, [
    s,
    quotations,
    startDate,
    endDate,
    branchFilter,
    channelFilter,
    statusFilter,
    methodFilter,
    q,
    accountMap,
    expCategoryMap,
  ]);

  // Core Financial Aggregations
  const metrics = useMemo(() => {
    const activeSales = filteredData.sales.filter((x) => x.status !== 'cancelled');
    const salesSubtotal = activeSales.reduce((a, b) => a + b.subtotal, 0);
    const salesDiscount = activeSales.reduce((a, b) => a + b.discount, 0);
    const salesTax = activeSales.reduce((a, b) => a + b.tax, 0);
    const grossSales = activeSales.reduce((a, b) => a + b.total, 0);
    const salesCollected = activeSales.reduce((a, b) => a + b.paid, 0);
    const salesDue = Math.max(0, grossSales - salesCollected);

    let cogs = 0;
    const prodCostMap = new Map(s.products.map((p) => [p.id, p.purchasePrice]));
    activeSales.forEach((sale) => {
      if (typeof sale.totalPurchaseCost === 'number' && sale.totalPurchaseCost > 0) {
        cogs += sale.totalPurchaseCost;
      } else {
        sale.items.forEach((it) => {
          const baseUnits = it.baseQty ?? it.qty * (it.unitFactor || 1);
          const unitCost = it.unitCost ?? it.purchaseCost ?? prodCostMap.get(it.productId) ?? 0;
          cogs += baseUnits * unitCost;
        });
      }
    });
    const grossProfit = grossSales - cogs;
    const totalExpenses = filteredData.expenses.reduce((a, b) => a + b.amount, 0);
    const totalPayroll = filteredData.payrollRuns.reduce((a, b) => a + b.net, 0);
    const netProfit = grossProfit - totalExpenses - totalPayroll;

    const purchaseSpend = filteredData.purchases.reduce((a, b) => a + b.total, 0);
    const purchasePaid = filteredData.purchases.reduce((a, b) => a + b.paid, 0);
    const purchaseDue = Math.max(0, purchaseSpend - purchasePaid);

    const quoteTotal = filteredData.quotations.reduce((a, b) => a + b.total, 0);
    const quoteAccepted = filteredData.quotations.filter((qt) => qt.status === 'accepted').length;

    const invUnits = filteredData.products.reduce((a, p) => a + p.stock, 0);
    const invCost = filteredData.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
    const invRetail = filteredData.products.reduce((a, p) => a + p.stock * p.price, 0);
    const lowStockCount = filteredData.products.filter((p) => getStockState(p) !== 'in').length;

    const recOpen = filteredData.debts
      .filter((d) => d.type === 'receivable')
      .reduce((a, d) => a + Math.max(0, d.original - d.paid), 0);
    const payOpen = filteredData.debts
      .filter((d) => d.type === 'payable')
      .reduce((a, d) => a + Math.max(0, d.original - d.paid), 0);

    const treasuryBalance = filteredData.accounts.reduce((a, b) => a + b.openingBalance, 0);

    const paymentMixMap = new Map<string, number>();
    activeSales.forEach((sale) => {
      sale.payments.forEach((p) => {
        const key = p.method.toUpperCase();
        paymentMixMap.set(key, (paymentMixMap.get(key) || 0) + p.amount);
      });
    });
    const paymentMix = Array.from(paymentMixMap.entries()).map(([method, amount]) => ({
      method,
      amount,
      share: salesCollected > 0 ? Math.round((amount / salesCollected) * 100) : 0,
    }));

    return {
      activeSales,
      salesSubtotal,
      salesDiscount,
      salesTax,
      grossSales,
      salesCollected,
      salesDue,
      cogs,
      grossProfit,
      totalExpenses,
      totalPayroll,
      netProfit,
      purchaseSpend,
      purchasePaid,
      purchaseDue,
      quoteTotal,
      quoteAccepted,
      invUnits,
      invCost,
      invRetail,
      lowStockCount,
      recOpen,
      payOpen,
      treasuryBalance,
      paymentMix,
    };
  }, [filteredData, s.products]);

  const periodLabel = useMemo(() => {
    const rangeStr =
      startDate && endDate
        ? `${bizDate(startDate)} -> ${bizDate(endDate)}`
        : startDate
        ? `From ${bizDate(startDate)}`
        : endDate
        ? `Up to ${bizDate(endDate)}`
        : 'All time';
    const bLabel = branchFilter === 'all' ? 'All Branches' : branchName(branchFilter);
    const cLabel = channelFilter === 'all' ? 'All Channels' : channelFilter.toUpperCase();
    return `${rangeStr} · ${bLabel} · ${cLabel}`;
  }, [startDate, endDate, branchFilter, channelFilter, s.branches]);

  const scopeTitle = useMemo(
    () => SCOPE_OPTIONS.find((o) => o.value === scope)?.label || 'Generated Business Report',
    [scope]
  );

  const reportKpis = useMemo(() => {
    if (scope === 'sales') {
      return [
        { label: 'Active Invoices', value: String(metrics.activeSales.length), hint: `${filteredData.sales.length - metrics.activeSales.length} cancelled` },
        { label: 'Gross Sales', value: fm(metrics.grossSales), hint: `Tax: ${fm(metrics.salesTax)} · Disc: ${fm(metrics.salesDiscount)}` },
        { label: 'Collected Cash', value: fm(metrics.salesCollected), hint: `${metrics.grossSales ? Math.round((metrics.salesCollected / metrics.grossSales) * 100) : 0}% settlement` },
        { label: 'Outstanding Due', value: fm(metrics.salesDue), hint: 'open customer receivables' },
      ];
    }
    if (scope === 'quotations') {
      return [
        { label: 'Quotations', value: String(filteredData.quotations.length), hint: 'matching filters' },
        { label: 'Pipeline Value', value: fm(metrics.quoteTotal), hint: 'total quoted' },
        { label: 'Accepted', value: String(metrics.quoteAccepted), hint: 'approved quotes' },
        { label: 'Win Rate', value: `${filteredData.quotations.length ? Math.round((metrics.quoteAccepted / filteredData.quotations.length) * 100) : 0}%`, hint: 'conversion rate' },
      ];
    }
    if (scope === 'purchases') {
      return [
        { label: 'Purchase Orders', value: String(filteredData.purchases.length), hint: 'matching filters' },
        { label: 'Total Spend', value: fm(metrics.purchaseSpend), hint: 'vendor bills' },
        { label: 'Paid to Vendors', value: fm(metrics.purchasePaid), hint: `${metrics.purchaseSpend ? Math.round((metrics.purchasePaid / metrics.purchaseSpend) * 100) : 0}% settled` },
        { label: 'Balance Due', value: fm(metrics.purchaseDue), hint: 'open payables' },
      ];
    }
    if (scope === 'inventory') {
      return [
        { label: 'Active SKUs', value: String(filteredData.products.length), hint: `${metrics.invUnits.toLocaleString()} total units` },
        { label: 'Cost Valuation', value: fm(metrics.invCost), hint: 'landed cost basis' },
        { label: 'Retail Valuation', value: fm(metrics.invRetail), hint: `margin ${fm(metrics.invRetail - metrics.invCost)}` },
        { label: 'Stock Alerts', value: String(metrics.lowStockCount), hint: 'low or out of stock' },
      ];
    }
    if (scope === 'debts') {
      return [
        { label: 'Debt Accounts', value: String(filteredData.debts.length), hint: 'matching filters' },
        { label: 'Open Receivables', value: fm(metrics.recOpen), hint: 'owed by customers' },
        { label: 'Open Payables', value: fm(metrics.payOpen), hint: 'owed to suppliers' },
        { label: 'Net Credit Position', value: fm(metrics.recOpen - metrics.payOpen), hint: 'receivables minus payables' },
      ];
    }
    if (scope === 'expenses') {
      return [
        { label: 'Expense Entries', value: String(filteredData.expenses.length), hint: 'matching filters' },
        { label: 'Total Expenses', value: fm(metrics.totalExpenses), hint: 'operating outflow' },
        { label: 'Gross Profit', value: fm(metrics.grossProfit), hint: 'before OpEx' },
        { label: 'Net Operating Profit', value: fm(metrics.netProfit), hint: 'after OpEx & payroll' },
      ];
    }
    if (scope === 'finance') {
      return [
        { label: 'Treasury Cash', value: fm(metrics.treasuryBalance), hint: `${filteredData.accounts.length} active accounts` },
        { label: 'Gross Revenue', value: fm(metrics.grossSales), hint: `COGS ${fm(metrics.cogs)}` },
        { label: 'Operating Expenses', value: fm(metrics.totalExpenses + metrics.totalPayroll), hint: `OpEx + Payroll` },
        { label: 'Net Profit', value: fm(metrics.netProfit), hint: `${metrics.grossSales ? Math.round((metrics.netProfit / metrics.grossSales) * 100) : 0}% net margin` },
      ];
    }
    if (scope === 'customers') {
      return [
        { label: 'Customers', value: String(filteredData.customers.length), hint: 'registered accounts' },
        { label: 'Customer Sales', value: fm(metrics.grossSales), hint: `${metrics.activeSales.length} invoices` },
        { label: 'Collected', value: fm(metrics.salesCollected), hint: 'payments received' },
        { label: 'Open Credit', value: fm(metrics.recOpen), hint: 'customer receivables' },
      ];
    }
    if (scope === 'suppliers') {
      return [
        { label: 'Suppliers', value: String(filteredData.suppliers.length), hint: 'registered vendors' },
        { label: 'Purchase Volume', value: fm(metrics.purchaseSpend), hint: `${filteredData.purchases.length} POs` },
        { label: 'Paid to Suppliers', value: fm(metrics.purchasePaid), hint: 'settled' },
        { label: 'Payables Due', value: fm(metrics.payOpen), hint: 'open vendor balance' },
      ];
    }
    if (scope === 'employees') {
      return [
        { label: 'Active Staff', value: String(filteredData.employees.length), hint: 'matching branch' },
        { label: 'Monthly Base Payroll', value: fm(filteredData.employees.reduce((a, e) => a + e.salary + e.allowances, 0)), hint: 'salary + allowances' },
        { label: 'Payroll Runs', value: String(filteredData.payrollRuns.length), hint: 'in selected period' },
        { label: 'Net Paid Payroll', value: fm(metrics.totalPayroll), hint: 'disbursed net pay' },
      ];
    }

    // 'all' Full Executive Report: 8 cards across 2 clean rows
    return [
      { label: 'Gross Sales', value: fm(metrics.grossSales), hint: `${metrics.activeSales.length} active invoices` },
      { label: 'Collected Cash', value: fm(metrics.salesCollected), hint: `${metrics.grossSales ? Math.round((metrics.salesCollected / metrics.grossSales) * 100) : 0}% settled · Due ${fm(metrics.salesDue)}` },
      { label: 'Gross Profit', value: fm(metrics.grossProfit), hint: `COGS ${fm(metrics.cogs)}` },
      { label: 'Net Operating Profit', value: fm(metrics.netProfit), hint: `OpEx ${fm(metrics.totalExpenses)} · Payroll ${fm(metrics.totalPayroll)}` },
      { label: 'Purchases Spend', value: fm(metrics.purchaseSpend), hint: `${filteredData.purchases.length} POs · Due ${fm(metrics.purchaseDue)}` },
      { label: 'Inventory Valuation', value: fm(metrics.invCost), hint: `Retail ${fm(metrics.invRetail)} · ${metrics.invUnits.toLocaleString()} units` },
      { label: 'Debts (Rec / Pay)', value: `${fm(metrics.recOpen)} / ${fm(metrics.payOpen)}`, hint: `${filteredData.debts.length} debt accounts` },
      { label: 'Treasury & Quotes', value: fm(metrics.treasuryBalance), hint: `${filteredData.quotations.length} quotes (${fm(metrics.quoteTotal)})` },
    ];
  }, [scope, metrics, filteredData, fm]);

  const showSection = (key: ReportScope) => scope === 'all' || scope === key;

  const buildPdfAndCsvSections = () => {
    const pdfSections: FullReportPdfSection[] = [];
    const csvSections: { title: string; rows: Record<string, string | number>[]; totalsRow?: Record<string, string | number> }[] = [];

    if (showSection('finance') || scope === 'all') {
      const plRows = [
        ['Gross Sales Revenue', `${metrics.activeSales.length} invoices`, fm(metrics.grossSales)],
        ['Less: Cost of Goods Sold (COGS)', 'Landed SKU cost', fm(-metrics.cogs)],
        ['Gross Profit', `${metrics.grossSales ? Math.round((metrics.grossProfit / metrics.grossSales) * 100) : 0}% margin`, fm(metrics.grossProfit)],
        ['Less: Operating Expenses', `${filteredData.expenses.length} entries`, fm(-metrics.totalExpenses)],
        ['Less: Payroll Disbursements', `${filteredData.payrollRuns.length} runs`, fm(-metrics.totalPayroll)],
        ['Net Operating Profit', 'Bottom-line result', fm(metrics.netProfit)],
        ['Treasury Cash & Bank Balances', `${filteredData.accounts.length} accounts`, fm(metrics.treasuryBalance)],
      ];
      pdfSections.push({
        title: 'Executive Financial & Profit/Loss Summary',
        columns: [
          { label: 'Line Item', widthWeight: 2.2 },
          { label: 'Basis / Notes', widthWeight: 1.8 },
          { label: 'Amount', widthWeight: 1.2, align: 'right' },
        ],
        rows: plRows,
      });
      csvSections.push({
        title: 'Executive Financial & Profit/Loss Summary',
        rows: plRows.map((r) => ({ 'Line Item': r[0], 'Basis / Notes': r[1], Amount: r[2] })),
      });
    }

    if (showSection('sales')) {
      if (metrics.paymentMix.length > 0) {
        pdfSections.push({
          title: 'Collections by Payment Channel',
          columns: [
            { label: 'Payment Method', widthWeight: 2 },
            { label: 'Amount Collected', widthWeight: 1.5, align: 'right' },
            { label: 'Share (%)', widthWeight: 1, align: 'right' },
          ],
          rows: metrics.paymentMix.map((m) => [m.method, fm(m.amount), `${m.share}%`]),
        });
      }
      const rows = filteredData.sales.map((sale) => [
        sale.number,
        sale.customerName,
        branchName(sale.branchId),
        bizDate(sale.date),
        sale.employee || '—',
        sale.items.length,
        fm(sale.subtotal),
        fm(sale.discount),
        fm(sale.tax),
        fm(sale.total),
        fm(sale.paid),
        fm(Math.max(0, sale.total - sale.paid)),
        sale.status.toUpperCase(),
      ]);
      const totalsRow = [
        'TOTALS',
        `${metrics.activeSales.length} active`,
        '',
        '',
        '',
        '',
        fm(metrics.salesSubtotal),
        fm(metrics.salesDiscount),
        fm(metrics.salesTax),
        fm(metrics.grossSales),
        fm(metrics.salesCollected),
        fm(metrics.salesDue),
        '',
      ];
      pdfSections.push({
        title: 'Invoice & Sales Register',
        columns: [
          { label: 'Invoice #', widthWeight: 1.1 },
          { label: 'Customer', widthWeight: 1.9 },
          { label: 'Branch', widthWeight: 1.2 },
          { label: 'Date', widthWeight: 1.1 },
          { label: 'Cashier', widthWeight: 1.2 },
          { label: 'Items', widthWeight: 0.6, align: 'right' },
          { label: 'Subtotal', widthWeight: 1.0, align: 'right' },
          { label: 'Disc', widthWeight: 0.9, align: 'right' },
          { label: 'Tax', widthWeight: 0.9, align: 'right' },
          { label: 'Total', widthWeight: 1.1, align: 'right' },
          { label: 'Paid', widthWeight: 1.1, align: 'right' },
          { label: 'Due', widthWeight: 1.1, align: 'right' },
          { label: 'Status', widthWeight: 1.0, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Invoice & Sales Register',
        rows: filteredData.sales.map((sale) => ({
          'Invoice #': sale.number,
          Customer: sale.customerName,
          Branch: branchName(sale.branchId),
          Date: bizDate(sale.date),
          Cashier: sale.employee || '—',
          Items: sale.items.length,
          Subtotal: fm(sale.subtotal),
          Discount: fm(sale.discount),
          Tax: fm(sale.tax),
          Total: fm(sale.total),
          Paid: fm(sale.paid),
          Due: fm(Math.max(0, sale.total - sale.paid)),
          Status: sale.status.toUpperCase(),
        })),
        totalsRow: {
          'Invoice #': 'TOTALS',
          Customer: `${metrics.activeSales.length} active`,
          Branch: '',
          Date: '',
          Cashier: '',
          Items: '',
          Subtotal: fm(metrics.salesSubtotal),
          Discount: fm(metrics.salesDiscount),
          Tax: fm(metrics.salesTax),
          Total: fm(metrics.grossSales),
          Paid: fm(metrics.salesCollected),
          Due: fm(metrics.salesDue),
          Status: '',
        },
      });
    }

    if (showSection('quotations')) {
      const rows = filteredData.quotations.map((qt) => [
        qt.number,
        qt.customer,
        qt.branch,
        bizDate(qt.date),
        bizDate(qt.validUntil),
        (qt.saleMode || 'retail').toUpperCase(),
        fm(qt.total),
        qt.status.toUpperCase(),
      ]);
      const totalsRow = ['TOTALS', `${filteredData.quotations.length} quotes`, '', '', '', '', fm(metrics.quoteTotal), ''];
      pdfSections.push({
        title: 'Quotations Register',
        columns: [
          { label: 'Quote #', widthWeight: 1.2 },
          { label: 'Customer', widthWeight: 2.0 },
          { label: 'Branch', widthWeight: 1.3 },
          { label: 'Issued', widthWeight: 1.2 },
          { label: 'Valid Until', widthWeight: 1.2 },
          { label: 'Channel', widthWeight: 1.0 },
          { label: 'Quoted Total', widthWeight: 1.2, align: 'right' },
          { label: 'Status', widthWeight: 1.0, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Quotations Register',
        rows: filteredData.quotations.map((qt) => ({
          'Quote #': qt.number,
          Customer: qt.customer,
          Branch: qt.branch,
          Issued: bizDate(qt.date),
          'Valid Until': bizDate(qt.validUntil),
          Channel: (qt.saleMode || 'retail').toUpperCase(),
          'Quoted Total': fm(qt.total),
          Status: qt.status.toUpperCase(),
        })),
        totalsRow: {
          'Quote #': 'TOTALS',
          Customer: `${filteredData.quotations.length} quotes`,
          Branch: '',
          Issued: '',
          'Valid Until': '',
          Channel: '',
          'Quoted Total': fm(metrics.quoteTotal),
          Status: '',
        },
      });
    }

    if (showSection('purchases')) {
      const rows = filteredData.purchases.map((po) => [
        po.number,
        po.supplierName,
        warehouseMap.get(po.warehouseId) || 'Main',
        bizDate(po.date),
        po.items.length,
        fm(po.total),
        fm(po.paid),
        fm(Math.max(0, po.total - po.paid)),
        po.status.toUpperCase(),
      ]);
      const totalsRow = [
        'TOTALS',
        `${filteredData.purchases.length} POs`,
        '',
        '',
        '',
        fm(metrics.purchaseSpend),
        fm(metrics.purchasePaid),
        fm(metrics.purchaseDue),
        '',
      ];
      pdfSections.push({
        title: 'Purchases & Supplier Bills Register',
        columns: [
          { label: 'PO #', widthWeight: 1.2 },
          { label: 'Supplier', widthWeight: 2.0 },
          { label: 'Warehouse', widthWeight: 1.3 },
          { label: 'Date', widthWeight: 1.2 },
          { label: 'Items', widthWeight: 0.7, align: 'right' },
          { label: 'Total', widthWeight: 1.2, align: 'right' },
          { label: 'Paid', widthWeight: 1.2, align: 'right' },
          { label: 'Due', widthWeight: 1.2, align: 'right' },
          { label: 'Status', widthWeight: 1.0, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Purchases & Supplier Bills Register',
        rows: filteredData.purchases.map((po) => ({
          'PO #': po.number,
          Supplier: po.supplierName,
          Warehouse: warehouseMap.get(po.warehouseId) || 'Main',
          Date: bizDate(po.date),
          Items: po.items.length,
          Total: fm(po.total),
          Paid: fm(po.paid),
          Due: fm(Math.max(0, po.total - po.paid)),
          Status: po.status.toUpperCase(),
        })),
        totalsRow: {
          'PO #': 'TOTALS',
          Supplier: `${filteredData.purchases.length} POs`,
          Warehouse: '',
          Date: '',
          Items: '',
          Total: fm(metrics.purchaseSpend),
          Paid: fm(metrics.purchasePaid),
          Due: fm(metrics.purchaseDue),
          Status: '',
        },
      });
    }

    if (showSection('inventory')) {
      const rows = filteredData.products.map((p) => [
        p.sku,
        p.name,
        categoryMap.get(p.categoryId) || 'General',
        warehouseMap.get(p.warehouseId) || 'Main',
        `${p.stock} ${p.unit}`,
        fm(p.purchasePrice),
        fm(p.price),
        fm(p.stock * p.purchasePrice),
        fm(p.stock * p.price),
        getStockState(p).toUpperCase(),
      ]);
      const totalsRow = [
        'TOTALS',
        `${filteredData.products.length} SKUs`,
        '',
        '',
        `${metrics.invUnits.toLocaleString()} units`,
        '',
        '',
        fm(metrics.invCost),
        fm(metrics.invRetail),
        '',
      ];
      pdfSections.push({
        title: 'Inventory & Stock Valuation Register',
        columns: [
          { label: 'SKU', widthWeight: 1.0 },
          { label: 'Product', widthWeight: 2.2 },
          { label: 'Category', widthWeight: 1.3 },
          { label: 'Warehouse', widthWeight: 1.3 },
          { label: 'On Hand', widthWeight: 1.0, align: 'right' },
          { label: 'Cost', widthWeight: 1.0, align: 'right' },
          { label: 'Price', widthWeight: 1.0, align: 'right' },
          { label: 'Cost Val', widthWeight: 1.2, align: 'right' },
          { label: 'Retail Val', widthWeight: 1.2, align: 'right' },
          { label: 'State', widthWeight: 0.9, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Inventory & Stock Valuation Register',
        rows: filteredData.products.map((p) => ({
          SKU: p.sku,
          Product: p.name,
          Category: categoryMap.get(p.categoryId) || 'General',
          Warehouse: warehouseMap.get(p.warehouseId) || 'Main',
          'On Hand': `${p.stock} ${p.unit}`,
          'Unit Cost': fm(p.purchasePrice),
          'Retail Price': fm(p.price),
          'Cost Value': fm(p.stock * p.purchasePrice),
          'Retail Value': fm(p.stock * p.price),
          State: getStockState(p).toUpperCase(),
        })),
        totalsRow: {
          SKU: 'TOTALS',
          Product: `${filteredData.products.length} SKUs`,
          Category: '',
          Warehouse: '',
          'On Hand': `${metrics.invUnits.toLocaleString()} units`,
          'Unit Cost': '',
          'Retail Price': '',
          'Cost Value': fm(metrics.invCost),
          'Retail Value': fm(metrics.invRetail),
          State: '',
        },
      });
    }

    if (showSection('debts')) {
      const sumOrig = filteredData.debts.reduce((a, b) => a + b.original, 0);
      const sumPaid = filteredData.debts.reduce((a, b) => a + b.paid, 0);
      const sumBal = filteredData.debts.reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
      const rows = filteredData.debts.map((d) => {
        const bal = Math.max(0, d.original - d.paid);
        const st = bal <= 0 ? 'PAID' : d.paid > 0 ? 'PARTIAL' : 'OVERDUE';
        return [
          d.reference,
          d.partyName,
          d.type.toUpperCase(),
          branchName(d.branchId),
          bizDate(d.dueDate),
          getAgeingBucket(d.dueDate),
          fm(d.original),
          fm(d.paid),
          fm(bal),
          st,
        ];
      });
      const totalsRow = [
        'TOTALS',
        `${filteredData.debts.length} accounts`,
        '',
        '',
        '',
        '',
        fm(sumOrig),
        fm(sumPaid),
        fm(sumBal),
        '',
      ];
      pdfSections.push({
        title: 'Debts Register (Receivables & Payables)',
        columns: [
          { label: 'Ref #', widthWeight: 1.1 },
          { label: 'Party', widthWeight: 1.9 },
          { label: 'Type', widthWeight: 1.1 },
          { label: 'Branch', widthWeight: 1.2 },
          { label: 'Due Date', widthWeight: 1.1 },
          { label: 'Ageing', widthWeight: 0.9 },
          { label: 'Original', widthWeight: 1.1, align: 'right' },
          { label: 'Paid', widthWeight: 1.1, align: 'right' },
          { label: 'Balance Due', widthWeight: 1.2, align: 'right' },
          { label: 'Status', widthWeight: 0.9, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Debts Register (Receivables & Payables)',
        rows: filteredData.debts.map((d) => {
          const bal = Math.max(0, d.original - d.paid);
          const st = bal <= 0 ? 'PAID' : d.paid > 0 ? 'PARTIAL' : 'OVERDUE';
          return {
            'Ref #': d.reference,
            Party: d.partyName,
            Type: d.type.toUpperCase(),
            Branch: branchName(d.branchId),
            'Due Date': bizDate(d.dueDate),
            Ageing: getAgeingBucket(d.dueDate),
            Original: fm(d.original),
            Paid: fm(d.paid),
            'Balance Due': fm(bal),
            Status: st,
          };
        }),
        totalsRow: {
          'Ref #': 'TOTALS',
          Party: `${filteredData.debts.length} accounts`,
          Type: '',
          Branch: '',
          'Due Date': '',
          Ageing: '',
          Original: fm(sumOrig),
          Paid: fm(sumPaid),
          'Balance Due': fm(sumBal),
          Status: '',
        },
      });
    }

    if (showSection('expenses')) {
      const rows = filteredData.expenses.map((ex) => [
        bizDate(ex.date),
        expCategoryMap.get(ex.categoryId) || 'General',
        ex.payee,
        ex.note || '—',
        branchName(ex.branchId),
        accountMap.get(ex.accountId)?.name || 'Cash',
        fm(ex.amount),
      ]);
      const totalsRow = ['TOTALS', `${filteredData.expenses.length} expenses`, '', '', '', '', fm(metrics.totalExpenses)];
      pdfSections.push({
        title: 'Operating Expenses Register',
        columns: [
          { label: 'Date', widthWeight: 1.1 },
          { label: 'Category', widthWeight: 1.4 },
          { label: 'Payee', widthWeight: 1.6 },
          { label: 'Description', widthWeight: 2.0 },
          { label: 'Branch', widthWeight: 1.2 },
          { label: 'Account', widthWeight: 1.2 },
          { label: 'Amount', widthWeight: 1.2, align: 'right' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Operating Expenses Register',
        rows: filteredData.expenses.map((ex) => ({
          Date: bizDate(ex.date),
          Category: expCategoryMap.get(ex.categoryId) || 'General',
          Payee: ex.payee,
          Description: ex.note || '—',
          Branch: branchName(ex.branchId),
          Account: accountMap.get(ex.accountId)?.name || 'Cash',
          Amount: fm(ex.amount),
        })),
        totalsRow: {
          Date: 'TOTALS',
          Category: `${filteredData.expenses.length} expenses`,
          Payee: '',
          Description: '',
          Branch: '',
          Account: '',
          Amount: fm(metrics.totalExpenses),
        },
      });
    }

    if (showSection('customers')) {
      const spendMap = new Map<string, { orders: number; total: number; paid: number }>();
      filteredData.sales.filter((x) => x.status !== 'cancelled').forEach((sale) => {
        const cur = spendMap.get(sale.customerId) || { orders: 0, total: 0, paid: 0 };
        spendMap.set(sale.customerId, {
          orders: cur.orders + 1,
          total: cur.total + sale.total,
          paid: cur.paid + sale.paid,
        });
      });
      const rows = filteredData.customers.map((c) => {
        const st = spendMap.get(c.id) || { orders: 0, total: 0, paid: 0 };
        return [
          c.name,
          c.phone || '—',
          st.orders,
          fm(st.total),
          fm(st.paid),
          fm(Math.max(0, st.total - st.paid + c.openingBalance)),
          c.loyaltyPoints,
        ];
      });
      pdfSections.push({
        title: 'Customers Summary',
        columns: [
          { label: 'Customer', widthWeight: 2.0 },
          { label: 'Phone', widthWeight: 1.4 },
          { label: 'Orders', widthWeight: 0.8, align: 'right' },
          { label: 'Period Spend', widthWeight: 1.2, align: 'right' },
          { label: 'Paid', widthWeight: 1.2, align: 'right' },
          { label: 'Balance', widthWeight: 1.2, align: 'right' },
          { label: 'Loyalty Pts', widthWeight: 0.9, align: 'right' },
        ],
        rows,
      });
      csvSections.push({
        title: 'Customers Summary',
        rows: rows.map((r) => ({
          Customer: r[0],
          Phone: r[1],
          Orders: r[2],
          'Period Spend': r[3],
          Paid: r[4],
          Balance: r[5],
          'Loyalty Pts': r[6],
        })),
      });
    }

    if (showSection('suppliers')) {
      const supMap = new Map<string, { orders: number; total: number; paid: number }>();
      filteredData.purchases.forEach((po) => {
        const cur = supMap.get(po.supplierId) || { orders: 0, total: 0, paid: 0 };
        supMap.set(po.supplierId, {
          orders: cur.orders + 1,
          total: cur.total + po.total,
          paid: cur.paid + po.paid,
        });
      });
      const rows = filteredData.suppliers.map((sup) => {
        const st = supMap.get(sup.id) || { orders: 0, total: 0, paid: 0 };
        return [
          sup.company || sup.name,
          sup.phone || '—',
          st.orders,
          fm(st.total),
          fm(st.paid),
          fm(Math.max(0, st.total - st.paid + sup.openingBalance)),
        ];
      });
      pdfSections.push({
        title: 'Suppliers Summary',
        columns: [
          { label: 'Supplier', widthWeight: 2.2 },
          { label: 'Phone', widthWeight: 1.4 },
          { label: 'POs', widthWeight: 0.8, align: 'right' },
          { label: 'Purchase Volume', widthWeight: 1.3, align: 'right' },
          { label: 'Paid', widthWeight: 1.2, align: 'right' },
          { label: 'Open Payable', widthWeight: 1.3, align: 'right' },
        ],
        rows,
      });
      csvSections.push({
        title: 'Suppliers Summary',
        rows: rows.map((r) => ({
          Supplier: r[0],
          Phone: r[1],
          POs: r[2],
          'Purchase Volume': r[3],
          Paid: r[4],
          'Open Payable': r[5],
        })),
      });
    }

    if (showSection('employees')) {
      const rows = filteredData.employees.map((e) => [
        e.name,
        e.jobTitle,
        branchName(e.branchId),
        e.employmentType,
        fm(e.salary),
        fm(e.allowances),
        fm(e.salary + e.allowances),
        e.status.toUpperCase(),
      ]);
      const totBase = filteredData.employees.reduce((a, b) => a + b.salary, 0);
      const totAllow = filteredData.employees.reduce((a, b) => a + b.allowances, 0);
      const totalsRow = [
        'TOTALS',
        `${filteredData.employees.length} staff`,
        '',
        '',
        fm(totBase),
        fm(totAllow),
        fm(totBase + totAllow),
        '',
      ];
      pdfSections.push({
        title: 'Employees & Compensation Summary',
        columns: [
          { label: 'Employee', widthWeight: 1.8 },
          { label: 'Role / Title', widthWeight: 1.6 },
          { label: 'Branch', widthWeight: 1.3 },
          { label: 'Type', widthWeight: 1.1 },
          { label: 'Basic Salary', widthWeight: 1.2, align: 'right' },
          { label: 'Allowances', widthWeight: 1.1, align: 'right' },
          { label: 'Gross Pay', widthWeight: 1.2, align: 'right' },
          { label: 'Status', widthWeight: 0.9, align: 'center' },
        ],
        rows,
        totalsRow,
      });
      csvSections.push({
        title: 'Employees & Compensation Summary',
        rows: filteredData.employees.map((e) => ({
          Employee: e.name,
          'Role / Title': e.jobTitle,
          Branch: branchName(e.branchId),
          Type: e.employmentType,
          'Basic Salary': fm(e.salary),
          Allowances: fm(e.allowances),
          'Gross Pay': fm(e.salary + e.allowances),
          Status: e.status.toUpperCase(),
        })),
        totalsRow: {
          Employee: 'TOTALS',
          'Role / Title': `${filteredData.employees.length} staff`,
          Branch: '',
          Type: '',
          'Basic Salary': fm(totBase),
          Allowances: fm(totAllow),
          'Gross Pay': fm(totBase + totAllow),
          Status: '',
        },
      });
    }

    return { pdfSections, csvSections };
  };

  const dailyBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { date: string; invoices: number; sales: number; collected: number; purchases: number; expenses: number }
    >();
    const ensure = (iso: string | undefined) => {
      const d = (iso || '').slice(0, 10) || todayIso;
      let row = map.get(d);
      if (!row) {
        row = { date: d, invoices: 0, sales: 0, collected: 0, purchases: 0, expenses: 0 };
        map.set(d, row);
      }
      return row;
    };
    filteredData.sales
      .filter((x) => x.status !== 'cancelled' && x.orderStatus !== 'cancelled' && x.orderStatus !== 'draft')
      .forEach((sale) => {
        const r = ensure(sale.date);
        r.invoices += 1;
        r.sales += sale.total;
        r.collected += sale.paid;
      });
    filteredData.purchases
      .filter((x) => x.status !== 'draft')
      .forEach((po) => {
        const r = ensure(po.date);
        r.purchases += po.total;
      });
    filteredData.expenses.forEach((ex) => {
      const r = ensure(ex.date);
      r.expenses += ex.amount;
    });
    return Array.from(map.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((r) => ({
        ...r,
        netCashflow: +(r.collected - r.expenses - r.purchases).toFixed(2),
      }));
  }, [filteredData.sales, filteredData.purchases, filteredData.expenses, todayIso]);

  const handleExportExcel = () => {
    const rows =
      dailyBreakdown.length > 0
        ? dailyBreakdown.map((d) => ({
            Date: d.date,
            Invoices: d.invoices,
            'Gross Sales': fm(d.sales),
            Collected: fm(d.collected),
            Purchases: fm(d.purchases),
            Expenses: fm(d.expenses),
            'Net Cashflow': fm(d.netCashflow),
          }))
        : [
            {
              Date: startDate || todayIso,
              Invoices: 0,
              'Gross Sales': fm(0),
              Collected: fm(0),
              Purchases: fm(0),
              Expenses: fm(0),
              'Net Cashflow': fm(0),
            },
          ];
    exportExcelWithLogo(`daily-report-${startDate || 'all'}-${endDate || 'now'}`, rows, {
      businessName: activeOrg.name,
      businessLogo: s.business.logo,
      businessCity: activeOrg.city || s.business.city,
      businessPhone: s.business.phone,
      reportTitle: `Generated Daily Report (${periodLabel})`,
      generatedBy: activeUser.name,
      periodLabel,
      summaryLines: reportKpis,
    });
    toast.success('Daily report exported to Excel');
  };

  const handleExportPdf = async (share = false) => {
    const { pdfSections } = buildPdfAndCsvSections();
    const mode = await exportFullBusinessReportPdf({
      businessName: activeOrg.name,
      businessCity: activeOrg.city || s.business.city,
      businessPhone: s.business.phone,
      generatedBy: activeUser.name,
      reportTitle: scopeTitle.toUpperCase(),
      periodLabel,
      kpis: reportKpis,
      sections: pdfSections,
      filename: `generated-report-${scope}-${startDate || 'all'}-${endDate || 'now'}.pdf`,
      share,
    });
    toast.success(mode === 'shared' ? 'Generated report PDF shared' : 'Generated report PDF downloaded');
  };

  const handleExportCsv = () => {
    const { csvSections } = buildPdfAndCsvSections();
    const nonEmpty = csvSections.filter((sec) => sec.rows.length > 0);
    if (nonEmpty.length === 0) {
      toast.error('No records found in selected filter range to export');
      return;
    }
    const meta = {
      businessName: activeOrg.name,
      businessCity: activeOrg.city || s.business.city,
      businessPhone: s.business.phone,
      reportTitle: scopeTitle.toUpperCase(),
      generatedBy: activeUser.name,
      periodLabel,
      summaryLines: reportKpis,
    };
    const fname = `generated-report-${scope}-${startDate || 'all'}-${endDate || 'now'}.csv`;
    if (nonEmpty.length === 1) {
      exportCsv(fname, nonEmpty[0].rows, { ...meta, totalsRow: nonEmpty[0].totalsRow });
    } else {
      exportMultiSectionCsv(fname, nonEmpty, meta);
    }
    toast.success('Generated report exported to CSV');
  };

  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const businessMetaLine = [activeOrg.city || s.business.city, s.business.phone].filter(Boolean).join(' - ');

  return (
    <div className="space-y-6 print:space-y-2">
      <div className="print:hidden">
        <PageHeader
          kicker="REPORTS · DAILY GENERATOR"
          title="Generated Daily Business Report"
          subtitle="Dynamic daily & date-range report across sales, purchases, inventory, expenses, debts, and cashflow."
          actions={
            <>
              <BizButton variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print
              </BizButton>
              <BizButton variant="outline" onClick={handleExportExcel}>
                <FileSpreadsheet className="h-4 w-4" />
                Export Excel
              </BizButton>
              <BizButton variant="outline" onClick={handleExportCsv}>
                <FileSpreadsheet className="h-4 w-4" />
                Export CSV
              </BizButton>
              <BizButton variant="outline" onClick={() => handleExportPdf(true)}>
                <Share2 className="h-4 w-4" />
                Share PDF
              </BizButton>
              <BizButton onClick={() => handleExportPdf(false)}>
                <Download className="h-4 w-4" />
                Export PDF
              </BizButton>
            </>
          }
        />
      </div>

      {/* Filters Panel */}
      <div className="gp-card p-4 sm:p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
            <Filter className="h-3.5 w-3.5 text-primary" />
            Report Filters &amp; Date Range
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftDay(-1)}
              title="Previous Day"
              className="px-2 py-1 rounded-lg text-xs font-semibold border border-border bg-background text-foreground hover:bg-muted inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev Day
            </button>
            <button
              type="button"
              onClick={() => shiftDay(1)}
              title="Next Day"
              className="px-2 py-1 rounded-lg text-xs font-semibold border border-border bg-background text-foreground hover:bg-muted inline-flex items-center gap-1 cursor-pointer"
            >
              Next Day
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            {(
              [
                ['today', 'Today'],
                ['yesterday', 'Yesterday'],
                ['7d', 'Last 7 Days'],
                ['month', 'This Month'],
                ['30d', 'Last 30 Days'],
                ['90d', 'Last 90 Days'],
                ['year', 'This Year'],
                ['all', 'All Time'],
              ] as [PresetKey, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyPreset(k)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  preset === k
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="space-y-1.5">
            <label className="gp-label flex items-center gap-1.5">
              <Calendar className="h-3 w-3" /> Date Start
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPreset('custom');
              }}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label className="gp-label flex items-center gap-1.5">
              <Calendar className="h-3 w-3" /> Date End
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPreset('custom');
              }}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>
          <div className="space-y-1.5">
            <label className="gp-label">Report Information Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as ReportScope)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              {SCOPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="gp-label">Branch</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="all">All Branches</option>
              {s.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
          <div className="space-y-1.5">
            <label className="gp-label">Channel</label>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'all' | 'retail' | 'wholesale')}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="all">All Channels (Retail &amp; Wholesale)</option>
              <option value="retail">Retail Only</option>
              <option value="wholesale">Wholesale Only</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="gp-label">Status Filter</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="all">All Statuses</option>
              <option value="settled">Paid / Accepted / Received / Active</option>
              <option value="partial">Partial / Ordered / Sent</option>
              <option value="unpaid">Unpaid / Overdue / Pending / Low</option>
              <option value="draft">Draft</option>
              <option value="cancelled">Cancelled / Expired / Out of Stock</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="gp-label">Payment Method</label>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            >
              <option value="all">All Payment Methods</option>
              <option value="cash">Cash</option>
              <option value="zaad">ZAAD</option>
              <option value="edahab">eDahab</option>
              <option value="bank">Bank Transfer</option>
              <option value="card">Card</option>
              <option value="credit">Credit</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer, SKU, ref..."
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
              />
            </div>
            <BizButton variant="outline" onClick={resetFilters} title="Reset filters">
              <RotateCcw className="h-4 w-4" />
            </BizButton>
          </div>
        </div>
      </div>

      {/* Report Document Sheet — Clean Invoice Sheet Design */}
      <div
        id="biz-generated-report-sheet"
        className="gp-card overflow-hidden bg-white text-slate-900 border border-slate-200 print:border-0 print:shadow-none"
      >
        <div className="h-1.5 w-full bg-[#FF5A00]" />
        <div className="bg-white text-slate-900 px-4 py-5 sm:px-8 sm:py-6 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              {s.business.logo ? (
                <img
                  src={s.business.logo}
                  alt={activeOrg.name}
                  className="h-11 w-11 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="h-11 w-11 rounded-lg bg-[#FF5A00] text-white font-extrabold text-lg flex items-center justify-center shrink-0">
                  {(activeOrg.name || 'G').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-0.5">
                <div className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">{activeOrg.name}</div>
                <div className="text-xs text-slate-500">
                  {businessMetaLine || 'Business OS · Financial & Operational Summary'}
                </div>
              </div>
            </div>
            <div className="sm:text-right text-xs text-slate-500 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#FF5A00]">
                GENERATED DAILY REPORT
              </div>
              <div className="text-sm font-extrabold text-slate-900">{scopeTitle}</div>
              <div>
                Period: <span className="font-semibold text-slate-800">{periodLabel}</span> · Generated:{' '}
                <span className="font-semibold text-slate-800">{nowStr}</span> · By {activeUser.name}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-8 space-y-6 sm:space-y-7">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {reportKpis.map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-slate-200 bg-slate-50/85 px-4 py-3.5 space-y-1"
              >
                <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  {k.label}
                </div>
                <div className="text-lg font-extrabold text-slate-900 tabular">{k.value}</div>
                {k.hint && <div className="text-[11px] text-slate-500">{k.hint}</div>}
              </div>
            ))}
          </div>

          {/* Dynamic Daily Breakdown Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Daily Summary Breakdown ({dailyBreakdown.length} {dailyBreakdown.length === 1 ? 'Day' : 'Days'})
              </h3>
              <span className="text-[11px] text-slate-500 print:hidden">
                Click any date row to filter to that single day
              </span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold uppercase border-b-2 border-[#FF5A00]">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Invoices</th>
                    <th className="py-2.5 px-3 text-right">Gross Sales</th>
                    <th className="py-2.5 px-3 text-right">Collected</th>
                    <th className="py-2.5 px-3 text-right">Purchases</th>
                    <th className="py-2.5 px-3 text-right">Expenses</th>
                    <th className="py-2.5 px-3 text-right">Net Cashflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dailyBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-5 px-3 text-center text-slate-500">
                        No transactions recorded for {periodLabel}. Try another date or click Prev Day / All Time.
                      </td>
                    </tr>
                  ) : (
                    dailyBreakdown.map((d) => (
                      <tr
                        key={d.date}
                        onClick={() => {
                          setStartDate(d.date);
                          setEndDate(d.date);
                          setPreset(d.date === todayIso ? 'today' : 'custom');
                        }}
                        className="hover:bg-orange-50/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-900 tabular">{bizDate(d.date)}</td>
                        <td className="py-2.5 px-3 text-right tabular">{d.invoices}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular">{fm(d.sales)}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-700 font-semibold tabular">{fm(d.collected)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-700 tabular">{fm(d.purchases)}</td>
                        <td className="py-2.5 px-3 text-right text-rose-600 tabular">{fm(d.expenses)}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-bold tabular ${
                            d.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {fm(d.netCashflow)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 1. Executive P&L & Payment Mix */}
          {(showSection('finance') || scope === 'all') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                  Executive Profit &amp; Loss Statement
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                        <th className="py-2.5 px-3">Account / Line</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      <tr>
                        <td className="py-2 px-3 font-medium">Gross Sales Revenue ({metrics.activeSales.length} invoices)</td>
                        <td className="py-2 px-3 text-right font-semibold tabular">{fm(metrics.grossSales)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 text-slate-600">Cost of Goods Sold (COGS)</td>
                        <td className="py-2 px-3 text-right text-rose-600 tabular">-{fm(metrics.cogs)}</td>
                      </tr>
                      <tr className="bg-slate-50 font-semibold">
                        <td className="py-2 px-3">Gross Profit</td>
                        <td className="py-2 px-3 text-right text-emerald-700 tabular">{fm(metrics.grossProfit)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 text-slate-600">Operating Expenses ({filteredData.expenses.length})</td>
                        <td className="py-2 px-3 text-right text-rose-600 tabular">-{fm(metrics.totalExpenses)}</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 text-slate-600">Payroll Runs ({filteredData.payrollRuns.length})</td>
                        <td className="py-2 px-3 text-right text-rose-600 tabular">-{fm(metrics.totalPayroll)}</td>
                      </tr>
                      <tr className="bg-blue-50 text-blue-950 font-extrabold">
                        <td className="py-2.5 px-3">NET OPERATING PROFIT</td>
                        <td className="py-2.5 px-3 text-right tabular">{fm(metrics.netProfit)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                  Collections by Payment Channel &amp; Treasury Accounts
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                        <th className="py-2.5 px-3">Channel / Account</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3 text-right">Share / Branch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {metrics.paymentMix.map((m) => (
                        <tr key={m.method}>
                          <td className="py-2 px-3 font-semibold">{m.method} Collections</td>
                          <td className="py-2 px-3 text-right font-semibold tabular">{fm(m.amount)}</td>
                          <td className="py-2 px-3 text-right tabular">{m.share}%</td>
                        </tr>
                      ))}
                      {filteredData.accounts.map((acc) => (
                        <tr key={acc.id} className="bg-slate-50/70">
                          <td className="py-2 px-3 font-medium">{acc.name} (Treasury)</td>
                          <td className="py-2 px-3 text-right font-semibold tabular">{fm(acc.openingBalance)}</td>
                          <td className="py-2 px-3 text-right text-slate-500">{branchName(acc.branchId)}</td>
                        </tr>
                      ))}
                      {metrics.paymentMix.length === 0 && filteredData.accounts.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-slate-400">
                            No payment or treasury records in selected filter range.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. Sales & Invoices Register */}
          {showSection('sales') && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                  Invoice &amp; Sales Register ({filteredData.sales.length})
                </h3>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">Invoice #</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Cashier</th>
                      <th className="py-2.5 px-3 text-right">Items</th>
                      <th className="py-2.5 px-3 text-right">Subtotal</th>
                      <th className="py-2.5 px-3 text-right">Disc</th>
                      <th className="py-2.5 px-3 text-right">Tax</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Due</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.sales.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="py-6 text-center text-slate-400">
                          No sales invoices matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.sales.map((sale) => (
                          <tr key={sale.id} className="hover:bg-slate-50/80">
                            <td className="py-2 px-3 font-semibold text-slate-900">{sale.number}</td>
                            <td className="py-2 px-3">{sale.customerName}</td>
                            <td className="py-2 px-3 text-slate-600">{branchName(sale.branchId)}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{bizDate(sale.date)}</td>
                            <td className="py-2 px-3 text-slate-600">{sale.employee || '—'}</td>
                            <td className="py-2 px-3 text-right tabular">{sale.items.length}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(sale.subtotal)}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(sale.discount)}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(sale.tax)}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(sale.total)}</td>
                            <td className="py-2 px-3 text-right tabular text-emerald-700">{fm(sale.paid)}</td>
                            <td className="py-2 px-3 text-right tabular text-rose-600">{fm(Math.max(0, sale.total - sale.paid))}</td>
                            <td className="py-2 px-3 text-center"><StatusBadge status={sale.status} /></td>
                          </tr>
                        ))}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{metrics.activeSales.length} active</td>
                          <td colSpan={4} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.salesSubtotal)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.salesDiscount)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.salesTax)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.grossSales)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.salesCollected)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.salesDue)}</td>
                          <td />
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. Quotations Register */}
          {showSection('quotations') && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Quotations Register ({filteredData.quotations.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">Quote #</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Issued</th>
                      <th className="py-2.5 px-3">Valid Until</th>
                      <th className="py-2.5 px-3">Channel</th>
                      <th className="py-2.5 px-3 text-right">Quoted Total</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.quotations.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-400">
                          No quotations matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.quotations.map((qt) => (
                          <tr key={qt.id}>
                            <td className="py-2 px-3 font-semibold">{qt.number}</td>
                            <td className="py-2 px-3">{qt.customer}</td>
                            <td className="py-2 px-3 text-slate-600">{qt.branch}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{bizDate(qt.date)}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{bizDate(qt.validUntil)}</td>
                            <td className="py-2 px-3 uppercase">{qt.saleMode || 'retail'}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(qt.total)}</td>
                            <td className="py-2 px-3 text-center"><StatusBadge status={qt.status} /></td>
                          </tr>
                        ))}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{filteredData.quotations.length} quotes</td>
                          <td colSpan={4} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.quoteTotal)}</td>
                          <td />
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. Purchases Register */}
          {showSection('purchases') && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Purchases &amp; Supplier Bills Register ({filteredData.purchases.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">PO #</th>
                      <th className="py-2.5 px-3">Supplier</th>
                      <th className="py-2.5 px-3">Warehouse</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Items</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Due</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.purchases.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-6 text-center text-slate-400">
                          No purchase orders matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.purchases.map((po) => (
                          <tr key={po.id}>
                            <td className="py-2 px-3 font-semibold">{po.number}</td>
                            <td className="py-2 px-3">{po.supplierName}</td>
                            <td className="py-2 px-3 text-slate-600">{warehouseMap.get(po.warehouseId) || 'Main'}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{bizDate(po.date)}</td>
                            <td className="py-2 px-3 text-right tabular">{po.items.length}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(po.total)}</td>
                            <td className="py-2 px-3 text-right tabular text-emerald-700">{fm(po.paid)}</td>
                            <td className="py-2 px-3 text-right tabular text-rose-600">{fm(Math.max(0, po.total - po.paid))}</td>
                            <td className="py-2 px-3 text-center"><StatusBadge status={po.status} /></td>
                          </tr>
                        ))}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{filteredData.purchases.length} POs</td>
                          <td colSpan={3} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.purchaseSpend)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.purchasePaid)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.purchaseDue)}</td>
                          <td />
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. Inventory Valuation Register */}
          {showSection('inventory') && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Inventory &amp; Stock Valuation Register ({filteredData.products.length} SKUs)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Warehouse</th>
                      <th className="py-2.5 px-3 text-right">On Hand</th>
                      <th className="py-2.5 px-3 text-right">Unit Cost</th>
                      <th className="py-2.5 px-3 text-right">Retail Price</th>
                      <th className="py-2.5 px-3 text-right">Cost Value</th>
                      <th className="py-2.5 px-3 text-right">Retail Value</th>
                      <th className="py-2.5 px-3 text-center">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.products.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-400">
                          No inventory SKUs matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.products.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 px-3 font-mono text-slate-600">{p.sku}</td>
                            <td className="py-2 px-3 font-semibold">{p.name}</td>
                            <td className="py-2 px-3 text-slate-600">{categoryMap.get(p.categoryId) || 'General'}</td>
                            <td className="py-2 px-3 text-slate-600">{warehouseMap.get(p.warehouseId) || 'Main'}</td>
                            <td className="py-2 px-3 text-right tabular">{p.stock} {p.unit}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(p.purchasePrice)}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(p.price)}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(p.stock * p.purchasePrice)}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(p.stock * p.price)}</td>
                            <td className="py-2 px-3 text-center"><StatusBadge status={getStockState(p)} /></td>
                          </tr>
                        ))}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{filteredData.products.length} SKUs</td>
                          <td colSpan={2} />
                          <td className="py-2.5 px-3 text-right tabular">{metrics.invUnits.toLocaleString()} units</td>
                          <td colSpan={2} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.invCost)}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.invRetail)}</td>
                          <td />
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. Debts Register */}
          {showSection('debts') && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Debts Register — Receivables &amp; Payables ({filteredData.debts.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">Ref #</th>
                      <th className="py-2.5 px-3">Party</th>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Due Date</th>
                      <th className="py-2.5 px-3">Ageing</th>
                      <th className="py-2.5 px-3 text-right">Original</th>
                      <th className="py-2.5 px-3 text-right">Paid</th>
                      <th className="py-2.5 px-3 text-right">Balance Due</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.debts.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-6 text-center text-slate-400">
                          No debt accounts matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.debts.map((d) => {
                          const bal = Math.max(0, d.original - d.paid);
                          const st = bal <= 0 ? 'paid' : d.paid > 0 ? 'partial' : 'overdue';
                          return (
                            <tr key={d.id}>
                              <td className="py-2 px-3 font-semibold">{d.reference}</td>
                              <td className="py-2 px-3">{d.partyName}</td>
                              <td className="py-2 px-3 uppercase">{d.type}</td>
                              <td className="py-2 px-3 text-slate-600">{branchName(d.branchId)}</td>
                              <td className="py-2 px-3 whitespace-nowrap">{bizDate(d.dueDate)}</td>
                              <td className="py-2 px-3">{getAgeingBucket(d.dueDate)}</td>
                              <td className="py-2 px-3 text-right tabular">{fm(d.original)}</td>
                              <td className="py-2 px-3 text-right tabular text-emerald-700">{fm(d.paid)}</td>
                              <td className="py-2 px-3 text-right font-semibold tabular text-rose-600">{fm(bal)}</td>
                              <td className="py-2 px-3 text-center"><StatusBadge status={st} /></td>
                            </tr>
                          );
                        })}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{filteredData.debts.length} accounts</td>
                          <td colSpan={4} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(filteredData.debts.reduce((a, b) => a + b.original, 0))}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(filteredData.debts.reduce((a, b) => a + b.paid, 0))}</td>
                          <td className="py-2.5 px-3 text-right tabular">{fm(filteredData.debts.reduce((a, b) => a + Math.max(0, b.original - b.paid), 0))}</td>
                          <td />
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 7. Expenses Register */}
          {showSection('expenses') && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                Operating Expenses Register ({filteredData.expenses.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Payee</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3">Branch</th>
                      <th className="py-2.5 px-3">Account</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredData.expenses.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400">
                          No expense entries matching selected filters.
                        </td>
                      </tr>
                    ) : (
                      <>
                        {filteredData.expenses.map((ex) => (
                          <tr key={ex.id}>
                            <td className="py-2 px-3 whitespace-nowrap">{bizDate(ex.date)}</td>
                            <td className="py-2 px-3 font-medium">{expCategoryMap.get(ex.categoryId) || 'General'}</td>
                            <td className="py-2 px-3">{ex.payee}</td>
                            <td className="py-2 px-3 text-slate-600">{ex.note || '—'}</td>
                            <td className="py-2 px-3 text-slate-600">{branchName(ex.branchId)}</td>
                            <td className="py-2 px-3 text-slate-600">{accountMap.get(ex.accountId)?.name || 'Cash'}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular text-rose-600">{fm(ex.amount)}</td>
                          </tr>
                        ))}
                        <tr className="bg-blue-50 text-blue-950 font-extrabold border-t border-blue-200">
                          <td className="py-2.5 px-3">TOTALS</td>
                          <td className="py-2.5 px-3">{filteredData.expenses.length} expenses</td>
                          <td colSpan={4} />
                          <td className="py-2.5 px-3 text-right tabular">{fm(metrics.totalExpenses)}</td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8. Customers, Suppliers & Employees */}
          {(showSection('customers') || showSection('suppliers') || showSection('employees')) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {showSection('customers') && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                    Customers Summary ({filteredData.customers.length})
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                          <th className="py-2 px-3">Customer</th>
                          <th className="py-2 px-3">Phone</th>
                          <th className="py-2 px-3 text-right">Credit Limit</th>
                          <th className="py-2 px-3 text-right">Loyalty Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredData.customers.map((c) => (
                          <tr key={c.id}>
                            <td className="py-2 px-3 font-semibold">{c.name}</td>
                            <td className="py-2 px-3 text-slate-600">{c.phone || '—'}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(c.creditLimit)}</td>
                            <td className="py-2 px-3 text-right tabular">{c.loyaltyPoints}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {showSection('suppliers') && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                    Suppliers Summary ({filteredData.suppliers.length})
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                          <th className="py-2 px-3">Supplier / Company</th>
                          <th className="py-2 px-3">Phone</th>
                          <th className="py-2 px-3 text-right">Opening Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredData.suppliers.map((sup) => (
                          <tr key={sup.id}>
                            <td className="py-2 px-3 font-semibold">{sup.company || sup.name}</td>
                            <td className="py-2 px-3 text-slate-600">{sup.phone || '—'}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(sup.openingBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {showSection('employees') && (
                <div className="space-y-2.5 lg:col-span-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-slate-900">
                    Employees &amp; Payroll Summary ({filteredData.employees.length} Staff · {filteredData.payrollRuns.length} Runs)
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 font-bold uppercase border-b border-slate-200">
                          <th className="py-2 px-3">Employee</th>
                          <th className="py-2 px-3">Job Title</th>
                          <th className="py-2 px-3">Branch</th>
                          <th className="py-2 px-3 text-right">Basic</th>
                          <th className="py-2 px-3 text-right">Allowances</th>
                          <th className="py-2 px-3 text-right">Gross</th>
                          <th className="py-2 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredData.employees.map((e) => (
                          <tr key={e.id}>
                            <td className="py-2 px-3 font-semibold">{e.name}</td>
                            <td className="py-2 px-3">{e.jobTitle}</td>
                            <td className="py-2 px-3 text-slate-600">{branchName(e.branchId)}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(e.salary)}</td>
                            <td className="py-2 px-3 text-right tabular">{fm(e.allowances)}</td>
                            <td className="py-2 px-3 text-right font-semibold tabular">{fm(e.salary + e.allowances)}</td>
                            <td className="py-2 px-3 text-center"><StatusBadge status={e.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer matching PDF layout */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-400">
            <span>{activeOrg.name} - {scopeTitle}</span>
            <span>Prepared by {activeUser.name} · {nowStr}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
