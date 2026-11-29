import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Barcode, Building2, Check, CheckCircle2, ChevronDown, Copy,
  DollarSign, Download, PackageCheck, Pencil, Plus, Printer, RotateCcw,
  Search, Sparkles, Trash2, Truck, UserPlus, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiReceiptScannerModal, ScannedPurchaseApplyPayload } from '@/src/components/AiReceiptScannerModal';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveBranchWarehouse, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import {
  BIZ_CURRENCY_RATES, bizDate, exportGrnPdf, exportPurchaseOrderPdf,
} from '@/src/Business/lib/format';
import { RecordFormPage } from '@/src/Business/components/portal/RecordFormPage';
import {
  BizButton, BizInput, BizSelect, EmptyState, ModalDialog, StatusBadge,
} from '@/src/Business/components/ui/Primitives';
import {
  DetailHeader, DetailMetricsBar, DetailSection, DetailSplit, ProgressMeter, SpecList,
} from '@/src/Business/components/ui/DetailLayout';
import {
  computePurchaseLineBase,
  computePurchaseSummary,
  round2,
  round4,
} from '@/src/lib/purchaseCalculations';
import {
  CurrencyCode,
  InspectionStatus,
  LandedCostAllocationMethod,
  PaymentMethod,
  Product,
  PurchaseDocumentAttachment,
  PurchaseLineItem,
  PurchaseOrderStatus,
  StockReceivingStatus,
  Supplier,
  Unit,
  WholesalePackUnit,
} from '@/src/types/store';

type PoDiscountMode = 'amount' | 'percent';

interface PoUnitOption {
  short: string;
  name: string;
  factor: number;
  unitCategory: string;
}

interface PurchaseOrderRow {
  rowKey: string;
  productId: string;
  purchaseUnit: string;
  orderedQty: number;
  receivedQty: number;
  bonusQty: number;
  damagedQty: number;
  buyCostInput: string;
  discountMode: PoDiscountMode;
  discountValue: string;
  taxMode: PoDiscountMode;
  taxValue: string;
  batchNumber: string;
  manufacturingDate: string;
  expiryDate: string;
}

function inferPoUnitCategory(u: Pick<Unit, 'short' | 'unitCategory'>): string {
  if (u.unitCategory) return u.unitCategory;
  const s = (u.short || '').toLowerCase();
  if (s === 'ctn' || s === 'box' || s === 'case' || s === 'pallet') return 'Wholesale Packaging';
  if (s === 'pack' || s === 'dz' || s === 'pkt') return 'Packaging';
  if (s === 'kg' || s === 'g' || s === 'ton' || s === 'lb') return 'Weight';
  if (s === 'ltr' || s === 'ml' || s === 'gal') return 'Volume';
  if (s === 'bag' || s === 'sack') return 'Bulk';
  return 'Count';
}

function getPurchaseUnitOptions(
  product: Product | undefined,
  storeUnits: Unit[],
  storePackUnits: WholesalePackUnit[]
): PoUnitOption[] {
  const opts: PoUnitOption[] = [];
  const pushUnique = (opt: PoUnitOption) => {
    const cleanShort = (opt.short || '').trim();
    if (!cleanShort) return;
    if (!opts.some((u) => u.short.toLowerCase() === cleanShort.toLowerCase())) {
      opts.push({ ...opt, short: cleanShort, factor: Math.max(0.0001, Number(opt.factor) || 1) });
    }
  };

  if (product) {
    const baseShort = product.unit || 'pc';
    const baseUnitRecord = storeUnits.find((u) => u.short.toLowerCase() === baseShort.toLowerCase());
    pushUnique({
      short: baseShort,
      name: `${baseUnitRecord?.name || baseShort.toUpperCase()} (Base)`,
      factor: 1,
      unitCategory: product.unitCategory || baseUnitRecord?.unitCategory || inferPoUnitCategory({ short: baseShort, unitCategory: '' }),
    });

    if (product.purchaseUnit && product.purchaseUnit.toLowerCase() !== baseShort.toLowerCase()) {
      const puMeta =
        storePackUnits.find((w) => w.short.toLowerCase() === product.purchaseUnit?.toLowerCase()) ||
        storeUnits.find((u) => u.short.toLowerCase() === product.purchaseUnit?.toLowerCase());
      const puFactor = Math.max(0.0001, Number(product.purchaseConversionRate) || puMeta?.factor || 1);
      pushUnique({
        short: product.purchaseUnit,
        name: `${puMeta?.name || product.purchaseUnit.toUpperCase()} (Purchase ×${puFactor})`,
        factor: puFactor,
        unitCategory: puMeta?.unitCategory || 'Wholesale Packaging',
      });
    }

    if (product.wholesaleUnit && product.wholesaleUnit.toLowerCase() !== baseShort.toLowerCase()) {
      const packMeta = storePackUnits.find((w) => w.short.toLowerCase() === product.wholesaleUnit?.toLowerCase());
      const wsFactor = Math.max(1, Number(product.unitsPerPack) || packMeta?.factor || 1);
      pushUnique({
        short: product.wholesaleUnit,
        name: `${packMeta?.name || product.wholesaleUnit.toUpperCase()} (Wholesale ×${wsFactor})`,
        factor: wsFactor,
        unitCategory: packMeta?.unitCategory || 'Wholesale Packaging',
      });
    }

    (product.unitConversions || []).forEach((conv) => {
      pushUnique({
        short: conv.unitShort,
        name: `${conv.unitName || conv.unitShort.toUpperCase()} (×${conv.conversionRate})`,
        factor: Math.max(0.0001, Number(conv.conversionRate) || 1),
        unitCategory: 'Custom Conversion',
      });
    });
  }

  storePackUnits
    .filter((w) => w.status !== 'inactive')
    .forEach((w) => {
      pushUnique({
        short: w.short,
        name: `${w.name} (×${w.factor})`,
        factor: Math.max(1, Number(w.factor) || 1),
        unitCategory: w.unitCategory || 'Wholesale Packaging',
      });
    });

  storeUnits
    .filter((u) => u.status !== 'inactive')
    .forEach((u) => {
      pushUnique({
        short: u.short,
        name: u.name,
        factor: Math.max(1, Number(u.factor) || 1),
        unitCategory: inferPoUnitCategory(u),
      });
    });

  if (opts.length === 0) {
    opts.push({ short: 'pc', name: 'Piece', factor: 1, unitCategory: 'Count' });
    opts.push({ short: 'ctn', name: 'Carton (×24)', factor: 24, unitCategory: 'Wholesale Packaging' });
  }
  return opts;
}

function usePoDropdownAnchor(open: boolean, triggerRef: React.RefObject<HTMLElement | null>) {
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 280) });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, triggerRef]);
  return rect;
}

function SearchableSupplierSelect({
  suppliers,
  value,
  onChange,
}: {
  suppliers: Supplier[];
  value: string;
  onChange: (supplierId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const rect = usePoDropdownAnchor(open, triggerRef);

  const selected = suppliers.find((s) => s.id === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((sp) => `${sp.company} ${sp.name} ${sp.phone}`.toLowerCase().includes(q));
  }, [suppliers, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setQuery('');
          setOpen((v) => !v);
        }}
        className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground flex items-center justify-between gap-2 hover:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer"
      >
        <span className="truncate text-left">
          {selected
            ? `${selected.company || selected.name}${selected.phone ? ` (${selected.phone})` : ''}`
            : 'Select supplier'}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
      </button>

      {open &&
        rect &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: rect.top, left: rect.left, width: rect.width }}
            className="fixed z-[100] rounded-xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
          >
            <div className="p-2 border-b border-border bg-muted/40 flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search supplier by company, name or phone..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-border/50">
              {filtered.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onChange(sp.id);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-2 hover:bg-muted/70 cursor-pointer ${
                    value === sp.id ? 'bg-primary/8 font-semibold text-primary' : 'text-foreground'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{sp.company || sp.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {sp.name} · {sp.phone || 'No phone'}
                    </div>
                  </div>
                  {value === sp.id && <Check className="h-4 w-4 shrink-0" />}
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No matching suppliers found. Use + to register one.
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function SearchablePoProductSelect({
  products,
  value,
  fm,
  onSelect,
}: {
  products: Product[];
  value: string;
  fm: (n: number) => string;
  onSelect: (product: Product) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const rect = usePoDropdownAnchor(open, triggerRef);
  const selected = products.find((p) => p.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.sku} ${p.barcode} ${p.id} ${p.brand}`.toLowerCase().includes(q)
    );
  }, [products, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setQuery('');
          setOpen((v) => !v);
        }}
        className="h-9 w-full min-w-[200px] rounded-lg border border-input bg-background px-2.5 text-sm text-foreground flex items-center justify-between gap-2 hover:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/25 cursor-pointer"
      >
        <span className="truncate text-left">
          {selected ? (
            <span className="font-medium">
              {selected.name}{' '}
              <span className="text-xs text-muted-foreground font-normal">({selected.sku || selected.barcode || selected.id})</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Select product by name, SKU or code...</span>
          )}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      </button>

      {open &&
        rect &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: rect.top, left: rect.left, width: Math.max(rect.width, 360) }}
            className="fixed z-[100] rounded-xl border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
          >
            <div className="p-2 border-b border-border bg-muted/40 flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered[0]) {
                    e.preventDefault();
                    onSelect(filtered[0]);
                    setOpen(false);
                  }
                }}
                placeholder="Search name, SKU, barcode or brand..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-border/50">
              {filtered.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelect(p);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between gap-3 hover:bg-muted/70 cursor-pointer ${
                    value === p.id ? 'bg-primary/10 text-primary' : 'text-foreground'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      SKU: {p.sku || '—'} · Brand: {p.brand || '—'}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular">
                    <div className="font-semibold">{fm(p.purchasePrice)}</div>
                    <div
                      className={`text-[11px] font-medium ${
                        p.stock <= (p.reorderLevel || 5) ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    >
                      In Stock: {p.stock} {p.unit || 'pc'}
                    </div>
                  </div>
                </button>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-5 text-center text-xs text-muted-foreground">
                  No products match "{query}".
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function PurchaseFormPage() {
  const { id: editId } = useParams();
  const navigate = useNavigate();
  const { app, fm, activeUser, activeOrg, logAudit } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);
  const editingPo = useMemo(
    () => (editId ? app.state.purchases.find((p) => p.id === editId) : undefined),
    [editId, app.state.purchases]
  );

  const nextPoNumber = useMemo(() => {
    const maxPo = app.state.purchases.reduce((max, po) => {
      const m = parseInt(po.number.replace(/\D/g, ''), 10);
      return Number.isFinite(m) && m > max ? m : max;
    }, 1000);
    return `PO-${maxPo + 1}`;
  }, [app.state.purchases]);

  // 1. Supplier & Purchase Metadata
  const [supplierId, setSupplierId] = useState<string>(() => editingPo?.supplierId || s.suppliers[0]?.id || '');
  const selectedSupplierObj = useMemo(() => s.suppliers.find((sp) => sp.id === supplierId), [s.suppliers, supplierId]);

  const [orderDate, setOrderDate] = useState<string>(() =>
    editingPo ? editingPo.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [expectedDate, setExpectedDate] = useState<string>(() =>
    editingPo?.expectedDeliveryDate || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  );
  const [poNumber, setPoNumber] = useState<string>(() => editingPo?.number || nextPoNumber);
  const [supplierRef, setSupplierRef] = useState<string>(() => editingPo?.reference || '');
  const [purchaseReference, setPurchaseReference] = useState<string>(() => editingPo?.purchaseReference || '');
  const initialPoBranchId = resolveTargetBranchId(app.state, editingPo?.branchId);
  const [branchId, setBranchId] = useState<string>(() => initialPoBranchId);
  const [warehouseId, setWarehouseId] = useState<string>(
    () => resolveBranchWarehouse(app.state, initialPoBranchId, editingPo?.warehouseId)?.id || app.state.warehouses[0]?.id || ''
  );

  const [supplierCode, setSupplierCode] = useState<string>(() => editingPo?.supplierCode || s.suppliers[0]?.code || '');
  const [supplierContact, setSupplierContact] = useState<string>(() => editingPo?.supplierContact || s.suppliers[0]?.phone || '');
  const [supplierAddress, setSupplierAddress] = useState<string>(() => editingPo?.supplierAddress || s.suppliers[0]?.address || '');
  const [supplierPaymentTerms, setSupplierPaymentTerms] = useState<string>(
    () => editingPo?.supplierPaymentTerms || s.suppliers[0]?.paymentTerms || 'Net 15'
  );
  const [currency, setCurrency] = useState<CurrencyCode>(() => editingPo?.currency || s.suppliers[0]?.currency || s.business.currency || 'USD');
  const [exchangeRate, setExchangeRate] = useState<string>(() =>
    String(editingPo?.exchangeRate ?? BIZ_CURRENCY_RATES[editingPo?.currency || 'USD'] ?? 1)
  );

  // Separated Created By (automatic) vs Received By
  const createdBy = editingPo?.createdBy || activeUser.name || s.session.name || 'Owner';
  const [receivedBy, setReceivedBy] = useState<string>(() => editingPo?.receivedBy || '');

  // Separated Workflows: PO Status, Stock Receiving Status, Inspection Status
  const [poStatus, setPoStatus] = useState<PurchaseOrderStatus>(() => {
    if (editingPo?.poStatus) return editingPo.poStatus;
    if (editingPo?.status === 'received') return 'fully_received';
    if (editingPo?.status === 'draft') return 'draft';
    return 'ordered';
  });
  const [receivingStatus, setReceivingStatus] = useState<StockReceivingStatus>(() => {
    if (editingPo?.receivingStatus) return editingPo.receivingStatus;
    if (editingPo?.status === 'received') return 'stock_posted';
    return 'pending_delivery';
  });
  const [receivedDate, setReceivedDate] = useState<string>(
    () => editingPo?.receivedDate || new Date().toISOString().slice(0, 10)
  );
  const [inspectionStatus, setInspectionStatus] = useState<InspectionStatus>(
    () => editingPo?.inspectionStatus || 'pending'
  );
  const [batchNumber, setBatchNumber] = useState<string>(() => editingPo?.batchNumber || '');
  const [manufacturingDate, setManufacturingDate] = useState<string>(() => editingPo?.manufacturingDate || '');
  const [expiryDate, setExpiryDate] = useState<string>(() => editingPo?.expiryDate || '');
  const [receivingNotes, setReceivingNotes] = useState<string>(() => editingPo?.receivingNotes || '');
  const [showReceivingSection, setShowReceivingSection] = useState<boolean>(false);

  // Additional Purchase Costs & Landed Cost Allocation
  const [orderDiscountMode, setOrderDiscountMode] = useState<PoDiscountMode>(
    () => editingPo?.orderDiscountType || 'amount'
  );
  const [orderDiscountInput, setOrderDiscountInput] = useState<string>(() =>
    editingPo ? String(editingPo.orderDiscountValue ?? editingPo.discount ?? 0) : '0'
  );
  const [orderTaxMode, setOrderTaxMode] = useState<PoDiscountMode>(
    () => editingPo?.orderTaxType || 'amount'
  );
  const [orderTaxInput, setOrderTaxInput] = useState<string>(() =>
    editingPo ? String(editingPo.orderTaxValue ?? editingPo.tax ?? 0) : '0'
  );
  const [shippingInput, setShippingInput] = useState<string>(() =>
    editingPo ? String(editingPo.shipping || 0) : '0'
  );
  const [customsDutyInput, setCustomsDutyInput] = useState<string>(() =>
    editingPo ? String(editingPo.customsDuty || 0) : '0'
  );
  const [handlingChargesInput, setHandlingChargesInput] = useState<string>(() =>
    editingPo ? String(editingPo.handlingCharges || 0) : '0'
  );
  const [otherExpensesInput, setOtherExpensesInput] = useState<string>(() =>
    editingPo ? String(editingPo.otherExpenses || 0) : '0'
  );
  const [landedCostMethod, setLandedCostMethod] = useState<LandedCostAllocationMethod>(
    () => editingPo?.landedCostMethod || 'by_value'
  );

  // Payment Information (Payment Status is auto-computed, never manually picked)
  const [payMethod, setPayMethod] = useState<PaymentMethod>(() => editingPo?.paymentMethod || 'bank');
  const [paymentAccountId, setPaymentAccountId] = useState<string>(
    () => editingPo?.paymentAccountId || s.accounts[0]?.id || 'acc-bank'
  );
  const [amountPaidInput, setAmountPaidInput] = useState<string>(() => (editingPo ? String(editingPo.paid || 0) : '0'));
  const [paymentDate, setPaymentDate] = useState<string>(
    () => editingPo?.paymentDate || new Date().toISOString().slice(0, 10)
  );
  const [transactionReference, setTransactionReference] = useState<string>(() => editingPo?.transactionReference || '');
  const [dueDate, setDueDate] = useState<string>(
    () => editingPo?.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );

  const [notes, setNotes] = useState<string>(() => editingPo?.notes || '');
  const [attachments, setAttachments] = useState<PurchaseDocumentAttachment[]>(
    () => editingPo?.attachments || []
  );

  const createPoRowDefaults = (product: Product | undefined, rowKey: string): PurchaseOrderRow => {
    const unitOpts = getPurchaseUnitOptions(product, s.units, s.wholesalePackUnits);
    const preferred =
      (product?.purchaseUnit && unitOpts.find((u) => u.short.toLowerCase() === product.purchaseUnit?.toLowerCase())) ||
      (product?.wholesaleUnit && (product.unitsPerPack || 1) > 1
        ? unitOpts.find((u) => u.short.toLowerCase() === product.wholesaleUnit?.toLowerCase())
        : undefined) ||
      unitOpts.find((u) => u.short.toLowerCase() === (product?.unit || 'pc').toLowerCase()) ||
      unitOpts[0];
    const factor = preferred?.factor || 1;
    const unitCost = product ? round2(product.purchasePrice * factor) : 0;

    return {
      rowKey,
      productId: product?.id || '',
      purchaseUnit: preferred?.short || product?.unit || 'pc',
      orderedQty: product ? 5 : 1,
      receivedQty: 0,
      bonusQty: 0,
      damagedQty: 0,
      buyCostInput: String(unitCost),
      discountMode: 'amount',
      discountValue: '0',
      taxMode: 'percent',
      taxValue: '0',
      batchNumber: '',
      manufacturingDate: '',
      expiryDate: '',
    };
  };

  const [rows, setRows] = useState<PurchaseOrderRow[]>(() => {
    if (editingPo && editingPo.items.length > 0) {
      return editingPo.items.map((it, idx) => ({
        rowKey: `po-edit-${idx + 1}`,
        productId: it.productId,
        purchaseUnit: it.purchaseUnit || it.unitShort || 'pc',
        orderedQty: Math.max(1, it.orderedQty ?? it.qty),
        receivedQty: Math.max(0, it.receivedQty ?? (editingPo.stockPosted ? it.qty : 0)),
        bonusQty: Math.max(0, it.bonusQty ?? 0),
        damagedQty: Math.max(0, it.damagedQty ?? 0),
        buyCostInput: String(it.cost ?? 0),
        discountMode: it.discountType || 'amount',
        discountValue: String(it.discountValue ?? it.discount ?? 0),
        taxMode: it.taxType || 'amount',
        taxValue: String(it.taxValue ?? it.tax ?? 0),
        batchNumber: it.batchNumber || '',
        manufacturingDate: it.manufacturingDate || '',
        expiryDate: it.expiryDate || '',
      }));
    }
    return [createPoRowDefaults(s.products[0], 'po-row-1')];
  });

  const [quickQuery, setQuickQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);
  const quickSearchRef = useRef<HTMLDivElement | null>(null);

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [newSupCompany, setNewSupCompany] = useState('');
  const [newSupCode, setNewSupCode] = useState('');
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupAddress, setNewSupAddress] = useState('');
  const [newSupTerms, setNewSupTerms] = useState('Net 15');

  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitShort, setNewUnitShort] = useState('');
  const [newUnitBase, setNewUnitBase] = useState('pc');
  const [newUnitFactor, setNewUnitFactor] = useState('24');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const rowSeq = useRef(editingPo ? editingPo.items.length + 2 : 2);

  useEffect(() => {
    if (!editingPo) setPoNumber(nextPoNumber);
  }, [nextPoNumber, editingPo]);

  // Sync supplier contact details when supplier selection changes on new PO
  const handleSupplierSelect = (nextSupId: string) => {
    setSupplierId(nextSupId);
    const sup = s.suppliers.find((x) => x.id === nextSupId);
    if (sup) {
      setSupplierCode(sup.code || `SUP-${sup.id.slice(-4).toUpperCase()}`);
      setSupplierContact(sup.phone || sup.email || '');
      setSupplierAddress(sup.address || '');
      if (sup.paymentTerms) setSupplierPaymentTerms(sup.paymentTerms);
      if (sup.currency) {
        setCurrency(sup.currency);
        setExchangeRate(String(BIZ_CURRENCY_RATES[sup.currency] ?? 1));
      }
    }
  };

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (quickSearchRef.current && !quickSearchRef.current.contains(e.target as Node)) {
        setQuickOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const quickFilteredProducts = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return s.products.slice(0, 12);
    return s.products.filter((p) =>
      `${p.name} ${p.sku} ${p.barcode} ${p.id} ${p.brand}`.toLowerCase().includes(q)
    );
  }, [s.products, quickQuery]);

  const lowStockCount = useMemo(
    () => s.products.filter((p) => p.stock <= (p.reorderLevel || 5)).length,
    [s.products]
  );

  const handleQuickAddProduct = (product: Product) => {
    setRows((prev) => {
      const existingIdx = prev.findIndex((r) => r.productId === product.id);
      if (existingIdx >= 0) {
        return prev.map((r, i) => (i === existingIdx ? { ...r, orderedQty: r.orderedQty + 1 } : r));
      }
      const emptyIdx = prev.findIndex((r) => !r.productId);
      if (emptyIdx >= 0) {
        return prev.map((r, i) => (i === emptyIdx ? createPoRowDefaults(product, r.rowKey) : r));
      }
      rowSeq.current += 1;
      return [...prev, createPoRowDefaults(product, `po-row-${rowSeq.current}`)];
    });
    setQuickQuery('');
    setQuickOpen(false);
  };

  const handleAddLowStockProducts = () => {
    const lowItems = s.products.filter((p) => p.stock <= (p.reorderLevel || 5));
    if (lowItems.length === 0) {
      toast.info('All catalog products are currently above reorder levels.');
      return;
    }
    setRows((prev) => {
      const next = prev.filter((r) => Boolean(r.productId));
      lowItems.forEach((p) => {
        if (!next.some((r) => r.productId === p.id)) {
          rowSeq.current += 1;
          next.push({
            ...createPoRowDefaults(p, `po-row-${rowSeq.current}`),
            orderedQty: Math.max(5, (p.reorderLevel || 5) * 2),
          });
        }
      });
      return next.length > 0 ? next : prev;
    });
    toast.success(`Added ${lowItems.length} low-stock SKU(s) to purchase order`);
  };

  const handleApplyScannedInvoice = (payload: ScannedPurchaseApplyPayload) => {
    if (payload.supplierName.trim()) {
      const q = payload.supplierName.trim().toLowerCase();
      const matchedSup = s.suppliers.find(
        (sp) =>
          sp.company.toLowerCase().includes(q) ||
          sp.name.toLowerCase().includes(q) ||
          q.includes(sp.company.toLowerCase() || '___')
      );
      if (matchedSup) handleSupplierSelect(matchedSup.id);
    }
    if (payload.invoiceNumber.trim()) setSupplierRef(payload.invoiceNumber.trim());
    if (/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) setOrderDate(payload.date);
    if (typeof payload.discount === 'number') setOrderDiscountInput(String(payload.discount));
    if (typeof payload.tax === 'number') setOrderTaxInput(String(payload.tax));
    if (typeof payload.shipping === 'number') setShippingInput(String(payload.shipping));
    if (payload.notes) {
      setNotes((prev) => (prev ? `${prev} · ${payload.notes}` : payload.notes));
    }

    const mappedRows: PurchaseOrderRow[] = [];
    let unmatchedCount = 0;
    payload.items.forEach((it) => {
      const product = it.productId ? s.products.find((p) => p.id === it.productId) : undefined;
      if (!product) {
        unmatchedCount += 1;
        return;
      }
      const unitOpts = getPurchaseUnitOptions(product, s.units, s.wholesalePackUnits);
      const unitHint = (it.unit || '').trim().toLowerCase();
      const matchedUnit =
        (unitHint && unitOpts.find((u) => u.short.toLowerCase() === unitHint || u.name.toLowerCase().includes(unitHint))) ||
        unitOpts[0];
      rowSeq.current += 1;
      mappedRows.push({
        rowKey: `po-scan-${rowSeq.current}`,
        productId: product.id,
        purchaseUnit: matchedUnit?.short || product.unit || 'pc',
        orderedQty: Math.max(1, Math.round(it.qty)),
        receivedQty: 0,
        bonusQty: 0,
        damagedQty: 0,
        buyCostInput: String(Math.max(0, Number(it.cost) || product.purchasePrice)),
        discountMode: 'amount',
        discountValue: '0',
        taxMode: 'percent',
        taxValue: '0',
        batchNumber: '',
        manufacturingDate: '',
        expiryDate: '',
      });
    });

    if (mappedRows.length > 0) {
      setRows((prev) => {
        const existingValid = prev.filter((r) => Boolean(r.productId));
        return existingValid.length > 1 || (existingValid.length === 1 && existingValid[0].orderedQty !== 5)
          ? [...existingValid, ...mappedRows]
          : mappedRows;
      });
    }
    if (unmatchedCount > 0) {
      toast.info(
        `Applied ${mappedRows.length} matched item(s). ${unmatchedCount} item(s) didn't match existing SKUs—match them manually or add the products first.`
      );
    } else if (mappedRows.length > 0) {
      toast.success(`Imported ${mappedRows.length} scanned line item(s) into Purchase Order`);
    }
  };

  const addEmptyRow = () => {
    rowSeq.current += 1;
    setRows((prev) => [...prev, createPoRowDefaults(undefined, `po-row-${rowSeq.current}`)]);
  };

  const duplicateRow = (rowKey: string) => {
    const target = rows.find((r) => r.rowKey === rowKey);
    if (!target) return;
    rowSeq.current += 1;
    setRows((prev) => [...prev, { ...target, rowKey: `po-row-${rowSeq.current}` }]);
  };

  const removeRow = (rowKey: string) => {
    setRows((prev) => {
      const next = prev.filter((r) => r.rowKey !== rowKey);
      return next.length > 0 ? next : [createPoRowDefaults(undefined, `po-row-${++rowSeq.current}`)];
    });
  };

  const baseRows = useMemo(() => {
    return rows.map((row) => {
      const product = s.products.find((p) => p.id === row.productId);
      const unitOptions = getPurchaseUnitOptions(product, s.units, s.wholesalePackUnits);
      const activeUnit =
        unitOptions.find((u) => u.short.toLowerCase() === row.purchaseUnit.toLowerCase()) || unitOptions[0];
      const factor = activeUnit?.factor || 1;
      const baseUnit = product?.unit || 'pc';
      const catalogUnitCost = product ? round2(product.purchasePrice * factor) : 0;
      const calc = computePurchaseLineBase({
        productId: row.productId,
        orderedQty: Math.max(1, Number(row.orderedQty) || 1),
        receivedQty: Math.max(0, Number(row.receivedQty) || 0),
        bonusQty: Math.max(0, Number(row.bonusQty) || 0),
        damagedQty: Math.max(0, Number(row.damagedQty) || 0),
        conversionFactor: factor,
        buyPrice: Math.max(0, Number(row.buyCostInput) || 0),
        catalogCost: catalogUnitCost,
        discountMode: row.discountMode,
        discountValue: Math.max(0, Number(row.discountValue) || 0),
        taxMode: row.taxMode,
        taxValue: Math.max(0, Number(row.taxValue) || 0),
      });
      return {
        ...row,
        product,
        unitOptions,
        activeUnit,
        baseUnit,
        calc,
      };
    });
  }, [rows, s.products, s.units, s.wholesalePackUnits]);

  const validLineCalcs = useMemo(
    () => baseRows.filter((r) => Boolean(r.product)).map((r) => r.calc),
    [baseRows]
  );

  const summary = useMemo(() => {
    const rawPaid = payMethod === 'credit' ? 0 : Math.max(0, Number(amountPaidInput) || 0);
    return computePurchaseSummary({
      lines: validLineCalcs,
      orderDiscountMode,
      orderDiscountValue: Number(orderDiscountInput) || 0,
      orderTaxMode,
      orderTaxValue: Number(orderTaxInput) || 0,
      shipping: Number(shippingInput) || 0,
      customsDuty: Number(customsDutyInput) || 0,
      handlingCharges: Number(handlingChargesInput) || 0,
      otherExpenses: Number(otherExpensesInput) || 0,
      landedCostMethod,
      amountPaid: rawPaid,
    });
  }, [
    validLineCalcs,
    orderDiscountMode,
    orderDiscountInput,
    orderTaxMode,
    orderTaxInput,
    shippingInput,
    customsDutyInput,
    handlingChargesInput,
    otherExpensesInput,
    landedCostMethod,
    payMethod,
    amountPaidInput,
  ]);

  const computedRows = useMemo(() => {
    let validIdx = 0;
    return baseRows.map((row) => {
      if (!row.product) {
        return { ...row, finalCalc: row.calc };
      }
      const allocated = summary.allocatedLines[validIdx] || row.calc;
      validIdx += 1;
      return { ...row, finalCalc: allocated };
    });
  }, [baseRows, summary.allocatedLines]);

  const supplierOpenPayable = useMemo(() => {
    if (!selectedSupplierObj) return 0;
    return s.debts
      .filter((d) => d.type === 'payable' && d.partyId === selectedSupplierObj.id)
      .reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0);
  }, [s.debts, selectedSupplierObj]);

  const receivingTotals = useMemo(() => {
    const valid = computedRows.filter((r) => Boolean(r.product));
    return {
      orderedQty: round2(valid.reduce((acc, r) => acc + r.finalCalc.orderedQty, 0)),
      receivedQty: round2(valid.reduce((acc, r) => acc + r.finalCalc.receivedQty, 0)),
      damagedQty: round2(valid.reduce((acc, r) => acc + r.finalCalc.damagedQty, 0)),
      shortageQty: round2(valid.reduce((acc, r) => acc + r.finalCalc.shortageQty, 0)),
      bonusQty: round2(valid.reduce((acc, r) => acc + r.finalCalc.bonusQty, 0)),
    };
  }, [computedRows]);

  const handleSaveNewSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupCompany.trim() || !newSupPhone.trim()) {
      toast.error('Company name and phone are required');
      return;
    }
    const created = app.upsertSupplier({
      code: newSupCode.trim() || undefined,
      company: newSupCompany.trim(),
      name: newSupName.trim() || newSupCompany.trim(),
      phone: newSupPhone.trim(),
      email: newSupEmail.trim(),
      address: newSupAddress.trim(),
      paymentTerms: newSupTerms.trim() || 'Net 15',
      taxNo: '',
      openingBalance: 0,
      notes: 'Created from Purchase Order workspace',
    });
    handleSupplierSelect(created.id);
    setNewSupCompany('');
    setNewSupCode('');
    setNewSupName('');
    setNewSupPhone('');
    setNewSupEmail('');
    setNewSupAddress('');
    setSupModalOpen(false);
    toast.success(`${created.company} added & selected`);
  };

  const handleSaveNewUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim() || !newUnitShort.trim()) {
      toast.error('Unit name and short code are required');
      return;
    }
    app.upsertWholesalePackUnit({
      name: newUnitName.trim(),
      short: newUnitShort.trim().toLowerCase(),
      unitCategory: 'Wholesale Packaging',
      baseUnitShort: newUnitBase.trim() || 'pc',
      factor: Math.max(1, Number(newUnitFactor) || 1),
      status: 'active',
    });
    toast.success(`Unit "${newUnitName.trim()}" (${newUnitShort.trim()}) added`);
    setNewUnitName('');
    setNewUnitShort('');
    setNewUnitFactor('24');
    setUnitModalOpen(false);
  };


  const handleReceivingStatusChange = (nextRec: StockReceivingStatus) => {
    setReceivingStatus(nextRec);
    if (nextRec === 'stock_posted' || nextRec === 'received' || nextRec === 'inspected') {
      // If user sets receiving status to received/posted and rows have 0 receivedQty, prefill from orderedQty
      setRows((prev) =>
        prev.map((r) => (r.productId && r.receivedQty === 0 ? { ...r, receivedQty: r.orderedQty } : r))
      );
      if (!receivedBy) setReceivedBy(activeUser.name || s.session.name || 'Warehouse Receiver');
      if (inspectionStatus === 'pending' && nextRec === 'stock_posted') {
        setInspectionStatus('passed');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!supplierId) {
      toast.error('Please select or register a supplier.');
      return;
    }
    const activeItems = computedRows.filter((r) => Boolean(r.product));
    if (activeItems.length === 0) {
      toast.error('Please add at least one product to the purchase order.');
      return;
    }
    if (receivingStatus === 'stock_posted' && inspectionStatus === 'failed') {
      toast.error('Cannot post stock to inventory when Inspection Status is Failed.');
      return;
    }

    const sup = s.suppliers.find((x) => x.id === supplierId);
    const items: PurchaseLineItem[] = activeItems.map((r) => ({
      productId: r.product!.id,
      name: r.product!.name,
      sku: r.product!.sku,
      barcode: r.product!.barcode,
      brand: r.product!.brand,
      qty: r.finalCalc.orderedQty,
      orderedQty: r.finalCalc.orderedQty,
      receivedQty: r.finalCalc.receivedQty,
      remainingQty: r.finalCalc.remainingQty,
      bonusQty: r.finalCalc.bonusQty,
      damagedQty: r.finalCalc.damagedQty,
      shortageQty: r.finalCalc.shortageQty,
      unitCategory: r.activeUnit?.unitCategory || 'Count',
      purchaseUnit: r.activeUnit?.short || r.product!.unit || 'pc',
      unitShort: r.activeUnit?.short || r.product!.unit || 'pc',
      baseUnit: r.baseUnit,
      unitFactor: r.finalCalc.conversionFactor,
      conversionFactor: r.finalCalc.conversionFactor,
      baseQty: r.finalCalc.orderedBaseQty,
      receivedBaseQty: r.finalCalc.receivedBaseQty,
      cost: r.finalCalc.buyPrice,
      catalogCost: r.finalCalc.catalogCost,
      discount: r.finalCalc.rowTotalDiscount,
      discountType: r.discountMode,
      discountValue: Number(r.discountValue) || 0,
      tax: r.finalCalc.rowTotalTax,
      taxType: r.taxMode,
      taxValue: Number(r.taxValue) || 0,
      netUnitCost: r.finalCalc.netUnitCost,
      allocatedLandedCost: r.finalCalc.allocatedLandedCost,
      finalCostPerBaseUnit: r.finalCalc.finalCostPerBaseUnit,
      total: r.finalCalc.rowTotalCost,
      batchNumber: r.batchNumber || batchNumber || undefined,
      manufacturingDate: r.manufacturingDate || manufacturingDate || undefined,
      expiryDate: r.expiryDate || expiryDate || undefined,
    }));

    setIsSubmitting(true);
    try {
      const payloadCommon = {
        number: poNumber.trim() || undefined,
        reference: supplierRef.trim() || undefined,
        purchaseReference: purchaseReference.trim() || undefined,
        supplierId,
        supplierName: sup?.company || sup?.name || 'Supplier',
        supplierCode: supplierCode.trim() || undefined,
        supplierContact: supplierContact.trim() || undefined,
        supplierAddress: supplierAddress.trim() || undefined,
        supplierPaymentTerms: supplierPaymentTerms.trim() || undefined,
        currency,
        exchangeRate: Math.max(0.0001, Number(exchangeRate) || 1),
        warehouseId: warehouseId || resolveBranchWarehouse(app.state, branchId)?.id || '',
        branchId: resolveTargetBranchId(app.state, branchId),
        createdBy,
        receivedBy: receivedBy.trim() || undefined,
        purchaser: createdBy,
        date: orderDate,
        expectedDeliveryDate: expectedDate || undefined,
        receivedDate: receivedDate || undefined,
        dueDate: dueDate || undefined,
        items,
        grossSubtotal: summary.grossSubtotal,
        itemDiscountTotal: summary.totalItemDiscount,
        subtotal: summary.grossSubtotal,
        discount: round2(summary.totalItemDiscount + summary.additionalOrderDiscount),
        orderDiscountType: orderDiscountMode,
        orderDiscountValue: Number(orderDiscountInput) || 0,
        tax: summary.totalTax,
        orderTaxType: orderTaxMode,
        orderTaxValue: Number(orderTaxInput) || 0,
        shipping: summary.shippingAmount > 0 ? summary.shippingAmount : undefined,
        customsDuty: summary.customsDutyAmount > 0 ? summary.customsDutyAmount : undefined,
        handlingCharges: summary.handlingChargesAmount > 0 ? summary.handlingChargesAmount : undefined,
        otherExpenses: summary.otherExpensesAmount > 0 ? summary.otherExpensesAmount : undefined,
        landedCostMethod,
        totalLandedCost: summary.totalLandedCost,
        total: summary.grandTotal,
        paid: summary.amountPaid,
        paymentMethod: payMethod,
        paymentAccountId,
        transactionReference: transactionReference.trim() || undefined,
        paymentDate: paymentDate || undefined,
        orderedBaseUnits: summary.orderedBaseUnits,
        receivedBaseUnits: summary.receivedBaseUnits,
        remainingBaseUnits: summary.remainingBaseUnits,
        poStatus,
        receivingStatus,
        paymentStatus: summary.paymentStatus,
        inspectionStatus,
        batchNumber: batchNumber.trim() || undefined,
        manufacturingDate: manufacturingDate || undefined,
        expiryDate: expiryDate || undefined,
        receivingNotes: receivingNotes.trim() || undefined,
        attachments,
        notes: notes.trim() || undefined,
      };

      if (editingPo) {
        app.updatePurchase(editingPo.id, {
          ...payloadCommon,
          number: poNumber.trim() || editingPo.number,
          status: editingPo.status,
        });
        logAudit('Purchase Updated', 'Purchases', `Updated ${poNumber || editingPo.number} (${fm(summary.grandTotal)})`);
        toast.success(`Purchase ${poNumber || editingPo.number} updated`);
        navigate(`/business/purchases/detail/${editingPo.id}`);
        return;
      }

      const po = app.createPurchase({
        ...payloadCommon,
        status:
          poStatus === 'draft'
            ? 'draft'
            : receivingStatus === 'stock_posted'
            ? 'received'
            : 'ordered',
      });

      logAudit('Purchase Recorded', 'Purchases', `Created ${po.number} · ${po.supplierName} · ${fm(po.total)}`);
      toast.success(`Purchase Order ${po.number} saved (${fm(po.total)})`);
      navigate(`/business/purchases/detail/${po.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save purchase order';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  const validItemsCount = computedRows.filter((r) => Boolean(r.product)).length;

  return (
    <div className="w-full">
      <form
        onSubmit={handleSubmit}
        className="w-full gp-card rounded-2xl border border-border bg-card shadow-lg overflow-hidden flex flex-col"
      >
        {/* Top Header matching Sales & Quotations Workspace */}
        <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-card">
          <div>
            <h1 className="text-[17px] font-bold tracking-tight text-foreground">
              {editingPo ? `Edit Purchase Order · ${editingPo.number}` : 'Add Purchase Order'}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2">
              <span>Ref: <strong className="text-foreground tabular">{poNumber || nextPoNumber}</strong></span>
              <span aria-hidden="true">·</span>
              <span>
                Warehouse:{' '}
                <strong className="text-foreground">
                  {s.warehouses.find((w) => w.id === warehouseId)?.name || 'Main Warehouse'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {validItemsCount} item{validItemsCount === 1 ? '' : 's'} · {summary.orderedBaseUnits} base units
              </span>
              <span aria-hidden="true">·</span>
              <span>By: <strong className="text-foreground">{createdBy}</strong></span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-3.5 py-1.5 rounded-full border border-primary/40 bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Scan Invoice
            </button>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide border bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/50">
              PURCHASE ORDER
            </span>

            <button
              type="button"
              onClick={() => navigate('/business/purchases/all')}
              aria-label="Close Purchase Order"
              title="Close and return to purchases list"
              className="h-8 w-8 rounded-full bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-5">
          {/* Row 1: Supplier Name * | Purchase Date * | Destination Warehouse * */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Supplier Name <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <SearchableSupplierSelect
                      suppliers={s.suppliers}
                      value={supplierId}
                      onChange={handleSupplierSelect}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSupModalOpen(true)}
                    title="Add New Supplier"
                    aria-label="Add New Supplier"
                    className="h-10 w-10 rounded-full bg-[#092C4C] text-white hover:opacity-90 flex items-center justify-center shrink-0 transition-opacity cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Purchase Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Destination Warehouse <span className="text-rose-500">*</span>
                </label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                >
                  {app.state.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.location})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">PO Number (Unique)</label>
                <input
                  type="text"
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder={nextPoNumber}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm font-medium text-foreground tabular focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Supplier Bill / Invoice Ref</label>
                <input
                  type="text"
                  value={supplierRef}
                  onChange={(e) => setSupplierRef(e.target.value)}
                  placeholder="e.g. INV-2026-89"
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Purchase Reference</label>
                <input
                  type="text"
                  value={purchaseReference}
                  onChange={(e) => setPurchaseReference(e.target.value)}
                  placeholder="Internal requisition / ref"
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Branch</label>
                <select
                  value={branchId}
                  onChange={(e) => {
                    const nextBr = e.target.value;
                    setBranchId(nextBr);
                    const matchedWh = resolveBranchWarehouse(app.state, nextBr);
                    if (matchedWh) setWarehouseId(matchedWh.id);
                  }}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                >
                  {s.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">PO Workflow Status</label>
                <select
                  value={poStatus}
                  onChange={(e) => setPoStatus(e.target.value as PurchaseOrderStatus)}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="approved">Approved</option>
                  <option value="ordered">Ordered</option>
                  <option value="partially_received">Partially Received</option>
                  <option value="fully_received">Fully Received</option>
                  <option value="closed">Closed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Supplier Code</label>
                <input
                  type="text"
                  value={supplierCode}
                  onChange={(e) => setSupplierCode(e.target.value)}
                  placeholder="SUP-001"
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Supplier Contact</label>
                <input
                  type="text"
                  value={supplierContact}
                  onChange={(e) => setSupplierContact(e.target.value)}
                  placeholder="Phone or email"
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Supplier Address</label>
                <input
                  type="text"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  placeholder="Port / City"
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Supplier Payment Terms</label>
                <select
                  value={supplierPaymentTerms}
                  onChange={(e) => setSupplierPaymentTerms(e.target.value)}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                >
                  <option value="Due on Receipt">Due on Receipt</option>
                  <option value="Net 7">Net 7</option>
                  <option value="Net 15">Net 15</option>
                  <option value="Net 30">Net 30</option>
                  <option value="Net 60">Net 60</option>
                  <option value="Cash on Delivery">Cash on Delivery</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Purchase Currency &amp; Rate</label>
                <div className="grid grid-cols-[88px_1fr] gap-1.5">
                  <select
                    value={currency}
                    onChange={(e) => {
                      const nextCur = e.target.value as CurrencyCode;
                      setCurrency(nextCur);
                      setExchangeRate(String(BIZ_CURRENCY_RATES[nextCur] ?? 1));
                    }}
                    className="h-10 rounded-full border border-input bg-background px-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                  >
                    <option value="USD">USD</option>
                    <option value="SOS">SOS</option>
                    <option value="SLS">SLS</option>
                  </select>
                  <input
                    type="number"
                    min={0.0001}
                    step="0.0001"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                    title="Exchange rate relative to USD"
                    className="h-10 w-full rounded-full border border-input bg-background px-3 text-sm text-right tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Expected Delivery Date</label>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="h-10 w-full rounded-full border border-input bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>
            </div>

            {selectedSupplierObj && (
              <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-foreground">
                    {selectedSupplierObj.company || selectedSupplierObj.name}
                  </span>
                  {supplierCode && <span className="font-mono text-muted-foreground">Code: {supplierCode}</span>}
                  {supplierContact && <span className="text-muted-foreground">· {supplierContact}</span>}
                  <span className="text-muted-foreground">· Created By: <strong className="text-foreground">{createdBy}</strong> (auto)</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 tabular">
                  <span>
                    Open Payable:{' '}
                    <strong className={supplierOpenPayable > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600'}>
                      {fm(supplierOpenPayable)}
                    </strong>
                  </span>
                  <span>
                    Expected Arrival:{' '}
                    <strong className="text-foreground">{expectedDate ? bizDate(expectedDate) : 'Immediate'}</strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: PRODUCT SEARCH & 16-COLUMN ITEMS TABLE */}
          <div className="space-y-3">
            <div ref={quickSearchRef} className="space-y-1.5 relative">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  Product Search &amp; Barcode Scanner <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setUnitModalOpen(true)}
                    className="text-xs font-semibold text-foreground hover:text-primary cursor-pointer"
                  >
                    + Add Purchase / Pack Unit
                  </button>
                  {lowStockCount > 0 && (
                    <button
                      type="button"
                      onClick={handleAddLowStockProducts}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      + Auto-add {lowStockCount} Low-Stock SKU{lowStockCount === 1 ? '' : 's'}
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={quickQuery}
                  onFocus={() => setQuickOpen(true)}
                  onChange={(e) => {
                    setQuickQuery(e.target.value);
                    setQuickOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const q = quickQuery.trim().toLowerCase();
                      const exact = s.products.find(
                        (p) => p.barcode?.toLowerCase() === q || p.sku?.toLowerCase() === q || p.id.toLowerCase() === q
                      );
                      const candidate = exact || quickFilteredProducts[0];
                      if (candidate) {
                        handleQuickAddProduct(candidate);
                      } else {
                        toast.error('No product matched your search or barcode scan.');
                      }
                    }
                  }}
                  placeholder="Please type product code and select"
                  className="h-10 w-full rounded-full border border-input bg-background pl-4 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                />
                <Barcode className="h-4 w-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {quickOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-border bg-popover text-popover-foreground shadow-xl max-h-64 overflow-y-auto divide-y divide-border/50">
                  {quickFilteredProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickAddProduct(p)}
                      className="w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-3 hover:bg-muted/70 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate">{p.name}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          SKU: {p.sku || '—'} · Barcode: {p.barcode || '—'} · Brand: {p.brand || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular">
                        <div className="font-semibold text-foreground">Buy: {fm(p.purchasePrice)}/{p.unit || 'pc'}</div>
                        <div className={`text-xs font-medium ${p.stock <= (p.reorderLevel || 5) ? 'text-amber-600' : 'text-emerald-600'}`}>
                          Stock: {p.stock} {p.unit || 'pc'}
                        </div>
                      </div>
                    </button>
                  ))}
                  {quickFilteredProducts.length === 0 && (
                    <div className="px-4 py-5 text-center text-xs text-muted-foreground">
                      No products found matching "{quickQuery}".
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1410px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#E6E9EC] dark:bg-slate-800 text-[12.5px] font-semibold text-slate-800 dark:text-slate-100">
                      <th className="py-3 px-2 w-[36px] text-center">#</th>
                      <th className="py-3 px-2 min-w-[215px]">Product</th>
                      <th className="py-3 px-2 w-[140px]">Wholesale Pack Units</th>
                      <th className="py-3 px-2 w-[78px] text-center">Base Unit</th>
                      <th className="py-3 px-2 w-[90px] text-right">Unit / pc</th>
                      <th className="py-3 px-2 w-[82px] text-right">Ordered Qty</th>
                      <th className="py-3 px-2 w-[82px] text-right">Received Qty</th>
                      <th className="py-3 px-2 w-[78px] text-right">Bonus Qty</th>
                      <th className="py-3 px-2 w-[105px] text-right">Purchase Price($)</th>
                      <th className="py-3 px-2 w-[96px] text-right">Catalog Cost($)</th>
                      <th className="py-3 px-2 w-[124px]">Discount($)</th>
                      <th className="py-3 px-2 w-[114px]">Tax(%)</th>
                      <th className="py-3 px-2 w-[96px] text-right">Unit Cost($)</th>
                      <th className="py-3 px-2 w-[120px] text-right">Total Cost($)</th>
                      <th className="py-3 px-2 w-[76px] text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm bg-card">
                    {computedRows.map((row, rowIdx) => (
                      <tr key={row.rowKey} className="align-middle hover:bg-muted/20 transition-colors">
                        <td className="px-2 py-2.5 text-center text-xs font-bold text-muted-foreground tabular">
                          {rowIdx + 1}
                        </td>

                        <td className="px-2 py-2.5">
                          <SearchablePoProductSelect
                            products={s.products}
                            value={row.productId}
                            fm={fm}
                            onSelect={(prod) =>
                              setRows((prev) =>
                                prev.map((r) => (r.rowKey === row.rowKey ? createPoRowDefaults(prod, r.rowKey) : r))
                              )
                            }
                          />
                          {row.product && (
                            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] tabular text-muted-foreground">
                              <span>
                                Stock: <strong className={row.product.stock <= (row.product.reorderLevel || 5) ? 'text-amber-600' : ''}>{row.product.stock} {row.baseUnit}</strong>
                              </span>
                              <span className="text-primary font-medium">
                                +{row.finalCalc.orderedBaseQty} {row.baseUnit}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="px-2 py-2.5">
                          <select
                            aria-label="Purchase Unit"
                            value={row.activeUnit?.short || row.purchaseUnit}
                            onChange={(e) => {
                              const nextShort = e.target.value;
                              const nextOpt = row.unitOptions.find((u) => u.short.toLowerCase() === nextShort.toLowerCase());
                              const nextFactor = nextOpt?.factor || 1;
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.rowKey === row.rowKey
                                    ? {
                                        ...r,
                                        purchaseUnit: nextShort,
                                        buyCostInput: row.product
                                          ? String(round2(row.product.purchasePrice * nextFactor))
                                          : r.buyCostInput,
                                      }
                                    : r
                                )
                              );
                            }}
                            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                          >
                            {row.unitOptions.map((u) => (
                              <option key={u.short} value={u.short}>
                                {u.short.toUpperCase()} ({u.factor} {row.baseUnit})
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          <span className="inline-flex px-2 py-0.5 rounded bg-muted text-xs font-mono font-semibold text-foreground">
                            {row.baseUnit}
                          </span>
                        </td>

                        <td className="px-2 py-2.5 text-right text-xs font-semibold tabular text-muted-foreground">
                          1 = {row.finalCalc.conversionFactor} {row.baseUnit}
                        </td>

                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={1}
                            step="any"
                            aria-label="Ordered Quantity"
                            value={row.orderedQty}
                            onChange={(e) => {
                              const nextQty = Math.max(1, Number(e.target.value) || 1);
                              setRows((prev) =>
                                prev.map((r) => (r.rowKey === row.rowKey ? { ...r, orderedQty: nextQty } : r))
                              );
                            }}
                            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm font-semibold text-right tabular focus:outline-none focus:ring-2 focus:ring-primary/25"
                          />
                        </td>

                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={0}
                            max={row.orderedQty}
                            step="any"
                            aria-label="Received Quantity"
                            value={row.receivedQty}
                            onChange={(e) => {
                              const nextRec = Math.min(row.orderedQty, Math.max(0, Number(e.target.value) || 0));
                              setRows((prev) =>
                                prev.map((r) => (r.rowKey === row.rowKey ? { ...r, receivedQty: nextRec } : r))
                              );
                            }}
                            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm font-semibold text-right tabular focus:outline-none focus:ring-2 focus:ring-primary/25"
                          />
                        </td>

                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            aria-label="Bonus Quantity"
                            value={row.bonusQty}
                            onChange={(e) => {
                              const nextBonus = Math.max(0, Number(e.target.value) || 0);
                              setRows((prev) =>
                                prev.map((r) => (r.rowKey === row.rowKey ? { ...r, bonusQty: nextBonus } : r))
                              );
                            }}
                            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-right tabular focus:outline-none focus:ring-2 focus:ring-primary/25"
                          />
                        </td>

                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            aria-label="Buy Price"
                            value={row.buyCostInput}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) => (r.rowKey === row.rowKey ? { ...r, buyCostInput: e.target.value } : r))
                              )
                            }
                            className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm font-semibold text-right tabular focus:outline-none focus:ring-2 focus:ring-primary/25"
                          />
                        </td>

                        <td className="px-2 py-2.5 text-right tabular text-xs text-muted-foreground whitespace-nowrap">
                          {fm(row.finalCalc.catalogCost)}
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="flex items-center h-9 rounded-lg border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-primary/25">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.discountValue}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((r) => (r.rowKey === row.rowKey ? { ...r, discountValue: e.target.value } : r))
                                )
                              }
                              className="w-full h-full bg-transparent px-2 text-sm text-right tabular text-foreground focus:outline-none"
                            />
                            <div className="flex h-full border-l border-border bg-muted/50 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) =>
                                    prev.map((r) => (r.rowKey === row.rowKey ? { ...r, discountMode: 'amount' } : r))
                                  )
                                }
                                className={`px-1.5 text-xs font-semibold cursor-pointer ${
                                  row.discountMode === 'amount' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                                }`}
                              >
                                $
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) =>
                                    prev.map((r) => (r.rowKey === row.rowKey ? { ...r, discountMode: 'percent' } : r))
                                  )
                                }
                                className={`px-1.5 text-xs font-semibold cursor-pointer ${
                                  row.discountMode === 'percent' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                                }`}
                              >
                                %
                              </button>
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-2.5">
                          <div className="flex items-center h-9 rounded-lg border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-primary/25">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={row.taxValue}
                              onChange={(e) =>
                                setRows((prev) =>
                                  prev.map((r) => (r.rowKey === row.rowKey ? { ...r, taxValue: e.target.value } : r))
                                )
                              }
                              className="w-full h-full bg-transparent px-2 text-sm text-right tabular text-foreground focus:outline-none"
                            />
                            <div className="flex h-full border-l border-border bg-muted/50 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) =>
                                    prev.map((r) => (r.rowKey === row.rowKey ? { ...r, taxMode: 'percent' } : r))
                                  )
                                }
                                className={`px-1.5 text-xs font-semibold cursor-pointer ${
                                  row.taxMode === 'percent' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                                }`}
                              >
                                %
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) =>
                                    prev.map((r) => (r.rowKey === row.rowKey ? { ...r, taxMode: 'amount' } : r))
                                  )
                                }
                                className={`px-1.5 text-xs font-semibold cursor-pointer ${
                                  row.taxMode === 'amount' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                                }`}
                              >
                                $
                              </button>
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-2.5 text-right tabular font-medium text-foreground whitespace-nowrap">
                          {fm(row.finalCalc.netUnitCost)}
                        </td>

                        <td className="px-2 py-2.5 text-right tabular whitespace-nowrap">
                          <div className="font-bold text-foreground">{fm(row.finalCalc.rowTotalCost)}</div>
                          {row.product && (
                            <div className="text-[10.5px] text-muted-foreground">
                              {fm(row.finalCalc.finalCostPerBaseUnit)}/{row.baseUnit}
                            </div>
                          )}
                        </td>

                        <td className="px-2 py-2.5 text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => duplicateRow(row.rowKey)}
                              title="Duplicate row"
                              aria-label="Duplicate row"
                              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row.rowKey)}
                              title="Remove product"
                              aria-label="Remove product"
                              className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <BizButton type="button" variant="outline" size="sm" onClick={addEmptyRow}>
                <Plus className="h-3.5 w-3.5" />
                Add Another Product
              </BizButton>
              <span className="text-xs text-muted-foreground">
                Costs convert to base units automatically · Inventory updates only when Receiving Status is Stock Posted
              </span>
            </div>
          </div>

          {/* Lower Workspace: Sections 3-6 (Left) + Right-Side Purchase Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 pt-2 border-t border-border items-start">
            <div className="space-y-5">
              {/* SECTION 3: STOCK RECEIVING */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-4">
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 ${
                    showReceivingSection ? 'pb-2 border-b border-border/70' : ''
                  }`}
                >
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
                      3. Stock Receiving &amp; Inspection
                    </h2>
                    {showReceivingSection && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Inventory increases only when Receiving Status = Stock Posted &amp; Inspection ≠ Failed
                      </span>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Open Receiving?</span>
                    <div className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
                      <button
                        type="button"
                        onClick={() => setShowReceivingSection(false)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          !showReceivingSection
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        No
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReceivingSection(true)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          showReceivingSection
                            ? 'bg-primary text-primary-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Yes
                      </button>
                    </div>
                  </div>
                </div>

                {showReceivingSection && (
                  <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Receiving Status</label>
                    <select
                      value={receivingStatus}
                      onChange={(e) => handleReceivingStatusChange(e.target.value as StockReceivingStatus)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="pending_delivery">Pending Delivery</option>
                      <option value="receiving">Receiving</option>
                      <option value="partially_received">Partially Received</option>
                      <option value="received">Received</option>
                      <option value="inspected">Inspected</option>
                      <option value="stock_posted">Stock Posted (Update Inventory)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Received Date</label>
                    <input
                      type="date"
                      value={receivedDate}
                      onChange={(e) => setReceivedDate(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Received By (Warehouse Staff)</label>
                    <select
                      value={receivedBy}
                      onChange={(e) => setReceivedBy(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="">Not yet assigned</option>
                      <option value={activeUser.name}>{activeUser.name}</option>
                      {s.employees
                        .filter((emp) => emp.name !== activeUser.name)
                        .map((emp) => (
                          <option key={emp.id} value={emp.name}>
                            {emp.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Inspection Status</label>
                    <select
                      value={inspectionStatus}
                      onChange={(e) => setInspectionStatus(e.target.value as InspectionStatus)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    >
                      <option value="pending">Pending Inspection</option>
                      <option value="passed">Passed</option>
                      <option value="partial_damage">Partial Damage</option>
                      <option value="failed">Failed (Hold Stock)</option>
                    </select>
                  </div>
                </div>

                {/* Live Ordered vs Received vs Damaged vs Shortage Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-lg border border-border bg-muted/25 p-3 text-xs tabular">
                  <div>
                    <div className="text-muted-foreground">Ordered Qty</div>
                    <div className="text-sm font-bold text-foreground">{receivingTotals.orderedQty}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Received Qty</div>
                    <div className="text-sm font-bold text-emerald-600">{receivingTotals.receivedQty}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Damaged Qty</div>
                    <div className="text-sm font-bold text-rose-600">{receivingTotals.damagedQty}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Shortage Qty</div>
                    <div className="text-sm font-bold text-amber-600">{receivingTotals.shortageQty}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Bonus Qty</div>
                    <div className="text-sm font-bold text-primary">{receivingTotals.bonusQty}</div>
                  </div>
                </div>

                {/* Per-line Damaged & Batch / Expiry controls when items exist */}
                {computedRows.some((r) => Boolean(r.product)) && (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-muted/50 border-b border-border text-[10.5px] uppercase tracking-wider text-muted-foreground">
                          <th className="py-2 px-2.5">Product</th>
                          <th className="py-2 px-2 text-right">Damaged Qty</th>
                          <th className="py-2 px-2 text-right">Shortage</th>
                          <th className="py-2 px-2">Batch #</th>
                          <th className="py-2 px-2">Mfg Date</th>
                          <th className="py-2 px-2">Expiry Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {computedRows
                          .filter((r) => Boolean(r.product))
                          .map((row) => (
                            <tr key={`rec-${row.rowKey}`}>
                              <td className="py-1.5 px-2.5 font-medium text-foreground truncate max-w-[180px]">
                                {row.product!.name}
                              </td>
                              <td className="py-1.5 px-2 w-[90px]">
                                <input
                                  type="number"
                                  min={0}
                                  max={row.receivedQty}
                                  step="any"
                                  value={row.damagedQty}
                                  onChange={(e) => {
                                    const val = Math.min(row.receivedQty, Math.max(0, Number(e.target.value) || 0));
                                    setRows((prev) =>
                                      prev.map((r) => (r.rowKey === row.rowKey ? { ...r, damagedQty: val } : r))
                                    );
                                  }}
                                  className="h-8 w-full rounded border border-input bg-background px-2 text-right tabular"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-right tabular font-semibold text-amber-600">
                                {row.finalCalc.shortageQty} {row.activeUnit?.short}
                              </td>
                              <td className="py-1.5 px-2 w-[115px]">
                                <input
                                  type="text"
                                  value={row.batchNumber}
                                  placeholder={batchNumber || 'Batch'}
                                  onChange={(e) =>
                                    setRows((prev) =>
                                      prev.map((r) => (r.rowKey === row.rowKey ? { ...r, batchNumber: e.target.value } : r))
                                    )
                                  }
                                  className="h-8 w-full rounded border border-input bg-background px-2"
                                />
                              </td>
                              <td className="py-1.5 px-2 w-[125px]">
                                <input
                                  type="date"
                                  value={row.manufacturingDate}
                                  onChange={(e) =>
                                    setRows((prev) =>
                                      prev.map((r) => (r.rowKey === row.rowKey ? { ...r, manufacturingDate: e.target.value } : r))
                                    )
                                  }
                                  className="h-8 w-full rounded border border-input bg-background px-1.5"
                                />
                              </td>
                              <td className="py-1.5 px-2 w-[125px]">
                                <input
                                  type="date"
                                  value={row.expiryDate}
                                  onChange={(e) =>
                                    setRows((prev) =>
                                      prev.map((r) => (r.rowKey === row.rowKey ? { ...r, expiryDate: e.target.value } : r))
                                    )
                                  }
                                  className="h-8 w-full rounded border border-input bg-background px-1.5"
                                />
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Default Batch Number</label>
                    <input
                      type="text"
                      value={batchNumber}
                      onChange={(e) => setBatchNumber(e.target.value)}
                      placeholder="e.g. BAT-2026-11"
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Manufacturing Date</label>
                    <input
                      type="date"
                      value={manufacturingDate}
                      onChange={(e) => setManufacturingDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Expiry Date</label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Receiving Notes</label>
                  <input
                    type="text"
                    value={receivingNotes}
                    onChange={(e) => setReceivingNotes(e.target.value)}
                    placeholder="Dock count variance, seal integrity, damaged carton details..."
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT-SIDE PURCHASE SUMMARY PANEL */}
            <div className="rounded-xl border border-border overflow-hidden bg-card lg:sticky lg:top-4">
              <div className="px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border-b border-border flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Purchase Summary
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">{currency}</span>
              </div>
              <table className="w-full text-sm border-collapse">
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25 w-[58%]">Gross Subtotal</td>
                    <td className="py-2 px-4 text-right font-medium text-foreground tabular">{fm(summary.grossSubtotal)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Item Discount</td>
                    <td className="py-2 px-4 text-right font-medium text-rose-600 dark:text-rose-400 tabular">
                      {summary.totalItemDiscount > 0 ? `-${fm(summary.totalItemDiscount)}` : fm(0)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Additional Discount</td>
                    <td className="py-2 px-4 text-right font-medium text-rose-600 dark:text-rose-400 tabular">
                      {summary.additionalOrderDiscount > 0 ? `-${fm(summary.additionalOrderDiscount)}` : fm(0)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Freight / Shipping</td>
                    <td className="py-2 px-4 text-right font-medium text-foreground tabular">{fm(summary.shippingAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Customs / Import Duty</td>
                    <td className="py-2 px-4 text-right font-medium text-foreground tabular">{fm(summary.customsDutyAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Handling &amp; Other Expenses</td>
                    <td className="py-2 px-4 text-right font-medium text-foreground tabular">
                      {fm(round2(summary.handlingChargesAmount + summary.otherExpensesAmount))}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Total Tax</td>
                    <td className="py-2 px-4 text-right font-medium text-foreground tabular">{fm(summary.totalTax)}</td>
                  </tr>
                  <tr className="bg-primary/10 dark:bg-primary/15">
                    <td className="py-3 px-4 font-bold text-foreground">Grand Total</td>
                    <td className="py-3 px-4 text-right text-base font-extrabold text-primary tabular">
                      {fm(summary.grandTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Paid Amount ({payMethod.toUpperCase()})</td>
                    <td className="py-2 px-4 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular">
                      {fm(summary.amountPaid)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Balance Payable</td>
                    <td
                      className={`py-2 px-4 text-right font-bold tabular ${
                        summary.balancePayable > 0.01 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'
                      }`}
                    >
                      {fm(summary.balancePayable)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Ordered Base Units</td>
                    <td className="py-2 px-4 text-right font-bold text-foreground tabular">
                      {summary.orderedBaseUnits}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Received Base Units</td>
                    <td className="py-2 px-4 text-right font-bold text-emerald-600 tabular">
                      {summary.receivedBaseUnits}
                      {summary.bonusBaseUnits > 0 ? ` (+${summary.bonusBaseUnits} bonus)` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 text-muted-foreground bg-muted/25">Remaining Base Units</td>
                    <td className="py-2 px-4 text-right font-bold text-amber-600 tabular">
                      {summary.remainingBaseUnits}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Bottom-Right Footer Actions matching Sales & Quotations Workspace */}
        <div className="px-6 py-4 border-t border-border bg-card flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/business/purchases/all')}
            className="h-10 px-6 rounded-full bg-[#092C4C] text-white text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || validItemsCount === 0}
            className="h-10 px-6 rounded-full bg-[#FE9F43] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer shadow-sm"
          >
            {isSubmitting ? 'Saving...' : editingPo ? 'Update Purchase Order' : 'Save Purchase Order'}
          </button>
        </div>
      </form>

      {/* Quick Add New Supplier Modal */}
      <ModalDialog
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title="Add New Supplier"
        subtitle="Register a vendor or distributor immediately for this purchase order."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveNewSupplier} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <BizInput
                label="Company / Business Name *"
                value={newSupCompany}
                onChange={(e) => setNewSupCompany(e.target.value)}
                placeholder="e.g. Red Sea Wholesale Imports"
                required
              />
            </div>
            <BizInput
              label="Supplier Code"
              value={newSupCode}
              onChange={(e) => setNewSupCode(e.target.value)}
              placeholder="SUP-009"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BizInput
              label="Contact Person"
              value={newSupName}
              onChange={(e) => setNewSupName(e.target.value)}
              placeholder="e.g. Farah Hassan"
            />
            <BizInput
              label="Payment Terms"
              value={newSupTerms}
              onChange={(e) => setNewSupTerms(e.target.value)}
              placeholder="Net 15"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <BizInput
              label="Phone Number *"
              value={newSupPhone}
              onChange={(e) => setNewSupPhone(e.target.value)}
              placeholder="+252 63 4000000"
              required
            />
            <BizInput
              label="Email"
              type="email"
              value={newSupEmail}
              onChange={(e) => setNewSupEmail(e.target.value)}
              placeholder="orders@supplier.com"
            />
          </div>
          <BizInput
            label="Address / Port"
            value={newSupAddress}
            onChange={(e) => setNewSupAddress(e.target.value)}
            placeholder="Berbera / Hargeisa"
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setSupModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">
              <UserPlus className="h-4 w-4" />
              Save Supplier
            </BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Add Purchase / Pack Unit Modal */}
      <ModalDialog
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title="Add Purchase / Pack Unit"
        subtitle="Create a new packaging unit and base-unit conversion factor."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSaveNewUnit} className="space-y-3.5">
          <BizInput
            label="Unit Name *"
            value={newUnitName}
            onChange={(e) => setNewUnitName(e.target.value)}
            placeholder="e.g. Master Carton"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <BizInput
              label="Short Code *"
              value={newUnitShort}
              onChange={(e) => setNewUnitShort(e.target.value)}
              placeholder="e.g. mctn"
              required
            />
            <BizInput
              label="Base Unit"
              value={newUnitBase}
              onChange={(e) => setNewUnitBase(e.target.value)}
              placeholder="pc"
            />
          </div>
          <BizInput
            label="Base Units Per Purchase Unit *"
            type="number"
            min="1"
            step="1"
            value={newUnitFactor}
            onChange={(e) => setNewUnitFactor(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setUnitModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Save Unit</BizButton>
          </div>
        </form>
      </ModalDialog>

      <AiReceiptScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        products={s.products}
        onApply={handleApplyScannedInvoice}
      />
    </div>
  );
}

export function PurchaseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, fm, activeOrg, activeUser, addPurchaseReturn, logAudit } = useBusiness();
  const { scopedState } = scopeStateToBranch(app.state);
  const s = app.state;
  const po = (id ? s.purchases.find((p) => p.id === id) : undefined) || scopedState.purchases[0] || s.purchases[0];

  const todayIso = new Date().toISOString().slice(0, 10);

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bank');
  const [payAccountId, setPayAccountId] = useState('acc-bank');
  const [payDate, setPayDate] = useState(todayIso);
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const [grnOpen, setGrnOpen] = useState(false);
  const [grnDate, setGrnDate] = useState(todayIso);
  const [grnReceivedBy, setGrnReceivedBy] = useState(activeUser?.name || 'Warehouse Receiver');
  const [grnInspection, setGrnInspection] = useState<InspectionStatus>('passed');
  const [grnPostStock, setGrnPostStock] = useState(true);
  const [grnNotes, setGrnNotes] = useState('');
  const [grnRows, setGrnRows] = useState<
    Array<{
      productId: string;
      name: string;
      unitShort: string;
      baseUnit: string;
      factor: number;
      orderedQty: number;
      alreadyReceived: number;
      remainingQty: number;
      receiveQty: number;
      bonusQty: number;
      damagedQty: number;
      batchNumber: string;
      manufacturingDate: string;
      expiryDate: string;
    }>
  >([]);

  const [returnOpen, setReturnOpen] = useState(false);
  const [retProductId, setRetProductId] = useState('');
  const [retQty, setRetQty] = useState('1');
  const [retAmount, setRetAmount] = useState('0');
  const [retMethod, setRetMethod] = useState<PaymentMethod>('credit');
  const [retAccountId, setRetAccountId] = useState('acc-cash');
  const [retNotes, setRetNotes] = useState('');

  if (!po) {
    return (
      <EmptyState
        title="Purchase order not found"
        description="The requested purchase bill could not be located."
        action={<BizButton onClick={() => navigate('/business/purchases/all')}>Back to Purchases</BizButton>}
      />
    );
  }

  const whName = s.warehouses.find((w) => w.id === po.warehouseId)?.name || 'Main Warehouse';
  const brName = s.branches.find((b) => b.id === po.branchId)?.name || 'Main Branch';
  const supplier = s.suppliers.find((x) => x.id === po.supplierId);
  const balancePayable = Math.max(0, +(po.total - po.paid).toFixed(2));

  const effectivePoStatus: PurchaseOrderStatus =
    po.poStatus ||
    (po.status === 'received' ? 'fully_received' : po.status === 'partial' ? 'partially_received' : po.status === 'draft' ? 'draft' : 'ordered');
  const effectiveReceivingStatus: StockReceivingStatus =
    po.receivingStatus ||
    (po.stockPosted || po.status === 'received'
      ? 'stock_posted'
      : po.status === 'partial'
      ? 'partially_received'
      : 'pending_delivery');
  const effectivePaymentStatus =
    po.paymentStatus || (po.paid >= po.total - 0.01 && po.total > 0 ? 'paid' : po.paid > 0.01 ? 'partial' : 'unpaid');

  const orderedBaseUnits = po.items.reduce(
    (sum, it) => sum + (it.baseQty ?? (it.orderedQty ?? it.qty) * (it.conversionFactor || it.unitFactor || 1)),
    0
  );
  const receivedBaseUnits = po.items.reduce(
    (sum, it) =>
      sum +
      (it.receivedBaseQty ??
        (it.receivedQty ?? (po.stockPosted || po.status === 'received' ? it.orderedQty ?? it.qty : 0)) *
          (it.conversionFactor || it.unitFactor || 1)),
    0
  );
  const bonusBaseUnits = po.items.reduce(
    (sum, it) => sum + (it.bonusQty || 0) * (it.conversionFactor || it.unitFactor || 1),
    0
  );
  const remainingBaseUnits = Math.max(0, orderedBaseUnits - receivedBaseUnits);
  const hasRemainingToReceive = po.items.some((it) => {
    const ord = it.orderedQty ?? it.qty;
    const rec = it.receivedQty ?? (po.stockPosted || po.status === 'received' ? ord : 0);
    return ord - rec > 0;
  });

  const poGrns = (s.goodsReceivedNotes || []).filter((g) => g.purchaseId === po.id);
  const poPayments = po.payments || [];
  const poAttachments = po.attachments || [];
  const totalLanded = round2(
    (po.shipping || 0) + (po.customsDuty || 0) + (po.handlingCharges || 0) + (po.otherExpenses || 0)
  );

  const openReceiveModal = () => {
    setGrnDate(todayIso);
    setGrnReceivedBy(po.receivedBy || activeUser?.name || 'Warehouse Receiver');
    setGrnInspection(po.inspectionStatus && po.inspectionStatus !== 'pending' ? po.inspectionStatus : 'passed');
    setGrnPostStock(true);
    setGrnNotes('');
    setGrnRows(
      po.items.map((it) => {
        const prod = s.products.find((p) => p.id === it.productId);
        const factor = it.conversionFactor || it.unitFactor || 1;
        const orderedQty = it.orderedQty ?? it.qty;
        const alreadyReceived = it.receivedQty ?? (po.stockPosted || po.status === 'received' ? orderedQty : 0);
        const remainingQty = Math.max(0, orderedQty - alreadyReceived);
        return {
          productId: it.productId,
          name: it.name,
          unitShort: it.purchaseUnit || it.unitShort || 'pc',
          baseUnit: it.baseUnit || prod?.unit || 'pc',
          factor,
          orderedQty,
          alreadyReceived,
          remainingQty,
          receiveQty: remainingQty,
          bonusQty: 0,
          damagedQty: 0,
          batchNumber: it.batchNumber || '',
          manufacturingDate: it.manufacturingDate || '',
          expiryDate: it.expiryDate || '',
        };
      })
    );
    setGrnOpen(true);
  };

  const handleConfirmGrn = (e: React.FormEvent) => {
    e.preventDefault();
    const canPost = grnPostStock && (grnInspection === 'passed' || grnInspection === 'partial_damage');
    const grn = app.receivePurchase(po.id, {
      receivedDate: grnDate,
      receivedBy: grnReceivedBy.trim() || activeUser?.name || 'Warehouse Receiver',
      inspectionStatus: grnInspection,
      postStockToInventory: canPost,
      notes: grnNotes.trim() || undefined,
      items: grnRows.map((row) => ({
        productId: row.productId,
        receivedQty: Math.max(0, Number(row.receiveQty) || 0),
        bonusQty: Math.max(0, Number(row.bonusQty) || 0),
        damagedQty: Math.max(0, Number(row.damagedQty) || 0),
        shortageQty: Math.max(0, row.remainingQty - Math.max(0, Number(row.receiveQty) || 0)),
        batchNumber: row.batchNumber.trim() || undefined,
        manufacturingDate: row.manufacturingDate || undefined,
        expiryDate: row.expiryDate || undefined,
      })),
    });
    if (!grn) {
      toast.error('Unable to record goods receipt');
      return;
    }
    logAudit(
      'Purchase GRN Recorded',
      'Purchases',
      `${grn.grnNumber} for ${po.number} (${grn.stockPosted ? 'posted to stock' : 'inspection hold'})`
    );
    toast.success(
      grn.stockPosted
        ? `${grn.grnNumber} recorded and stock posted to ${whName}`
        : `${grn.grnNumber} recorded on inspection hold (inventory unchanged)`
    );
    setGrnOpen(false);
  };

  const handlePaySupplier = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.min(balancePayable, Math.max(0.01, Number(payAmount) || balancePayable));
    app.recordPurchasePayment(po.id, {
      amount: amt,
      method: payMethod,
      accountId: payAccountId || (payMethod === 'zaad' ? 'acc-zaad' : payMethod === 'edahab' ? 'acc-edahab' : payMethod === 'bank' ? 'acc-bank' : 'acc-cash'),
      date: payDate || todayIso,
      reference: payRef.trim() || undefined,
      note: payNote.trim() || undefined,
      recordedBy: activeUser?.name,
    });
    logAudit('Supplier Payment', 'Purchases', `Paid ${fm(amt)} on ${po.number}`);
    toast.success(`Paid ${fm(amt)} toward ${po.number}`);
    setPayOpen(false);
  };

  const openReturnModal = () => {
    const first = po.items[0];
    setRetProductId(first?.productId || '');
    setRetQty('1');
    setRetAmount(first ? String(round2(first.netUnitCost ?? first.cost)) : '0');
    setRetMethod('credit');
    setRetAccountId(s.accounts[0]?.id || 'acc-cash');
    setRetNotes('');
    setReturnOpen(true);
  };

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    const item = po.items.find((it) => it.productId === retProductId) || po.items[0];
    if (!item) return;
    const qty = Math.max(1, Number(retQty) || 1);
    const amount = Math.max(0, Number(retAmount) || 0);
    const factor = item.conversionFactor || item.unitFactor || 1;
    const retNum = `PR-${Date.now().toString().slice(-5)}`;
    addPurchaseReturn({
      number: retNum,
      purchaseId: po.id,
      supplierId: po.supplierId,
      supplier: po.supplierName,
      productId: item.productId,
      product: item.name,
      warehouseId: po.warehouseId,
      qty,
      unitShort: item.purchaseUnit || item.unitShort || 'pc',
      unitFactor: factor,
      baseQty: qty * factor,
      amount,
      date: todayIso,
      refundMethod: retMethod,
      accountId: retMethod !== 'credit' ? retAccountId : undefined,
      notes: retNotes.trim() || `Return against ${po.number}`,
      status: 'completed',
      branchId: po.branchId,
    });
    logAudit('Purchase Return', 'Purchases', `Returned ${qty} ${item.purchaseUnit || item.unitShort || 'pc'} of ${item.name} on ${po.number}`);
    toast.success(`Purchase return ${retNum} posted for ${po.number}`);
    setReturnOpen(false);
  };

  const handleDownloadPoPdf = async () => {
    await exportPurchaseOrderPdf({
      businessName: activeOrg?.name || s.business.name || 'Business ERP',
      businessAddress: s.business.address,
      businessPhone: s.business.phone,
      businessEmail: s.business.email,
      warehouseName: whName,
      branchName: brName,
      po,
      formatMoney: fm,
      formatDate: bizDate,
    });
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        kicker="PURCHASE ORDER"
        title={po.number}
        status={effectivePoStatus}
        onBack={() => navigate('/business/purchases/all')}
        subtitle={
          <div className="flex flex-wrap items-center gap-2">
            <span>{bizDate(po.date)}</span>
            <span>·</span>
            <span>{po.supplierName}</span>
            <span>·</span>
            <span>{whName}</span>
            {po.reference && (
              <>
                <span>·</span>
                <span className="font-mono">Bill Ref: {po.reference}</span>
              </>
            )}
            <span>·</span>
            <StatusBadge status={effectiveReceivingStatus} />
            <StatusBadge status={effectivePaymentStatus} />
          </div>
        }
        actions={
          <>
            <BizButton variant="outline" onClick={handleDownloadPoPdf}>
              <Download className="h-4 w-4" />
              PO PDF
            </BizButton>
            <BizButton variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </BizButton>
            <BizButton variant="outline" onClick={() => navigate(`/business/purchases/edit/${po.id}`)}>
              <Pencil className="h-4 w-4" />
              Edit PO
            </BizButton>
            {effectivePoStatus !== 'cancelled' && (hasRemainingToReceive || !po.stockPosted) && (
              <BizButton variant="outline" onClick={openReceiveModal}>
                <PackageCheck className="h-4 w-4 text-emerald-600" />
                Receive / GRN
              </BizButton>
            )}
            {receivedBaseUnits > 0 && (
              <BizButton variant="outline" onClick={openReturnModal}>
                <RotateCcw className="h-4 w-4 text-amber-600" />
                Return
              </BizButton>
            )}
            {balancePayable > 0 && effectivePoStatus !== 'cancelled' && (
              <BizButton
                onClick={() => {
                  setPayAmount(balancePayable.toFixed(2));
                  setPayDate(todayIso);
                  setPayRef('');
                  setPayNote('');
                  setPayOpen(true);
                }}
              >
                <DollarSign className="h-4 w-4" />
                Pay Supplier
              </BizButton>
            )}
            <BizButton
              variant="danger"
              onClick={() => {
                app.deletePurchase(po.id);
                logAudit('Purchase Deleted', 'Purchases', `Deleted ${po.number}`);
                toast.success(`${po.number} deleted`);
                navigate('/business/purchases/all');
              }}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </BizButton>
          </>
        }
      />

      <DetailMetricsBar
        className="print:hidden"
        items={[
          {
            label: 'Grand Total',
            value: fm(po.total),
            hint: `${po.items.length} lines${totalLanded > 0 ? ` · +${fm(totalLanded)} landed` : ''}`,
          },
          {
            label: 'Paid to Supplier',
            value: fm(po.paid),
            hint: `${poPayments.length || (po.paid > 0 ? 1 : 0)} payment(s) · ${effectivePaymentStatus.toUpperCase()}`,
            tone: 'success',
          },
          {
            label: 'Balance Payable',
            value: fm(balancePayable),
            hint: balancePayable > 0 ? (po.dueDate ? `Due ${bizDate(po.dueDate)}` : 'Open payable') : 'Settled',
            tone: balancePayable > 0 ? 'warning' : 'default',
          },
          {
            label: 'Stock Progress (Base)',
            value: `${receivedBaseUnits} / ${orderedBaseUnits}`,
            hint: `${remainingBaseUnits} pending${bonusBaseUnits > 0 ? ` · +${bonusBaseUnits} bonus` : ''}`,
            tone: remainingBaseUnits === 0 && po.stockPosted ? 'success' : 'info',
          },
        ]}
      />

      <DetailSplit
        main={
          <div className="space-y-6">
            <div className="gp-card p-6 sm:p-8 space-y-6 print:border-0 print:shadow-none print:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-border">
                <div>
                  <div className="gp-label mb-1">SUPPLIER</div>
                  <div className="text-base font-bold text-foreground">
                    {po.supplierName}
                    {po.supplierCode && (
                      <span className="ml-2 text-xs font-mono text-muted-foreground">({po.supplierCode})</span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {po.supplierContact || supplier?.phone || 'Registered supplier'}
                    {po.supplierAddress || supplier?.address ? ` · ${po.supplierAddress || supplier?.address}` : ''}
                  </div>
                  {po.supplierPaymentTerms && (
                    <div className="text-xs text-muted-foreground mt-0.5">Terms: {po.supplierPaymentTerms}</div>
                  )}
                </div>
                <div className="sm:text-right">
                  <div className="gp-label mb-1">WAREHOUSE &amp; RESPONSIBILITIES</div>
                  <div className="text-sm font-semibold text-foreground">{whName} · {brName}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Created By: <span className="font-medium text-foreground">{po.createdBy || po.purchaser || 'Purchasing Team'}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Received By: <span className="font-medium text-foreground">{po.receivedBy || 'Pending Delivery'}</span>
                  </div>
                </div>
              </div>

              <div className="gp-scroll">
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      <th className="py-2.5 pr-3">Product / SKU</th>
                      <th className="py-2.5 px-2">Unit (Factor)</th>
                      <th className="py-2.5 px-2 text-right">Ord</th>
                      <th className="py-2.5 px-2 text-right">Rec</th>
                      <th className="py-2.5 px-2 text-right">Rem</th>
                      <th className="py-2.5 px-2 text-right">Bonus</th>
                      <th className="py-2.5 px-2 text-right">Buy Cost</th>
                      <th className="py-2.5 px-2 text-right">Disc / Tax</th>
                      <th className="py-2.5 px-2 text-right">Cost / Base</th>
                      <th className="py-2.5 pl-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-sm">
                    {po.items.map((it, idx) => {
                      const prod = s.products.find((p) => p.id === it.productId);
                      const factor = it.conversionFactor || it.unitFactor || 1;
                      const unit = (it.purchaseUnit || it.unitShort || 'pc').toUpperCase();
                      const base = (it.baseUnit || prod?.unit || 'pc').toUpperCase();
                      const ord = it.orderedQty ?? it.qty;
                      const rec = it.receivedQty ?? (po.stockPosted || po.status === 'received' ? ord : 0);
                      const rem = Math.max(0, ord - rec);
                      const bonus = it.bonusQty || 0;
                      const finalBaseCost = it.finalCostPerBaseUnit ?? round4((it.netUnitCost ?? it.cost) / Math.max(1, factor));
                      return (
                        <tr key={idx}>
                          <td className="py-3 pr-3 font-medium text-foreground">
                            <div>{it.name}</div>
                            <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                              {it.sku || '—'}
                              {it.batchNumber ? ` · Batch: ${it.batchNumber}` : ''}
                              {it.expiryDate ? ` · Exp: ${it.expiryDate}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-xs whitespace-nowrap">
                            <span className="font-semibold text-foreground">{unit}</span>
                            {factor > 1 && <span className="text-muted-foreground"> ({factor} {base})</span>}
                          </td>
                          <td className="py-3 px-2 text-right tabular">{ord}</td>
                          <td className="py-3 px-2 text-right tabular text-emerald-600 font-medium">{rec}</td>
                          <td className="py-3 px-2 text-right tabular text-amber-600">{rem}</td>
                          <td className="py-3 px-2 text-right tabular text-sky-600">{bonus > 0 ? `+${bonus}` : '0'}</td>
                          <td className="py-3 px-2 text-right tabular">{fm(it.cost)}</td>
                          <td className="py-3 px-2 text-right tabular text-xs">
                            {(it.discount || 0) > 0 && <div className="text-rose-600">-{fm(it.discount || 0)}</div>}
                            {(it.tax || 0) > 0 && <div className="text-muted-foreground">+{fm(it.tax || 0)}</div>}
                            {(it.discount || 0) === 0 && (it.tax || 0) === 0 && '—'}
                          </td>
                          <td className="py-3 px-2 text-right tabular text-xs font-medium">
                            {fm(finalBaseCost)}/{base}
                            {(it.allocatedLandedCost || 0) > 0 && (
                              <div className="text-[10px] text-muted-foreground">
                                +{fm(it.allocatedLandedCost || 0)} landed
                              </div>
                            )}
                          </td>
                          <td className="py-3 pl-2 text-right font-semibold tabular">
                            {fm(it.total ?? round2(ord * it.cost))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4 border-t border-border">
                <div className="text-xs text-muted-foreground max-w-md space-y-2">
                  {po.notes ? (
                    <div>
                      <span className="gp-label mb-1 block">Delivery &amp; Order Notes</span>
                      <p className="leading-relaxed">{po.notes}</p>
                    </div>
                  ) : (
                    <p>No extra delivery or payment notes.</p>
                  )}
                  {po.receivingNotes && (
                    <div>
                      <span className="gp-label mb-1 block">Receiving Inspection Notes</span>
                      <p className="leading-relaxed">{po.receivingNotes}</p>
                    </div>
                  )}
                </div>
                <div className="w-full sm:w-80 space-y-1.5 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular font-medium text-foreground">{fm(po.subtotal)}</span>
                  </div>
                  {(po.discount || 0) > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Discounts</span>
                      <span className="tabular font-medium">-{fm(po.discount || 0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Tax</span>
                    <span className="tabular font-medium text-foreground">{fm(po.tax || 0)}</span>
                  </div>
                  {(po.shipping || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Freight / Shipping</span>
                      <span className="tabular font-medium text-foreground">{fm(po.shipping || 0)}</span>
                    </div>
                  )}
                  {(po.customsDuty || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Customs / Import Duty</span>
                      <span className="tabular font-medium text-foreground">{fm(po.customsDuty || 0)}</span>
                    </div>
                  )}
                  {(po.handlingCharges || 0) + (po.otherExpenses || 0) > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Handling &amp; Other</span>
                      <span className="tabular font-medium text-foreground">
                        {fm(round2((po.handlingCharges || 0) + (po.otherExpenses || 0)))}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-base pt-2 border-t border-border">
                    <span>Grand Total</span>
                    <span className="tabular">{fm(po.total)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Paid</span>
                    <span className="tabular">{fm(po.paid)}</span>
                  </div>
                  <div className="flex justify-between text-amber-600 font-bold">
                    <span>Balance Payable</span>
                    <span className="tabular">{fm(balancePayable)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Goods Received Notes History */}
            <DetailSection title={`Goods Received Notes (${poGrns.length})`} className="print:hidden">
              {poGrns.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No GRNs posted yet. Inventory increases only when a physical Goods Receipt passes inspection and is posted.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {poGrns.map((grn) => (
                    <div
                      key={grn.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-foreground font-mono">{grn.grnNumber}</span>
                          <StatusBadge status={grn.inspectionStatus} />
                          <StatusBadge status={grn.stockPosted ? 'stock_posted' : 'pending_delivery'} />
                        </div>
                        <div className="text-muted-foreground">
                          {bizDate(grn.receivedDate)} · Received by {grn.receivedBy} ·{' '}
                          {grn.items.reduce((acc, i) => acc + i.postedBaseQty, 0)} base units{' '}
                          {grn.stockPosted ? 'posted to inventory' : 'held pending inspection'}
                        </div>
                      </div>
                      <BizButton
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          exportGrnPdf({
                            businessName: activeOrg?.name || s.business.name || 'Business ERP',
                            grn: {
                              grnNumber: grn.grnNumber,
                              poNumber: grn.poNumber,
                              supplierName: po.supplierName,
                              warehouseName: whName,
                              receivedDate: grn.receivedDate,
                              receivedBy: grn.receivedBy,
                              inspectionStatus: grn.inspectionStatus,
                              stockPosted: grn.stockPosted,
                              notes: grn.notes,
                              items: grn.items,
                            },
                            formatDate: bizDate,
                          })
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        GRN PDF
                      </BizButton>
                    </div>
                  ))}
                </div>
              )}
            </DetailSection>

            {/* Supplier Payment History */}
            <DetailSection title={`Payment History (${poPayments.length})`} className="print:hidden">
              {poPayments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {po.paid > 0
                    ? `Initial settlement recorded: ${fm(po.paid)} via ${(po.paymentMethod || 'cash').toUpperCase()}.`
                    : 'No payments recorded yet. Balance sits in Accounts Payable.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground uppercase">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 px-3">Method</th>
                        <th className="py-2 px-3">Account</th>
                        <th className="py-2 px-3">Reference</th>
                        <th className="py-2 pl-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {poPayments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="py-2 pr-3">{bizDate(pay.date)}</td>
                          <td className="py-2 px-3 uppercase font-medium">{pay.method}</td>
                          <td className="py-2 px-3 text-muted-foreground">
                            {s.accounts.find((a) => a.id === pay.accountId)?.name || pay.accountId}
                          </td>
                          <td className="py-2 px-3 font-mono text-muted-foreground">{pay.reference || pay.note || '—'}</td>
                          <td className="py-2 pl-3 text-right font-semibold text-emerald-600 tabular">{fm(pay.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DetailSection>
          </div>
        }
        aside={
          <div className="space-y-5 print:hidden">
            <DetailSection title="Settlement & Logistics">
              <div className="space-y-4">
                <ProgressMeter
                  label="Supplier Settlement"
                  valueLabel={`${fm(po.paid)} / ${fm(po.total)}`}
                  value={po.paid}
                  max={Math.max(1, po.total)}
                  tone={balancePayable <= 0 ? 'success' : po.paid > 0 ? 'warning' : 'danger'}
                />
                <ProgressMeter
                  label="Stock Receiving (Base Units)"
                  valueLabel={`${receivedBaseUnits} / ${orderedBaseUnits}`}
                  value={receivedBaseUnits}
                  max={Math.max(1, orderedBaseUnits)}
                  tone={remainingBaseUnits === 0 && po.stockPosted ? 'success' : receivedBaseUnits > 0 ? 'warning' : 'danger'}
                />
                <SpecList
                  items={[
                    { label: 'PO Number', value: po.number, mono: true },
                    { label: 'PO Status', value: <StatusBadge status={effectivePoStatus} /> },
                    { label: 'Receiving Status', value: <StatusBadge status={effectiveReceivingStatus} /> },
                    { label: 'Payment Status', value: <StatusBadge status={effectivePaymentStatus} /> },
                    { label: 'Inspection', value: <StatusBadge status={po.inspectionStatus || 'pending'} /> },
                    { label: 'Currency / Rate', value: `${po.currency || 'USD'} (${po.exchangeRate || 1})` },
                    { label: 'Supplier Ref', value: po.reference || '—', mono: Boolean(po.reference) },
                    { label: 'Purchase Ref', value: po.purchaseReference || '—', mono: Boolean(po.purchaseReference) },
                    { label: 'Order Date', value: bizDate(po.date) },
                    { label: 'Expected Delivery', value: po.expectedDeliveryDate ? bizDate(po.expectedDeliveryDate) : '—' },
                    { label: 'Due Date', value: po.dueDate ? bizDate(po.dueDate) : '—' },
                    { label: 'Landed Allocation', value: (po.landedCostMethod || 'by_value').replace(/_/g, ' ') },
                  ]}
                />
              </div>
            </DetailSection>

            {poAttachments.length > 0 && (
              <DetailSection title={`Documents (${poAttachments.length})`}>
                <div className="space-y-2">
                  {poAttachments.map((att) => {
                    const isSafeUrl =
                      typeof att.dataUrl === 'string' &&
                      (att.dataUrl.startsWith('data:image/') ||
                        att.dataUrl.startsWith('data:application/pdf') ||
                        att.dataUrl.startsWith('https://'));
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/25 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{att.name}</div>
                          <div className="text-[10px] uppercase text-muted-foreground">{att.type.replace(/_/g, ' ')}</div>
                        </div>
                        {isSafeUrl && (
                          <a
                            href={att.dataUrl}
                            download={att.name}
                            className="text-primary hover:underline font-medium shrink-0"
                          >
                            Download
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </DetailSection>
            )}

            <DetailSection title="Quick Navigation">
              <div className="space-y-2">
                <BizButton
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate(`/business/suppliers/detail/${po.supplierId}`)}
                >
                  <Truck className="h-4 w-4" />
                  Open Supplier Dossier
                </BizButton>
                <BizButton
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => navigate('/business/purchases/all')}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to All Purchases
                </BizButton>
              </div>
            </DetailSection>
          </div>
        }
      />

      {/* Partial / Full Stock Receiving GRN Modal */}
      <ModalDialog
        open={grnOpen}
        onClose={() => setGrnOpen(false)}
        title={`Receive Stock (GRN) · ${po.number}`}
        subtitle="Verify received, damaged, and bonus quantities. Inventory updates in Base Units only after inspection & posting."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleConfirmGrn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <BizInput label="Received Date *" type="date" value={grnDate} onChange={(e) => setGrnDate(e.target.value)} required />
            <BizInput
              label="Received By *"
              value={grnReceivedBy}
              onChange={(e) => setGrnReceivedBy(e.target.value)}
              placeholder="Warehouse receiver"
              required
            />
            <BizSelect
              label="Inspection Status"
              value={grnInspection}
              onChange={(e) => {
                const next = e.target.value as InspectionStatus;
                setGrnInspection(next);
                if (next === 'failed' || next === 'pending') setGrnPostStock(false);
                else setGrnPostStock(true);
              }}
            >
              <option value="passed">Passed</option>
              <option value="partial_damage">Partial Damage</option>
              <option value="pending">Pending Inspection (Hold)</option>
              <option value="failed">Failed Inspection (Hold)</option>
            </BizSelect>
          </div>

          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-xs border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-muted-foreground uppercase">
                  <th className="py-2 px-3 text-left">Product</th>
                  <th className="py-2 px-2 text-right">Remaining</th>
                  <th className="py-2 px-2 text-right">Receive Now</th>
                  <th className="py-2 px-2 text-right">Bonus</th>
                  <th className="py-2 px-2 text-right">Damaged</th>
                  <th className="py-2 px-2 text-left">Batch / Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {grnRows.map((row, idx) => (
                  <tr key={row.productId}>
                    <td className="py-2 px-3">
                      <div className="font-semibold text-foreground">{row.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        1 {row.unitShort.toUpperCase()} = {row.factor} {row.baseUnit.toUpperCase()} · Ordered {row.orderedQty}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-semibold tabular">{row.remainingQty}</td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        max={row.remainingQty}
                        step="1"
                        value={row.receiveQty}
                        onChange={(e) =>
                          setGrnRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, receiveQty: Math.min(r.remainingQty, Math.max(0, Number(e.target.value) || 0)) } : r))
                          )
                        }
                        className="w-20 h-8 rounded border border-input bg-background px-2 text-right tabular"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={row.bonusQty}
                        onChange={(e) =>
                          setGrnRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, bonusQty: Math.max(0, Number(e.target.value) || 0) } : r))
                          )
                        }
                        className="w-16 h-8 rounded border border-input bg-background px-2 text-right tabular"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={row.damagedQty}
                        onChange={(e) =>
                          setGrnRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, damagedQty: Math.max(0, Number(e.target.value) || 0) } : r))
                          )
                        }
                        className="w-16 h-8 rounded border border-input bg-background px-2 text-right tabular"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={row.batchNumber}
                          onChange={(e) =>
                            setGrnRows((prev) => prev.map((r, i) => (i === idx ? { ...r, batchNumber: e.target.value } : r)))
                          }
                          placeholder="Batch #"
                          className="w-24 h-8 rounded border border-input bg-background px-2"
                        />
                        <input
                          type="date"
                          value={row.expiryDate}
                          onChange={(e) =>
                            setGrnRows((prev) => prev.map((r, i) => (i === idx ? { ...r, expiryDate: e.target.value } : r)))
                          }
                          className="w-32 h-8 rounded border border-input bg-background px-2"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={grnPostStock}
                disabled={grnInspection === 'failed' || grnInspection === 'pending'}
                onChange={(e) => setGrnPostStock(e.target.checked)}
                className="rounded border-input text-primary"
              />
              Post verified good base units directly to {whName} inventory
            </label>
            <BizInput
              label="Receiving Notes"
              value={grnNotes}
              onChange={(e) => setGrnNotes(e.target.value)}
              placeholder="Seal number, truck condition, or shortage explanation"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setGrnOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">
              <PackageCheck className="h-4 w-4" />
              Confirm GRN
            </BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Multi-Payment Modal */}
      <ModalDialog open={payOpen} onClose={() => setPayOpen(false)} title={`Pay Supplier · ${po.number}`} maxWidth="max-w-md">
        <form onSubmit={handlePaySupplier} className="space-y-3.5">
          <div className="rounded-xl border border-border bg-muted/30 p-3 flex justify-between text-sm">
            <span className="text-muted-foreground">Open Payable:</span>
            <span className="font-bold text-amber-600 tabular">{fm(balancePayable)}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <BizInput
              label="Payment Amount ($)"
              type="number"
              step="0.01"
              min="0.01"
              max={balancePayable}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              required
            />
            <BizInput label="Payment Date" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <BizSelect
              label="Payment Method"
              value={payMethod}
              onChange={(e) => {
                const m = e.target.value as PaymentMethod;
                setPayMethod(m);
                const autoAcc = m === 'zaad' ? 'acc-zaad' : m === 'edahab' ? 'acc-edahab' : m === 'bank' ? 'acc-bank' : 'acc-cash';
                if (s.accounts.some((a) => a.id === autoAcc)) setPayAccountId(autoAcc);
              }}
            >
              <option value="bank">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="zaad">Mobile Money — Zaad</option>
              <option value="edahab">Mobile Money — eDahab</option>
              <option value="card">Card</option>
            </BizSelect>
            <BizSelect label="Payment Account" value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              {s.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.type.toUpperCase()})
                </option>
              ))}
            </BizSelect>
          </div>
          <BizInput
            label="Transaction Reference"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
            placeholder="TXN / Receipt / Cheque #"
          />
          <BizInput label="Payment Note" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Optional memo" />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setPayOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Confirm Supplier Payment</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Create Purchase Return Modal */}
      <ModalDialog
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title={`Purchase Return · ${po.number}`}
        subtitle="Reduce warehouse stock and credit Accounts Payable or cash/bank without duplicate accounting entries."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmReturn} className="space-y-3.5">
          <BizSelect
            label="Product to Return *"
            value={retProductId}
            onChange={(e) => {
              const pid = e.target.value;
              setRetProductId(pid);
              const found = po.items.find((it) => it.productId === pid);
              if (found) setRetAmount(String(round2((found.netUnitCost ?? found.cost) * (Number(retQty) || 1))));
            }}
          >
            {po.items.map((it) => (
              <option key={it.productId} value={it.productId}>
                {it.name} ({it.purchaseUnit || it.unitShort || 'pc'})
              </option>
            ))}
          </BizSelect>
          <div className="grid grid-cols-2 gap-3">
            <BizInput
              label="Return Qty (Purchase Unit) *"
              type="number"
              min="1"
              step="1"
              value={retQty}
              onChange={(e) => {
                setRetQty(e.target.value);
                const found = po.items.find((it) => it.productId === retProductId);
                if (found) setRetAmount(String(round2((found.netUnitCost ?? found.cost) * Math.max(1, Number(e.target.value) || 1))));
              }}
              required
            />
            <BizInput
              label="Return Credit / Refund ($) *"
              type="number"
              min="0"
              step="0.01"
              value={retAmount}
              onChange={(e) => setRetAmount(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <BizSelect label="Settlement Method" value={retMethod} onChange={(e) => setRetMethod(e.target.value as PaymentMethod)}>
              <option value="credit">Reduce Supplier Payable</option>
              <option value="cash">Cash Refund</option>
              <option value="bank">Bank Refund</option>
              <option value="zaad">Zaad Refund</option>
              <option value="edahab">eDahab Refund</option>
            </BizSelect>
            {retMethod !== 'credit' && (
              <BizSelect label="Refund Account" value={retAccountId} onChange={(e) => setRetAccountId(e.target.value)}>
                {s.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </BizSelect>
            )}
          </div>
          <BizInput label="Reason / Notes" value={retNotes} onChange={(e) => setRetNotes(e.target.value)} placeholder="Damaged goods, expired batch, etc." />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setReturnOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Post Return</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

export function PartyFormPage({ kind }: { kind: 'customer' | 'supplier' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app } = useBusiness();
  const existingCustomer = kind === 'customer' && id ? app.state.customers.find((c) => c.id === id) : undefined;
  const existingSupplier = kind === 'supplier' && id ? app.state.suppliers.find((s) => s.id === id) : undefined;
  const existing = existingCustomer || existingSupplier;
  const isEdit = Boolean(existing);

  const [name, setName] = useState(existing?.name || '');
  const [company, setCompany] = useState(existingSupplier?.company || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [address, setAddress] = useState(existing?.address || '');
  const [creditLimit, setCreditLimit] = useState(existingCustomer ? String(existingCustomer.creditLimit) : '500');
  const [groupId, setGroupId] = useState(existingCustomer?.groupId || app.state.customerGroups[0]?.id || 'cg-1');

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setPhone(existing.phone);
      setEmail(existing.email);
      setAddress(existing.address);
      if (existingSupplier) setCompany(existingSupplier.company);
      if (existingCustomer) {
        setCreditLimit(String(existingCustomer.creditLimit));
        setGroupId(existingCustomer.groupId);
      }
    }
  }, [existing, existingCustomer, existingSupplier]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kind === 'customer') {
      const c = app.upsertCustomer({
        id: existingCustomer?.id,
        name,
        phone,
        email,
        address,
        groupId,
        openingBalance: existingCustomer?.openingBalance ?? 0,
        creditLimit: Number(creditLimit) || 0,
        notes: existingCustomer?.notes ?? '',
        loyaltyPoints: existingCustomer?.loyaltyPoints ?? 0,
      });
      toast.success(isEdit ? 'Customer updated' : 'Customer saved');
      navigate(`/business/customers/detail/${c.id}`);
    } else {
      const sup = app.upsertSupplier({
        id: existingSupplier?.id,
        name,
        company: company || name,
        phone,
        email,
        address,
        taxNo: existingSupplier?.taxNo ?? '',
        openingBalance: existingSupplier?.openingBalance ?? 0,
        notes: existingSupplier?.notes ?? '',
      });
      toast.success(isEdit ? 'Supplier updated' : 'Supplier saved');
      navigate(`/business/suppliers/detail/${sup.id}`);
    }
  };

  return (
    <RecordFormPage
      kicker={kind === 'customer' ? 'CUSTOMERS' : 'SUPPLIERS'}
      title={
        kind === 'customer'
          ? isEdit ? `Edit Customer · ${existingCustomer?.name}` : 'Add Customer'
          : isEdit ? `Edit Supplier · ${existingSupplier?.name}` : 'Add Supplier'
      }
      subtitle={kind === 'customer' ? 'Create or update a retail or wholesale customer profile.' : 'Register or update a vendor or wholesale distributor.'}
      backTo={kind === 'customer' ? '/business/customers/all' : '/business/suppliers/all'}
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Update' : kind === 'customer' ? 'Save Customer' : 'Save Supplier'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BizInput label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
        {kind === 'supplier' ? (
          <BizInput label="Company Name" value={company} onChange={(e) => setCompany(e.target.value)} required />
        ) : (
          <BizSelect label="Customer Group" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {app.state.customerGroups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </BizSelect>
        )}
        <BizInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252..." required />
        <BizInput label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@company.com" />
        <BizInput label="Address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City, District" />
        {kind === 'customer' && (
          <BizInput label="Credit Limit ($)" type="number" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
        )}
      </div>
    </RecordFormPage>
  );
}

export function PartyDetailPage({ kind }: { kind: 'customer' | 'supplier' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, fm } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);

  const party =
    kind === 'customer'
      ? s.customers.find((c) => c.id === id) || s.customers[0]
      : s.suppliers.find((x) => x.id === id) || s.suppliers[0];

  if (!party) {
    return (
      <EmptyState
        title="Record not found"
        description="The requested profile could not be loaded."
        action={<BizButton onClick={() => navigate(`/business/${kind}s/all`)}>Back</BizButton>}
      />
    );
  }

  const txRows =
    kind === 'customer'
      ? s.sales.filter((x) => x.customerId === party.id)
      : s.purchases.filter((x) => x.supplierId === party.id);

  const customerObj = kind === 'customer' ? s.customers.find((c) => c.id === party.id) : undefined;
  const supplierObj = kind === 'supplier' ? s.suppliers.find((x) => x.id === party.id) : undefined;
  const groupName = customerObj ? s.customerGroups.find((g) => g.id === customerObj.groupId)?.name || 'Standard' : undefined;
  const totalVolume = txRows.reduce((a, b) => a + b.total, 0);
  const openBalance = txRows.reduce((a, b) => a + Math.max(0, b.total - b.paid), 0) + (party.openingBalance || 0);
  const initialsText = party.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="space-y-6">
      <DetailHeader
        kicker={kind === 'customer' ? 'CUSTOMER DOSSIER' : 'SUPPLIER DOSSIER'}
        title={party.name}
        onBack={() => navigate(`/business/${kind}s/all`)}
        leading={
          <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary font-bold text-base flex items-center justify-center shrink-0">
            {initialsText || 'G'}
          </div>
        }
        subtitle={
          <>
            {supplierObj?.company && (
              <>
                <span className="font-semibold text-foreground">{supplierObj.company}</span>
                <span>·</span>
              </>
            )}
            {groupName && (
              <>
                <span className="font-semibold text-foreground">{groupName}</span>
                <span>·</span>
              </>
            )}
            <span>{party.phone || 'No phone'}</span>
            <span>·</span>
            <span>{party.address || 'No address'}</span>
          </>
        }
        actions={
          <>
            <BizButton variant="outline" onClick={() => navigate(`/business/${kind}s/edit/${party.id}`)}>
              <Pencil className="h-4 w-4" /> Edit
            </BizButton>
            <BizButton
              onClick={() =>
                navigate(kind === 'customer' ? '/business/sales/new' : '/business/purchases/new')
              }
            >
              <Plus className="h-4 w-4" /> {kind === 'customer' ? 'New Sale' : 'New PO'}
            </BizButton>
            <BizButton
              variant="danger"
              onClick={() => {
                if (kind === 'customer') app.deleteCustomer(party.id);
                else app.deleteSupplier(party.id);
                toast.success(`${party.name} deleted`);
                navigate(`/business/${kind}s/all`);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </BizButton>
          </>
        }
      />

      <DetailMetricsBar
        items={[
          { label: kind === 'customer' ? 'Invoices' : 'Purchase Bills', value: txRows.length, hint: 'Recorded transactions' },
          { label: 'Total Volume', value: fm(totalVolume), hint: 'Lifetime trade' },
          {
            label: 'Open Balance',
            value: fm(openBalance),
            hint: openBalance > 0 ? 'Outstanding' : 'Account settled',
            tone: openBalance > 0 ? 'warning' : 'success',
          },
          kind === 'customer'
            ? { label: 'Loyalty Points', value: `${customerObj?.loyaltyPoints ?? 0} pts`, hint: `Credit Limit ${fm(customerObj?.creditLimit ?? 0)}`, tone: 'primary' }
            : { label: 'Opening Balance', value: fm(party.openingBalance || 0), hint: supplierObj?.taxNo ? `Tax ${supplierObj.taxNo}` : 'Vendor account' },
        ]}
      />

      <DetailSplit
        main={
          <DetailSection
            title="Transaction Statement"
            subtitle={`${txRows.length} ${kind === 'customer' ? 'invoices' : 'purchase orders'} linked to this account`}
            noPadding
          >
            {txRows.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">
                No {kind === 'customer' ? 'invoices' : 'purchase bills'} recorded for this account yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {txRows.map((row) => {
                  const due = Math.max(0, row.total - row.paid);
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() =>
                        navigate(
                          kind === 'customer'
                            ? `/business/sales/detail/${row.id}`
                            : `/business/purchases/detail/${row.id}`
                        )
                      }
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-muted/40 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-primary">{row.number}</span>
                          <span className="text-xs text-muted-foreground">· {bizDate(row.date)}</span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {row.items.length} line items · Paid {fm(row.paid)}
                          {due > 0 ? ` · Due ${fm(due)}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-bold text-foreground tabular">{fm(row.total)}</span>
                        <StatusBadge status={row.status} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </DetailSection>
        }
        aside={
          <div className="space-y-5">
            <DetailSection title="Contact & Account Profile">
              <div className="space-y-4">
                {customerObj && customerObj.creditLimit > 0 && (
                  <ProgressMeter
                    label="Credit Utilization"
                    valueLabel={`${fm(openBalance)} / ${fm(customerObj.creditLimit)}`}
                    value={openBalance}
                    max={Math.max(1, customerObj.creditLimit)}
                    tone={openBalance > customerObj.creditLimit ? 'danger' : openBalance > customerObj.creditLimit * 0.75 ? 'warning' : 'success'}
                  />
                )}
                <SpecList
                  items={[
                    { label: 'Phone', value: party.phone },
                    { label: 'Email', value: party.email },
                    { label: 'Address', value: party.address },
                    ...(customerObj
                      ? [
                          { label: 'Customer Group', value: groupName || 'Standard' },
                          { label: 'Credit Limit', value: fm(customerObj.creditLimit) },
                          { label: 'Opening Balance', value: fm(customerObj.openingBalance) },
                        ]
                      : [
                          { label: 'Company', value: supplierObj?.company },
                          { label: 'Tax / Reg No', value: supplierObj?.taxNo, mono: Boolean(supplierObj?.taxNo) },
                          { label: 'Opening Balance', value: fm(party.openingBalance || 0) },
                        ]),
                  ]}
                />
                {party.notes && (
                  <div className="pt-3 border-t border-border/70">
                    <div className="gp-label mb-1">Account Notes</div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{party.notes}</p>
                  </div>
                )}
              </div>
            </DetailSection>
          </div>
        }
      />
    </div>
  );
}

export function ExpenseFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);
  const accountOptions = s.accounts.length > 0 ? s.accounts : app.state.accounts;
  const existing = id ? app.state.expenses.find((x) => x.id === id) : undefined;
  const isEdit = Boolean(existing);

  const [payee, setPayee] = useState(existing?.payee || '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId || s.expenseCategories[0]?.id || 'ec-1');
  const [accountId, setAccountId] = useState(existing?.accountId || accountOptions[0]?.id || 'acc-cash');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '50');
  const [date, setDate] = useState(existing?.date || new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState(existing?.note || '');

  useEffect(() => {
    if (existing) {
      setPayee(existing.payee);
      setCategoryId(existing.categoryId);
      setAccountId(existing.accountId);
      setAmount(String(existing.amount));
      setDate(existing.date);
      setNote(existing.note);
    }
  }, [existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (existing) {
      app.updateExpense(existing.id, { payee, categoryId, accountId, amount: Number(amount) || 0, date, note });
      toast.success('Expense updated');
    } else {
      app.addExpense({
        payee,
        categoryId,
        accountId,
        amount: Number(amount) || 0,
        date,
        note,
        branchId: resolveTargetBranchId(app.state),
      });
      toast.success('Expense recorded');
    }
    navigate('/business/expenses/all');
  };

  return (
    <RecordFormPage
      kicker="EXPENSES"
      title={isEdit ? `Edit Expense · ${existing?.payee}` : 'Record Expense'}
      subtitle="Log or update rent, utilities, transport or supplier cash outlays."
      backTo="/business/expenses/all"
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Update Expense' : 'Save Expense'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BizInput label="Payee / Vendor" value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="e.g. Somaliland Electric" required />
        <BizInput label="Amount ($)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <BizSelect label="Category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {s.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </BizSelect>
        <BizSelect label="Paid From Account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {accountOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </BizSelect>
        <BizInput label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <BizInput label="Memo / Reference" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </RecordFormPage>
  );
}

export function BranchFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app } = useBusiness();
  const existing = id ? app.state.branches.find((b) => b.id === id) : undefined;
  const isEdit = Boolean(existing);

  const [name, setName] = useState(existing?.name || '');
  const [location, setLocation] = useState(existing?.location || '');
  const [manager, setManager] = useState(existing?.manager || '');
  const [phone, setPhone] = useState(existing?.phone || '');

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setLocation(existing.location);
      setManager(existing.manager);
      setPhone(existing.phone);
    }
  }, [existing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    app.upsertBranch({
      id: existing?.id,
      name,
      location,
      manager,
      phone,
      warehouseId: existing?.warehouseId || app.state.warehouses[0]?.id || 'wh-main',
      isMain: existing?.isMain ?? false,
    });
    toast.success(isEdit ? `${name} updated` : `${name} branch created`);
    navigate('/business/branches/all');
  };

  return (
    <RecordFormPage
      kicker="OPERATIONS"
      title={isEdit ? `Edit Branch · ${existing?.name}` : 'Add Branch'}
      subtitle="Expand or update your store network and branch management."
      backTo="/business/branches/all"
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Update Branch' : 'Create Branch'}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <BizInput label="Branch Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Berbera Waterfront" required />
        <BizInput label="City / District" value={location} onChange={(e) => setLocation(e.target.value)} required />
        <BizInput label="Branch Manager" value={manager} onChange={(e) => setManager(e.target.value)} required />
        <BizInput label="Contact Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
    </RecordFormPage>
  );
}

export function BranchDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, fm } = useBusiness();
  const br = app.state.branches.find((b) => b.id === id) || app.state.branches[0];

  if (!br) return <EmptyState title="Branch not found" description="Select a branch from the list." />;
  const branchSales = app.state.sales.filter((s) => s.branchId === br.id);
  const staff = app.state.employees.filter((e) => e.branchId === br.id);
  const warehouse = app.state.warehouses.find((w) => w.id === br.warehouseId);
  const salesVolume = branchSales.reduce((a, b) => a + b.total, 0);

  return (
    <div className="space-y-6">
      <DetailHeader
        kicker="BRANCH OPERATIONS"
        title={br.name}
        status={br.isMain ? 'active' : undefined}
        onBack={() => navigate('/business/branches/all')}
        leading={
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
        }
        subtitle={
          <>
            <span>{br.location}</span>
            <span>·</span>
            <span>Manager: {br.manager}</span>
            {br.phone && (
              <>
                <span>·</span>
                <span>{br.phone}</span>
              </>
            )}
          </>
        }
        actions={
          <>
            <BizButton variant="outline" onClick={() => navigate(`/business/branches/edit/${br.id}`)}>
              <Pencil className="h-4 w-4" /> Edit Branch
            </BizButton>
            <BizButton
              variant="danger"
              onClick={() => {
                app.deleteBranch(br.id);
                toast.success(`${br.name} deleted`);
                navigate('/business/branches/all');
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete
            </BizButton>
          </>
        }
      />

      <DetailMetricsBar
        items={[
          { label: 'Invoices Issued', value: branchSales.length, hint: 'Branch total' },
          { label: 'Sales Volume', value: fm(salesVolume), hint: 'Gross billed', tone: 'primary' },
          { label: 'Assigned Staff', value: staff.length, hint: `${staff.filter((e) => e.status === 'active').length} active`, tone: 'info' },
          { label: 'Primary Warehouse', value: warehouse?.name || 'Main Warehouse', hint: warehouse?.location || br.location },
        ]}
      />

      <DetailSplit
        main={
          <DetailSection title="Recent Branch Sales" subtitle={`${branchSales.length} invoices recorded`} noPadding>
            {branchSales.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">No sales recorded under this branch yet.</div>
            ) : (
              <div className="divide-y divide-border">
                {branchSales.slice(0, 12).map((sale) => (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => navigate(`/business/sales/detail/${sale.id}`)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-muted/40 transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-primary">{sale.number}</span>
                        <span className="text-xs text-muted-foreground">· {sale.customerName}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {bizDate(sale.date)} · Served by {sale.employee}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold tabular text-foreground">{fm(sale.total)}</span>
                      <StatusBadge status={sale.status} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </DetailSection>
        }
        aside={
          <div className="space-y-5">
            <DetailSection title="Branch Specification">
              <SpecList
                items={[
                  { label: 'Branch Name', value: br.name },
                  { label: 'Location', value: br.location },
                  { label: 'Branch Manager', value: br.manager },
                  { label: 'Phone', value: br.phone },
                  { label: 'Linked Warehouse', value: warehouse?.name || br.warehouseId },
                  { label: 'Classification', value: br.isMain ? 'Headquarters / Main' : 'Regional Branch' },
                ]}
              />
            </DetailSection>

            <DetailSection title="Assigned Staff Roster" subtitle={`${staff.length} team members`} noPadding>
              {staff.length === 0 ? (
                <div className="p-5 text-xs text-muted-foreground">No employees currently assigned to this branch.</div>
              ) : (
                <div className="divide-y divide-border">
                  {staff.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => navigate(`/business/employees/detail/${emp.id}`)}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-muted/40 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate">{emp.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{emp.jobTitle}</div>
                      </div>
                      <StatusBadge status={emp.status} />
                    </button>
                  ))}
                </div>
              )}
            </DetailSection>
          </div>
        }
      />
    </div>
  );
}
