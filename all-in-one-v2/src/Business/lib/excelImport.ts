import * as XLSX from 'xlsx';
import { useBusiness } from '@/src/Business/lib/businessContext';
import type { QuotationRecord } from '@/src/Business/lib/businessContext';
import type {
  AppState,
  WorkspaceChannel,
  PaymentMethod,
  Product,
  PurchaseLineItem,
  SaleLineItem,
} from '@/src/types/store';

type BusinessContextValue = ReturnType<typeof useBusiness>;
type ChannelMode = WorkspaceChannel;

export interface ExcelImportResult {
  imported: number;
  skipped: number;
}

type RawRow = Record<string, unknown>;

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[#:\-_/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRow(row: RawRow): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(row).forEach(([k, v]) => {
    const nk = normalizeKey(k);
    if (nk) out[nk] = v;
  });
  return out;
}

function pickStr(row: Record<string, unknown>, keys: string[], fallback = ''): string {
  for (const k of keys) {
    const val = row[k];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return fallback;
}

function pickNum(row: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const k of keys) {
    const val = row[k];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      const cleaned = String(val).replace(/[$,%\s,]/g, '');
      const n = Number(cleaned);
      if (Number.isFinite(n)) return n;
    }
  }
  return fallback;
}

function parseExcelDate(val: unknown, fallbackDaysOffset = 0): string {
  if (typeof val === 'number' && Number.isFinite(val) && val > 20000) {
    const utcDays = Math.floor(val - 25569);
    return new Date(utcDays * 86400 * 1000).toISOString().slice(0, 10);
  }
  if (typeof val === 'string' && val.trim()) {
    const parsed = new Date(val.trim());
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date(Date.now() + fallbackDaysOffset * 86400000).toISOString().slice(0, 10);
}

export async function readExcelRows(file: File): Promise<Record<string, unknown>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const raw = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: '' });
  return raw
    .map(normalizeRow)
    .filter((r) => Object.values(r).some((v) => String(v ?? '').trim() !== ''));
}

function matchProduct(products: Product[], nameOrSku: string): Product | undefined {
  const q = nameOrSku.trim().toLowerCase();
  if (!q) return products[0];
  return (
    products.find(
      (p) =>
        p.sku?.toLowerCase() === q ||
        p.barcode?.toLowerCase() === q ||
        p.name.toLowerCase() === q
    ) ||
    products.find(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && q.includes(p.sku.toLowerCase()))
    ) ||
    products[0]
  );
}

function parsePayMethod(raw: string): PaymentMethod {
  const v = raw.toLowerCase();
  if (v.includes('zaad')) return 'zaad';
  if (v.includes('edahab')) return 'edahab';
  if (v.includes('bank')) return 'bank';
  if (v.includes('card')) return 'card';
  if (v.includes('credit')) return 'credit';
  return 'cash';
}

function parseChannel(raw: string, fallback: ChannelMode): ChannelMode {
  const v = raw.toLowerCase();
  if (v.includes('whole') || v.includes('jumlo')) return 'wholesale';
  if (v.includes('retail') || v.includes('tafaariiq')) return 'retail';
  return fallback;
}

export async function importSalesFromExcel(
  file: File,
  app: {
    state: AppState;
    workspaceChannel: ChannelMode;
    createSale: BusinessContextValue['app']['createSale'];
  }
): Promise<ExcelImportResult> {
  const rows = await readExcelRows(file);
  if (rows.length === 0) return { imported: 0, skipped: 0 };

  const groups = new Map<string, Record<string, unknown>[]>();
  rows.forEach((row, idx) => {
    const key = pickStr(row, ['invoice no', 'invoice', 'number', 'ref', 'order no', 'sale no'], `__row_${idx}`);
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  });

  let imported = 0;
  let skipped = 0;

  for (const [groupKey, groupRows] of groups.entries()) {
    try {
      const first = groupRows[0];
      const custName = pickStr(first, ['customer', 'customer name', 'client'], 'Walk-in customer');
      const customer = app.state.customers.find(
        (c) => c.name.toLowerCase() === custName.toLowerCase() || c.phone === custName
      );
      const branchText = pickStr(first, ['branch', 'branch name']);
      const branch = app.state.branches.find(
        (b) => b.name.toLowerCase() === branchText.toLowerCase() || b.id === branchText
      );
      const saleMode = parseChannel(pickStr(first, ['channel', 'sale mode', 'type']), app.workspaceChannel);

      const items: SaleLineItem[] = groupRows.map((r) => {
        const prodName = pickStr(r, ['product', 'products', 'item', 'product name', 'sku'], 'Item');
        const matched = matchProduct(app.state.products, prodName);
        const qty = Math.max(1, pickNum(r, ['qty', 'quantity', 'units'], 1));
        const defaultPrice = matched
          ? saleMode === 'wholesale'
            ? matched.wholesalePrice || matched.price
            : matched.price
          : 0;
        const rowTotalHint = pickNum(r, ['total', 'subtotal', 'amount'], 0);
        const unitPrice = pickNum(
          r,
          ['price', 'unit price', 'retail price', 'sale price'],
          rowTotalHint > 0 && groupRows.length === 1 ? +(rowTotalHint / qty).toFixed(2) : defaultPrice
        );
        const itemDiscount = Math.max(0, pickNum(r, ['item discount'], 0));
        const unitCost = matched?.purchasePrice || 0;
        const lineTotal = +Math.max(0, qty * unitPrice - itemDiscount).toFixed(2);
        return {
          productId: matched?.id || `imp-${Date.now()}`,
          name: matched?.name || prodName,
          sku: matched?.sku,
          qty,
          saleMode,
          unitCategory: 'Count',
          unitShort: pickStr(r, ['unit', 'pack unit'], matched?.unit || 'pc'),
          unitFactor: 1,
          baseQty: qty,
          price: unitPrice,
          purchaseCost: unitCost,
          retailCost: unitPrice,
          discountType: 'amount',
          discountValue: itemDiscount,
          unitDiscount: +(itemDiscount / qty).toFixed(2),
          unitCost: unitPrice,
          discount: itemDiscount,
          total: lineTotal,
        };
      });

      const discount = Math.max(0, pickNum(first, ['discount', 'order discount'], 0));
      const tax = Math.max(0, pickNum(first, ['tax', 'vat', 'order tax'], 0));
      const shipping = Math.max(0, pickNum(first, ['shipping', 'delivery'], 0));
      const subtotal = items.reduce((s, it) => s + it.total, 0);
      const grandTotal = +Math.max(0, subtotal - discount + tax + shipping).toFixed(2);
      const method = parsePayMethod(pickStr(first, ['payment method', 'method', 'pay method'], 'cash'));
      const statusRaw = pickStr(first, ['status', 'payment status'], 'paid').toLowerCase();
      const defaultPaid = statusRaw.includes('unpaid') || statusRaw.includes('credit') ? 0 : grandTotal;
      const paid = Math.min(grandTotal, Math.max(0, pickNum(first, ['paid', 'amount paid'], defaultPaid)));
      const dateIso = parseExcelDate(first['date'] ?? first['order date']);

      app.createSale({
        number: groupKey.startsWith('__row_') ? undefined : groupKey,
        customerId: customer?.id || 'walk-in',
        branchId: branch?.id || app.state.branches[0]?.id || 'branch-1',
        date: dateIso,
        employee: pickStr(first, ['salesman', 'created by', 'cashier'], app.state.session.name || 'Owner'),
        saleMode,
        items,
        discount,
        tax,
        shipping: shipping > 0 ? shipping : undefined,
        payments: paid > 0 && method !== 'credit' ? [{ method, amount: paid, accountId: '', date: dateIso }] : [],
        notes: pickStr(first, ['notes', 'note'], 'Imported from Excel'),
        orderStatus: statusRaw.includes('draft') ? 'draft' : 'completed',
      });
      imported += 1;
    } catch {
      skipped += 1;
    }
  }

  return { imported, skipped };
}

export async function importQuotationsFromExcel(
  file: File,
  biz: BusinessContextValue
): Promise<ExcelImportResult> {
  const rows = await readExcelRows(file);
  if (rows.length === 0) return { imported: 0, skipped: 0 };

  const s = biz.app.state;
  const groups = new Map<string, Record<string, unknown>[]>();
  rows.forEach((row, idx) => {
    const key = pickStr(row, ['quote', 'quote no', 'quotation no', 'number', 'ref'], `__row_${idx}`);
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  });

  let imported = 0;
  let skipped = 0;

  for (const [groupKey, groupRows] of groups.entries()) {
    try {
      const first = groupRows[0];
      const custName = pickStr(first, ['customer', 'customer name', 'client'], 'Walk-in customer');
      const customer = s.customers.find(
        (c) => c.name.toLowerCase() === custName.toLowerCase() || c.phone === custName
      );
      const branchText = pickStr(first, ['branch', 'branch name']);
      const branch =
        s.branches.find((b) => b.name.toLowerCase() === branchText.toLowerCase() || b.id === branchText) ||
        s.branches[0];
      const saleMode = parseChannel(pickStr(first, ['channel', 'sale mode', 'type']), biz.app.workspaceChannel);

      const items: SaleLineItem[] = groupRows.map((r) => {
        const prodName = pickStr(r, ['product', 'products', 'item', 'product name', 'sku'], 'Quoted Item');
        const matched = matchProduct(s.products, prodName);
        const qty = Math.max(1, pickNum(r, ['qty', 'quantity'], 1));
        const rowTotalHint = pickNum(r, ['quoted total', 'total', 'amount'], 0);
        const defaultPrice = matched
          ? saleMode === 'wholesale'
            ? matched.wholesalePrice || matched.price
            : matched.price
          : 0;
        const unitPrice = pickNum(
          r,
          ['price', 'unit price', 'rate'],
          rowTotalHint > 0 && groupRows.length === 1 ? +(rowTotalHint / qty).toFixed(2) : defaultPrice
        );
        const itemDisc = Math.max(0, pickNum(r, ['item discount'], 0));
        const lineTotal = +Math.max(0, qty * unitPrice - itemDisc).toFixed(2);
        return {
          productId: matched?.id || `imp-${Date.now()}`,
          name: matched?.name || prodName,
          sku: matched?.sku,
          qty,
          saleMode,
          unitCategory: 'Count',
          unitShort: pickStr(r, ['unit', 'pack unit'], matched?.unit || 'pc'),
          unitFactor: 1,
          baseQty: qty,
          price: unitPrice,
          purchaseCost: matched?.purchasePrice || 0,
          retailCost: unitPrice,
          discountType: 'amount',
          discountValue: itemDisc,
          unitDiscount: +(itemDisc / qty).toFixed(2),
          unitCost: unitPrice,
          discount: itemDisc,
          total: lineTotal,
        };
      });

      const discount = Math.max(0, pickNum(first, ['discount', 'order discount'], 0));
      const tax = Math.max(0, pickNum(first, ['tax', 'vat'], 0));
      const shipping = Math.max(0, pickNum(first, ['shipping'], 0));
      const subtotal = items.reduce((sum, it) => sum + it.total, 0);
      const total = +Math.max(0, subtotal - discount + tax + shipping).toFixed(2);
      const statusRaw = pickStr(first, ['status'], 'sent').toLowerCase();
      const status: QuotationRecord['status'] = statusRaw.includes('accept')
        ? 'accepted'
        : statusRaw.includes('draft')
          ? 'draft'
          : statusRaw.includes('expir')
            ? 'expired'
            : 'sent';

      const maxQ = biz.quotations.reduce((m, q) => {
        const n = parseInt(q.number.replace(/\D/g, ''), 10);
        return Number.isFinite(n) && n > m ? n : m;
      }, 1000);
      const number = groupKey.startsWith('__row_') ? `QT-${maxQ + 1 + imported}` : groupKey;

      biz.addQuotation({
        number,
        customer: customer?.name || custName,
        customerId: customer?.id,
        customerPhone: customer?.phone,
        salesman: pickStr(first, ['salesman', 'created by'], biz.activeUser.name || 'Owner'),
        saleMode,
        date: parseExcelDate(first['date'] ?? first['issued']),
        validUntil: parseExcelDate(first['valid until'] ?? first['expiry'], 14),
        items,
        grossSubtotal: subtotal,
        itemDiscountTotal: 0,
        subtotal,
        discount,
        tax,
        shipping,
        total,
        status,
        branch: branch?.name || 'Main Branch',
        branchId: branch?.id,
        notes: pickStr(first, ['notes', 'note'], 'Imported from Excel'),
      });
      imported += 1;
    } catch {
      skipped += 1;
    }
  }

  return { imported, skipped };
}

export async function importPurchasesFromExcel(
  file: File,
  app: BusinessContextValue['app']
): Promise<ExcelImportResult> {
  const rows = await readExcelRows(file);
  if (rows.length === 0) return { imported: 0, skipped: 0 };

  const s = app.state;
  const groups = new Map<string, Record<string, unknown>[]>();
  rows.forEach((row, idx) => {
    const key = pickStr(row, ['po', 'po no', 'number', 'ref', 'purchase no'], `__row_${idx}`);
    const list = groups.get(key) || [];
    list.push(row);
    groups.set(key, list);
  });

  let imported = 0;
  let skipped = 0;

  for (const [groupKey, groupRows] of groups.entries()) {
    try {
      const first = groupRows[0];
      const supName = pickStr(first, ['supplier', 'supplier name', 'vendor'], s.suppliers[0]?.company || 'Supplier');
      const supplier =
        s.suppliers.find(
          (sp) =>
            sp.company.toLowerCase() === supName.toLowerCase() ||
            sp.name.toLowerCase() === supName.toLowerCase()
        ) || s.suppliers[0];

      const whText = pickStr(first, ['warehouse', 'warehouse name']);
      const warehouse =
        s.warehouses.find((w) => w.name.toLowerCase() === whText.toLowerCase() || w.id === whText) ||
        s.warehouses[0];

      const branchText = pickStr(first, ['branch', 'branch name']);
      const branch =
        s.branches.find((b) => b.name.toLowerCase() === branchText.toLowerCase() || b.id === branchText) ||
        s.branches[0];

      const items: PurchaseLineItem[] = groupRows.map((r) => {
        const prodName = pickStr(r, ['product', 'products', 'item', 'product name', 'sku'], 'Stock Item');
        const matched = matchProduct(s.products, prodName);
        const qty = Math.max(1, pickNum(r, ['qty', 'ordered qty', 'quantity'], 1));
        const totalHint = pickNum(r, ['total', 'total cost', 'amount'], 0);
        const unitCost = pickNum(
          r,
          ['purchase price', 'cost', 'unit cost', 'price'],
          totalHint > 0 && groupRows.length === 1 ? +(totalHint / qty).toFixed(2) : matched?.purchasePrice || 0
        );
        const disc = Math.max(0, pickNum(r, ['item discount'], 0));
        const lineTax = Math.max(0, pickNum(r, ['item tax'], 0));
        const lineTotal = +Math.max(0, qty * unitCost - disc + lineTax).toFixed(2);
        return {
          productId: matched?.id || `imp-${Date.now()}`,
          name: matched?.name || prodName,
          sku: matched?.sku,
          qty,
          orderedQty: qty,
          receivedQty: 0,
          remainingQty: qty,
          unitCategory: 'Count',
          purchaseUnit: pickStr(r, ['unit', 'pack unit'], matched?.unit || 'pc'),
          unitShort: pickStr(r, ['unit', 'pack unit'], matched?.unit || 'pc'),
          baseUnit: matched?.unit || 'pc',
          unitFactor: 1,
          conversionFactor: 1,
          baseQty: qty,
          receivedBaseQty: 0,
          cost: unitCost,
          catalogCost: matched?.purchasePrice || unitCost,
          discount: disc,
          tax: lineTax,
          netUnitCost: unitCost,
          total: lineTotal,
        };
      });

      const discount = Math.max(0, pickNum(first, ['discount', 'order discount'], 0));
      const tax = Math.max(0, pickNum(first, ['tax', 'vat'], 0));
      const shipping = Math.max(0, pickNum(first, ['shipping', 'freight'], 0));
      const subtotal = items.reduce((sum, it) => sum + it.total, 0);
      const total = +Math.max(0, subtotal - discount + tax + shipping).toFixed(2);
      const statusRaw = pickStr(first, ['status', 'po status', 'payment status'], 'ordered').toLowerCase();
      const paid = Math.min(total, Math.max(0, pickNum(first, ['paid', 'amount paid'], statusRaw.includes('paid') && !statusRaw.includes('unpaid') ? total : 0)));
      const method = parsePayMethod(pickStr(first, ['payment method', 'method'], 'bank'));

      app.createPurchase({
        number: groupKey.startsWith('__row_') ? undefined : groupKey,
        reference: pickStr(first, ['bill ref', 'reference', 'supplier ref']) || undefined,
        supplierId: supplier?.id || 'sup-1',
        supplierName: supplier?.company || supplier?.name || supName,
        warehouseId: warehouse?.id || 'wh-1',
        branchId: branch?.id || 'branch-1',
        date: parseExcelDate(first['date'] ?? first['purchase date']),
        items,
        subtotal,
        discount,
        tax,
        shipping,
        total,
        paid,
        paymentMethod: method,
        status: statusRaw.includes('draft') ? 'draft' : statusRaw.includes('receiv') ? 'received' : 'ordered',
        poStatus: statusRaw.includes('draft') ? 'draft' : statusRaw.includes('receiv') ? 'fully_received' : 'ordered',
        receivingStatus: statusRaw.includes('receiv') ? 'stock_posted' : 'pending_delivery',
        notes: pickStr(first, ['notes', 'note'], 'Imported from Excel'),
      });
      imported += 1;
    } catch {
      skipped += 1;
    }
  }

  return { imported, skipped };
}
