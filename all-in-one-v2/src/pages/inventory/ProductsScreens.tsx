import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box, Boxes, Download, Edit3, ImagePlus, Layers, Package, Plus, Ruler, Search, SlidersHorizontal, Tag, Trash2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { DetailButton, MetricStrip, SpecListCard } from '@/src/components/DetailKit';
import {
  Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader,
  Pill, ProgressBar, Select, Sheet, StickyFooter, TextArea, TextInput, Toggle,
} from '@/src/components/ui-kit';
import { isProductInChannel, useAppStore } from '@/src/store/AppStore';
import { resolveBranchWarehouse, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { exportCsv, formatShortDate, getStockState } from '@/src/lib/format';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { Brand, ProductVariant, Unit, WholesalePackUnit } from '@/src/types/store';

const UNIT_CATEGORY_PRESETS = ['Count', 'Weight', 'Volume', 'Bulk', 'Length', 'Packaging'];

export function ProductsListScreen() {
  const navigate = useNavigate();
  const { state, money, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [query, setQuery] = useState('');
  const [catId, setCatId] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  const channelProducts = useMemo(
    () => scopedState.products.filter((p) => isProductInChannel(p, workspaceChannel)),
    [scopedState.products, workspaceChannel]
  );

  const totalCostValue = channelProducts.reduce((s, p) => s + p.purchasePrice * p.stock, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channelProducts.filter((p) => {
      if (catId !== 'all' && p.categoryId !== catId) return false;
      const st = getStockState(p);
      if (stockFilter !== 'all' && st !== stockFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${p.wholesaleUnit || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [channelProducts, query, catId, stockFilter]);

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.error('No products to export');
      return;
    }
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
    const whMap = new Map(state.warehouses.map((w) => [w.id, w.name]));
    exportCsv(
      `ganacsipro-products-${workspaceChannel}.csv`,
      filtered.map((p) => ({
        SKU: p.sku,
        Barcode: p.barcode || '',
        Name: p.name,
        Brand: p.brand || '',
        Category: catMap.get(p.categoryId) || 'General',
        Warehouse: whMap.get(p.warehouseId) || 'Main',
        Stock: p.stock,
        Unit: p.unit,
        'Cost Price': money(p.purchasePrice),
        'Retail Price': money(p.price),
        'Wholesale Price': money(p.wholesalePrice || p.price),
        State: getStockState(p).toUpperCase(),
      })),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: `PRODUCTS CATALOG REPORT (${workspaceChannel.toUpperCase()})`,
        generatedBy: state.session.name,
        periodLabel: `${filtered.length} Products`,
      }
    );
    toast.success(`Exported ${filtered.length} products to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-[21px] font-extrabold tracking-tight text-foreground">Products</h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                  workspaceChannel === 'wholesale'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-accent text-accent-foreground'
                }`}
              >
                {workspaceChannel === 'wholesale' ? 'Wholesale' : 'Retail'}
              </span>
            </div>
            <p className="text-[12px] text-muted-foreground tnum">
              {channelProducts.length} products · {money(totalCostValue)} at cost
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-2 rounded-full border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
              aria-label="Export to CSV"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Export to CSV
            </button>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/products/add')}
              className="px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1 shadow-float press"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              placeholder="Search name, SKU, brand or barcode"
            />
          </div>
          <button
            type="button"
            onClick={() => navigate('/mobile/app/categories')}
            aria-label="Categories"
            className="w-10 h-10 rounded-xl border border-border bg-card flex items-center justify-center press"
          >
            <SlidersHorizontal className="w-4 h-4" />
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

        <Chips
          value={stockFilter}
          onChange={setStockFilter}
          items={[
            { id: 'all', label: 'All' },
            { id: 'in', label: 'In stock' },
            { id: 'low', label: 'Low stock' },
            { id: 'out', label: 'Out of stock' },
          ]}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="No products found"
            description="Adjust your search or add a new product to your catalogue."
            actionLabel="Add Product"
            onAction={() => navigate('/mobile/app/products/add')}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((p) => {
              const cat = state.categories.find((c) => c.id === p.categoryId)?.name || 'General';
              const st = getStockState(p);
              const packQty =
                p.wholesaleUnit && (p.unitsPerPack || 0) > 1
                  ? Math.floor(p.stock / (p.unitsPerPack || 1))
                  : 0;
              return (
                <Card
                  key={p.id}
                  onClick={() => navigate(`/mobile/app/products/detail/${p.id}`)}
                  className="p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-muted overflow-hidden flex items-center justify-center text-[22px] shrink-0">
                      {p.image ? (
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        p.emoji
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-foreground truncate">{p.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {p.sku} · {cat}{p.brand ? ` · ${p.brand}` : ''}
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Pill status={st} />
                        <span className="tnum text-[11px] font-semibold text-muted-foreground">
                          {p.stock} {p.unit}
                          {p.wholesaleUnit && (p.unitsPerPack || 0) > 1
                            ? ` (${packQty} ${p.wholesaleUnit})`
                            : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tnum font-heading text-[14px] font-extrabold text-foreground">
                      {workspaceChannel === 'wholesale'
                        ? money((p.wholesalePrice || p.price) * (p.wholesaleUnit ? Math.max(1, Number(p.unitsPerPack) || 1) : 1))
                        : money(p.price)}
                    </div>
                    <div className="tnum text-[10.5px] text-muted-foreground mt-0.5">
                      {workspaceChannel === 'wholesale'
                        ? `${(p.wholesaleUnit || p.unit).toUpperCase()} · Cost ${money(p.purchasePrice)}`
                        : `${p.unit.toUpperCase()} · Cost ${money(p.purchasePrice)}`}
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

export function ProductFormScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, upsertProduct, workspaceChannel } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const editing = state.products.find((p) => p.id === id);

  const activeWarehouses = useMemo(() => {
    const pool = !isAllBranches && scopedState.warehouses.length > 0 ? scopedState.warehouses : state.warehouses;
    const active = pool.filter((w) => w.status !== 'inactive');
    const base = active.length > 0 ? active : pool;
    if (editing?.warehouseId && !base.some((w) => w.id === editing.warehouseId)) {
      const edWh = state.warehouses.find((w) => w.id === editing.warehouseId);
      if (edWh) return [...base, edWh];
    }
    return base;
  }, [isAllBranches, scopedState.warehouses, state.warehouses, editing?.warehouseId]);

  const registeredBrands = useMemo(() => {
    const active = state.brands.filter((b) => b.status === 'active').map((b) => b.name);
    if (editing?.brand && !active.some((b) => b.toLowerCase() === editing.brand.toLowerCase())) {
      return [...active, editing.brand];
    }
    return active;
  }, [state.brands, editing?.brand]);

  const activeUnits = useMemo(() => {
    const list = state.units.filter((u) => u.status !== 'inactive');
    return list.length > 0
      ? list
      : [{ id: 'u-pc', name: 'Piece', short: 'pc', factor: 1, unitCategory: 'Count', status: 'active' as const }];
  }, [state.units]);

  const activePackUnits = useMemo(() => {
    const list = state.wholesalePackUnits.filter((w) => w.status !== 'inactive');
    return list.length > 0
      ? list
      : [{ id: 'wp-ctn', name: 'Carton', short: 'ctn', unitCategory: 'Wholesale Packaging', baseUnitShort: 'pc', factor: 24, status: 'active' as const }];
  }, [state.wholesalePackUnits]);

  const unitCategories = useMemo(
    () => Array.from(new Set(activeUnits.map((u) => u.unitCategory || 'Count'))),
    [activeUnits]
  );

  const [name, setName] = useState(editing?.name || '');
  const [sku, setSku] = useState(editing?.sku || `SKU-${Math.floor(1000 + Math.random() * 8999)}`);
  const [barcode, setBarcode] = useState(editing?.barcode || '');
  const [sellingType, setSellingType] = useState<'both' | 'retail' | 'wholesale'>(editing?.sellingType || workspaceChannel);
  const [categoryId, setCategoryId] = useState(editing?.categoryId || state.categories[0]?.id || '');
  const [brand, setBrand] = useState(editing?.brand || registeredBrands[0] || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [image, setImage] = useState(editing?.image || editing?.images?.[0] || '');
  const [images, setImages] = useState<string[]>(
    editing?.images && editing.images.length > 0 ? editing.images : editing?.image ? [editing.image] : []
  );
  const [purchasePrice, setPurchasePrice] = useState(String(editing?.purchasePrice ?? 5));
  const [price, setPrice] = useState(String(editing?.price ?? 8));
  const [wholesalePrice, setWholesalePrice] = useState(String(editing?.wholesalePrice ?? 7));
  const [minPrice, setMinPrice] = useState(String(editing?.minPrice ?? 6));
  const [taxRate, setTaxRate] = useState(String(editing?.taxRate ?? 0));
  const [unitCategory, setUnitCategory] = useState(
    editing?.unitCategory ||
      activeUnits.find((u) => u.short.toLowerCase() === (editing?.unit || '').toLowerCase())?.unitCategory ||
      unitCategories[0] ||
      'Count'
  );
  const [unit, setUnit] = useState(editing?.unit || activeUnits[0]?.short || 'pc');
  const [wholesaleUnit, setWholesaleUnit] = useState(editing?.wholesaleUnit || activePackUnits[0]?.short || 'ctn');
  const [unitsPerPack, setUnitsPerPack] = useState(String(editing?.unitsPerPack || activePackUnits[0]?.factor || 24));
  const [stock, setStock] = useState(String(editing?.stock ?? 20));
  const [reorderLevel, setReorderLevel] = useState(String(editing?.reorderLevel ?? 10));
  const [supplierId, setSupplierId] = useState(editing?.supplierId || state.suppliers[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(
    () =>
      resolveBranchWarehouse(
        state,
        editing?.storeId || resolveTargetBranchId(state),
        editing?.warehouseId
      )?.id ||
      activeWarehouses[0]?.id ||
      ''
  );
  const [expiry, setExpiry] = useState(editing?.expiry ?? false);
  const [batch, setBatch] = useState(editing?.batch ?? false);
  const [status, setStatus] = useState<'active' | 'inactive'>(editing?.status || 'active');
  const [variants, setVariants] = useState<ProductVariant[]>(editing?.variants || []);

  const unitsInSelectedCategory = useMemo(() => {
    const filtered = activeUnits.filter((u) => (u.unitCategory || 'Count') === unitCategory);
    return filtered.length > 0 ? filtered : activeUnits;
  }, [activeUnits, unitCategory]);

  const handleSave = () => {
    if (!name.trim() || !Number(price)) {
      toast.error('Product name and selling price are required');
      return;
    }
    if (!brand.trim()) {
      toast.error('Select a registered Brand first');
      return;
    }
    const selectedWh = state.warehouses.find((w) => w.id === warehouseId);
    const saved = upsertProduct({
      ...(editing || {}),
      id: editing?.id,
      name: name.trim(),
      sku: sku.trim(),
      barcode: barcode.trim(),
      sellingType,
      categoryId,
      brand: brand.trim(),
      description,
      purchasePrice: Number(purchasePrice) || 0,
      price: Number(price) || 0,
      wholesalePrice: Number(wholesalePrice) || 0,
      minPrice: Number(minPrice) || 0,
      taxRate: Number(taxRate) || 0,
      unitCategory,
      unit,
      wholesaleUnit: sellingType === 'retail' ? editing?.wholesaleUnit : wholesaleUnit,
      unitsPerPack: sellingType === 'retail' ? editing?.unitsPerPack : Math.max(1, Number(unitsPerPack) || 1),
      stock: Number(stock) || 0,
      reserved: editing?.reserved || 0,
      reorderLevel: Number(reorderLevel) || 5,
      supplierId,
      warehouseId,
      storeId: resolveTargetBranchId(state, selectedWh?.branchId || editing?.storeId),
      status,
      emoji: editing?.emoji || '📦',
      image: images[0] || image || undefined,
      images: images.length > 0 ? images : image ? [image] : [],
      expiry,
      batch,
      variants,
    });
    toast.success(editing ? 'Product updated' : 'Product added');
    navigate(`/mobile/app/products/detail/${saved.id}`);
  };

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title={editing ? 'Edit Product' : 'Add Product'} backTo={-1} />

        <Card className="space-y-3">
          <h3 className="font-heading text-[14px] font-bold text-foreground">Basic details</h3>
          <Field label="Product Photo">
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-3">
                <div className="w-16 h-16 rounded-xl bg-background border border-border overflow-hidden flex items-center justify-center shrink-0">
                  {images[0] || image ? (
                    <img src={images[0] || image} alt={name || 'Product'} className="w-full h-full object-cover" />
                  ) : (
                    <ImagePlus className="w-6 h-6 text-muted-foreground" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold cursor-pointer press">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {images.length > 0 ? 'Add / Change Photo' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        if (!files.length) return;
                        const loaded: string[] = [];
                        for (const f of files) {
                          if (!f.type.startsWith('image/')) continue;
                          try {
                            loaded.push(await readImageAsDataUrl(f));
                          } catch {
                            // skip invalid file
                          }
                        }
                        if (loaded.length > 0) {
                          setImages((prev) => {
                            const next = [...prev, ...loaded];
                            setImage(next[0] || '');
                            return next;
                          });
                          toast.success(`Added ${loaded.length} photo(s)`);
                        } else {
                          toast.error('No valid images selected');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {(images.length > 0 || image) && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages([]);
                        setImage('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border bg-card text-[12px] font-semibold text-destructive press"
                    >
                      <X className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {images.map((imgUrl, idx) => (
                    <div key={idx} className="relative w-12 h-12 rounded-xl border border-border overflow-hidden shrink-0">
                      <img src={imgUrl} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => {
                            const next = prev.filter((_, i) => i !== idx);
                            setImage(next[0] || '');
                            return next;
                          })
                        }
                        aria-label="Remove photo"
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Field>
          <Field label="Product name" required>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Basmati Rice 25kg" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="SKU">
              <TextInput value={sku} onChange={(e) => setSku(e.target.value)} />
            </Field>
            <Field label="Barcode">
              <TextInput value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="629104..." />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Selling Type">
              <Select value={sellingType} onChange={(e) => setSellingType(e.target.value as 'both' | 'retail' | 'wholesale')}>
                <option value="both">Both Wholesale &amp; Retail</option>
                <option value="retail">Retail Only</option>
                <option value="wholesale">Wholesale Only</option>
              </Select>
            </Field>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-foreground">Brand *</span>
              <button
                type="button"
                onClick={() => navigate('/mobile/app/products/brands')}
                className="text-[11px] font-bold text-primary"
              >
                Manage Brands
              </button>
            </div>
            <Select value={brand} onChange={(e) => setBrand(e.target.value)}>
              <option value="">Select Brand</option>
              {registeredBrands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Select>
          </div>

          <Field label="Description">
            <TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Units &amp; Wholesale Pack</h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/mobile/app/products/units')}
                className="text-[11px] font-bold text-primary"
              >
                Units
              </button>
              <button
                type="button"
                onClick={() => navigate('/mobile/app/products/pack-units')}
                className="text-[11px] font-bold text-primary"
              >
                Pack Units
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category Unit *">
              <Select
                value={unitCategory}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setUnitCategory(nextCat);
                  const first = activeUnits.find((u) => (u.unitCategory || 'Count') === nextCat);
                  if (first) setUnit(first.short);
                }}
              >
                {unitCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </Select>
            </Field>
            <Field label="Base Unit *">
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {unitsInSelectedCategory.map((u) => (
                  <option key={u.id} value={u.short}>{u.name} ({u.short})</option>
                ))}
              </Select>
            </Field>
          </div>

          {sellingType !== 'retail' && (
            <div className="rounded-xl bg-muted/40 border border-border p-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Wholesale Pack Unit">
                  <Select
                    value={wholesaleUnit}
                    onChange={(e) => {
                      const short = e.target.value;
                      setWholesaleUnit(short);
                      const matched = activePackUnits.find((w) => w.short === short);
                      if (matched) setUnitsPerPack(String(matched.factor));
                    }}
                  >
                    {activePackUnits.map((w) => (
                      <option key={w.id} value={w.short}>
                        {w.name} ({w.short.toUpperCase()}) · {w.factor}×
                      </option>
                    ))}
                    {wholesaleUnit && !activePackUnits.some((w) => w.short.toLowerCase() === wholesaleUnit.toLowerCase()) && (
                      <option value={wholesaleUnit}>{wholesaleUnit.toUpperCase()}</option>
                    )}
                  </Select>
                </Field>
                <Field label={`Units Per ${wholesaleUnit.toUpperCase()}`}>
                  <TextInput type="number" min={1} value={unitsPerPack} onChange={(e) => setUnitsPerPack(e.target.value)} />
                </Field>
              </div>
              <div className="text-[11px] font-semibold text-muted-foreground tnum">
                1 <strong className="uppercase text-foreground">{wholesaleUnit}</strong> ={' '}
                <strong className="text-primary">{Math.max(1, Number(unitsPerPack) || 1)}</strong> {unit}
              </div>
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="font-heading text-[14px] font-bold text-foreground">Pricing</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Purchase price">
              <TextInput type="number" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
            </Field>
            <Field label="Retail price" required>
              <TextInput type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Field label="Wholesale price">
              <TextInput type="number" step="0.01" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} />
            </Field>
            <Field label="Min price">
              <TextInput type="number" step="0.01" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            </Field>
            <Field label="Tax rate %">
              <TextInput type="number" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            </Field>
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Stock &amp; logistics</h3>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/inventory/warehouses')}
              className="text-[11px] font-bold text-primary"
            >
              Warehouses
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Opening stock">
              <TextInput type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
            </Field>
            <Field label="Reorder level">
              <TextInput type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} />
            </Field>
            <Field label="Supplier">
              <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                {state.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.company}</option>
                ))}
              </Select>
            </Field>
            <Field label="Warehouse *">
              <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                {activeWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Toggle title="Track expiry dates" checked={expiry} onCheckedChange={setExpiry} />
          <Toggle title="Track batch numbers" checked={batch} onCheckedChange={setBatch} />
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Variants</h3>
            <button
              type="button"
              onClick={() =>
                setVariants([...variants, { id: `v-${Date.now()}`, name: 'Standard Pack', price: Number(price) || 0 }])
              }
              className="text-[12px] font-bold text-primary"
            >
              + Add variant
            </button>
          </div>
          {variants.map((v, i) => (
            <div key={v.id} className="grid grid-cols-[1.5fr_1fr_auto] gap-2 items-center">
              <TextInput
                value={v.name}
                onChange={(e) =>
                  setVariants(variants.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x)))
                }
                placeholder="Size / colour"
              />
              <TextInput
                type="number"
                value={v.price}
                onChange={(e) =>
                  setVariants(variants.map((x, idx) => (idx === i ? { ...x, price: Number(e.target.value) } : x)))
                }
              />
              <button
                type="button"
                onClick={() => setVariants(variants.filter((_, idx) => idx !== i))}
                className="text-destructive p-1.5"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Card>
      </div>

      <StickyFooter>
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
        >
          Save Product
        </button>
      </StickyFooter>
    </AppShell>
  );
}

export function ProductDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, money, deleteProduct } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [confirmDel, setConfirmDel] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);

  const product = state.products.find((p) => p.id === id);
  if (!product) {
    return (
      <AppShell>
        <div className="p-4">
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="Product not found"
            description="Select or add a product from your catalog."
            actionLabel="Back to Products"
            onAction={() => navigate('/mobile/app/products')}
          />
        </div>
      </AppShell>
    );
  }

  const st = getStockState(product);
  const margin = product.price > 0 ? ((product.price - product.purchasePrice) / product.price) * 100 : 0;
  const cat = state.categories.find((c) => c.id === product.categoryId)?.name || 'General';
  const sup = state.suppliers.find((s) => s.id === product.supplierId)?.company || 'Supplier';
  const wh = state.warehouses.find((w) => w.id === product.warehouseId)?.name || 'Main Warehouse';
  const movements = scopedState.stockMovements.filter((m) => m.productId === product.id);
  const packFactor = Math.max(1, Number(product.unitsPerPack) || 1);
  const availablePacks = product.wholesaleUnit ? Math.floor(product.stock / packFactor) : 0;
  const gallery = product.images && product.images.length > 0 ? product.images : product.image ? [product.image] : [];
  const activePhoto = gallery[photoIdx] || gallery[0];

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title={product.name}
          subtitle={`${product.sku} · ${cat}${product.brand ? ` · ${product.brand}` : ''}`}
          backTo="/mobile/app/products"
          right={<Pill status={st} />}
        />

        <Card className="space-y-3">
          <div className="flex items-center gap-3.5">
            <div className="w-18 h-18 rounded-2xl bg-muted border border-border/70 overflow-hidden flex items-center justify-center text-[36px] shrink-0">
              {activePhoto ? (
                <img src={activePhoto} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                product.emoji
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                RETAIL / WHOLESALE
              </div>
              <div className="tnum font-heading text-[22px] font-extrabold text-primary leading-tight mt-0.5">
                {money(product.price)}
                <span className="text-[13px] font-bold text-foreground ml-1.5">
                  / W: {money(product.wholesalePrice || product.price)}
                </span>
              </div>
              <div className="text-[11.5px] text-muted-foreground tnum mt-1">
                Cost {money(product.purchasePrice)} · {margin.toFixed(0)}% margin · Unit: {product.unit}
              </div>
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center gap-2 pt-2 border-t border-border/70 overflow-x-auto no-scrollbar">
              {gallery.map((g, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPhotoIdx(idx)}
                  className={`w-12 h-12 rounded-xl border overflow-hidden shrink-0 ${
                    photoIdx === idx ? 'border-primary ring-2 ring-primary/25' : 'border-border opacity-70'
                  }`}
                >
                  <img src={g} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </Card>

        <MetricStrip
          items={[
            { label: 'Available', value: `${product.stock} ${product.unit}`, tone: st === 'out' ? 'danger' : st === 'low' ? 'warning' : 'success' },
            { label: 'Reorder Min', value: `${product.reorderLevel} ${product.unit}` },
            { label: 'Margin', value: `${margin.toFixed(0)}%`, tone: 'primary' },
            { label: 'Min Price', value: money(product.minPrice) },
          ]}
        />

        {product.wholesaleUnit && (
          <Card className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Wholesale Pack Rule</div>
              <div className="font-heading text-[14px] font-extrabold text-foreground uppercase mt-0.5">
                1 {product.wholesaleUnit} = {packFactor} {product.unit}
              </div>
              <div className="text-[11.5px] text-muted-foreground tnum mt-0.5">
                {availablePacks} {product.wholesaleUnit} ready in stock
              </div>
            </div>
            <div className="text-right tnum shrink-0">
              <div className="font-heading text-[16px] font-extrabold text-primary">
                {money((product.wholesalePrice || product.price) * packFactor)}
              </div>
              <div className="text-[10.5px] text-muted-foreground uppercase">per {product.wholesaleUnit}</div>
            </div>
          </Card>
        )}

        <Card className="space-y-2.5">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="font-bold text-foreground">Inventory Health</span>
            <span className="tnum font-extrabold text-foreground">
              {product.stock} / {Math.max(product.reorderLevel * 3, product.stock, 1)} {product.unit}
            </span>
          </div>
          <ProgressBar
            value={product.stock}
            max={Math.max(product.reorderLevel * 3, product.stock, 1)}
            tone={st === 'out' ? 'danger' : st === 'low' ? 'warning' : 'success'}
          />
        </Card>

        <SpecListCard
          title="Product Specifications"
          rows={[
            { label: 'SKU Code', value: product.sku, mono: true },
            { label: 'Barcode', value: product.barcode || '—', mono: Boolean(product.barcode) },
            { label: 'Category', value: cat },
            { label: 'Brand', value: product.brand || '—' },
            { label: 'Warehouse', value: wh },
            { label: 'Supplier', value: sup },
            ...(product.warranty ? [{ label: 'Warranty', value: product.warranty }] : []),
            ...(product.expiryDate ? [{ label: 'Expiry Date', value: formatShortDate(product.expiryDate) }] : []),
          ]}
          note={product.description}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            icon={<Edit3 className="w-4 h-4" />}
            label="Edit Product"
            onClick={() => navigate(`/mobile/app/products/edit/${product.id}`)}
          />
          <DetailButton
            variant="primary"
            icon={<Layers className="w-4 h-4" />}
            label="Adjust Stock"
            onClick={() => navigate('/mobile/app/inventory/adjustments')}
          />
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Movement History</h3>
            <span className="text-[11px] font-semibold text-muted-foreground">{movements.length} logs</span>
          </div>
          {movements.length === 0 ? (
            <p className="p-4 text-[12px] text-muted-foreground">No recent stock movements for this product.</p>
          ) : (
            <div className="divide-y divide-border/70 px-4">
              {movements.map((m) => (
                <div key={m.id} className="min-h-[48px] py-2.5 flex items-center justify-between text-[12.5px]">
                  <div>
                    <div className="font-bold text-foreground capitalize">
                      {m.type} · <span className="font-mono">{m.reference}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatShortDate(m.date)} · {m.warehouse}
                    </div>
                  </div>
                  <span className={`tnum font-extrabold ${m.qty >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {m.qty >= 0 ? `+${m.qty}` : m.qty}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <DetailButton
          variant="danger"
          fullWidth
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Product"
          onClick={() => setConfirmDel(true)}
        />
      </div>

      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title="Delete product?"
        description={`Remove ${product.name} from your product catalogue?`}
        confirmLabel="Delete"
        onConfirm={() => {
          deleteProduct(product.id);
          toast.success('Product deleted');
          navigate('/mobile/app/products');
        }}
      />
    </AppShell>
  );
}

export function VariantsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Product Variants"
          subtitle="Pack sizes and price tiers"
          backTo={-1}
          right={
            <button type="button" onClick={() => setOpen(true)} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Add
            </button>
          }
        />
        <div className="space-y-2.5">
          {scopedState.products.length === 0 ? (
            <EmptyState icon={<Box className="w-5 h-5" />} title="No products yet" description="Add products first to configure variants and pricing tiers." />
          ) : scopedState.products.slice(0, 6).map((p) => (
            <Card key={p.id} className="p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-[22px]">{p.emoji}</span>
                <div>
                  <div className="text-[13px] font-bold text-foreground">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    Retail {money(p.price)} · Wholesale {money(p.wholesalePrice)}
                  </div>
                </div>
              </div>
              <Pill status="active" label={`${Math.max(1, p.variants.length)} tier`} />
            </Card>
          ))}
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Add Variant">
        <p className="text-[12.5px] text-muted-foreground">Open any product → Edit product to manage custom pack sizes and prices.</p>
      </Sheet>
    </AppShell>
  );
}

export function CategoriesScreen() {
  const { state, upsertCategory, deleteCategory } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [image, setImage] = useState('');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Categories"
          subtitle={`${state.categories.length} product groups`}
          backTo={-1}
          right={
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold press"
            >
              + Add
            </button>
          }
        />

        {state.categories.length === 0 ? (
          <EmptyState icon={<Tag className="w-5 h-5" />} title="No categories yet" description="Group your products by adding categories." actionLabel="+ Add Category" onAction={() => setOpen(true)} />
        ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {state.categories.map((c) => {
            const count = scopedState.products.filter((p) => p.categoryId === c.id).length;
            return (
              <Card key={c.id} className="p-3.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {c.image ? (
                    <img src={c.image} alt={c.name} className="w-11 h-11 rounded-xl object-cover border border-border" />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-muted border border-border flex items-center justify-center text-[15px] font-extrabold text-muted-foreground">
                      {c.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="text-[13px] font-bold text-foreground mt-2 truncate">{c.name}</div>
                  <div className="text-[11px] text-muted-foreground">{count} products</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    deleteCategory(c.id);
                    toast.success('Category removed');
                  }}
                  className="text-muted-foreground hover:text-destructive p-1 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </Card>
            );
          })}
        </div>
        )}
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="New Category"
        footer={
          <button
            type="button"
            onClick={() => {
              if (!name.trim()) return;
              upsertCategory({ name: name.trim(), emoji: '📦', image: image || undefined, parentId: null });
              setName('');
              setImage('');
              setOpen(false);
              toast.success('Category saved');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save Category
          </button>
        }
      >
        <Field label="Category name" required>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cosmetics" />
        </Field>
        <Field label="Category Image">
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-3">
            <div className="w-14 h-14 rounded-xl bg-background border border-border overflow-hidden flex items-center justify-center shrink-0">
              {image ? (
                <img src={image} alt="Category" className="w-full h-full object-cover" />
              ) : (
                <ImagePlus className="w-5 h-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold cursor-pointer press">
                <ImagePlus className="w-3.5 h-3.5" />
                {image ? 'Change Image' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!file.type.startsWith('image/')) {
                      toast.error('Please select an image file');
                      return;
                    }
                    try {
                      setImage(await readImageAsDataUrl(file));
                    } catch {
                      toast.error('Unable to load image');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {image && (
                <button
                  type="button"
                  onClick={() => setImage('')}
                  className="px-2.5 py-2 rounded-xl border border-border bg-card text-[12px] font-semibold text-destructive press"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </Field>
      </Sheet>
    </AppShell>
  );
}

export function UnitsScreen() {
  const { state, upsertUnit, deleteUnit } = useAppStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [unitCategory, setUnitCategory] = useState('Count');
  const [customCategory, setCustomCategory] = useState('');
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [factor, setFactor] = useState('1');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const categoryOptions = useMemo(() => {
    const existing = state.units.map((u) => u.unitCategory).filter(Boolean);
    return Array.from(new Set([...UNIT_CATEGORY_PRESETS, ...existing]));
  }, [state.units]);

  const openCreate = () => {
    setEditing(null);
    setUnitCategory('Count');
    setCustomCategory('');
    setName('');
    setShort('');
    setFactor('1');
    setStatus('active');
    setOpen(true);
  };

  const openEdit = (u: Unit) => {
    setEditing(u);
    const cat = u.unitCategory || 'Count';
    if (categoryOptions.includes(cat)) {
      setUnitCategory(cat);
      setCustomCategory('');
    } else {
      setUnitCategory('__custom__');
      setCustomCategory(cat);
    }
    setName(u.name);
    setShort(u.short);
    setFactor(String(u.factor || 1));
    setStatus(u.status || 'active');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Category & Base Units"
          subtitle={`${state.units.length} registered units`}
          backTo={-1}
          right={
            <button type="button" onClick={openCreate} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Add
            </button>
          }
        />
        <div className="space-y-2.5">
          {state.units.length === 0 ? (
            <EmptyState icon={<Ruler className="w-5 h-5" />} title="No units configured" description="Register Category Units paired with Base Units." actionLabel="+ Add Unit" onAction={openCreate} />
          ) : state.units.map((u) => (
            <Card key={u.id} onClick={() => openEdit(u)} className="p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <IconBubble icon={<Ruler className="w-4 h-4" />} tone="primary" />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-foreground truncate">{u.name} ({u.short})</div>
                  <div className="text-[11px] text-muted-foreground">Category: {u.unitCategory || 'Count'} · ×{u.factor}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Pill status={u.status || 'active'} />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteUnit(u.id);
                    toast.success(`${u.name} removed`);
                  }}
                  className="text-muted-foreground hover:text-destructive p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Category & Base Unit'}
        footer={
          <button
            type="button"
            onClick={() => {
              const resolvedCat = (unitCategory === '__custom__' ? customCategory : unitCategory).trim() || 'Count';
              if (!name.trim() || !short.trim()) {
                toast.error('Unit name and short code are required');
                return;
              }
              upsertUnit({
                id: editing?.id,
                unitCategory: resolvedCat,
                name: name.trim(),
                short: short.trim().toLowerCase(),
                factor: Math.max(1, Number(factor) || 1),
                status,
              });
              setOpen(false);
              toast.success(editing ? 'Unit updated' : 'Unit saved');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save Unit
          </button>
        }
      >
        <Field label="Category Unit" required>
          <Select value={unitCategory} onChange={(e) => setUnitCategory(e.target.value)}>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
            <option value="__custom__">+ Custom Category Unit...</option>
          </Select>
        </Field>
        {unitCategory === '__custom__' && (
          <Field label="Custom Category Unit" required>
            <TextInput value={customCategory} onChange={(e) => setCustomCategory(e.target.value)} placeholder="e.g. Dry Goods" />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Base Unit Name" required>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Piece" />
          </Field>
          <Field label="Short Code" required>
            <TextInput value={short} onChange={(e) => setShort(e.target.value)} placeholder="pc" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Base Factor">
            <TextInput type="number" min="1" value={factor} onChange={(e) => setFactor(e.target.value)} />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
      </Sheet>
    </AppShell>
  );
}

export function BrandsScreen() {
  const { state, upsertBrand, deleteBrand } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('Somaliland');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCountry(state.business.country || 'Somaliland');
    setStatus('active');
    setOpen(true);
  };

  const openEdit = (b: Brand) => {
    setEditing(b);
    setName(b.name);
    setCountry(b.country);
    setStatus(b.status);
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Brands"
          subtitle={`${state.brands.length} registered brands`}
          backTo={-1}
          right={
            <button type="button" onClick={openCreate} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Add
            </button>
          }
        />
        <div className="space-y-2.5">
          {state.brands.length === 0 ? (
            <EmptyState icon={<Tag className="w-5 h-5" />} title="No brands registered" description="Register brands for product selection." actionLabel="+ Add Brand" onAction={openCreate} />
          ) : state.brands.map((b) => {
            const count = scopedState.products.filter((p) => (p.brand || '').toLowerCase() === b.name.toLowerCase()).length;
            return (
              <Card key={b.id} onClick={() => openEdit(b)} className="p-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <IconBubble icon={<Tag className="w-4 h-4" />} tone="primary" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-foreground truncate">{b.name}</div>
                    <div className="text-[11px] text-muted-foreground">{b.country} · {count} products</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Pill status={b.status} />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteBrand(b.id);
                      toast.success(`${b.name} removed`);
                    }}
                    className="text-muted-foreground hover:text-destructive p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Brand'}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!name.trim()) {
                toast.error('Brand name is required');
                return;
              }
              upsertBrand({ id: editing?.id, name: name.trim(), country: country.trim() || 'Somaliland', status });
              setOpen(false);
              toast.success(editing ? 'Brand updated' : 'Brand registered');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save Brand
          </button>
        }
      >
        <Field label="Brand Name" required>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Royal Pearl" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Country">
            <TextInput value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Somaliland" />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
      </Sheet>
    </AppShell>
  );
}

export function WholesalePackUnitsScreen() {
  const { state, upsertWholesalePackUnit, deleteWholesalePackUnit } = useAppStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<WholesalePackUnit | null>(null);
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [unitCategory, setUnitCategory] = useState('Wholesale Packaging');
  const [baseUnitShort, setBaseUnitShort] = useState(state.units[0]?.short || 'pc');
  const [factor, setFactor] = useState('24');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setShort('');
    setUnitCategory('Wholesale Packaging');
    setBaseUnitShort(state.units[0]?.short || 'pc');
    setFactor('24');
    setStatus('active');
    setOpen(true);
  };

  const openEdit = (w: WholesalePackUnit) => {
    setEditing(w);
    setName(w.name);
    setShort(w.short);
    setUnitCategory(w.unitCategory || 'Wholesale Packaging');
    setBaseUnitShort(w.baseUnitShort || state.units[0]?.short || 'pc');
    setFactor(String(w.factor || 1));
    setStatus(w.status);
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Wholesale Pack Units"
          subtitle={`${state.wholesalePackUnits.length} pack containers`}
          backTo={-1}
          right={
            <button type="button" onClick={openCreate} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Add
            </button>
          }
        />
        <div className="space-y-2.5">
          {state.wholesalePackUnits.length === 0 ? (
            <EmptyState icon={<Boxes className="w-5 h-5" />} title="No pack units" description="Create wholesale pack units like Carton, Box, or Dozen." actionLabel="+ Add Pack Unit" onAction={openCreate} />
          ) : state.wholesalePackUnits.map((w) => (
            <Card key={w.id} onClick={() => openEdit(w)} className="p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <IconBubble icon={<Boxes className="w-4 h-4" />} tone="primary" />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-foreground truncate">
                    {w.name} ({w.short.toUpperCase()})
                  </div>
                  <div className="text-[11px] text-muted-foreground tnum">
                    1 {w.short.toUpperCase()} = {w.factor} {w.baseUnitShort}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Pill status={w.status} />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteWholesalePackUnit(w.id);
                    toast.success(`${w.name} removed`);
                  }}
                  className="text-muted-foreground hover:text-destructive p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={editing ? `Edit ${editing.name}` : 'Add Wholesale Pack Unit'}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!name.trim() || !short.trim()) {
                toast.error('Pack unit name and short code are required');
                return;
              }
              upsertWholesalePackUnit({
                id: editing?.id,
                name: name.trim(),
                short: short.trim().toLowerCase(),
                unitCategory,
                baseUnitShort,
                factor: Math.max(1, Math.floor(Number(factor) || 1)),
                status,
              });
              setOpen(false);
              toast.success(editing ? 'Pack unit updated' : 'Pack unit added');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save Pack Unit
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pack Unit Name" required>
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Carton" />
          </Field>
          <Field label="Short Code" required>
            <TextInput value={short} onChange={(e) => setShort(e.target.value)} placeholder="ctn" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Select value={unitCategory} onChange={(e) => setUnitCategory(e.target.value)}>
              <option value="Wholesale Packaging">Wholesale Packaging</option>
              <option value="Packaging">Packaging</option>
              <option value="Bulk">Bulk</option>
            </Select>
          </Field>
          <Field label="Base Unit">
            <Select value={baseUnitShort} onChange={(e) => setBaseUnitShort(e.target.value)}>
              {state.units.map((u) => (
                <option key={u.id} value={u.short}>{u.name} ({u.short})</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Default Factor" required>
            <TextInput type="number" min="1" value={factor} onChange={(e) => setFactor(e.target.value)} />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
      </Sheet>
    </AppShell>
  );
}
