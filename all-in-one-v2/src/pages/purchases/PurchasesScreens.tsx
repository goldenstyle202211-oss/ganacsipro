import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Building2, CheckCircle2, Edit3, HandCoins, Mail, MapPin, PackageCheck, Phone, Plus, Search,
  ShoppingBag, Sparkles, Trash2, Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { AiReceiptScannerModal, ScannedPurchaseApplyPayload } from '@/src/components/AiReceiptScannerModal';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  DetailButton, DetailHero, DetailSectionTitle, MetricStrip, SpecListCard,
} from '@/src/components/DetailKit';
import {
  Avatar, Card, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader,
  Pill, SectionHeader, Select, Sheet, StickyFooter, TabBar, TextArea, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveBranchWarehouse, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { formatDate, getStockState } from '@/src/lib/format';
import { PaymentMethod, PurchaseLineItem } from '@/src/types/store';

export function PurchasesScreen({ initialTab = 'all' }: { initialTab?: 'all' | 'orders' | 'returns' }) {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>(initialTab);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedState.purchases.filter((p) => {
      if (tab === 'orders' && p.status !== 'ordered' && p.status !== 'draft') return false;
      if (q) {
        const whName = state.warehouses.find((w) => w.id === p.warehouseId)?.name || '';
        const match =
          p.number.toLowerCase().includes(q) ||
          p.supplierName.toLowerCase().includes(q) ||
          (p.reference || '').toLowerCase().includes(q) ||
          whName.toLowerCase().includes(q) ||
          p.items.some((it) => it.name.toLowerCase().includes(q) || (it.sku || '').toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [scopedState.purchases, state.warehouses, tab, query]);

  const totalPurchases = scopedState.purchases.reduce((s, p) => s + p.total, 0);
  const unpaidTotal = scopedState.purchases.reduce((s, p) => s + Math.max(0, p.total - p.paid), 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Purchases"
          subtitle={`${scopedState.purchases.length} purchase orders`}
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/purchases/new')}
              className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1.5 press shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New PO
            </button>
          }
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">Total Purchased</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-foreground mt-1">{money(totalPurchases)}</div>
          </Card>
          <Card className="p-3.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">Balance Owed</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-warning mt-1">{money(unpaidTotal)}</div>
          </Card>
        </div>

        <TabBar
          value={tab}
          onChange={(next) => {
            setTab(next);
            if (next === 'orders') navigate('/mobile/app/purchases/orders');
            else if (next === 'returns') navigate('/mobile/app/purchases/returns');
            else navigate('/mobile/app/purchases');
          }}
          tabs={[
            { id: 'all', label: 'All Purchases' },
            { id: 'orders', label: 'Orders' },
            { id: 'returns', label: 'Returns' },
          ]}
        />

        <TextInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4" />}
          placeholder="Search PO #, bill ref, supplier, SKU or warehouse"
        />

        {tab === 'returns' ? (
          <EmptyState
            icon={<ShoppingBag className="w-5 h-5" />}
            title="No supplier returns"
            description="All received stock batches passed inspection. Damaged supplier items can be logged from any PO."
            actionLabel="View All Purchases"
            onAction={() => {
              setTab('all');
              navigate('/mobile/app/purchases');
            }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="w-5 h-5" />}
            title="No purchase orders found"
            description="Create a new purchase order to restock inventory from a supplier."
            actionLabel="Create Purchase Order"
            onAction={() => navigate('/mobile/app/purchases/new')}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((po) => {
              const due = Math.max(0, po.total - po.paid);
              const whName = state.warehouses.find((w) => w.id === po.warehouseId)?.name || 'Main Warehouse';
              return (
                <Card key={po.id} onClick={() => navigate(`/mobile/app/purchases/detail/${po.id}`)} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-bold text-foreground">{po.number}</span>
                        {po.reference && (
                          <span className="text-[10.5px] text-muted-foreground font-semibold">· Ref {po.reference}</span>
                        )}
                      </div>
                      <div className="text-[12px] text-muted-foreground truncate">
                        {po.supplierName} · {whName}
                      </div>
                    </div>
                    <Pill status={po.status} />
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-border/60 text-[12px]">
                    <span className="text-muted-foreground">
                      {formatDate(po.date)} · {po.items.length} items · {(po.paymentMethod || 'cash').toUpperCase()}
                    </span>
                    <div className="text-right tnum">
                      <span className="font-bold text-foreground">{money(po.total)}</span>
                      <span className={`block text-[10.5px] font-semibold ${due > 0.01 ? 'text-warning' : 'text-success'}`}>
                        {due > 0.01 ? `Paid ${money(po.paid)} · ${money(due)} due` : 'Paid in full'}
                      </span>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function PurchaseFormScreen() {
  const { id } = useParams();
  const { state, money, createPurchase, updatePurchase, upsertSupplier } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const navigate = useNavigate();

  const existing = id ? state.purchases.find((p) => p.id === id) : undefined;
  const isEdit = Boolean(existing);
  const initialBranchId = resolveTargetBranchId(state, existing?.branchId);
  const initialWhId = resolveBranchWarehouse(state, initialBranchId, existing?.warehouseId)?.id || state.warehouses[0]?.id || '';

  const [supplierId, setSupplierId] = useState(existing?.supplierId || state.suppliers[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(initialWhId);
  const [branchId, setBranchId] = useState(initialBranchId);
  const [date, setDate] = useState(() => existing?.date?.slice(0, 10) || new Date().toISOString().slice(0, 10));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(() => existing?.expectedDeliveryDate?.slice(0, 10) || '');
  const [reference, setReference] = useState(existing?.reference || '');
  const [status, setStatus] = useState<'received' | 'ordered'>(existing?.status === 'ordered' || existing?.status === 'draft' ? 'ordered' : 'received');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(existing?.paymentMethod || 'cash');

  const [prodQuery, setProdQuery] = useState('');
  const [selectedProdId, setSelectedProdId] = useState(scopedState.products[0]?.id || state.products[0]?.id || '');
  const [lineUnitMode, setLineUnitMode] = useState<'base' | 'wholesale'>('base');
  const [qty, setQty] = useState('10');
  const [cost, setCost] = useState(String((scopedState.products[0] || state.products[0])?.purchasePrice || 10));
  const [items, setItems] = useState<PurchaseLineItem[]>(existing?.items || []);
  const [discount, setDiscount] = useState(String(existing?.discount ?? 0));
  const [tax, setTax] = useState(String(existing?.tax ?? 0));
  const [shipping, setShipping] = useState(String(existing?.shipping ?? 0));
  const [paid, setPaid] = useState(existing ? String(existing.paid) : '');
  const [notes, setNotes] = useState(existing?.notes || '');

  const [supSheet, setSupSheet] = useState(false);
  const [supName, setSupName] = useState('');
  const [supCompany, setSupCompany] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    if (existing) {
      const exBranch = resolveTargetBranchId(state, existing.branchId);
      setSupplierId(existing.supplierId);
      setBranchId(exBranch);
      setWarehouseId(resolveBranchWarehouse(state, exBranch, existing.warehouseId)?.id || state.warehouses[0]?.id || '');
      setDate(existing.date?.slice(0, 10) || new Date().toISOString().slice(0, 10));
      setExpectedDeliveryDate(existing.expectedDeliveryDate?.slice(0, 10) || '');
      setReference(existing.reference || '');
      setStatus(existing.status === 'ordered' || existing.status === 'draft' ? 'ordered' : 'received');
      setPaymentMethod(existing.paymentMethod || 'cash');
      setItems(existing.items);
      setDiscount(String(existing.discount));
      setTax(String(existing.tax));
      setShipping(String(existing.shipping || 0));
      setPaid(String(existing.paid));
      setNotes(existing.notes || '');
    }
  }, [existing?.id]);

  const branchWarehouses = useMemo(() => {
    const byBranch = state.warehouses.filter((w) => w.branchId === branchId);
    const base = byBranch.length > 0 ? byBranch : !isAllBranches && scopedState.warehouses.length > 0 ? scopedState.warehouses : state.warehouses;
    if (existing?.warehouseId && !base.some((w) => w.id === existing.warehouseId)) {
      const exWh = state.warehouses.find((w) => w.id === existing.warehouseId);
      if (exWh) return [...base, exWh];
    }
    return base;
  }, [state.warehouses, branchId, isAllBranches, scopedState.warehouses, existing?.warehouseId]);

  const matchingProducts = useMemo(() => {
    const pool = scopedState.products.length > 0 ? scopedState.products : state.products;
    const q = prodQuery.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [scopedState.products, state.products, prodQuery]);

  const selectedProduct = state.products.find((p) => p.id === selectedProdId);
  const lowStockCount = useMemo(
    () => scopedState.products.filter((p) => getStockState(p) !== 'in').length,
    [scopedState.products]
  );

  const selectProduct = (pid: string, mode: 'base' | 'wholesale' = 'base') => {
    setSelectedProdId(pid);
    const p = state.products.find((x) => x.id === pid);
    if (p) {
      const hasPack = Boolean(p.wholesaleUnit && (p.unitsPerPack || 0) > 1);
      const effectiveMode = hasPack ? mode : 'base';
      setLineUnitMode(effectiveMode);
      const factor = effectiveMode === 'wholesale' ? Math.max(1, Number(p.unitsPerPack) || 1) : 1;
      setCost(String(+(p.purchasePrice * factor).toFixed(2)));
    }
  };

  const addLine = () => {
    const prod = state.products.find((p) => p.id === selectedProdId);
    const q = Math.max(1, Number(qty) || 1);
    const c = Math.max(0, Number(cost) || 0);
    if (!prod) return;
    const isWs = lineUnitMode === 'wholesale' && Boolean(prod.wholesaleUnit);
    const unitFactor = isWs ? Math.max(1, Number(prod.unitsPerPack) || 1) : 1;
    const unitShort = isWs && prod.wholesaleUnit ? prod.wholesaleUnit : prod.unit;
    const baseQty = q * unitFactor;
    const lineTotal = +(q * c).toFixed(2);
    setItems((prev) => {
      const exists = prev.find((x) => x.productId === prod.id && (x.unitShort || prod.unit) === unitShort);
      if (exists) {
        return prev.map((x) => {
          if (x.productId === prod.id && (x.unitShort || prod.unit) === unitShort) {
            const nextQty = x.qty + q;
            return {
              ...x,
              qty: nextQty,
              cost: c,
              baseQty: nextQty * unitFactor,
              netUnitCost: c,
              total: +(nextQty * c).toFixed(2),
            };
          }
          return x;
        });
      }
      return [
        ...prev,
        {
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          qty: q,
          unitCategory: isWs ? 'wholesale' : 'base',
          unitShort,
          unitFactor,
          baseQty,
          cost: c,
          netUnitCost: c,
          total: lineTotal,
        },
      ];
    });
  };

  const addLowStockLines = () => {
    const lows = scopedState.products.filter((p) => getStockState(p) !== 'in');
    if (lows.length === 0) return;
    setItems((prev) => {
      const next = [...prev];
      lows.forEach((p) => {
        if (next.some((x) => x.productId === p.id)) return;
        const need = Math.max(5, p.reorderLevel * 2 - p.stock);
        next.push({
          productId: p.id,
          sku: p.sku,
          name: p.name,
          qty: need,
          unitCategory: 'base',
          unitShort: p.unit,
          unitFactor: 1,
          baseQty: need,
          cost: p.purchasePrice,
          netUnitCost: p.purchasePrice,
          total: +(need * p.purchasePrice).toFixed(2),
        });
      });
      return next;
    });
    toast.success(`Added ${lows.length} low-stock products`);
  };

  const handleApplyScannedInvoice = (payload: ScannedPurchaseApplyPayload) => {
    if (payload.supplierName.trim()) {
      const q = payload.supplierName.trim().toLowerCase();
      const supHit = state.suppliers.find(
        (s) => s.company.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
      );
      if (supHit) setSupplierId(supHit.id);
    }
    if (payload.invoiceNumber.trim()) setReference(payload.invoiceNumber.trim());
    if (/^\d{4}-\d{2}-\d{2}$/.test(payload.date)) setDate(payload.date);
    if (typeof payload.discount === 'number') setDiscount(String(payload.discount));
    if (typeof payload.tax === 'number') setTax(String(payload.tax));
    if (typeof payload.shipping === 'number') setShipping(String(payload.shipping));
    if (payload.notes) {
      setNotes((prev) => (prev ? `${prev} · ${payload.notes}` : payload.notes));
    }

    const nextLines: PurchaseLineItem[] = payload.items.map((it, idx) => {
      const prod = it.productId ? state.products.find((p) => p.id === it.productId) : undefined;
      const q = Math.max(0.01, Number(it.qty) || 1);
      const c = Math.max(0, Number(it.cost) || prod?.purchasePrice || 0);
      const unitShort = it.unit || prod?.unit || 'pcs';
      return {
        productId: prod?.id || `custom-${Date.now()}-${idx}`,
        sku: prod?.sku || '',
        name: prod?.name || it.name,
        qty: q,
        unitCategory: 'base',
        unitShort,
        unitFactor: 1,
        baseQty: q,
        cost: c,
        netUnitCost: c,
        total: +(q * c).toFixed(2),
      };
    });

    if (nextLines.length > 0) {
      setItems((prev) => [...prev, ...nextLines]);
      toast.success(`Imported ${nextLines.length} line item(s) from invoice`);
    }
  };

  const subtotal = items.reduce((s, it) => s + (it.total ?? it.qty * it.cost), 0);
  const discNum = Math.max(0, Number(discount) || 0);
  const taxNum = Math.max(0, Number(tax) || 0);
  const shipNum = Math.max(0, Number(shipping) || 0);
  const total = Math.max(0, +(subtotal - discNum + taxNum + shipNum).toFixed(2));
  const paidNum = paid === '' ? total : Math.max(0, Number(paid) || 0);
  const balanceDue = Math.max(0, +(total - paidNum).toFixed(2));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || items.length === 0) {
      toast.error('Select a supplier and add at least one product line');
      return;
    }
    const sup = state.suppliers.find((s) => s.id === supplierId);
    const computedStatus =
      status === 'ordered' ? 'ordered' : paidNum >= total ? 'received' : paidNum > 0 ? 'partial' : 'unpaid';
    const payload = {
      supplierId,
      supplierName: sup?.name || 'Supplier',
      warehouseId,
      branchId,
      reference: reference.trim() || undefined,
      date,
      expectedDeliveryDate: expectedDeliveryDate || undefined,
      items,
      subtotal,
      discount: discNum,
      tax: taxNum,
      shipping: shipNum,
      total,
      paid: paidNum,
      paymentMethod,
      status: computedStatus as 'received' | 'ordered' | 'partial' | 'unpaid',
      notes: notes.trim(),
    };

    if (isEdit && existing) {
      updatePurchase(existing.id, payload);
      toast.success(`Updated ${existing.number}`);
      navigate(`/mobile/app/purchases/detail/${existing.id}`);
    } else {
      const created = createPurchase(payload);
      toast.success(`Purchase ${created.number} saved`);
      navigate(`/mobile/app/purchases/detail/${created.id}`);
    }
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={handleSave} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader
          title={isEdit ? `Edit ${existing?.number}` : 'New Purchase Order'}
          subtitle="Restock products & supplier billing"
          backTo={isEdit && existing ? `/mobile/app/purchases/detail/${existing.id}` : '/mobile/app/purchases'}
          right={
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-primary/12 text-primary text-[11px] font-bold inline-flex items-center gap-1 press"
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Scan
            </button>
          }
        />

        <Card className="space-y-3">
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <Field label="Supplier" required>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  {state.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} — {s.company}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <button
              type="button"
              onClick={() => setSupSheet(true)}
              className="h-[42px] px-3 rounded-xl border border-primary/40 bg-primary/10 text-primary text-[12px] font-bold shrink-0 press"
            >
              + New
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Warehouse">
              <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                {branchWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Branch">
              <Select
                value={branchId}
                onChange={(e) => {
                  const nextBranchId = e.target.value;
                  setBranchId(nextBranchId);
                  const matchedWh = resolveBranchWarehouse(state, nextBranchId);
                  if (matchedWh) setWarehouseId(matchedWh.id);
                }}
              >
                {state.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="PO Date">
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Expected Delivery">
              <TextInput type="date" value={expectedDeliveryDate} onChange={(e) => setExpectedDeliveryDate(e.target.value)} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Supplier Bill / Ref #">
              <TextInput value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. SUP-INV-89" />
            </Field>
            <Field label="Stock Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as 'received' | 'ordered')}>
                <option value="received">Receive Immediately</option>
                <option value="ordered">Ordered (Pending)</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <SectionHeader title="Order Lines" subtitle={`${items.length} added`} />
            {lowStockCount > 0 && (
              <button
                type="button"
                onClick={addLowStockLines}
                className="px-2.5 py-1 rounded-lg bg-warning/15 text-warning text-[11px] font-bold flex items-center gap-1 press"
              >
                <Sparkles className="w-3 h-3" />
                +{lowStockCount} Low Stock
              </button>
            )}
          </div>

          <TextInput
            value={prodQuery}
            onChange={(e) => {
              const v = e.target.value;
              setProdQuery(v);
              const exact = state.products.find((p) => p.sku.toLowerCase() === v.trim().toLowerCase());
              if (exact) selectProduct(exact.id, lineUnitMode);
            }}
            leftIcon={<Search className="w-4 h-4" />}
            placeholder="Filter catalog by product name or SKU/barcode..."
          />

          <Field label="Product">
            <Select
              value={selectedProdId}
              onChange={(e) => selectProduct(e.target.value, lineUnitMode)}
            >
              {matchingProducts.map((p) => (
                <option key={p.id} value={p.id}>{p.emoji} {p.name} ({p.sku} · {p.stock} {p.unit})</option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Purchase Unit">
              <Select
                value={lineUnitMode}
                onChange={(e) => selectProduct(selectedProdId, e.target.value as 'base' | 'wholesale')}
              >
                <option value="base">Base: {selectedProduct?.unit || 'pcs'} (×1)</option>
                {selectedProduct?.wholesaleUnit && (
                  <option value="wholesale">
                    Pack: {selectedProduct.wholesaleUnit} (×{Math.max(1, selectedProduct.unitsPerPack || 1)} {selectedProduct.unit})
                  </option>
                )}
              </Select>
            </Field>
            <Field label="Qty">
              <TextInput type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <Field label="Unit Cost ($)">
              <TextInput type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} />
            </Field>
            <button
              type="button"
              onClick={addLine}
              className="h-[42px] rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press"
            >
              + Add Line
            </button>
          </div>

          {items.length > 0 && (
            <div className="divide-y divide-border/70 border-t border-border/70 pt-2">
              {items.map((it, idx) => (
                <div key={`${it.productId}-${it.unitShort || idx}`} className="py-2 flex items-center justify-between gap-2 text-[12.5px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{it.name}</div>
                    <div className="text-[11px] text-muted-foreground tnum">
                      {it.qty} {it.unitShort || 'pcs'} × {money(it.cost)}
                      {it.unitFactor && it.unitFactor > 1 ? ` (= ${it.qty * it.unitFactor} base)` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="tnum font-bold text-foreground">{money(it.total ?? it.qty * it.cost)}</span>
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-destructive p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Field label="Discount ($)">
              <TextInput type="number" step="0.01" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
            <Field label="Tax ($)">
              <TextInput type="number" step="0.01" min="0" value={tax} onChange={(e) => setTax(e.target.value)} />
            </Field>
            <Field label="Shipping ($)">
              <TextInput type="number" step="0.01" min="0" value={shipping} onChange={(e) => setShipping(e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Paid Now ($)">
              <TextInput type="number" step="0.01" min="0" placeholder={String(total)} value={paid} onChange={(e) => setPaid(e.target.value)} />
            </Field>
            <Field label="Payment Method">
              <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
                <option value="cash">Cash</option>
                <option value="zaad">ZAAD</option>
                <option value="edahab">eDahab</option>
                <option value="bank">Bank Transfer</option>
              </Select>
            </Field>
          </div>
          <Field label="Notes">
            <TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery terms or invoice reference" />
          </Field>
          <div className="space-y-1 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold text-muted-foreground">Order Total</span>
              <span className="tnum font-heading text-[20px] font-extrabold text-foreground">{money(total)}</span>
            </div>
            {balanceDue > 0 && (
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-muted-foreground">Balance Owed Supplier</span>
                <span className="tnum font-bold text-warning">{money(balanceDue)}</span>
              </div>
            )}
          </div>
        </Card>

        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">
            {isEdit ? 'Update Purchase Order' : 'Save Purchase Order'}
          </button>
        </StickyFooter>
      </form>

      <Sheet open={supSheet} onOpenChange={setSupSheet} title="Quick Add Supplier">
        <div className="space-y-3">
          <Field label="Supplier Name" required><TextInput value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="e.g. Horn Wholesale" /></Field>
          <Field label="Company"><TextInput value={supCompany} onChange={(e) => setSupCompany(e.target.value)} placeholder="Company name" /></Field>
          <Field label="Phone"><TextInput value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="+252 63..." /></Field>
          <button
            type="button"
            onClick={() => {
              if (!supName.trim()) {
                toast.error('Supplier name required');
                return;
              }
              const saved = upsertSupplier({
                name: supName.trim(),
                company: supCompany.trim() || supName.trim(),
                phone: supPhone.trim(),
                email: '',
                address: state.business.city || '',
                taxNo: '',
                openingBalance: 0,
                notes: '',
              });
              setSupplierId(saved.id);
              setSupName('');
              setSupCompany('');
              setSupPhone('');
              setSupSheet(false);
              toast.success(`${saved.name} selected`);
            }}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
          >
            Save & Select Supplier
          </button>
        </div>
      </Sheet>

      <AiReceiptScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        products={scopedState.products.length > 0 ? scopedState.products : state.products}
        onApply={handleApplyScannedInvoice}
      />
    </AppShell>
  );
}

export function PurchaseDetailScreen() {
  const { id } = useParams();
  const { state, money, receivePurchase, recordPurchasePayment, deletePurchase } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();

  const po = state.purchases.find((p) => p.id === id);
  const due = po ? Math.max(0, po.total - po.paid) : 0;
  const availableAccounts = scopedState.accounts.length > 0 ? scopedState.accounts : state.accounts;

  const [paySheet, setPaySheet] = useState(false);
  const [payAmt, setPayAmt] = useState(due ? due.toFixed(2) : '');
  const [payMethod, setPayMethod] = useState<PaymentMethod>(po?.paymentMethod || 'cash');
  const [payAccId, setPayAccId] = useState(availableAccounts[0]?.id || 'acc-cash');
  const [confirmDel, setConfirmDel] = useState(false);

  if (!po) {
    return (
      <AppShell>
        <div className="p-4">
          <EmptyState icon={<ShoppingBag className="w-5 h-5" />} title="Purchase order not found" description="This PO may have been removed." actionLabel="Back to Purchases" onAction={() => navigate('/mobile/app/purchases')} />
        </div>
      </AppShell>
    );
  }

  const warehouse = state.warehouses.find((w) => w.id === po.warehouseId);
  const branch = state.branches.find((b) => b.id === po.branchId);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title={po.number} subtitle={formatDate(po.date)} backTo="/mobile/app/purchases" badge={<Pill status={po.status} />} />

        <DetailHero
          tone="brand"
          kicker="PURCHASE ORDER TOTAL"
          value={money(po.total)}
          subLabel={due > 0.01 ? 'BALANCE OWED' : 'STATUS'}
          subValue={due > 0.01 ? money(due) : 'Settled'}
          meta={
            <>
              <Truck className="w-3.5 h-3.5 shrink-0" />
              <span>{po.supplierName}</span>
              <span>·</span>
              <span>{warehouse?.name || 'Main Warehouse'}</span>
            </>
          }
          footer={
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-white/80 font-semibold">
                <span>Supplier settled</span>
                <span className="tnum">
                  {money(po.paid)} / {money(po.total)}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, (po.paid / Math.max(1, po.total)) * 100))}%` }}
                />
              </div>
            </div>
          }
        />

        <SpecListCard
          title="Logistics & Order Details"
          rows={[
            { label: 'Supplier', value: po.supplierName },
            { label: 'Receiving Warehouse', value: warehouse?.name || 'Main Warehouse' },
            { label: 'Branch', value: branch?.name || 'Main Branch' },
            { label: 'Payment Method', value: (po.paymentMethod || 'Cash').toUpperCase() },
            ...(po.reference ? [{ label: 'Bill Reference', value: po.reference, mono: true }] : []),
            ...(po.expectedDeliveryDate ? [{ label: 'Expected Delivery', value: formatDate(po.expectedDeliveryDate) }] : []),
          ]}
          note={po.notes}
        />

        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Order Items</h3>
            <span className="text-[11.5px] font-semibold text-muted-foreground">{po.items.length} products</span>
          </div>
          <div className="divide-y divide-border/70 px-4">
            {po.items.map((it, idx) => (
              <div key={`${it.productId}-${idx}`} className="py-3 flex items-center justify-between gap-3 text-[12.5px]">
                <div className="min-w-0">
                  <div className="font-bold text-foreground truncate">{it.name}</div>
                  <div className="text-[11px] text-muted-foreground tnum mt-0.5">
                    {it.qty} {it.unitShort || 'pcs'} × {money(it.cost)}
                    {it.unitFactor && it.unitFactor > 1 ? ` · = ${it.qty * it.unitFactor} base` : ''}
                  </div>
                </div>
                <div className="tnum font-extrabold text-foreground shrink-0">{money(it.total ?? it.qty * it.cost)}</div>
              </div>
            ))}
          </div>
          <div className="px-4 py-3.5 border-t border-border/70 bg-muted/25 space-y-1.5 text-[12.5px]">
            <div className="flex justify-between text-muted-foreground"><span>Subtotal</span><span className="tnum font-semibold text-foreground">{money(po.subtotal)}</span></div>
            {po.discount > 0 && (
              <div className="flex justify-between text-destructive"><span>Discount</span><span className="tnum font-semibold">-{money(po.discount)}</span></div>
            )}
            <div className="flex justify-between text-muted-foreground"><span>Tax</span><span className="tnum font-semibold text-foreground">{money(po.tax)}</span></div>
            {(po.shipping || 0) > 0 && (
              <div className="flex justify-between text-muted-foreground"><span>Shipping</span><span className="tnum font-semibold text-foreground">{money(po.shipping || 0)}</span></div>
            )}
            <div className="flex justify-between pt-2 border-t border-border/70 text-[14px] font-extrabold text-foreground">
              <span>Total</span><span className="tnum">{money(po.total)}</span>
            </div>
            <div className="flex justify-between text-success font-semibold"><span>Paid</span><span className="tnum">{money(po.paid)}</span></div>
            {due > 0.01 && <div className="flex justify-between text-warning font-bold"><span>Balance Owed</span><span className="tnum">{money(due)}</span></div>}
          </div>
        </Card>

        {po.status !== 'received' && (
          <DetailButton
            variant="success"
            fullWidth
            icon={<PackageCheck className="w-4 h-4" />}
            label="Mark Stock as Received"
            onClick={() => {
              receivePurchase(po.id);
              toast.success('Stock received into warehouse');
            }}
          />
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            icon={<Edit3 className="w-4 h-4" />}
            label="Edit PO"
            onClick={() => navigate(`/mobile/app/purchases/edit/${po.id}`)}
          />
          {due > 0.01 ? (
            <DetailButton
              variant="primary"
              icon={<HandCoins className="w-4 h-4" />}
              label="Pay Supplier"
              onClick={() => {
                setPayAmt(due.toFixed(2));
                setPaySheet(true);
              }}
            />
          ) : (
            <DetailButton
              variant="danger"
              icon={<Trash2 className="w-4 h-4" />}
              label="Delete PO"
              onClick={() => setConfirmDel(true)}
            />
          )}
        </div>

        {due > 0.01 && (
          <DetailButton
            variant="danger"
            fullWidth
            icon={<Trash2 className="w-4 h-4" />}
            label="Delete Purchase Order"
            onClick={() => setConfirmDel(true)}
          />
        )}
      </div>

      <Sheet open={paySheet} onOpenChange={setPaySheet} title={`Pay ${po.supplierName}`}>
        <div className="space-y-3">
          <Field label="Payment Amount ($)" required>
            <TextInput type="number" step="0.01" min="0.01" max={due} value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Account">
              <Select value={payAccId} onChange={(e) => setPayAccId(e.target.value)}>
                {availableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            <Field label="Method">
              <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                <option value="cash">Cash</option>
                <option value="zaad">ZAAD</option>
                <option value="edahab">eDahab</option>
                <option value="bank">Bank Transfer</option>
              </Select>
            </Field>
          </div>
          <button
            type="button"
            onClick={() => {
              const amt = Number(payAmt);
              if (!Number.isFinite(amt) || amt <= 0) {
                toast.error('Enter valid payment amount');
                return;
              }
              recordPurchasePayment(po.id, {
                amount: amt,
                method: payMethod,
                accountId: payAccId,
                date: new Date().toISOString().slice(0, 10),
              });
              setPaySheet(false);
              toast.success(`Paid ${money(amt)} to ${po.supplierName}`);
            }}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
          >
            Confirm Payment
          </button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete purchase order?"
        description={`Remove ${po.number} from purchases?`}
        confirmLabel="Delete"
        onConfirm={() => {
          deletePurchase(po.id);
          toast.success('Purchase order deleted');
          navigate('/mobile/app/purchases');
        }}
      />
    </AppShell>
  );
}

export function SuppliersScreen() {
  const { state, money } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const filtered = state.suppliers.filter((s) => {
    const q = query.trim().toLowerCase();
    return !q || s.name.toLowerCase().includes(q) || s.company.toLowerCase().includes(q) || s.phone.includes(q);
  });

  const getPayable = (supId: string, opening: number) =>
    (isAllBranches ? opening : 0) +
    scopedState.debts.filter((d) => d.type === 'payable' && d.partyId === supId).reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Suppliers"
          subtitle={`${state.suppliers.length} active vendors`}
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/suppliers/add')}
              className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1.5 press"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          }
        />

        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search suppliers by name or company" />

        {filtered.length === 0 ? (
          <EmptyState icon={<Truck className="w-5 h-5" />} title="No suppliers match" description="Add a supplier to track purchase orders and payables." actionLabel="Add Supplier" onAction={() => navigate('/mobile/app/suppliers/add')} />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((sup) => {
              const owed = getPayable(sup.id, sup.openingBalance);
              return (
                <Card key={sup.id} onClick={() => navigate(`/mobile/app/suppliers/detail/${sup.id}`)} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={sup.name} />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-foreground truncate">{sup.name}</div>
                      <div className="text-[11.5px] text-muted-foreground truncate">{sup.company} · {sup.phone}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`tnum text-[13px] font-bold ${owed > 0 ? 'text-warning' : 'text-success'}`}>
                      {owed > 0 ? money(owed) : 'Settled'}
                    </div>
                    <div className="text-[10.5px] text-muted-foreground">{owed > 0 ? 'Owed' : 'No balance'}</div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function SupplierFormScreen() {
  const { state, upsertSupplier } = useAppStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [taxNo, setTaxNo] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [notes, setNotes] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Supplier name is required');
      return;
    }
    const saved = upsertSupplier({
      name: name.trim(),
      company: company.trim() || name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim() || state.business.city || '',
      taxNo: taxNo.trim(),
      openingBalance: Number(openingBalance) || 0,
      notes: notes.trim(),
    });
    toast.success(`${saved.name} added`);
    navigate(`/mobile/app/suppliers/detail/${saved.id}`);
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={submit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title="Add Supplier" subtitle="Vendor & wholesale profile" backTo="/mobile/app/suppliers" />
        <Card className="space-y-3">
          <Field label="Contact / Supplier Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Berbera Port Trading" /></Field>
          <Field label="Company Name"><TextInput value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Registered company" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252 63..." /></Field>
            <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sales@..." /></Field>
          </div>
          <Field label="Address"><TextInput value={address} onChange={(e) => setAddress(e.target.value)} placeholder="City, district" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Tax / Reg No"><TextInput value={taxNo} onChange={(e) => setTaxNo(e.target.value)} /></Field>
            <Field label="Opening Balance ($)"><TextInput type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} /></Field>
          </div>
          <Field label="Notes"><TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </Card>
        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Supplier</button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function SupplierDetailScreen() {
  const { id } = useParams();
  const { state, money, upsertSupplier, deleteSupplier } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const sup = state.suppliers.find((s) => s.id === id);
  const [editName, setEditName] = useState(sup?.name || '');
  const [editPhone, setEditPhone] = useState(sup?.phone || '');

  if (!sup) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<Truck className="w-5 h-5" />} title="Supplier not found" description="Return to suppliers directory." actionLabel="Back" onAction={() => navigate('/mobile/app/suppliers')} /></div>
      </AppShell>
    );
  }

  const orders = scopedState.purchases.filter((p) => p.supplierId === sup.id);
  const payable = (isAllBranches ? sup.openingBalance : 0) + scopedState.debts.filter((d) => d.type === 'payable' && d.partyId === sup.id).reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const totalOrdered = orders.reduce((s, o) => s + o.total, 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title={sup.name} subtitle={sup.company} backTo="/mobile/app/suppliers" />

        <Card className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={sup.name} size="lg" />
            <div className="min-w-0">
              <div className="font-heading text-[16px] font-extrabold text-foreground truncate">{sup.name}</div>
              <div className="text-[12px] text-muted-foreground flex items-center gap-1.5 truncate mt-0.5">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{sup.company}</span>
              </div>
            </div>
          </div>
          {sup.phone && (
            <button
              type="button"
              onClick={() => toast.info(`Calling ${sup.phone}`)}
              aria-label="Call supplier"
              className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 press"
            >
              <Phone className="w-4 h-4" />
            </button>
          )}
        </Card>

        <MetricStrip
          items={[
            { label: 'Payable Balance', value: money(payable), tone: payable > 0 ? 'warning' : 'success' },
            { label: 'Purchase Orders', value: orders.length },
            { label: 'Total Ordered', value: money(totalOrdered), tone: 'primary' },
            { label: 'Opening Bal', value: money(sup.openingBalance) },
          ]}
        />

        <SpecListCard
          title="Vendor Details"
          rows={[
            { label: 'Phone', value: sup.phone },
            { label: 'Email', value: sup.email },
            { label: 'Address', value: sup.address },
            ...(sup.taxNo ? [{ label: 'Tax / Reg No', value: sup.taxNo, mono: true }] : []),
          ]}
          note={sup.notes}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            variant="primary"
            icon={<CheckCircle2 className="w-4 h-4" />}
            label="Pay Supplier"
            onClick={() => navigate('/mobile/app/debts/record-payment')}
          />
          <DetailButton
            icon={<Edit3 className="w-4 h-4" />}
            label="Edit Details"
            onClick={() => {
              setEditName(sup.name);
              setEditPhone(sup.phone);
              setEditOpen(true);
            }}
          />
        </div>

        <DetailSectionTitle
          title="Purchase History"
          meta={`${orders.length} orders`}
          action={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/purchases/new')}
              className="text-[12px] font-bold text-primary hover:underline"
            >
              + New PO
            </button>
          }
        />
        {orders.length === 0 ? (
          <EmptyState icon={<ShoppingBag className="w-5 h-5" />} title="No orders yet" description="Create a PO for this supplier." actionLabel="New Purchase" onAction={() => navigate('/mobile/app/purchases/new')} />
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="divide-y divide-border/70">
              {orders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => navigate(`/mobile/app/purchases/detail/${o.id}`)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-muted/35 press"
                >
                  <div>
                    <div className="text-[13px] font-bold text-foreground font-mono">{o.number}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{formatDate(o.date)}</div>
                  </div>
                  <div className="text-right">
                    <div className="tnum text-[13px] font-bold text-foreground">{money(o.total)}</div>
                    <div className="mt-0.5"><Pill status={o.status} /></div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        )}

        <DetailButton
          variant="danger"
          fullWidth
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Supplier"
          onClick={() => setConfirmOpen(true)}
        />

        <Sheet open={editOpen} onOpenChange={setEditOpen} title="Edit Supplier">
          <div className="space-y-3">
            <Field label="Name"><TextInput value={editName} onChange={(e) => setEditName(e.target.value)} /></Field>
            <Field label="Phone"><TextInput value={editPhone} onChange={(e) => setEditPhone(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                upsertSupplier({ ...sup, name: editName, phone: editPhone });
                setEditOpen(false);
                toast.success('Supplier updated');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Changes
            </button>
          </div>
        </Sheet>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete supplier?"
          description={`Remove ${sup.name} from your suppliers directory?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteSupplier(sup.id);
            toast.success('Supplier deleted');
            navigate('/mobile/app/suppliers');
          }}
        />
      </div>
    </AppShell>
  );
}
