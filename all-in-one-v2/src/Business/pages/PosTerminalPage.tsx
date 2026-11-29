import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote, Barcode, Check, CreditCard, Eye, Grid, LayoutDashboard, Layers, Minus,
  Pause, Pencil, Plus, Printer, RotateCcw, Search, ShoppingBag, Smartphone, Sparkles,
  Store, Tag, Trash2, UserPlus, Wallet, X, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { isProductInChannel } from '@/src/store/AppStore';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { bizDate, initials } from '@/src/Business/lib/format';
import { resolveWholesaleBasePrice } from '@/src/lib/productPricing';
import { PaymentMethod } from '@/src/types/store';
import { BizButton, BizInput, ModalDialog } from '@/src/Business/components/ui/Primitives';

const POS_PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'zaad', label: 'Zaad', icon: Smartphone },
  { id: 'edahab', label: 'eDahab', icon: Wallet },
  { id: 'bank', label: 'Bank', icon: Layers },
  { id: 'credit', label: 'Credit', icon: Tag },
];

export function PosTerminalPage() {
  const navigate = useNavigate();
  const { app, fm, activeUser, activeOrg, heldCart, setHeldCart, recordPosCheckout } = useBusiness();
  const s = app.state;
  const { scopedState, branchLabel, isAllBranches } = useMemo(() => scopeStateToBranch(app.state), [app.state]);

  const [query, setQuery] = useState('');
  const [catId, setCatId] = useState('all');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const posMode = app.workspaceChannel;
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custCreditLimit, setCustCreditLimit] = useState('');

  const [shippingVal, setShippingVal] = useState<number>(0);
  const [taxRateVal, setTaxRateVal] = useState<number>(0);
  const [extraDiscountVal, setExtraDiscountVal] = useState<number>(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [roundOff, setRoundOff] = useState(false);
  const [editingField, setEditingField] = useState<'shipping' | 'tax' | 'discount' | null>(null);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const t = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const allowNegativeStock = Boolean(s.business.allowNegativeStock);

  const invoiceRef = useMemo(() => {
    const maxInv = s.sales.reduce((max, sale) => {
      const m = parseInt((sale.number || '').replace(/\D/g, ''), 10);
      return Number.isFinite(m) && m > max ? m : max;
    }, 1000);
    return `INV-${maxInv + 1}`;
  }, [s.sales]);

  const addProductToPosCart = (p: (typeof s.products)[number]) => {
    if (p.status !== 'active') return;
    const tracksStock = p.trackInventory !== false;
    if (!allowNegativeStock && tracksStock && p.stock <= 0) {
      toast.error(`${p.name} is out of stock.`);
      return;
    }
    const existingBaseInCart = s.cart
      .filter((c) => c.productId === p.id)
      .reduce((sum, c) => sum + c.qty * (c.unitFactor || 1), 0);

    if (posMode === 'wholesale') {
      const hasPack = Boolean(p.wholesaleUnit && (p.unitsPerPack || 0) > 1);
      const factor = hasPack ? p.unitsPerPack || 1 : 1;
      const unitLabel = hasPack && p.wholesaleUnit ? p.wholesaleUnit : p.unit;
      if (!allowNegativeStock && tracksStock && existingBaseInCart + factor > p.stock + 0.0001) {
        toast.error(`Only ${p.stock} ${p.unit} left in stock (1 ${unitLabel} = ${factor} ${p.unit})`);
        return;
      }
      const nextBaseQty = existingBaseInCart + factor;
      const baseWs = resolveWholesaleBasePrice(p, nextBaseQty);
      const price = +(baseWs * factor).toFixed(2);
      app.addToCart(p, 1, { saleMode: 'wholesale', unit: unitLabel, unitFactor: factor, price });
    } else {
      if (!allowNegativeStock && tracksStock && existingBaseInCart + 1 > p.stock + 0.0001) {
        toast.error(`Only ${p.stock} ${p.unit} left in stock.`);
        return;
      }
      app.addToCart(p, 1, { saleMode: 'retail', unit: p.unit, unitFactor: 1, price: p.price });
    }
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedState.products.filter((p) => {
      if (!isProductInChannel(p, posMode)) return false;
      if (catId !== 'all' && p.categoryId !== catId) return false;
      if (featuredOnly && p.stock <= 0) return false;
      if (q && !`${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [scopedState.products, query, catId, featuredOnly, posMode]);

  const activeCart = useMemo(() => {
    const channelCart = s.cart.filter((c) => (c.saleMode || 'retail') === posMode);
    return channelCart.length > 0 ? channelCart : s.cart;
  }, [s.cart, posMode]);

  const selectedCustomer = useMemo(
    () => scopedState.customers.find((c) => c.id === s.cartCustomerId),
    [scopedState.customers, s.cartCustomerId]
  );

  const subtotal = useMemo(
    () => activeCart.reduce((sum, it) => sum + it.qty * it.price - it.discount, 0),
    [activeCart]
  );
  const promoDiscount = promoApplied ? +(subtotal * 0.05).toFixed(2) : 0;
  const totalDiscount = +(s.cartDiscount + extraDiscountVal + promoDiscount).toFixed(2);
  const taxAmount = +((Math.max(0, subtotal - totalDiscount) * taxRateVal) / 100).toFixed(2);
  const rawPayable = Math.max(0, subtotal - totalDiscount + taxAmount + shippingVal);
  const roundDiff = roundOff ? +(Math.round(rawPayable) - rawPayable).toFixed(2) : 0;
  const totalPayable = +(rawPayable + roundDiff).toFixed(2);

  const handleHold = () => {
    if (!s.cart.length) {
      if (heldCart) {
        heldCart.items.forEach((it) => {
          const prod =
            scopedState.products.find((p) => p.id === it.productId) ||
            s.products.find((p) => p.id === it.productId);
          if (prod) app.addToCart(prod, it.qty);
        });
        app.setCartCustomer(heldCart.customerId);
        setHeldCart(null);
        toast.success('Held order restored to cart');
      } else {
        toast.info('Cart is empty');
      }
      return;
    }
    setHeldCart({
      customerId: s.cartCustomerId,
      items: s.cart.map((c) => ({ productId: c.productId, name: c.name, price: c.price, qty: c.qty })),
    });
    app.clearCart();
    toast.success('Order put on hold');
  };

  const handleReset = () => {
    app.clearCart();
    setQuery('');
    setCatId('all');
    setFeaturedOnly(false);
    setShippingVal(0);
    setTaxRateVal(0);
    setExtraDiscountVal(0);
    setPromoApplied(false);
    setRoundOff(false);
    toast.info('POS terminal reset');
  };

  const handleCharge = () => {
    if (!s.cart.length) {
      toast.error('Add at least one item to place order');
      return;
    }
    if (method === 'credit' && !s.cartCustomerId) {
      toast.error('Credit sales require a customer. Register or select a customer first.');
      setQuickCustOpen(true);
      return;
    }
    const saleId = recordPosCheckout(method, s.cartCustomerId);
    if (saleId) {
      toast.success(`Order placed (${fm(totalPayable)} via ${method.toUpperCase()})`);
      navigate(`/business/sales/detail/${saleId}`);
    }
  };

  const handleQuickCustomerSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = custName.trim();
    const cleanPhone = custPhone.trim();
    if (!cleanName || !cleanPhone) {
      toast.error('Customer name and phone are required');
      return;
    }
    const created = app.upsertCustomer({
      name: cleanName,
      phone: cleanPhone,
      email: '',
      address: custAddress.trim(),
      groupId: s.customerGroups[0]?.id || '',
      openingBalance: 0,
      creditLimit: Number(custCreditLimit) || 0,
      notes: 'Registered from Business POS',
      loyaltyPoints: 0,
    });
    app.setCartCustomer(created.id);
    setCustName('');
    setCustPhone('');
    setCustAddress('');
    setCustCreditLimit('');
    setQuickCustOpen(false);
    toast.success(`${created.name} registered & selected`);
  };

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-background text-foreground">
      {/* Top Full-Page POS Header */}
      <header className="h-14 shrink-0 border-b border-border bg-card px-4 lg:px-5 flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          {s.business.logo ? (
            <img
              src={s.business.logo}
              alt={activeOrg.name}
              className="h-8 w-8 rounded-lg object-contain border border-border bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-[#FF5A00] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
              {(activeOrg.name || 'G').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-foreground truncate">
              {activeOrg.name || 'GanacsiPro'}
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md bg-[#10B981] text-white text-[11px] font-bold tabular shadow-xs">
            {clockText}
          </span>
          <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded border border-border bg-muted/50 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
            {posMode === 'wholesale' ? 'Wholesale POS' : 'Retail POS'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/business/dashboard')}
            className="h-8 px-3.5 rounded-lg bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            Dashboard
          </button>

          <span className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-border bg-background text-xs font-semibold text-foreground">
            <Store className="h-3.5 w-3.5 text-[#FF9F43]" />
            {isAllBranches ? 'All Branches' : branchLabel}
          </span>

          <button
            type="button"
            onClick={() => navigate('/business/sales/cash-register')}
            title="Cash Register"
            className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <Store className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print POS"
            className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4" />
          </button>

          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-border">
            <div className="h-7 w-7 rounded-full bg-[#092C4C] text-white text-[11px] font-bold flex items-center justify-center">
              {initials(activeUser.name)}
            </div>
            <span className="text-xs font-semibold text-foreground max-w-[110px] truncate">
              {activeUser.name}
            </span>
          </div>
        </div>
      </header>

      {/* Main Fixed 3-Column Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* 1. Left Vertical Categories Rail (replaces App Sidebar) */}
        <aside className="w-[88px] shrink-0 border-r border-border bg-card py-3 px-2 flex flex-col gap-2 overflow-y-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setCatId('all')}
            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 px-1.5 w-full transition-all cursor-pointer ${
              catId === 'all'
                ? 'border-[#FF9F43] bg-[#FF9F43]/10 text-[#FF9F43] shadow-xs'
                : 'border-border/80 bg-background text-slate-600 dark:text-slate-300 hover:border-primary/40 hover:bg-muted/40'
            }`}
          >
            <Grid className="h-4 w-4 shrink-0" />
            <span className="text-[11px] font-semibold truncate w-full text-center">All</span>
          </button>
          {s.categories.map((c) => {
            const active = catId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatId(c.id)}
                title={c.name}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 px-1.5 w-full transition-all cursor-pointer ${
                  active
                    ? 'border-[#FF9F43] bg-[#FF9F43]/10 text-[#FF9F43] shadow-xs'
                    : 'border-border/80 bg-background text-slate-600 dark:text-slate-300 hover:border-primary/40 hover:bg-muted/40'
                }`}
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span className="text-[11px] font-semibold truncate w-full text-center">{c.name}</span>
              </button>
            );
          })}
        </aside>

        {/* 2. Center Product Grid Area (scrollable) */}
        <section className="flex-1 min-w-0 flex flex-col overflow-hidden bg-muted/20">
          {/* Welcome + Search + View All Brands + Featured */}
          <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div>
              <h1 className="text-base font-bold text-foreground leading-tight">
                Welcome, {activeUser.name}
              </h1>
              <p className="text-xs text-muted-foreground">{bizDate(new Date().toISOString())}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      filteredProducts.length === 1 &&
                      filteredProducts[0].status === 'active' &&
                      (allowNegativeStock ||
                        filteredProducts[0].trackInventory === false ||
                        filteredProducts[0].stock > 0)
                    ) {
                      addProductToPosCart(filteredProducts[0]);
                      setQuery('');
                    }
                  }}
                  placeholder="Search Product"
                  className="h-9 w-48 sm:w-56 rounded-lg border border-input bg-card pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatId('all');
                  setFeaturedOnly(false);
                }}
                className="h-9 px-3.5 rounded-lg bg-[#092C4C] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                View All Brands
              </button>
              <button
                type="button"
                onClick={() => setFeaturedOnly((f) => !f)}
                className={`h-9 px-3.5 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                  featuredOnly ? 'bg-[#EA5455]' : 'bg-[#FF9F43] hover:opacity-90'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Featured
              </button>
            </div>
          </div>

          {/* Scrollable Product Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredProducts.map((p) => {
                const out = p.stock <= 0;
                const disabled = p.status !== 'active' || (out && !allowNegativeStock && p.trackInventory !== false);
                const isWs = posMode === 'wholesale';
                const hasPack = isWs && Boolean(p.wholesaleUnit && (p.unitsPerPack || 0) > 1);
                const factor = hasPack ? p.unitsPerPack || 1 : 1;
                const basePrice = isWs ? resolveWholesaleBasePrice(p, factor) : p.price;
                const displayPrice = +(basePrice * factor).toFixed(2);
                const catName = s.categories.find((c) => c.id === p.categoryId)?.name || 'General';
                const inCartItem = activeCart.find((c) => c.productId === p.id);
                const inCartQty = inCartItem?.qty || 0;

                return (
                  <div
                    key={p.id}
                    onClick={() => !disabled && addProductToPosCart(p)}
                    className={`relative rounded-xl border bg-card p-3 transition-all flex flex-col justify-between gap-2.5 ${
                      disabled
                        ? 'opacity-45 cursor-not-allowed border-border'
                        : inCartQty > 0
                          ? 'border-emerald-500 ring-1 ring-emerald-500/30 shadow-sm cursor-pointer'
                          : 'border-border hover:border-primary/40 hover:shadow-sm cursor-pointer'
                    }`}
                  >
                    <div className="relative h-32 w-full rounded-lg bg-[#F7F8FA] dark:bg-muted/40 overflow-hidden flex items-center justify-center p-2">
                      {p.image ? (
                        <img src={p.image} alt={p.name} className="h-full w-full object-contain" />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-muted-foreground">
                          <span className="text-3xl leading-none">{p.emoji || '📦'}</span>
                          <span className="mt-1 text-[10px] font-bold tracking-wider uppercase opacity-70">
                            {initials(p.name)}
                          </span>
                        </div>
                      )}
                      {inCartQty > 0 && (
                        <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[11px] text-muted-foreground truncate">{catName}</div>
                      <div className="text-[13px] font-bold text-foreground truncate">{p.name}</div>
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[13px] font-bold text-foreground tabular">{fm(displayPrice)}</span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={disabled || inCartQty <= 0}
                          onClick={() =>
                            inCartItem && app.updateCartQty(inCartItem.productId, -1, inCartItem.unit)
                          }
                          className="h-6 w-6 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-semibold tabular text-foreground">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => addProductToPosCart(p)}
                          className="h-6 w-6 rounded-full border border-border bg-background hover:bg-muted flex items-center justify-center text-muted-foreground disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Right Order List Panel (fixed height with scrollable body) */}
        <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 border-l border-border bg-card flex flex-col overflow-hidden">
          {/* Fixed Order List Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between shrink-0">
            <h2 className="text-[15px] font-bold text-foreground">Order List</h2>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-[#092C4C] text-white text-[11px] font-bold tabular">
                {invoiceRef}
              </span>
              <button
                type="button"
                onClick={() => app.clearCart()}
                title="Clear order"
                className="text-rose-500 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Order Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
            {/* Customer Information */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-foreground">Customer Information</div>
              <div className="flex items-center gap-2">
                <select
                  value={s.cartCustomerId}
                  onChange={(e) => app.setCartCustomer(e.target.value)}
                  className="h-9 flex-1 min-w-0 rounded-lg border border-input bg-background px-3 text-xs text-foreground"
                >
                  <option value="">Walk-in Customer</option>
                  {scopedState.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setQuickCustOpen(true)}
                  title="Add Customer"
                  className="h-9 w-9 rounded-lg bg-[#28C76F] text-white hover:opacity-90 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => searchInputRef.current?.focus()}
                  title="Scan Barcode"
                  className="h-9 w-9 rounded-lg bg-[#092C4C] text-white hover:opacity-90 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Barcode className="h-4 w-4" />
                </button>
              </div>

              {selectedCustomer && (
                <div className="rounded-lg border border-orange-200/80 bg-orange-50/70 dark:bg-orange-950/25 dark:border-orange-800/50 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground truncate">{selectedCustomer.name}</div>
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10.5px]">
                      <span className="text-muted-foreground">Bonus:</span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500 text-white font-bold tabular">
                        {selectedCustomer.loyaltyPoints || 0}
                      </span>
                      <span className="text-muted-foreground">| Loyalty:</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold tabular">
                        {fm(selectedCustomer.creditLimit || 0)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPromoApplied(true);
                      toast.success('Customer loyalty discount applied');
                    }}
                    className="h-7 px-3 rounded bg-[#FF9F43] text-white text-xs font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            {/* Order Details */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">Order Details</span>
                  <span className="px-2 py-0.5 rounded border border-border bg-muted/40 text-[11px] font-semibold text-muted-foreground tabular">
                    Items: {activeCart.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => app.clearCart()}
                  className="px-2 py-0.5 rounded bg-rose-500 text-white text-[11px] font-semibold hover:bg-rose-600 cursor-pointer"
                >
                  Clear all
                </button>
              </div>

              <div className="border-t border-border pt-2">
                <div className="grid grid-cols-[1fr_88px_72px] text-[11px] font-semibold text-muted-foreground pb-1.5 border-b border-border">
                  <span>Item</span>
                  <span className="text-center">QTY</span>
                  <span className="text-right">Cost</span>
                </div>

                <div className="max-h-[175px] overflow-y-auto divide-y divide-border/60">
                  {activeCart.length === 0 ? (
                    <div className="py-5 text-center text-xs text-muted-foreground">
                      Tap any product to add to order.
                    </div>
                  ) : (
                    activeCart.map((item) => (
                      <div
                        key={`${item.productId}-${item.unit || 'pc'}-${item.saleMode || 'retail'}`}
                        className="py-2 grid grid-cols-[1fr_88px_72px] items-center gap-1.5 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => app.removeFromCart(item.productId, item.unit)}
                            className="text-muted-foreground hover:text-rose-500 shrink-0 cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <span className="font-medium text-foreground truncate">{item.name}</span>
                        </div>

                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => app.updateCartQty(item.productId, -1, item.unit)}
                            className="h-5 w-5 rounded-full border border-border flex items-center justify-center hover:bg-muted cursor-pointer"
                          >
                            <Minus className="h-2.5 w-2.5" />
                          </button>
                          <span className="w-5 text-center font-bold tabular">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => app.updateCartQty(item.productId, 1, item.unit)}
                            className="h-5 w-5 rounded-full border border-border flex items-center justify-center hover:bg-muted cursor-pointer"
                          >
                            <Plus className="h-2.5 w-2.5" />
                          </button>
                        </div>

                        <div className="text-right font-bold tabular text-foreground">
                          {fm(item.qty * item.price)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Promo Discount Banner */}
            <div className="rounded-lg border border-violet-200/80 bg-violet-50/70 dark:bg-violet-950/25 dark:border-violet-800/50 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-7 w-7 rounded-md bg-violet-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  %
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-violet-700 dark:text-violet-300">Discount 5%</div>
                  <div className="text-[10.5px] text-muted-foreground truncate">
                    {promoApplied ? '5% promo applied to subtotal' : 'Click apply for 5% instant discount'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPromoApplied((p) => !p)}
                className="text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                title={promoApplied ? 'Remove 5% discount' : 'Apply 5% discount'}
              >
                {promoApplied ? <X className="h-4 w-4 text-rose-500" /> : <Plus className="h-4 w-4 text-violet-600" />}
              </button>
            </div>

            {/* Payment Summary */}
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2 text-xs">
              <div className="text-xs font-bold text-foreground">Payment Summary</div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingField(editingField === 'shipping' ? null : 'shipping')}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                >
                  Shipping <Pencil className="h-3 w-3" />
                </button>
                {editingField === 'shipping' ? (
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={shippingVal}
                    onChange={(e) => setShippingVal(Math.max(0, Number(e.target.value) || 0))}
                    onBlur={() => setEditingField(null)}
                    autoFocus
                    className="h-6 w-20 rounded border border-input bg-background px-1.5 text-right text-xs tabular"
                  />
                ) : (
                  <span className="font-medium tabular">{fm(shippingVal)}</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingField(editingField === 'tax' ? null : 'tax')}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                >
                  Tax (%) <Pencil className="h-3 w-3" />
                </button>
                {editingField === 'tax' ? (
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={taxRateVal}
                    onChange={(e) => setTaxRateVal(Math.max(0, Number(e.target.value) || 0))}
                    onBlur={() => setEditingField(null)}
                    autoFocus
                    className="h-6 w-20 rounded border border-input bg-background px-1.5 text-right text-xs tabular"
                  />
                ) : (
                  <span className="font-medium tabular">{fm(taxAmount)}</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingField(editingField === 'discount' ? null : 'discount')}
                  className="text-rose-500 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  Discount <Pencil className="h-3 w-3" />
                </button>
                {editingField === 'discount' ? (
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={extraDiscountVal}
                    onChange={(e) => setExtraDiscountVal(Math.max(0, Number(e.target.value) || 0))}
                    onBlur={() => setEditingField(null)}
                    autoFocus
                    className="h-6 w-20 rounded border border-input bg-background px-1.5 text-right text-xs tabular"
                  />
                ) : (
                  <span className="font-medium text-rose-500 tabular">-{fm(totalDiscount)}</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roundOff}
                    onChange={(e) => setRoundOff(e.target.checked)}
                    className="accent-[#FF9F43]"
                  />
                  Roundoff
                </label>
                <span className="font-medium tabular">
                  {roundDiff >= 0 ? `+${roundDiff.toFixed(2)}` : roundDiff.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1.5 border-t border-border">
                <span className="text-muted-foreground font-medium">Sub Total</span>
                <span className="font-semibold tabular text-foreground">{fm(subtotal)}</span>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-border text-sm font-extrabold text-foreground">
                <span>Total Payable</span>
                <span className="tabular">{fm(totalPayable)}</span>
              </div>
            </div>

            {/* Select Payment */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-foreground">Select Payment</div>
              <div className="grid grid-cols-3 gap-2">
                {POS_PAYMENT_METHODS.map((m) => {
                  const IconComp = m.icon;
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id)}
                      className={`h-9 px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#FF9F43] bg-[#FF9F43]/10 text-[#FF9F43]'
                          : 'border-border bg-background text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <IconComp className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Fixed Bottom Checkout Buttons */}
          <div className="p-3.5 border-t border-border bg-card grid grid-cols-2 gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 rounded-lg border border-border bg-background hover:bg-muted/60 text-xs font-bold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Order
            </button>
            <button
              type="button"
              onClick={handleCharge}
              className="h-10 rounded-lg bg-[#092C4C] text-white hover:opacity-90 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Place Order
            </button>
          </div>
        </aside>
      </div>

      {/* Fixed Bottom Footer Bar with Pill Action Buttons */}
      <footer className="shrink-0 border-t border-border bg-card px-4 py-2.5 flex flex-wrap items-center justify-center gap-2.5 print:hidden">
        <button
          type="button"
          onClick={handleHold}
          className="h-9 px-4 rounded-full bg-[#FF9F43] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <Pause className="h-3.5 w-3.5" />
          {heldCart && !s.cart.length ? 'Recall Held' : 'Hold'}
        </button>
        <button
          type="button"
          onClick={() => {
            app.clearCart();
            toast.info('Order voided');
          }}
          className="h-9 px-4 rounded-full bg-[#009EF7] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <XCircle className="h-3.5 w-3.5" />
          Void
        </button>
        <button
          type="button"
          onClick={handleCharge}
          className="h-9 px-4 rounded-full bg-[#00CFE8] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <CreditCard className="h-3.5 w-3.5" />
          Payment
        </button>
        <button
          type="button"
          onClick={() => navigate('/business/sales/all')}
          className="h-9 px-4 rounded-full bg-[#092C4C] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <Eye className="h-3.5 w-3.5" />
          View Orders
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="h-9 px-4 rounded-full bg-[#7367F0] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
        <button
          type="button"
          onClick={() => navigate('/business/sales/cash-register')}
          className="h-9 px-4 rounded-full bg-[#EA5455] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
        >
          <Layers className="h-3.5 w-3.5" />
          Transaction
        </button>
      </footer>

      {/* Quick Register Customer Modal */}
      <ModalDialog
        open={quickCustOpen}
        onClose={() => setQuickCustOpen(false)}
        title="Register Customer"
        subtitle="Quickly add a customer so they can be selected for Cash or Credit sales."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleQuickCustomerSave} className="space-y-3.5">
          <BizInput
            label="Full Name"
            value={custName}
            onChange={(e) => setCustName(e.target.value)}
            placeholder="e.g. Mohamed Hassan"
            required
          />
          <BizInput
            label="Phone Number"
            value={custPhone}
            onChange={(e) => setCustPhone(e.target.value)}
            placeholder="+252 63 000 0000"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <BizInput
              label="Address / City"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              placeholder="Optional"
            />
            <BizInput
              label="Credit Limit ($)"
              type="number"
              min="0"
              value={custCreditLimit}
              onChange={(e) => setCustCreditLimit(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setQuickCustOpen(false)}>
              Cancel
            </BizButton>
            <BizButton type="submit">Save &amp; Select</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
