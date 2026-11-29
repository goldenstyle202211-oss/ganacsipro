import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote, Building2, Check, CreditCard, Download, Minus, Plus, ReceiptText,
  ScanBarcode, Search, Share2, ShoppingBag, Smartphone, Trash2, UserPlus, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { BarcodeScannerSheet } from '@/src/components/BarcodeScannerSheet';
import { DocumentTemplatePreview } from '@/src/components/DocumentTemplatePreview';
import { ZReportPanel } from '@/src/components/ZReportPanel';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, Field, PageHeader, Pill, Select, Sheet, StickyFooter, TextInput,
} from '@/src/components/ui-kit';
import { isProductInChannel, useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveDocumentTemplate } from '@/src/lib/documentTemplate';
import { exportInvoicePdf, formatDate, formatShortDate, formatTime, getStockState } from '@/src/lib/format';
import { PaymentMethod } from '@/src/types/store';

function QuickCustomerSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { state, upsertCustomer, setCartCustomer } = useAppStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    if (!cleanName || !cleanPhone) {
      toast.error('Customer name and phone are required');
      return;
    }
    const created = upsertCustomer({
      name: cleanName,
      phone: cleanPhone,
      email: '',
      address: address.trim(),
      groupId: state.customerGroups[0]?.id || '',
      openingBalance: 0,
      creditLimit: Number(creditLimit) || 0,
      notes: 'Registered from Mobile POS',
      loyaltyPoints: 0,
    });
    setCartCustomer(created.id);
    setName('');
    setPhone('');
    setAddress('');
    setCreditLimit('');
    onOpenChange(false);
    toast.success(`${created.name} registered & selected`);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Register Customer"
      description="Add a customer so they can be selected for Cash or Credit sales."
    >
      <form onSubmit={handleSave} className="space-y-3">
        <Field label="Full Name" required>
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mohamed Hassan"
          />
        </Field>
        <Field label="Phone Number" required>
          <TextInput
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+252 63 000 0000"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Address / City">
            <TextInput
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Optional"
            />
          </Field>
          <Field label="Credit Limit ($)">
            <TextInput
              type="number"
              min="0"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
        <button
          type="submit"
          className="w-full py-3 rounded-2xl bg-primary text-primary-foreground font-heading text-[13.5px] font-bold shadow-float press"
        >
          Save & Select Customer
        </button>
      </form>
    </Sheet>
  );
}

export function PosScreen() {
  const navigate = useNavigate();
  const {
    state, money, workspaceChannel, addToCart, updateCartQty, removeFromCart, setCartItemUnit, clearCart, setCartCustomer, setCartDiscount,
  } = useAppStore();
  const [query, setQuery] = useState('');
  const [catId, setCatId] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const saleMode = workspaceChannel;
  const { scopedState } = scopeStateToBranch(state);

  const channelProducts = useMemo(
    () => scopedState.products.filter((p) => isProductInChannel(p, saleMode)),
    [scopedState.products, saleMode]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedState.products.filter((p) => {
      if (p.status !== 'active') return false;
      if (!isProductInChannel(p, saleMode)) return false;
      if (catId !== 'all' && p.categoryId !== catId) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${p.wholesaleUnit || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedState.products, query, catId, saleMode]);

  const getReservedBaseQty = (productId: string) =>
    state.cart
      .filter((c) => c.productId === productId)
      .reduce((sum, c) => sum + c.qty * (c.unitFactor || 1), 0);

  const tryAdd = (p: (typeof state.products)[number], qty = 1) => {
    const usePack = saleMode === 'wholesale' && Boolean(p.wholesaleUnit && (p.unitsPerPack || 0) >= 1);
    const factor = usePack ? Math.max(1, Number(p.unitsPerPack) || 1) : 1;
    const unit = usePack && p.wholesaleUnit ? p.wholesaleUnit : p.unit;
    const baseSelling = saleMode === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.price;
    const price = +(baseSelling * factor).toFixed(2);

    if (getReservedBaseQty(p.id) + qty * factor > p.stock) {
      toast.error(`Only ${p.stock} ${p.unit} available in stock`);
      return false;
    }
    addToCart(p, qty, { saleMode, unit, unitFactor: factor, price });
    return true;
  };

  const cartCount = state.cart.reduce((s, c) => s + c.qty, 0);
  const subtotal = state.cart.reduce((s, c) => s + c.price * c.qty, 0);
  const tax = Math.max(0, (subtotal - state.cartDiscount) * (state.business.taxRate / 100));
  const total = Math.max(0, subtotal - state.cartDiscount + tax);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-3.5 pb-16">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {saleMode === 'wholesale' ? 'Wholesale Counter (Jumlo)' : 'Retail Counter (Tafaariiq)'}
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
              saleMode === 'wholesale'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-accent text-accent-foreground'
            }`}
          >
            {saleMode === 'wholesale' ? 'Wholesale' : 'Retail'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              placeholder="Search products or scan barcode"
            />
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            aria-label="Scan barcode"
            title="Scan Barcode"
            className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center press shrink-0"
          >
            <ScanBarcode className="w-5 h-5" />
          </button>
        </div>

        <Chips
          value={catId}
          onChange={setCatId}
          items={[
            { id: 'all', label: 'All' },
            ...state.categories.map((c) => ({ id: c.id, label: c.name })),
          ]}
        />

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-6 text-center space-y-2.5">
            <div className="text-[14px] font-bold text-foreground">
              {scopedState.products.length === 0 ? 'No products in this branch yet' : 'No matching products'}
            </div>
            <p className="text-[12px] text-muted-foreground">
              {scopedState.products.length === 0
                ? 'Add products first to start ringing up sales on POS.'
                : 'Try a different search term or category filter.'}
            </p>
            {scopedState.products.length === 0 && (
              <button
                type="button"
                onClick={() => navigate('/mobile/app/products/add')}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press"
              >
                + Add Product
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {filtered.map((p) => {
              const st = getStockState(p);
              const out = st === 'out';
              const isWs = saleMode === 'wholesale';
              const factor = isWs && p.wholesaleUnit ? Math.max(1, Number(p.unitsPerPack) || 1) : 1;
              const unitPrice = +((isWs && p.wholesalePrice > 0 ? p.wholesalePrice : p.price) * factor).toFixed(2);
              const unitLabel = isWs && p.wholesaleUnit ? p.wholesaleUnit : p.unit;
              const badgeCls =
                st === 'out'
                  ? 'bg-destructive/12 text-destructive'
                  : st === 'low'
                  ? 'bg-warning/15 text-warning'
                  : 'bg-success/12 text-success';
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={out}
                  onClick={() => {
                    if (tryAdd(p, 1)) {
                      toast.success(`${p.name} added (${unitLabel.toUpperCase()})`);
                    }
                  }}
                  className={`rounded-[18px] border border-border/80 bg-card p-3.5 text-left shadow-card flex flex-col justify-between press transition-all ${
                    out ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-12 h-12 rounded-xl bg-muted overflow-hidden flex items-center justify-center text-[22px] shrink-0">
                      {p.image ? (
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        p.emoji
                      )}
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tnum ${badgeCls}`}>
                      {p.stock} {p.unit}
                    </span>
                  </div>
                  <div className="mt-3">
                    <div className="text-[12.5px] font-bold text-foreground leading-snug line-clamp-2">
                      {p.name}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">{p.sku} · {unitLabel.toUpperCase()}</div>
                    <div className="tnum font-heading text-[14px] font-extrabold text-primary mt-1.5">
                      {money(unitPrice)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Cart Bar above BottomNav */}
      {cartCount > 0 && (
        <div className="fixed bottom-[94px] left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 z-30">
          <div className="rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] px-4 py-3 shadow-float flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                <ShoppingBag className="w-4.5 h-4.5" />
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white text-[var(--brand-accent-fg)] text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              </div>
              <div>
                <div className="text-[10.5px] opacity-80 font-medium">Cart</div>
                <div className="tnum font-heading text-[16px] font-extrabold">{money(total)}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 rounded-full bg-white text-[var(--brand-accent-fg)] text-[12px] font-extrabold press"
            >
              View cart
            </button>
          </div>
        </div>
      )}

      {/* Current Sale Cart Sheet */}
      <Sheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        title="Current sale"
        description={`${cartCount} items`}
        footer={
          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              navigate('/mobile/app/pos/payment');
            }}
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
          >
            Continue to payment
          </button>
        }
      >
        <div className="flex justify-end -mt-1">
          <button
            type="button"
            onClick={() => {
              clearCart();
              setCartOpen(false);
            }}
            className="text-[12px] font-bold text-destructive"
          >
            Clear
          </button>
        </div>

        <Field label="Customer">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <Select value={state.cartCustomerId} onChange={(e) => setCartCustomer(e.target.value)}>
                <option value="">Walk-in customer</option>
                {state.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>
            <button
              type="button"
              onClick={() => setQuickCustOpen(true)}
              aria-label="Register new customer"
              className="px-3 py-2.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-[12px] font-bold inline-flex items-center gap-1 shrink-0 press"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </Field>

        <div className="space-y-2.5">
          {state.cart.map((item) => {
            const prod = state.products.find((p) => p.id === item.productId);
            const conv = item.unitFactor || 1;
            const currentMode = item.saleMode || 'retail';
            const hasWholesalePack = Boolean(prod?.wholesaleUnit && (prod.unitsPerPack || 0) >= 1);
            const wsFactor = Math.max(1, Number(prod?.unitsPerPack) || 1);
            return (
              <div
                key={`${item.productId}::${item.unit || 'base'}::${currentMode}`}
                className="rounded-2xl border border-border/80 bg-muted/30 p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-card flex items-center justify-center text-[18px] overflow-hidden shrink-0">
                      {prod?.image ? (
                        <img src={prod.image} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        item.emoji
                      )}
                    </div>
                    <div>
                      <div className="text-[13px] font-bold text-foreground">{item.name}</div>
                      <div className="tnum text-[11px] text-muted-foreground">
                        {money(item.price)} / {item.unit || prod?.unit || 'pc'} × {item.qty}
                        {conv > 1 ? ` (×${conv} ${prod?.unit || 'pc'})` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId, item.unit, currentMode)}
                    className="text-muted-foreground hover:text-destructive p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {saleMode === 'wholesale' && prod && hasWholesalePack && (
                  <select
                    value={currentMode === 'wholesale' && item.unit === prod.wholesaleUnit ? 'wholesale' : 'base'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'base') {
                        setCartItemUnit(
                          item.productId,
                          item.unit,
                          {
                            unit: prod.unit,
                            saleMode: 'wholesale',
                            unitFactor: 1,
                            price: prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price,
                          },
                          currentMode
                        );
                        return;
                      }
                      const otherQty = getReservedBaseQty(prod.id) - item.qty * conv;
                      if (otherQty + item.qty * wsFactor > prod.stock) {
                        toast.error(`Only ${prod.stock} ${prod.unit} available in stock`);
                        return;
                      }
                      const wsUnitPrice = +((prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price) * wsFactor).toFixed(2);
                      setCartItemUnit(
                        item.productId,
                        item.unit,
                        {
                          unit: prod.wholesaleUnit || prod.unit,
                          saleMode: 'wholesale',
                          unitFactor: wsFactor,
                          price: wsUnitPrice,
                        },
                        currentMode
                      );
                    }}
                    className="h-8 w-full rounded-xl border border-input bg-card px-2.5 text-[11.5px] font-semibold text-foreground"
                  >
                    <option value="base">
                      {prod.unit.toUpperCase()} (Wholesale 1× · {money(prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price)})
                    </option>
                    <option value="wholesale">
                      {prod.wholesaleUnit!.toUpperCase()} (Pack ×{wsFactor} · {money((prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price) * wsFactor)})
                    </option>
                  </select>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, -1, item.unit, currentMode)}
                      className="w-7 h-7 rounded-full border border-border bg-card flex items-center justify-center press"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="tnum text-[13px] font-bold w-6 text-center">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (prod && getReservedBaseQty(prod.id) + conv > prod.stock) {
                          toast.error(`Stock limit reached (${prod.stock} ${prod.unit} left)`);
                          return;
                        }
                        updateCartQty(item.productId, 1, item.unit, currentMode);
                      }}
                      className="w-7 h-7 rounded-full border border-border bg-card flex items-center justify-center press"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="tnum text-[13.5px] font-extrabold text-foreground">
                    {money(item.price * item.qty)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl bg-muted/50 p-3.5 space-y-2 text-[12.5px]">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tnum font-bold text-foreground">{money(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Discount</span>
            <input
              type="number"
              value={state.cartDiscount}
              onChange={(e) => setCartDiscount(Math.max(0, Number(e.target.value) || 0))}
              className="w-24 rounded-full border border-input bg-card px-3 py-1 text-right text-[12px] font-bold tnum outline-none"
            />
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {state.business.taxName} ({state.business.taxRate}%)
            </span>
            <span className="tnum font-bold text-foreground">{money(tax)}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-border/70">
            <span className="font-bold text-foreground">Total</span>
            <span className="tnum font-heading text-[15px] font-extrabold text-primary">{money(total)}</span>
          </div>
        </div>
      </Sheet>

      <QuickCustomerSheet open={quickCustOpen} onOpenChange={setQuickCustOpen} />

      <BarcodeScannerSheet
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        products={channelProducts}
        money={money}
        onAddToPos={(prod) => {
          if (tryAdd(prod, 1)) {
            setScannerOpen(false);
            toast.success(`${prod.name} added to POS cart`);
          }
        }}
        onViewProduct={(prod) => {
          setScannerOpen(false);
          navigate(`/mobile/app/products/detail/${prod.id}`);
        }}
      />
    </AppShell>
  );
}

const METHODS: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { id: 'cash', label: 'Cash', icon: <Banknote className="w-4 h-4" /> },
  { id: 'zaad', label: 'Zaad', icon: <Smartphone className="w-4 h-4" /> },
  { id: 'edahab', label: 'eDahab', icon: <Smartphone className="w-4 h-4" /> },
  { id: 'bank', label: 'Bank', icon: <Building2 className="w-4 h-4" /> },
  { id: 'card', label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'credit', label: 'Credit', icon: <Wallet className="w-4 h-4" /> },
];

export function PaymentScreen() {
  const navigate = useNavigate();
  const { state, money, workspaceChannel, createSale, setCartCustomer } = useAppStore();

  const cartItems = state.cart.filter((c) => (c.saleMode || 'retail') === workspaceChannel);

  const subtotal = cartItems.reduce((s, c) => s + c.price * c.qty, 0);
  const discount = state.cartDiscount;
  const tax = Math.max(0, (subtotal - discount) * (state.business.taxRate / 100));
  const total = Math.max(0, subtotal - discount + tax);

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [amountReceived, setAmountReceived] = useState(total.toFixed(2));
  const [split, setSplit] = useState(false);
  const [secondMethod, setSecondMethod] = useState<PaymentMethod>('zaad');
  const [secondAmount, setSecondAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [quickCustOpen, setQuickCustOpen] = useState(false);

  const customer = state.customers.find((c) => c.id === state.cartCustomerId);
  const targetBranchId = resolveTargetBranchId(state);
  const branch = state.branches.find((b) => b.id === targetBranchId);

  const primaryAmt = method === 'credit' ? 0 : Math.max(0, Number(amountReceived) || 0);
  const secAmt = split ? Math.max(0, Number(secondAmount) || 0) : 0;
  const collected = Math.min(total, primaryAmt + secAmt);
  const change = Math.max(0, primaryAmt + secAmt - total);

  const accountForMethod = (m: PaymentMethod) =>
    m === 'zaad' ? 'acc-zaad' : m === 'edahab' ? 'acc-edahab' : m === 'bank' || m === 'card' ? 'acc-bank' : 'acc-cash';

  const handleComplete = () => {
    if ((method === 'credit' || collected < total - 0.01) && !state.cartCustomerId) {
      toast.error('Credit sales require a customer. Register or select a customer first.');
      setQuickCustOpen(true);
      return;
    }
    const payments = [];
    if (primaryAmt > 0 && method !== 'credit') {
      payments.push({ method, amount: Math.min(total, primaryAmt), accountId: accountForMethod(method), date: new Date().toISOString() });
    }
    if (split && secAmt > 0) {
      payments.push({
        method: secondMethod,
        amount: Math.min(total - Math.min(total, primaryAmt), secAmt),
        accountId: accountForMethod(secondMethod),
        date: new Date().toISOString(),
      });
    }
    createSale({
      customerId: state.cartCustomerId || 'walk-in',
      branchId: targetBranchId,
      saleMode: workspaceChannel,
      items: cartItems.map((c) => {
        const prod = state.products.find((p) => p.id === c.productId);
        const factor = Math.max(1, Number(c.unitFactor) || 1);
        const purchaseCost = +((prod?.purchasePrice || 0) * factor).toFixed(2);
        return {
          productId: c.productId,
          name: c.name,
          sku: prod?.sku,
          qty: c.qty,
          saleMode: workspaceChannel,
          unitCategory: prod?.unitCategory || 'Count',
          unitShort: c.unit || prod?.unit || 'pc',
          unitFactor: factor,
          baseQty: +(c.qty * factor).toFixed(4),
          price: c.price,
          purchaseCost,
          retailCost: c.price,
          unitCost: c.price,
          discount: c.discount,
          total: c.price * c.qty - c.discount,
        };
      }),
      discount,
      tax,
      payments,
      notes,
    });
    toast.success('Sale completed');
    navigate('/mobile/app/pos/success');
  };

  if (!cartItems.length) {
    return (
      <AppShell hideBottomNav>
        <div className="px-4 pt-3 space-y-4">
          <PageHeader title="Checkout" subtitle="Cart is empty" backTo="/mobile/app/pos" />
          <Card className="p-6 text-center space-y-3">
            <div className="text-[14px] font-bold text-foreground">No items in POS cart</div>
            <p className="text-[12px] text-muted-foreground">Select products on the POS screen before checking out.</p>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/pos')}
              className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press"
            >
              Back to POS
            </button>
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Checkout"
          subtitle={`${cartItems.reduce((s, c) => s + c.qty, 0)} items · ${customer?.name || 'Walk-in customer'}`}
          backTo={-1}
        />

        <div className="rounded-[22px] bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] p-4 text-[var(--brand-primary-fg)] shadow-float">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] opacity-75">AMOUNT DUE</div>
          <div className="tnum font-heading text-[28px] font-extrabold mt-0.5">{money(total)}</div>
          <div className="text-[11.5px] opacity-85 mt-2">
            {cartItems.length} lines · {state.business.taxName} {state.business.taxRate}% · {branch?.name || 'Main Branch'}
          </div>
        </div>

        <Card className="space-y-2.5">
          <Field label="Customer">
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <Select value={state.cartCustomerId} onChange={(e) => setCartCustomer(e.target.value)}>
                  <option value="">Walk-in customer</option>
                  {state.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </Select>
              </div>
              <button
                type="button"
                onClick={() => setQuickCustOpen(true)}
                aria-label="Register new customer"
                className="px-3 py-2.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-[12px] font-bold inline-flex items-center gap-1 shrink-0 press"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </Field>
          {method === 'credit' && !state.cartCustomerId && (
            <div className="rounded-xl border border-amber-300/70 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/60 px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] text-amber-800 dark:text-amber-300">
              <span>Select or register a customer to accept Credit.</span>
              <button
                type="button"
                onClick={() => setQuickCustOpen(true)}
                className="font-bold underline shrink-0"
              >
                + Register
              </button>
            </div>
          )}
        </Card>

        <div className="space-y-2">
          <div className="text-[12.5px] font-bold text-foreground">Payment method</div>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map((m) => {
              const active = method === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMethod(m.id);
                    if (m.id === 'credit') setAmountReceived('0');
                    else if (Number(amountReceived) === 0) setAmountReceived(total.toFixed(2));
                  }}
                  className={`rounded-2xl py-3 px-2 border flex flex-col items-center gap-1.5 text-[12px] font-bold transition-all press ${
                    active ? 'border-primary bg-primary/[0.04] text-primary' : 'border-border bg-card text-foreground'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Card className="space-y-3">
          <Field
            label="Amount received"
            hint="Cash, Zaad and bank amounts are recorded exactly as received."
          >
            <TextInput
              type="number"
              step="0.01"
              value={amountReceived}
              onChange={(e) => setAmountReceived(e.target.value)}
              className="font-heading text-[16px] font-extrabold tnum"
            />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            {[total, Math.ceil(total / 5) * 5, Math.ceil(total / 10) * 10].map((amt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setAmountReceived(amt.toFixed(2))}
                className="py-2 rounded-full border border-border bg-muted/40 text-[12px] font-bold tnum text-foreground press"
              >
                {money(amt)}
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-foreground">Split payment</span>
            <button
              type="button"
              onClick={() => setSplit(!split)}
              aria-label="Toggle split payment"
              className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                split ? 'bg-primary border-primary text-primary-foreground' : 'border-input bg-card'
              }`}
            >
              {split && <Check className="w-3.5 h-3.5" />}
            </button>
          </div>

          {split && (
            <div className="space-y-3 pt-1">
              <Field label="Second method">
                <Select value={secondMethod} onChange={(e) => setSecondMethod(e.target.value as PaymentMethod)}>
                  <option value="zaad">Zaad</option>
                  <option value="edahab">eDahab</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                </Select>
              </Field>
              <Field label="Second amount">
                <TextInput type="number" step="0.01" value={secondAmount} onChange={(e) => setSecondAmount(e.target.value)} />
              </Field>
              <button
                type="button"
                onClick={() => {
                  const sAmt = Math.max(0, Number(secondAmount) || 0);
                  setAmountReceived(Math.max(0, total - sAmt).toFixed(2));
                }}
                className="w-full py-2.5 rounded-xl border border-dashed border-primary/40 text-[12px] font-bold text-primary press"
              >
                Balance first method automatically
              </button>
            </div>
          )}

          <Field label="Notes">
            <TextInput
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for this sale"
            />
          </Field>
        </Card>

        <Card className="space-y-1.5 text-[12.5px]">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span className="tnum font-bold text-foreground">{money(subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Discount</span>
            <span className="tnum font-bold text-foreground">-{money(discount)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>{state.business.taxName}</span>
            <span className="tnum font-bold text-foreground">{money(tax)}</span>
          </div>
          <div className="flex justify-between pt-1.5 border-t border-border/70">
            <span className="font-bold text-foreground">Total</span>
            <span className="tnum font-extrabold text-primary">{money(total)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Collected</span>
            <span className="tnum font-bold text-foreground">{money(collected)}</span>
          </div>
          {change > 0.01 && (
            <div className="flex justify-between text-success">
              <span>Change due</span>
              <span className="tnum font-bold">{money(change)}</span>
            </div>
          )}
        </Card>
      </div>

      <StickyFooter>
        <button
          type="button"
          onClick={handleComplete}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
        >
          Complete sale · {money(total)}
        </button>
      </StickyFooter>

      <QuickCustomerSheet open={quickCustOpen} onOpenChange={setQuickCustOpen} />
    </AppShell>
  );
}

export function SuccessScreen() {
  const navigate = useNavigate();
  const { state, money } = useAppStore();
  const sale = state.sales.find((s) => s.id === state.lastSaleId) || state.sales[0];

  if (!sale) {
    return (
      <AppShell hideBottomNav>
        <div className="px-4 pt-6 space-y-4 text-center">
          <PageHeader title="Receipt" backTo="/mobile/app/pos" />
          <Card className="p-6 space-y-3">
            <div className="text-[14px] font-bold text-foreground">No completed sale found</div>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/pos')}
              className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press"
            >
              Open POS
            </button>
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-6 space-y-5">
        <div className="flex flex-col items-center text-center anim-pop">
          <div className="w-20 h-20 rounded-full bg-success/15 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-success text-white flex items-center justify-center shadow-lg">
              <Check className="w-7 h-7 stroke-[3]" />
            </div>
          </div>
          <h1 className="font-heading text-[22px] font-extrabold text-foreground mt-4">Sale completed</h1>
          <p className="text-[12px] text-muted-foreground mt-1">
            {sale.number} · {formatShortDate(sale.date)} · {formatTime(sale.date)}
          </p>
        </div>

        <div id="pos-receipt-card" className="overflow-x-auto">
          <DocumentTemplatePreview
            mode={state.business.receiptSize === 'A4' ? 'invoice' : 'receipt'}
            receiptWidth={state.business.receiptSize === '58mm' ? '58mm' : '80mm'}
            business={state.business}
            template={resolveDocumentTemplate(state.business)}
            sale={sale}
            branchName={state.branches.find((b) => b.id === sale.branchId)?.name || 'Main Branch'}
            formatMoney={money}
            formatDate={formatDate}
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={async () => {
              const branchName = state.branches.find((b) => b.id === sale.branchId)?.name || 'Main Branch';
              await exportInvoicePdf({
                businessName: state.business.name,
                businessLogo: state.business.logo,
                businessCity: state.business.city,
                businessCountry: state.business.country,
                businessPhone: state.business.phone,
                businessEmail: state.business.email,
                businessAddress: state.business.address,
                businessRegNo: state.business.regNo,
                branchName,
                receiptFooter: state.business.receiptFooter,
                template: resolveDocumentTemplate(state.business),
                sale,
                formatMoney: money,
                formatDate,
                filename: `${sale.number}-invoice.pdf`,
              });
              toast.success('Invoice PDF saved');
            }}
            className="rounded-2xl border border-border bg-card py-3 flex flex-col items-center gap-1.5 text-[12px] font-bold text-foreground shadow-card press"
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
          <button
            type="button"
            onClick={async () => {
              const branchName = state.branches.find((b) => b.id === sale.branchId)?.name || 'Main Branch';
              const mode = await exportInvoicePdf({
                businessName: state.business.name,
                businessLogo: state.business.logo,
                businessCity: state.business.city,
                businessCountry: state.business.country,
                businessPhone: state.business.phone,
                businessEmail: state.business.email,
                businessAddress: state.business.address,
                businessRegNo: state.business.regNo,
                branchName,
                receiptFooter: state.business.receiptFooter,
                template: resolveDocumentTemplate(state.business),
                sale,
                formatMoney: money,
                formatDate,
                filename: `${sale.number}-invoice.pdf`,
                share: true,
              });
              toast.success(mode === 'shared' ? 'Invoice PDF shared' : 'Invoice PDF saved');
            }}
            className="rounded-2xl border border-border bg-card py-3 flex flex-col items-center gap-1.5 text-[12px] font-bold text-foreground shadow-card press"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>
          <button
            type="button"
            onClick={() => navigate(`/mobile/app/sales/detail/${sale.id}`)}
            className="rounded-2xl border border-border bg-card py-3 flex flex-col items-center gap-1.5 text-[12px] font-bold text-foreground shadow-card press"
          >
            <ReceiptText className="w-4 h-4" />
            Invoice
          </button>
        </div>
      </div>

      <StickyFooter>
        <button
          type="button"
          onClick={() => navigate('/mobile/app/pos')}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          New sale
        </button>
      </StickyFooter>
    </AppShell>
  );
}

export function ZReportScreen() {
  return (
    <AppShell>
      <div className="px-4 pt-3 pb-24 space-y-4">
        <PageHeader
          title="Cash Register & Z-Report"
          subtitle="End-of-day Cash, ZAAD, eDahab & Bank close"
          backTo="/mobile/app/pos"
        />
        <ZReportPanel variant="mobile" />
      </div>
    </AppShell>
  );
}
