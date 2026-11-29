import {
  exportCsv as baseExportCsv,
  exportElementPdf as baseExportElementPdf,
  exportExcel as baseExportExcel,
  exportExcelWithLogo as baseExportExcelWithLogo,
  exportMultiSectionCsv as baseExportMultiSectionCsv,
  timeAgo as baseTimeAgo,
} from '@/src/lib/format';
export type { CsvExportMeta } from '@/src/lib/format';

export type BizCurrency = 'USD' | 'SOS' | 'SLS' | 'EUR' | 'GBP' | 'AED';

export const BIZ_CURRENCY_RATES: Record<BizCurrency, number> = {
  USD: 1,
  SOS: 570,
  SLS: 8500,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
};

export const BIZ_CURRENCY_SYMBOLS: Record<BizCurrency, string> = {
  USD: '$',
  SOS: 'SOS ',
  SLS: 'SLS ',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
};

export function bizMoney(amountUsd: number, currency: BizCurrency = 'USD', customRates?: Partial<Record<BizCurrency, number>>): string {
  const rate = customRates?.[currency] ?? BIZ_CURRENCY_RATES[currency] ?? 1;
  const val = (Number.isFinite(amountUsd) ? amountUsd : 0) * rate;
  const zeroDec = currency === 'SOS' || currency === 'SLS';
  const formatted = Math.abs(val).toLocaleString('en-US', {
    minimumFractionDigits: zeroDec ? 0 : 2,
    maximumFractionDigits: zeroDec ? 0 : 2,
  });
  return `${val < 0 ? '-' : ''}${BIZ_CURRENCY_SYMBOLS[currency]}${formatted}`;
}

export function bizDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function bizDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${bizDate(iso)} · ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function statusTone(raw: string): StatusTone {
  const v = (raw || '').toLowerCase();
  if ([
    'paid', 'active', 'completed', 'approved', 'received', 'posted', 'in_stock', 'in',
    'present', 'checked_in', 'open_ok', 'connected', 'synced', 'healthy', 'closed', 'verified', 'done',
    'fully_received', 'stock_posted', 'inspected', 'passed',
  ].includes(v)) {
    return 'success';
  }
  if ([
    'partial', 'pending', 'ordered', 'in_transit', 'low', 'low_stock', 'draft',
    'onleave', 'scheduled', 'in_progress', 'late', 'expiring', 'needs service', 'trial', 'open',
    'pending_approval', 'pending_delivery', 'receiving', 'partially_received', 'partial_damage',
  ].includes(v)) {
    return 'warning';
  }
  if ([
    'unpaid', 'overdue', 'cancelled', 'out', 'out_of_stock', 'expired', 'rejected',
    'absent', 'inactive', 'suspended', 'poor', 'critical', 'high', 'failed',
  ].includes(v)) {
    return 'danger';
  }
  if (['sent', 'accepted', 'medium', 'transfer', 'income'].includes(v)) {
    return 'info';
  }
  return 'neutral';
}

export function humanizeStatus(raw: string): string {
  if (!raw) return '—';
  const map: Record<string, string> = {
    in: 'In stock',
    low: 'Low stock',
    out: 'Out of stock',
    onleave: 'On leave',
    in_transit: 'In transit',
    in_progress: 'In progress',
    todo: 'To do',
    paid: 'Paid in Full',
    partial: 'Partially Paid',
    unpaid: 'Unpaid',
    overdue: 'Overdue',
    cancelled: 'Cancelled',
    pending_approval: 'Pending Approval',
    pending_delivery: 'Pending Delivery',
    partially_received: 'Partially Received',
    fully_received: 'Fully Received',
    stock_posted: 'Stock Posted',
    partial_damage: 'Partial Damage',
  };
  if (map[raw.toLowerCase()]) return map[raw.toLowerCase()];
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getAgeingBucket(dueIso: string): 'Current' | '1-30d' | '31-60d' | '60+d' {
  const now = new Date();
  const due = new Date(dueIso);
  if (Number.isNaN(due.getTime())) return 'Current';
  const diffDays = Math.floor((now.getTime() - due.getTime()) / 86400000);
  if (diffDays <= 0) return 'Current';
  if (diffDays <= 30) return '1-30d';
  if (diffDays <= 60) return '31-60d';
  return '60+d';
}

export function computeLineTotals(
  items: { qty: number; price: number; discount?: number }[],
  orderDiscount = 0,
  taxRate = 0
) {
  const subtotal = items.reduce((s, it) => s + Math.max(0, it.qty * it.price - (it.discount || 0)), 0);
  const net = Math.max(0, subtotal - orderDiscount);
  const tax = +(net * (taxRate / 100)).toFixed(2);
  const total = +(net + tax).toFixed(2);
  return { subtotal: +subtotal.toFixed(2), tax, total };
}

export function inDateRange(iso: string, rangeDays: 'all' | '7' | '30' | '90'): boolean {
  if (rangeDays === 'all') return true;
  const ref = new Date();
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return true;
  const days = Number(rangeDays);
  const diff = (ref.getTime() - d.getTime()) / 86400000;
  return diff <= days;
}

export const exportCsv = baseExportCsv;
export const exportExcel = baseExportExcel;
export const exportExcelWithLogo = baseExportExcelWithLogo;
export const exportMultiSectionCsv = baseExportMultiSectionCsv;
export const exportElementPdf = baseExportElementPdf;
export {
  exportFullBusinessReportPdf,
  exportGrnPdf,
  exportInventoryReportPdf,
  exportInvoicePdf,
  exportPurchaseOrderPdf,
  exportQuotationPdf,
  exportSalesReportPdf,
  exportTablePdf,
} from '@/src/lib/pdfReports';
export const timeAgo = baseTimeAgo;

export function initials(name: string): string {
  const parts = (name || 'GP').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}
