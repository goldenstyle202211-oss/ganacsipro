import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowLeft, ArrowLeftRight, Barcode, Bold, Box, Boxes,
  Building2, Calendar, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Eraser,
  Eye, FileSpreadsheet, FileText, Hash, ImagePlus, Info, Italic, Layers, LifeBuoy,
  Link2, List, ListOrdered, Package, PackageCheck, Pencil, Percent, Plus, PlusCircle,
  Printer, RefreshCw, Scale, Search, ShieldCheck, ShoppingCart, Star, Tag, Trash2, Truck,
  Underline, Upload, Wallet, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveBranchWarehouse, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { isProductInChannel, isSaleInChannel } from '@/src/store/AppStore';
import {
  computeCostPerBaseUnit,
  computeRetailMargin,
  computeTaxBreakdown,
  convertToBaseUnits,
  findWholesaleTierValidationError,
} from '@/src/lib/productPricing';
import { SEED_WHOLESALE_PACK_UNITS } from '@/src/data/seedCatalog';
import {
  SearchableUnitConversionField,
  type SelectableUnitItem,
} from '@/src/Business/components/ui/SearchableUnitConversionField';
import { bizDate, exportExcel, exportInventoryReportPdf, exportTablePdf, initials } from '@/src/Business/lib/format';
import { getStockState } from '@/src/lib/format';
import { BizButton, BizInput, BizSelect, EmptyState, KPICard, ModalDialog, PageHeader, StatusBadge } from '@/src/Business/components/ui/Primitives';
import {
  DetailSection, ProgressMeter, SpecList,
} from '@/src/Business/components/ui/DetailLayout';
import {
  Product, ProductUnitConversion, ProductVariant, Unit, WholesalePriceTier,
} from '@/src/types/store';

function inferUnitCategory(u: Pick<Unit, 'short' | 'unitCategory'>): string {
  if (u.unitCategory) return u.unitCategory;
  const s = (u.short || '').toLowerCase();
  if (s === 'ctn' || s === 'box' || s === 'case' || s === 'pallet') return 'Wholesale Packaging';
  if (s === 'pack' || s === 'dz' || s === 'pkt') return 'Packaging';
  if (s === 'kg' || s === 'g' || s === 'ton' || s === 'lb') return 'Weight';
  if (s === 'ltr' || s === 'ml' || s === 'gal') return 'Volume';
  if (s === 'bag' || s === 'sack') return 'Bulk';
  return 'Count';
}

function slugifyName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxDim = 600;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

function sellingTypeLabel(t?: Product['sellingType']): string {
  if (t === 'wholesale') return 'Wholesale';
  if (t === 'retail') return 'Retail';
  return 'Wholesale & Retail';
}

export function ProductListPage() {
  const navigate = useNavigate();
  const { app, fm, activeOrg, activeUser, logAudit, brands } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);

  const channel = app.workspaceChannel;
  const channelProducts = useMemo(
    () => s.products.filter((p) => isProductInChannel(p, channel)),
    [s.products, channel]
  );

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [collapsedTop, setCollapsedTop] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const importFileRef = useRef<HTMLInputElement | null>(null);

  // Compute outgoing / sold units per product from non-cancelled sales in active channel
  const soldByProduct = useMemo(() => {
    const map = new Map<string, number>();
    s.sales.forEach((sale) => {
      if (!isSaleInChannel(sale, channel)) return;
      if (sale.status === 'cancelled' || sale.orderStatus === 'cancelled' || sale.orderStatus === 'draft') return;
      sale.items.forEach((it) => {
        const base = it.baseQty ?? it.qty * (it.unitFactor || 1);
        map.set(it.productId, +((map.get(it.productId) || 0) + base).toFixed(2));
      });
    });
    return map;
  }, [s.sales, channel]);

  const categoryMap = useMemo(
    () => new Map(s.categories.map((c) => [c.id, c.name])),
    [s.categories]
  );

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    brands.forEach((b) => b.name && set.add(b.name));
    channelProducts.forEach((p) => p.brand && set.add(p.brand));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [brands, channelProducts]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channelProducts.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (brandFilter !== 'all' && p.brand !== brandFilter) return false;
      if (q) {
        const catName = categoryMap.get(p.categoryId) || '';
        const hay = `${p.name} ${p.sku} ${p.barcode} ${p.brand} ${catName} ${p.createdBy || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [channelProducts, query, categoryFilter, brandFilter, categoryMap]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedProducts = filteredProducts.slice(startIdx, startIdx + pageSize);

  const pageIds = pagedProducts.map((p) => p.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const targetExportProducts = useMemo(() => {
    if (selectedIds.length > 0) {
      const set = new Set(selectedIds);
      return filteredProducts.filter((p) => set.has(p.id));
    }
    return filteredProducts;
  }, [filteredProducts, selectedIds]);

  const totals = useMemo(() => {
    const totalAvailable = channelProducts.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
    const totalSold = channelProducts.reduce((sum, p) => sum + (soldByProduct.get(p.id) || 0), 0);
    const lowOrOut = channelProducts.filter((p) => p.stock <= p.reorderLevel).length;
    return { totalAvailable, totalSold, lowOrOut };
  }, [channelProducts, soldByProduct]);

  const toggleSelectAllPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportExcel = () => {
    if (targetExportProducts.length === 0) {
      toast.error('No products available to export');
      return;
    }
    const rows = targetExportProducts.map((p) => {
      const sold = soldByProduct.get(p.id) || 0;
      return {
        SKU: p.sku,
        'Product Name': p.name,
        'Selling Type': sellingTypeLabel(p.sellingType),
        Category: categoryMap.get(p.categoryId) || 'General',
        Brand: p.brand || '—',
        'Retail Price': fm(p.price),
        'Wholesale Price': fm(p.wholesalePrice || p.price),
        'Base Unit': p.unit,
        'Wholesale Pack': p.wholesaleUnit && p.unitsPerPack ? `1 ${p.wholesaleUnit} = ${p.unitsPerPack} ${p.unit}` : '—',
        'Available Stock': `${p.stock} ${p.unit}`,
        'Sold Outgoing': `${sold} ${p.unit}`,
        'Created By': p.createdBy || activeUser.name || 'Owner',
      };
    });
    const totalCost = targetExportProducts.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
    const totalRetail = targetExportProducts.reduce((a, p) => a + p.stock * p.price, 0);
    const totalUnits = targetExportProducts.reduce((a, p) => a + p.stock, 0);
    exportExcel('products-catalog.csv', rows, {
      businessName: activeOrg.name,
      businessCity: activeOrg.city || s.business.city,
      businessPhone: s.business.phone,
      reportTitle: 'INVENTORY & PRODUCTS CATALOG REPORT',
      generatedBy: activeUser.name,
      periodLabel:
        selectedIds.length > 0
          ? `${selectedIds.length} Selected Products`
          : `${targetExportProducts.length} Active SKUs`,
      summaryLines: [
        { label: 'Total SKUs', value: String(targetExportProducts.length), hint: `${totalUnits.toLocaleString()} units` },
        { label: 'Cost Valuation', value: fm(totalCost), hint: 'landed cost' },
        { label: 'Retail Valuation', value: fm(totalRetail), hint: `potential margin ${fm(totalRetail - totalCost)}` },
      ],
    });
    toast.success(`Exported ${rows.length} products to CSV`);
  };

  const handleExportPdf = async () => {
    if (targetExportProducts.length === 0) {
      toast.error('No products available to export');
      return;
    }
    await exportInventoryReportPdf({
      businessName: activeOrg.name,
      businessCity: activeOrg.city,
      businessPhone: s.business.phone,
      generatedBy: activeUser.name,
      products: targetExportProducts,
      categories: s.categories,
      warehouses: s.warehouses,
      formatMoney: fm,
      filterSummary:
        selectedIds.length > 0
          ? `${selectedIds.length} Selected Products`
          : `${targetExportProducts.length} Products`,
      filename: 'products-list.pdf',
    });
    toast.success('Products PDF downloaded');
  };

  const handlePrint = () => {
    if (targetExportProducts.length === 0) {
      toast.error('No products to print');
      return;
    }
    window.print();
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    selectedIds.forEach((id) => app.deleteProduct(id));
    logAudit('Bulk Delete Products', 'Products', `Deleted ${selectedIds.length} products`);
    toast.success(`Deleted ${selectedIds.length} selected products`);
    setSelectedIds([]);
    setBulkDeleteOpen(false);
  };

  const handleDownloadSampleCsv = () => {
    exportExcel('sample-products-import.csv', [
      {
        name: 'Basmati Rice 10kg',
        sku: 'PT101',
        barcode: '6291000010101',
        category: s.categories[0]?.name || 'Groceries',
        brand: 'Royal Harvest',
        unit: 'pc',
        wholesaleUnit: 'ctn',
        unitsPerPack: 10,
        sellingType: 'both',
        purchasePrice: 12.5,
        retailPrice: 16.0,
        wholesalePrice: 14.5,
        stock: 120,
        reorderLevel: 15,
      },
    ]);
    toast.success('Sample CSV template downloaded');
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      toast.error('Paste or upload a CSV with a header row and at least one product row.');
      return;
    }
    const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
    let importedCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const vals = lines[i].split(',').map((v) => v.replace(/^"|"$/g, '').trim());
      const getVal = (keys: string[]) => {
        for (const k of keys) {
          const idx = headers.indexOf(k.toLowerCase());
          if (idx >= 0 && vals[idx] !== undefined) return vals[idx];
        }
        return '';
      };

      const pName = getVal(['name', 'product name', 'product']);
      if (!pName) continue;
      const catInput = getVal(['category', 'categoryid']);
      const matchedCat = s.categories.find(
        (c) => c.id.toLowerCase() === catInput.toLowerCase() || c.name.toLowerCase() === catInput.toLowerCase()
      );
      const retail = Number(getVal(['retailprice', 'retail price', 'price'])) || 0;
      const wholesale = Number(getVal(['wholesaleprice', 'wholesale price'])) || +(retail * 0.9).toFixed(2);
      const cost = Number(getVal(['purchaseprice', 'purchase cost', 'cost'])) || +(retail * 0.7).toFixed(2);
      const sellRaw = getVal(['sellingtype', 'selling type']).toLowerCase();
      const sellingType: Product['sellingType'] =
        sellRaw === 'wholesale' ? 'wholesale' : sellRaw === 'retail' ? 'retail' : 'both';

      app.upsertProduct({
        name: pName,
        slug: slugifyName(pName),
        sku: getVal(['sku']) || `PT${Math.floor(100 + Math.random() * 899)}`,
        barcode: getVal(['barcode', 'item barcode']) || `629${Math.floor(100000000 + Math.random() * 899999999)}`,
        categoryId: matchedCat?.id || s.categories[0]?.id || 'cat-groceries',
        brand: getVal(['brand']) || 'Generic',
        sellingType,
        purchasePrice: cost,
        price: retail,
        wholesalePrice: wholesale,
        minPrice: +(Math.min(retail, wholesale) * 0.95).toFixed(2),
        taxRate: 0,
        unit: getVal(['unit', 'base unit']) || 'pc',
        wholesaleUnit: getVal(['wholesaleunit', 'wholesale unit']) || 'ctn',
        unitsPerPack: Number(getVal(['unitsperpack', 'units per pack'])) || 12,
        stock: Number(getVal(['stock', 'qty', 'quantity'])) || 0,
        reserved: 0,
        reorderLevel: Number(getVal(['reorderlevel', 'quantity alert', 'reorder'])) || 10,
        supplierId: s.suppliers[0]?.id || '',
        warehouseId: s.warehouses[0]?.id || '',
        status: 'active',
        emoji: '📦',
        expiry: false,
        batch: false,
        variants: [],
        createdBy: activeUser.name || s.session.name || 'Owner',
      });
      importedCount += 1;
    }

    if (importedCount === 0) {
      toast.error('No valid product rows found in CSV.');
      return;
    }
    logAudit('Products Imported', 'Products', `Imported ${importedCount} products via CSV`);
    toast.success(`Imported ${importedCount} product(s)`);
    setCsvText('');
    setImportOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Header matching Product List Screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {channel === 'wholesale' ? 'Wholesale Product List' : 'Retail Product List'}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {channel === 'wholesale'
              ? 'Wholesale (Jumlo) products, pack conversions, and carton pricing'
              : 'Retail (Tafaariiq) products, unit pricing, and available shelf stock'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            title="Export PDF"
            className="h-9 w-9 rounded-lg border border-border bg-card flex items-center justify-center text-rose-600 hover:bg-muted transition-colors cursor-pointer"
          >
            <FileText className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            title="Export to CSV"
            className="h-9 px-3 rounded-lg border border-border bg-card inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export to CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategoryFilter('all');
              setBrandFilter('all');
              setSelectedIds([]);
              toast.success('Product list refreshed');
            }}
            title="Refresh list"
            className="h-9 w-9 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsedTop((v) => !v)}
            title={collapsedTop ? 'Expand summary' : 'Collapse summary'}
            className="h-9 w-9 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            {collapsedTop ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
          <BizButton onClick={() => navigate('/business/products/add')}>
            <PlusCircle className="h-4 w-4" />
            Add Product
          </BizButton>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[13px] font-semibold inline-flex items-center gap-2 hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Import Product
          </button>
        </div>
      </div>

      {/* Collapsible Stock & Sales Summary KPIs */}
      {!collapsedTop && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KPICard
            title="Total Products"
            value={channelProducts.length}
            subtitle={`${channelProducts.filter((p) => p.status === 'active').length} active SKUs`}
            icon={<Box className="h-4 w-4" />}
            tone="primary"
          />
          <KPICard
            title="Available Stock"
            value={totals.totalAvailable.toLocaleString()}
            subtitle="units ready to sell"
            icon={<Boxes className="h-4 w-4" />}
            tone="success"
          />
          <KPICard
            title="Total Sold (Outgoing)"
            value={totals.totalSold.toLocaleString()}
            subtitle="units deducted across sales"
            icon={<PackageCheck className="h-4 w-4" />}
            tone="info"
          />
          <KPICard
            title="Low / Out of Stock"
            value={totals.lowOrOut}
            subtitle="SKUs at or below alert qty"
            icon={<AlertTriangle className="h-4 w-4" />}
            tone="warning"
          />
        </div>
      )}

      {/* Main Card Table */}
      <div className="gp-card overflow-hidden">
        {/* Search & Filter Row matching screenshot + Wholesale/Retail Filter */}
        <div className="p-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-72">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search SKU, product, barcode..."
              className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Category: All</option>
              {s.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={(e) => {
                setBrandFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Brand: All</option>
              {brandOptions.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <span
              className={`h-9 px-3 rounded-lg inline-flex items-center text-xs font-bold uppercase tracking-wide border ${
                channel === 'wholesale'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-accent text-accent-foreground border-primary/25'
              }`}
            >
              {channel === 'wholesale' ? 'Wholesale Catalog' : 'Retail Catalog'}
            </span>
          </div>
        </div>

        {/* Select All & Bulk Actions Bar */}
        <div className="px-4 py-2.5 border-b border-border bg-muted/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allPageSelected}
                onChange={toggleSelectAllPage}
                className="h-4 w-4 rounded border-input text-primary accent-primary"
              />
              <span>Select All</span>
            </label>
            {selectedIds.length > 0 && (
              <span className="text-xs font-medium text-primary tabular">
                {selectedIds.length} selected
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BizButton variant="outline" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Export Excel
            </BizButton>
            <BizButton variant="outline" size="sm" onClick={handleExportPdf}>
              <FileText className="h-3.5 w-3.5 text-rose-600" />
              Export PDF
            </BizButton>
            <BizButton variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </BizButton>
            <BizButton
              variant="danger"
              size="sm"
              disabled={selectedIds.length === 0}
              onClick={() => setBulkDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
            </BizButton>
          </div>
        </div>

        {/* Products Table */}
        <div className="gp-scroll">
          <table className="w-full min-w-[1060px] text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectAllPage}
                    aria-label="Select all products on page"
                    className="h-4 w-4 rounded border-input text-primary accent-primary"
                  />
                </th>
                <th className="py-3 px-3 whitespace-nowrap">SKU</th>
                <th className="py-3 px-3 whitespace-nowrap">Product Name</th>
                <th className="py-3 px-3 whitespace-nowrap">Category</th>
                <th className="py-3 px-3 whitespace-nowrap">Brand</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Price (Retail / Wholesale)</th>
                <th className="py-3 px-3 whitespace-nowrap">Unit</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Stock (Available / Sold)</th>
                <th className="py-3 px-3 whitespace-nowrap">Created By</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-[13.5px]">
              {pagedProducts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-sm text-muted-foreground">
                    No matching products found. Click <strong className="text-foreground">+ Add Product</strong> to register one.
                  </td>
                </tr>
              ) : (
                pagedProducts.map((p) => {
                  const checked = selectedIds.includes(p.id);
                  const soldQty = soldByProduct.get(p.id) || 0;
                  const stockState = getStockState(p);
                  const creator = p.createdBy || activeUser.name || 'Owner';
                  const catName = categoryMap.get(p.categoryId) || 'General';
                  return (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/business/products/detail/${p.id}`)}
                      className={`transition-colors cursor-pointer ${
                        checked ? 'bg-primary/5' : 'hover:bg-muted/35'
                      }`}
                    >
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="h-4 w-4 rounded border-input text-primary accent-primary"
                        />
                      </td>
                      <td className="py-3 px-3 font-mono text-xs font-medium text-muted-foreground whitespace-nowrap">
                        {p.sku}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5 min-w-[200px]">
                          <div className="h-9 w-9 rounded-lg border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                            {p.image ? (
                              <img src={p.image} alt={p.name} className="h-full w-full object-cover" />
                            ) : (
                              <span className="text-base">{p.emoji || '📦'}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{p.name}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {sellingTypeLabel(p.sellingType)}
                              {p.productType === 'variable' && p.variants?.length
                                ? ` · ${p.variants.length} variants`
                                : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-foreground whitespace-nowrap">{catName}</td>
                      <td className="py-3 px-3 text-muted-foreground whitespace-nowrap">{p.brand || '—'}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular">
                        <div className="font-semibold text-foreground">{fm(p.price)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          W: {fm(p.wholesalePrice || p.price)}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-foreground capitalize">{p.unit}</div>
                        {p.wholesaleUnit && (p.unitsPerPack || 0) > 1 && (
                          <div className="text-[11px] text-muted-foreground tabular">
                            1 {p.wholesaleUnit} = {p.unitsPerPack} {p.unit}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap tabular">
                        <div className="inline-flex items-center gap-1.5 font-semibold">
                          <span
                            className={
                              stockState === 'out'
                                ? 'text-rose-600 dark:text-rose-400'
                                : stockState === 'low'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {p.stock}
                          </span>
                          <span className="text-muted-foreground">/</span>
                          <span className="text-sky-600 dark:text-sky-400">{soldQty}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Avail: {p.stock} {p.unit} · Sold: {soldQty} {p.unit}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="h-7 w-7 rounded-full bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
                            {initials(creator)}
                          </span>
                          <span className="text-foreground font-medium">{creator}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title="View Product"
                            aria-label={`View ${p.name}`}
                            onClick={() => navigate(`/business/products/detail/${p.id}`)}
                            className="h-8 w-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Edit Product"
                            aria-label={`Edit ${p.name}`}
                            onClick={() => navigate(`/business/products/edit/${p.id}`)}
                            className="h-8 w-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete Product"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => setDeleteTarget(p)}
                            className="h-8 w-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination matching Screenshot */}
        <div className="px-4 py-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Row Per Page</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-input bg-background px-2 text-xs font-medium text-foreground"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
            <span className="tabular">
              Entries ({filteredProducts.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + pageSize, filteredProducts.length)} of {filteredProducts.length})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1)
              .slice(Math.max(0, safePage - 3), Math.max(0, safePage - 3) + 5)
              .map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`h-8 w-8 rounded-full text-xs font-bold tabular transition-colors cursor-pointer ${
                    pNum === safePage
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border text-foreground hover:bg-muted'
                  }`}
                >
                  {pNum}
                </button>
              ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Single Delete Confirmation */}
      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Product"
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Delete <strong className="text-foreground">{deleteTarget.name}</strong> ({deleteTarget.sku}) from catalog?
            </p>
            <div className="flex justify-end gap-2">
              <BizButton variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</BizButton>
              <BizButton
                variant="danger"
                onClick={() => {
                  app.deleteProduct(deleteTarget.id);
                  setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
                  logAudit('Product Deleted', 'Products', `Deleted ${deleteTarget.name} (${deleteTarget.sku})`);
                  toast.success(`${deleteTarget.name} deleted`);
                  setDeleteTarget(null);
                }}
              >
                Delete
              </BizButton>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Bulk Delete Confirmation */}
      <ModalDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title="Delete Selected Products"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to permanently remove <strong className="text-foreground">{selectedIds.length}</strong> selected product(s)?
          </p>
          <div className="flex justify-end gap-2">
            <BizButton variant="outline" onClick={() => setBulkDeleteOpen(false)}>Cancel</BizButton>
            <BizButton variant="danger" onClick={handleBulkDelete}>Delete Selected</BizButton>
          </div>
        </div>
      </ModalDialog>

      {/* Import Product CSV Modal */}
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Products (CSV)"
        subtitle="Upload or paste product rows supporting both retail & wholesale prices and units."
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-muted/25 p-3">
            <div className="text-xs text-muted-foreground">
              Download a template or upload a <code className="font-mono text-foreground">.csv</code> file.
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={importFileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const txt = await file.text();
                  setCsvText(txt);
                  toast.success(`Loaded ${file.name}`);
                }}
              />
              <BizButton size="sm" variant="outline" onClick={handleDownloadSampleCsv}>
                Download Sample CSV
              </BizButton>
              <BizButton size="sm" onClick={() => importFileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Choose File
              </BizButton>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="gp-label">CSV Content</label>
            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,sku,barcode,category,brand,unit,wholesaleUnit,unitsPerPack,sellingType,purchasePrice,retailPrice,wholesalePrice,stock,reorderLevel"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <BizButton variant="outline" onClick={() => setImportOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Import Products</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

const DEFAULT_UNIT_CATEGORIES = ['Count', 'Weight', 'Volume', 'Length'] as const;

const createDefaultWholesaleTiers = (): WholesalePriceTier[] => [
  { id: 'tier-1', minQty: 1, maxQty: 11, unitPrice: 3.0 },
  { id: 'tier-2', minQty: 12, maxQty: 23, unitPrice: 2.8 },
  { id: 'tier-3', minQty: 24, maxQty: 99, unitPrice: 2.5 },
  { id: 'tier-4', minQty: 100, maxQty: null, unitPrice: 2.2 },
];

export function ProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, activeOrg, activeUser, brands, addBrand, logAudit } = useBusiness();
  const s = app.state;
  const existing = id ? s.products.find((p) => p.id === id) : undefined;
  const isEdit = Boolean(existing);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const descRef = useRef<HTMLTextAreaElement | null>(null);

  const activeWarehouses = useMemo(() => {
    const list = s.warehouses.filter((w) => w.status !== 'inactive');
    return list.length > 0 ? list : s.warehouses;
  }, [s.warehouses]);

  const registeredBrands = useMemo(() => {
    const active = brands.filter((b) => b.status === 'active').map((b) => b.name);
    if (existing?.brand && !active.some((b) => b.toLowerCase() === existing.brand.toLowerCase())) {
      return [...active, existing.brand];
    }
    return active;
  }, [brands, existing?.brand]);

  const normalizedUnits = useMemo(() => {
    const base = s.units
      .filter((u) => u.status !== 'inactive')
      .map((u) => ({
        ...u,
        unitCategory: inferUnitCategory(u),
      }));
    if (base.length > 0) return base;
    return [
      { id: 'u-pc', name: 'Piece', short: 'pc', factor: 1, unitCategory: 'Count' },
      { id: 'u-kg', name: 'Kilogram', short: 'kg', factor: 1, unitCategory: 'Weight' },
      { id: 'u-ltr', name: 'Liter', short: 'ltr', factor: 1, unitCategory: 'Volume' },
      { id: 'u-m', name: 'Meter', short: 'm', factor: 1, unitCategory: 'Length' },
    ];
  }, [s.units]);

  const activePackUnits = useMemo(() => {
    const map = new Map<string, (typeof s.wholesalePackUnits)[number]>();
    s.wholesalePackUnits
      .filter((w) => w.status !== 'inactive')
      .forEach((w) => map.set(w.short.toLowerCase(), w));
    SEED_WHOLESALE_PACK_UNITS.forEach((w) => {
      const k = w.short.toLowerCase();
      if (!map.has(k)) {
        map.set(k, w);
      } else {
        const existingItem = map.get(k)!;
        if (!existingItem.aliases && w.aliases) {
          map.set(k, { ...existingItem, aliases: w.aliases });
        }
      }
    });
    return Array.from(map.values());
  }, [s.wholesalePackUnits]);

  const unitCategories = useMemo(() => {
    const fromUnits = normalizedUnits.map((u) => u.unitCategory || 'Count');
    return Array.from(new Set([...DEFAULT_UNIT_CATEGORIES, ...fromUnits]));
  }, [normalizedUnits]);

  const generateUniqueSku = () => {
    let candidate = `SKU-${Math.floor(10000 + Math.random() * 89999)}`;
    let guard = 0;
    while (s.products.some((p) => p.sku.trim().toLowerCase() === candidate.toLowerCase()) && guard < 25) {
      candidate = `SKU-${Math.floor(10000 + Math.random() * 89999)}`;
      guard += 1;
    }
    return candidate;
  };

  const generateUniqueBarcode = () => {
    let candidate = `629${Math.floor(1000000000 + Math.random() * 8999999999)}`.slice(0, 13);
    let guard = 0;
    while (s.products.some((p) => (p.barcode || '').trim().toLowerCase() === candidate.toLowerCase()) && guard < 25) {
      candidate = `629${Math.floor(1000000000 + Math.random() * 8999999999)}`.slice(0, 13);
      guard += 1;
    }
    return candidate;
  };

  // 6 Collapsible Sections
  const [openInfo, setOpenInfo] = useState(true);
  const [openUnits, setOpenUnits] = useState(true);
  const [openPricing, setOpenPricing] = useState(true);
  const [openTaxInventory, setOpenTaxInventory] = useState(true);
  const [openImages, setOpenImages] = useState(true);
  const [openAdditional, setOpenAdditional] = useState(true);

  // Section 1: Product Information
  const initialStoreId = resolveTargetBranchId(app.state, existing?.storeId);
  const initialWh = resolveBranchWarehouse(app.state, initialStoreId, existing?.warehouseId);
  const [storeId, setStoreId] = useState(initialStoreId);
  const [warehouseId, setWarehouseId] = useState(initialWh?.id || activeWarehouses[0]?.id || '');
  const [name, setName] = useState(existing?.name || '');
  const [sku, setSku] = useState(() => existing?.sku || generateUniqueSku());
  const [barcode, setBarcode] = useState(existing?.barcode || '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId || s.categories[0]?.id || '');
  const [subCategory, setSubCategory] = useState(existing?.subCategory || '');
  const [brand, setBrand] = useState(existing?.brand || registeredBrands[0] || '');
  const [sellingType, setSellingType] = useState<'both' | 'retail' | 'wholesale'>(existing?.sellingType || app.workspaceChannel);
  const [productStatus, setProductStatus] = useState<'active' | 'inactive'>(existing?.status || 'active');
  const [description, setDescription] = useState(existing?.description || '');

  // Section 2: Units & Packaging
  const [unitCategory, setUnitCategory] = useState(
    existing?.unitCategory ||
      normalizedUnits.find((u) => u.short.toLowerCase() === (existing?.unit || '').toLowerCase())?.unitCategory ||
      'Count'
  );
  const [unit, setUnit] = useState(existing?.unit || normalizedUnits[0]?.short || 'pc');
  const [purchaseUnit, setPurchaseUnit] = useState(existing?.purchaseUnit || '');
  const [purchaseConversionRate, setPurchaseConversionRate] = useState(() => {
    if (existing?.purchaseConversionRate && existing.purchaseConversionRate > 0) {
      return String(existing.purchaseConversionRate);
    }
    return '1';
  });
  const [retailUnit, setRetailUnit] = useState(existing?.retailUnit || existing?.unit || normalizedUnits[0]?.short || 'pc');
  const [retailConversionRate, setRetailConversionRate] = useState(String(existing?.retailConversionRate || 1));
  const [wholesaleUnit, setWholesaleUnit] = useState(existing?.wholesaleUnit || '');
  const [unitsPerPack, setUnitsPerPack] = useState(() => {
    if (existing?.unitsPerPack && existing.unitsPerPack > 0) {
      return String(existing.unitsPerPack);
    }
    return '1';
  });
  const [unitConversions, setUnitConversions] = useState<ProductUnitConversion[]>(
    existing?.unitConversions || []
  );

  // Section 3: Pricing & Stocks
  const [productType, setProductType] = useState<'single' | 'variable'>(existing?.productType || 'single');
  const [purchaseUnitCost, setPurchaseUnitCost] = useState(() => {
    if (existing?.purchaseUnitCost !== undefined) return String(existing.purchaseUnitCost);
    if (existing) {
      const rate = Math.max(0.0001, Number(existing.purchaseConversionRate) || 1);
      return String(+(existing.purchasePrice * rate).toFixed(2));
    }
    return '0.00';
  });
  const [retailSellingPrice, setRetailSellingPrice] = useState(() => {
    if (existing) {
      const rate = Math.max(0.0001, Number(existing.retailConversionRate) || 1);
      return String(+(existing.price * rate).toFixed(2));
    }
    return '0.00';
  });
  const [minRetailPrice, setMinRetailPrice] = useState(existing ? String(existing.minPrice ?? 0) : '0.00');
  const [wholesalePrice, setWholesalePrice] = useState(existing ? String(existing.wholesalePrice ?? 0) : '0.00');
  const [minWholesaleQty, setMinWholesaleQty] = useState(existing ? String(existing.minWholesaleQty ?? 1) : '1');
  const [minWholesalePrice, setMinWholesalePrice] = useState(existing ? String(existing.minWholesalePrice ?? 0) : '0.00');
  const [allowQuantityPricing, setAllowQuantityPricing] = useState(Boolean(existing?.allowQuantityPricing));
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesalePriceTier[]>(() =>
    existing?.wholesaleTiers && existing.wholesaleTiers.length > 0
      ? existing.wholesaleTiers
      : createDefaultWholesaleTiers()
  );
  const [variants, setVariants] = useState<ProductVariant[]>(
    existing?.variants && existing.variants.length > 0
      ? existing.variants
      : [{ id: 'var-1', name: 'Standard Pack', sku: `${sku}-V1`, price: 0, wholesalePrice: 0, purchasePrice: 0, stock: 0 }]
  );

  // Section 4: Tax & Inventory Configuration
  const [applyTax, setApplyTax] = useState<boolean>(() => {
    if (existing?.applyTax !== undefined) return existing.applyTax;
    if (existing) return existing.taxType !== 'none' && (Number(existing.taxRate) || 0) > 0;
    return (Number(s.business.taxRate) || 0) > 0;
  });
  const [taxType, setTaxType] = useState<'exclusive' | 'inclusive' | 'none'>(existing?.taxType || 'exclusive');
  const [taxRate, setTaxRate] = useState(
    existing ? String(existing.taxRate ?? 0) : String(s.business.taxRate || 0)
  );
  const [openingStock, setOpeningStock] = useState(
    existing ? String(existing.stock) : '0'
  );
  const [openingStockUnit, setOpeningStockUnit] = useState(
    existing?.openingStockUnit || existing?.unit || normalizedUnits[0]?.short || 'pc'
  );
  const [minStock, setMinStock] = useState(existing ? String(existing.minStock ?? existing.reorderLevel ?? 5) : '5');
  const [reorderLevel, setReorderLevel] = useState(existing ? String(existing.reorderLevel ?? 10) : '10');
  const [maxStock, setMaxStock] = useState(existing ? String(existing.maxStock ?? 500) : '500');
  const [stockLocation, setStockLocation] = useState(existing?.stockLocation || '');
  const [trackInventory, setTrackInventory] = useState(existing?.trackInventory ?? true);
  const [trackBatch, setTrackBatch] = useState(Boolean(existing?.batch));
  const [trackExpiry, setTrackExpiry] = useState(Boolean(existing?.expiry || existing?.expiryDate || existing?.manufacturedDate));

  // Section 5: Product Images
  const [images, setImages] = useState<string[]>(() => {
    if (existing?.images && existing.images.length > 0) return existing.images;
    if (existing?.image) return [existing.image];
    return [];
  });
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isDraggingImages, setIsDraggingImages] = useState(false);

  // Section 6: Additional Information
  const [supplierId, setSupplierId] = useState(existing?.supplierId || s.suppliers[0]?.id || '');
  const [manufacturer, setManufacturer] = useState(existing?.manufacturer || '');
  const [warranty, setWarranty] = useState(existing?.warranty || '');
  const [weight, setWeight] = useState(existing?.weight || '');
  const [dimensions, setDimensions] = useState(existing?.dimensions || '');
  const [manufacturedDate, setManufacturedDate] = useState(existing?.manufacturedDate || '');
  const [expiryDate, setExpiryDate] = useState(existing?.expiryDate || '');
  const [batchNo, setBatchNo] = useState(existing?.batchNo || '');
  const [batchInfo, setBatchInfo] = useState(existing?.batchInfo || '');

  // Quick Add Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatImage, setNewCatImage] = useState('');

  // Quick Add Warehouse Modal
  const [whModalOpen, setWhModalOpen] = useState(false);
  const [whName, setWhName] = useState('');
  const [whBranchId, setWhBranchId] = useState(() => initialStoreId);
  const [whLocation, setWhLocation] = useState(() => s.business.city || '');
  const [whManager, setWhManager] = useState(() => activeUser.name || s.session.name || 'Owner');
  const [whPhone, setWhPhone] = useState(() => s.business.phone || '');
  const [whStatus, setWhStatus] = useState<'active' | 'inactive'>('active');
  const [whNotes, setWhNotes] = useState('');

  // Quick Add Brand Modal
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandCountry, setNewBrandCountry] = useState(() => s.business.country || 'Somaliland');
  const [newBrandStatus, setNewBrandStatus] = useState<'active' | 'inactive'>('active');
  const [newBrandNotes, setNewBrandNotes] = useState('');

  // Quick Add Wholesale Pack Unit Modal
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [packName, setPackName] = useState('');
  const [packShort, setPackShort] = useState('');
  const [packUnitCategory, setPackUnitCategory] = useState('Wholesale Packaging');
  const [packBaseUnitShort, setPackBaseUnitShort] = useState(() => normalizedUnits[0]?.short || 'pc');
  const [packFactor, setPackFactor] = useState('24');
  const [packStatus, setPackStatus] = useState<'active' | 'inactive'>('active');

  // Quick Add Base/Additional Unit Modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitShort, setNewUnitShort] = useState('');
  const [newUnitCat, setNewUnitCat] = useState('Count');
  const [newUnitFactor, setNewUnitFactor] = useState('1');

  const unitsInSelectedCategory = useMemo(() => {
    const filtered = normalizedUnits.filter((u) => u.unitCategory === unitCategory);
    return filtered.length > 0 ? filtered : normalizedUnits;
  }, [normalizedUnits, unitCategory]);

  const searchableUnitOptions = useMemo<SelectableUnitItem[]>(() => {
    const map = new Map<string, SelectableUnitItem>();
    activePackUnits.forEach((w) => {
      const k = w.short.toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          short: w.short,
          name: w.name,
          factor: Math.max(1, w.factor || 1),
          aliases: w.aliases,
          category: w.unitCategory,
        });
      }
    });
    normalizedUnits.forEach((u) => {
      const k = u.short.toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          short: u.short,
          name: u.name,
          factor: Math.max(1, u.factor || 1),
          aliases: u.aliases,
          category: u.unitCategory,
        });
      }
    });
    unitConversions.forEach((c) => {
      const k = c.unitShort.trim().toLowerCase();
      if (k && !map.has(k)) {
        map.set(k, {
          short: c.unitShort,
          name: c.unitName || c.unitShort.toUpperCase(),
          factor: Math.max(0.0001, c.conversionRate || 1),
          category: 'Additional',
        });
      }
    });
    return Array.from(map.values());
  }, [normalizedUnits, activePackUnits, unitConversions]);

  const allSelectableUnitOptions = useMemo(() => {
    return searchableUnitOptions.map((item) => ({
      short: item.short,
      label: item.factor > 1 ? `${item.name} (${item.short}) · ${item.factor}×` : `${item.name} (${item.short})`,
      factor: item.factor,
    }));
  }, [searchableUnitOptions]);

  const wordCount = useMemo(() => {
    const clean = description.trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }, [description]);

  // Derived Pricing & Conversion Metrics
  const safePurchaseRate = purchaseUnit.trim() ? Math.max(0.0001, Number(purchaseConversionRate) || 1) : 1;
  const safeRetailRate = Math.max(0.0001, Number(retailConversionRate) || 1);
  const safeWholesalePackFactor = wholesaleUnit.trim() ? Math.max(1, Number(unitsPerPack) || 1) : 1;

  const purchaseUnitMeta = useMemo(
    () => searchableUnitOptions.find((o) => o.short.toLowerCase() === purchaseUnit.trim().toLowerCase()),
    [searchableUnitOptions, purchaseUnit]
  );
  const wholesaleUnitMeta = useMemo(
    () => searchableUnitOptions.find((o) => o.short.toLowerCase() === wholesaleUnit.trim().toLowerCase()),
    [searchableUnitOptions, wholesaleUnit]
  );
  const purchaseUnitDisplayName = purchaseUnit.trim()
    ? purchaseUnitMeta?.name || purchaseUnit.toUpperCase()
    : unit.toUpperCase();
  const wholesaleUnitDisplayName = wholesaleUnit.trim()
    ? wholesaleUnitMeta?.name || wholesaleUnit.toUpperCase()
    : unit.toUpperCase();

  const costPerBaseUnit = useMemo(
    () => computeCostPerBaseUnit(Number(purchaseUnitCost) || 0, safePurchaseRate),
    [purchaseUnitCost, safePurchaseRate]
  );

  const retailBaseUnitPrice = useMemo(() => {
    const raw = Number(retailSellingPrice) || 0;
    return +(raw / safeRetailRate).toFixed(4);
  }, [retailSellingPrice, safeRetailRate]);

  const retailMargin = useMemo(
    () => computeRetailMargin(Number(retailSellingPrice) || 0, costPerBaseUnit, safeRetailRate),
    [retailSellingPrice, costPerBaseUnit, safeRetailRate]
  );

  const packPreviewPrice = +((Number(wholesalePrice) || 0) * safeWholesalePackFactor).toFixed(2);

  const duplicateConversionShorts = useMemo(() => {
    const seen = new Set<string>();
    const dupes = new Set<string>();
    unitConversions.forEach((c) => {
      const k = c.unitShort.trim().toLowerCase();
      if (!k) return;
      if (seen.has(k) || k === unit.trim().toLowerCase()) dupes.add(k);
      seen.add(k);
    });
    return dupes;
  }, [unitConversions, unit]);

  const wholesaleTierValidationError = useMemo(
    () => (sellingType !== 'retail' && allowQuantityPricing ? findWholesaleTierValidationError(wholesaleTiers) : null),
    [sellingType, allowQuantityPricing, wholesaleTiers]
  );

  const taxPreview = useMemo(() => {
    const sampleAmount = Number(retailSellingPrice) > 0 ? Number(retailSellingPrice) : 100;
    const effectiveType = !applyTax || taxType === 'none' ? 'none' : taxType;
    return computeTaxBreakdown(sampleAmount, Number(taxRate) || 0, effectiveType, applyTax);
  }, [retailSellingPrice, applyTax, taxType, taxRate]);

  const openingUnitFactor = useMemo(() => {
    if (openingStockUnit.toLowerCase() === unit.toLowerCase()) return 1;
    if (openingStockUnit.toLowerCase() === purchaseUnit.toLowerCase()) return safePurchaseRate;
    if (openingStockUnit.toLowerCase() === wholesaleUnit.toLowerCase()) return safeWholesalePackFactor;
    if (openingStockUnit.toLowerCase() === retailUnit.toLowerCase()) return safeRetailRate;
    const conv = unitConversions.find((c) => c.unitShort.toLowerCase() === openingStockUnit.toLowerCase());
    if (conv) return Math.max(0.0001, Number(conv.conversionRate) || 1);
    const catU = allSelectableUnitOptions.find((u) => u.short.toLowerCase() === openingStockUnit.toLowerCase());
    return catU?.factor || 1;
  }, [openingStockUnit, unit, purchaseUnit, safePurchaseRate, wholesaleUnit, safeWholesalePackFactor, retailUnit, safeRetailRate, unitConversions, allSelectableUnitOptions]);

  const convertedBaseStock = useMemo(() => {
    const raw = Math.max(0, Number(openingStock) || 0);
    return convertToBaseUnits(raw, isEdit ? 1 : openingUnitFactor);
  }, [openingStock, isEdit, openingUnitFactor]);

  const processImageFiles = async (files: File[]) => {
    if (!files.length) return;
    const loaded: string[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      try {
        loaded.push(await readImageAsDataUrl(f));
      } catch {
        // skip
      }
    }
    if (loaded.length > 0) {
      setImages((prev) => [...prev, ...loaded]);
      toast.success(`Added ${loaded.length} product image(s)`);
    } else {
      toast.error('Please upload valid PNG, JPG, or WEBP images');
    }
  };

  const handleMultiFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await processImageFiles(files);
  };

  const handleImageDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImages(false);
    const files = Array.from(e.dataTransfer.files || []);
    await processImageFiles(files);
  };

  const setAsMainImage = (idx: number) => {
    setImages((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const chosen = prev[idx];
      return [chosen, ...prev.filter((_, i) => i !== idx)];
    });
    toast.success('Main product image updated');
  };

  const applyFormat = (wrapStart: string, wrapEnd = wrapStart) => {
    const el = descRef.current;
    if (!el) return;
    const start = el.selectionStart ?? description.length;
    const end = el.selectionEnd ?? description.length;
    const selected = description.slice(start, end) || 'text';
    const next = description.slice(0, start) + wrapStart + selected + wrapEnd + description.slice(end);
    setDescription(next);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) return;
    const newId = `cat-${Date.now().toString(36)}`;
    app.upsertCategory({ id: newId, name: clean, emoji: '📦', image: newCatImage || undefined, parentId: null });
    setCategoryId(newId);
    setNewCatName('');
    setNewCatImage('');
    setCatModalOpen(false);
    toast.success(`Category "${clean}" added`);
  };

  const openWarehouseModal = () => {
    setWhName('');
    setWhBranchId(storeId || resolveTargetBranchId(app.state));
    setWhLocation(s.business.city || '');
    setWhManager(activeUser.name || s.session.name || 'Owner');
    setWhPhone(s.business.phone || '');
    setWhStatus('active');
    setWhNotes('');
    setWhModalOpen(true);
  };

  const handleCreateWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = whName.trim();
    if (!cleanName) {
      toast.error('Warehouse name is required');
      return;
    }
    const newId = `wh-${Date.now().toString(36)}`;
    const resolvedLocation = whLocation.trim() || s.business.city || 'Main Location';
    app.upsertWarehouse({
      id: newId,
      name: cleanName,
      branchId: resolveTargetBranchId(app.state, whBranchId),
      location: resolvedLocation,
      manager: whManager.trim() || activeUser.name || s.session.name || 'Owner',
      phone: whPhone.trim() || s.business.phone || '',
      status: whStatus,
      notes: whNotes.trim() || undefined,
    });
    if (whStatus === 'active') {
      setWarehouseId(newId);
    }
    logAudit('Warehouse Created', 'Inventory', `${cleanName} (${resolvedLocation})`);
    toast.success(`${cleanName} added`);
    setWhModalOpen(false);
  };

  const openBrandModal = () => {
    setNewBrandName('');
    setNewBrandCountry(s.business.country || 'Somaliland');
    setNewBrandStatus('active');
    setNewBrandNotes('');
    setBrandModalOpen(true);
  };

  const handleCreateBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newBrandName.trim();
    if (!cleanName) {
      toast.error('Brand name is required');
      return;
    }
    const duplicate = brands.some((b) => b.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (duplicate) {
      toast.error(`Brand "${cleanName}" is already registered`);
      return;
    }
    addBrand({
      name: cleanName,
      country: newBrandCountry.trim() || 'Somaliland',
      products: 0,
      status: newBrandStatus,
      notes: newBrandNotes.trim() || undefined,
    });
    if (newBrandStatus === 'active') {
      setBrand(cleanName);
    }
    logAudit('Brand Created', 'Products', `Added brand ${cleanName}`);
    toast.success(`${cleanName} registered`);
    setBrandModalOpen(false);
  };

  const openPackModal = () => {
    setPackName('');
    setPackShort('');
    setPackUnitCategory('Wholesale Packaging');
    setPackBaseUnitShort(unit || normalizedUnits[0]?.short || 'pc');
    setPackFactor('24');
    setPackStatus('active');
    setPackModalOpen(true);
  };

  const handleCreatePackUnit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = packName.trim();
    const cleanShort = packShort.trim().toLowerCase();
    const numFactor = Math.max(1, Math.floor(Number(packFactor) || 1));
    if (!cleanName || !cleanShort) {
      toast.error('Pack unit name and short code are required');
      return;
    }
    const duplicate = s.wholesalePackUnits.some((wp) => wp.short.trim().toLowerCase() === cleanShort);
    if (duplicate) {
      toast.error(`Wholesale pack code "${cleanShort}" already exists`);
      return;
    }
    app.upsertWholesalePackUnit({
      name: cleanName,
      short: cleanShort,
      unitCategory: packUnitCategory.trim() || 'Wholesale Packaging',
      baseUnitShort: packBaseUnitShort || 'pc',
      factor: numFactor,
      status: packStatus,
    });
    if (packStatus === 'active') {
      setWholesaleUnit(cleanShort);
      setUnitsPerPack(String(numFactor));
    }
    logAudit('Wholesale Pack Created', 'Products', `${cleanName} (${cleanShort}) = ${numFactor} ${packBaseUnitShort}`);
    toast.success(`${cleanName} created`);
    setPackModalOpen(false);
  };

  const openUnitModal = () => {
    setNewUnitName('');
    setNewUnitShort('');
    setNewUnitCat(unitCategory || 'Count');
    setNewUnitFactor('1');
    setUnitModalOpen(true);
  };

  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newUnitName.trim();
    const cleanShort = newUnitShort.trim().toLowerCase();
    const numFactor = Math.max(0.0001, Number(newUnitFactor) || 1);
    if (!cleanName || !cleanShort) {
      toast.error('Unit name and short code are required');
      return;
    }
    const duplicate = s.units.some((u) => u.short.trim().toLowerCase() === cleanShort);
    if (duplicate) {
      toast.error(`Unit "${cleanShort}" already exists`);
      return;
    }
    app.upsertUnit({
      name: cleanName,
      short: cleanShort,
      factor: numFactor,
      unitCategory: newUnitCat,
      status: 'active',
    });
    setUnitCategory(newUnitCat);
    setUnit(cleanShort);
    setRetailUnit(cleanShort);
    setOpeningStockUnit(cleanShort);
    toast.success(`Unit "${cleanName} (${cleanShort})" created`);
    setUnitModalOpen(false);
  };

  const addUnitConversionRow = () => {
    setUnitConversions((prev) => [
      ...prev,
      {
        id: `uc-${Date.now().toString(36)}`,
        unitName: '',
        unitShort: '',
        purpose: 'additional',
        conversionRate: 1,
      },
    ]);
  };

  const addWholesaleTier = () => {
    setWholesaleTiers((prev) => {
      const sorted = [...prev].sort((a, b) => a.minQty - b.minQty);
      const last = sorted[sorted.length - 1];
      const nextMin = last ? (last.maxQty !== null ? last.maxQty + 1 : last.minQty + 10) : 1;
      const baseWs = Number(wholesalePrice) || Number(retailBaseUnitPrice) || 1;
      return [
        ...prev,
        {
          id: `tier-${Date.now().toString(36)}`,
          minQty: nextMin,
          maxQty: null,
          unitPrice: +Math.max(0, baseWs * 0.9).toFixed(2),
        },
      ];
    });
  };

  const resetFormForNext = () => {
    const nextSku = generateUniqueSku();
    setName('');
    setSku(nextSku);
    setBarcode('');
    setSubCategory('');
    setDescription('');
    setPurchaseUnitCost('0.00');
    setRetailSellingPrice('0.00');
    setMinRetailPrice('0.00');
    setWholesalePrice('0.00');
    setMinWholesaleQty('1');
    setMinWholesalePrice('0.00');
    setAllowQuantityPricing(false);
    setWholesaleTiers(createDefaultWholesaleTiers());
    setVariants([{ id: 'var-1', name: 'Standard Pack', sku: `${nextSku}-V1`, price: 0, wholesalePrice: 0, purchasePrice: 0, stock: 0 }]);
    setOpeningStock('0');
    setStockLocation('');
    setImages([]);
    setManufacturer('');
    setWarranty('');
    setWeight('');
    setDimensions('');
    setManufacturedDate('');
    setExpiryDate('');
    setBatchNo('');
    setBatchInfo('');
  };

  const submitProduct = (addAnother: boolean) => {
    if (!storeId) {
      toast.error('Store is required');
      return;
    }
    if (!warehouseId) {
      toast.error('Warehouse is required');
      return;
    }
    if (!name.trim()) {
      toast.error('Product Name is required');
      return;
    }
    if (!sku.trim()) {
      toast.error('SKU is required');
      return;
    }
    if (!categoryId) {
      toast.error('Category is required');
      return;
    }
    if (!brand.trim()) {
      toast.error('Brand is required');
      return;
    }
    if (!unit.trim()) {
      toast.error('Base Unit is required');
      return;
    }
    if (wordCount > 60) {
      toast.error('Description exceeds Maximum 60 Words');
      return;
    }

    const totalVarStock = variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
    const finalBaseStock = productType === 'variable' ? totalVarStock : convertedBaseStock;
    if (finalBaseStock < 0) {
      toast.error('Stock cannot be negative');
      return;
    }

    const cleanPurchaseCost = Math.max(0, Number(purchaseUnitCost) || 0);
    const effectiveCost =
      productType === 'variable'
        ? Math.max(0, Number(variants[0]?.purchasePrice) || costPerBaseUnit)
        : costPerBaseUnit;

    const effectiveRetail =
      productType === 'variable'
        ? Math.max(0, Number(variants[0]?.price) || retailBaseUnitPrice)
        : sellingType === 'wholesale'
        ? Math.max(0, Number(wholesalePrice) || retailBaseUnitPrice)
        : retailBaseUnitPrice;

    const effectiveWholesale =
      productType === 'variable'
        ? Math.max(0, Number(variants[0]?.wholesalePrice) || Number(wholesalePrice) || effectiveRetail)
        : sellingType === 'retail'
        ? effectiveRetail
        : Math.max(0, Number(wholesalePrice) || 0);

    if (sellingType !== 'wholesale' && effectiveRetail < 0) {
      toast.error('Retail Selling Price must be 0 or greater');
      return;
    }
    if (sellingType !== 'wholesale' && Number(minRetailPrice) > effectiveRetail && effectiveRetail > 0) {
      toast.error('Minimum Retail Price cannot exceed Retail Selling Price');
      return;
    }
    if (sellingType !== 'retail' && effectiveWholesale < 0) {
      toast.error('Wholesale Selling Price must be 0 or greater');
      return;
    }
    if (sellingType !== 'retail' && Number(minWholesalePrice) > effectiveWholesale && effectiveWholesale > 0) {
      toast.error('Minimum Wholesale Price cannot exceed Wholesale Selling Price');
      return;
    }
    if (duplicateConversionShorts.size > 0) {
      toast.error('Duplicate unit definitions found in Additional Packaging & Unit Conversions');
      return;
    }

    const sanitizedTiers =
      sellingType !== 'retail' && allowQuantityPricing
        ? wholesaleTiers
            .map((t, i) => ({
              id: t.id || `tier-${i + 1}`,
              minQty: Math.max(1, Math.floor(Number(t.minQty) || 1)),
              maxQty: t.maxQty === null || t.maxQty === undefined ? null : Math.max(1, Math.floor(Number(t.maxQty))),
              unitPrice: Math.max(0, Number(t.unitPrice) || 0),
            }))
            .sort((a, b) => a.minQty - b.minQty)
        : [];

    const tierErr = sellingType !== 'retail' && allowQuantityPricing ? findWholesaleTierValidationError(sanitizedTiers) : null;
    if (tierErr) {
      toast.error(tierErr);
      return;
    }

    const effectiveTaxType: Product['taxType'] = !applyTax || taxType === 'none' ? 'none' : taxType;
    const effectiveTaxRate = effectiveTaxType === 'none' ? 0 : Math.max(0, Number(taxRate) || 0);

    const sanitizedConversions = unitConversions
      .filter((c) => c.unitShort.trim() || c.unitName.trim())
      .map((c, idx) => ({
        ...c,
        id: c.id || `uc-${idx + 1}`,
        unitName: (c.unitName || c.unitShort).trim(),
        unitShort: (c.unitShort || c.unitName).trim().toLowerCase(),
        conversionRate: Math.max(0.0001, Number(c.conversionRate) || 1),
      }));

    const result = app.saveProductTransaction({
      product: {
        id: existing?.id,
        name: name.trim(),
        slug: existing?.slug || slugifyName(name),
        sku: sku.trim(),
        barcode: barcode.trim(),
        barcodeSymbology: existing?.barcodeSymbology || 'Code 128',
        storeId: resolveTargetBranchId(app.state, storeId),
        warehouseId: warehouseId || resolveBranchWarehouse(app.state, storeId)?.id || '',
        sellingType,
        categoryId,
        subCategory: subCategory.trim() || undefined,
        brand: brand.trim(),
        unitCategory,
        unit,
        purchaseUnit: purchaseUnit.trim() || undefined,
        purchaseUnitCost: cleanPurchaseCost,
        purchaseConversionRate: safePurchaseRate,
        retailUnit: retailUnit || unit,
        retailConversionRate: safeRetailRate,
        wholesaleUnit: sellingType === 'retail' ? existing?.wholesaleUnit : (wholesaleUnit.trim() || undefined),
        unitsPerPack: sellingType === 'retail' ? existing?.unitsPerPack : safeWholesalePackFactor,
        unitConversions: sanitizedConversions,
        description: description.trim() || undefined,
        productType,
        purchasePrice: effectiveCost,
        price: effectiveRetail,
        wholesalePrice: effectiveWholesale,
        minPrice: Math.max(0, Number(minRetailPrice) || 0),
        minWholesalePrice: Math.max(0, Number(minWholesalePrice) || 0),
        minWholesaleQty: Math.max(1, Math.floor(Number(minWholesaleQty) || 1)),
        allowQuantityPricing: sellingType !== 'retail' && allowQuantityPricing,
        wholesaleTiers: sanitizedTiers,
        applyTax,
        taxType: effectiveTaxType,
        taxRate: effectiveTaxRate,
        discountType: 'none',
        discountValue: 0,
        stock: finalBaseStock,
        openingStock: existing?.openingStock ?? (Number(openingStock) || 0),
        openingStockUnit: existing?.openingStockUnit ?? openingStockUnit,
        minStock: Math.max(0, Number(minStock) || 0),
        reorderLevel: Math.max(0, Number(reorderLevel) || 0),
        maxStock: Math.max(0, Number(maxStock) || 0),
        stockLocation: stockLocation.trim() || undefined,
        trackInventory,
        reserved: existing?.reserved ?? 0,
        supplierId: supplierId || '',
        status: productStatus,
        emoji: existing?.emoji || '📦',
        image: images[0] || undefined,
        images,
        warranty: warranty.trim() || undefined,
        manufacturer: manufacturer.trim() || undefined,
        weight: weight.trim() || undefined,
        dimensions: dimensions.trim() || undefined,
        manufacturedDate: trackExpiry ? manufacturedDate : undefined,
        expiryDate: trackExpiry ? expiryDate : undefined,
        expiry: trackExpiry,
        batch: trackBatch,
        batchNo: trackBatch ? batchNo.trim() || undefined : undefined,
        batchInfo: trackBatch ? batchInfo.trim() || undefined : undefined,
        variants: productType === 'variable' ? variants : [],
        createdBy: existing?.createdBy || activeUser.name || s.session.name || 'Owner',
        createdAt: existing?.createdAt,
      },
      openingStockBaseQty: !isEdit && trackInventory ? finalBaseStock : undefined,
      openingStockNote:
        !isEdit && openingStockUnit.toLowerCase() !== unit.toLowerCase()
          ? `${openingStock} ${openingStockUnit}`
          : undefined,
      initialBatch:
        !isEdit && trackBatch && batchNo.trim()
          ? { batchNo: batchNo.trim(), expiry: trackExpiry ? expiryDate : '', notes: batchInfo.trim() }
          : undefined,
    });

    if (result.ok === false) {
      toast.error(result.error);
      return;
    }

    const saved = result.product;
    logAudit(
      isEdit ? 'Product Updated' : 'Product Added',
      'Products',
      `${isEdit ? 'Updated' : 'Added'} ${saved.name} (${saved.sku}) · ${sellingTypeLabel(saved.sellingType)} · ${saved.stock} ${saved.unit}`
    );
    toast.success(isEdit ? `${saved.name} updated` : `${saved.name} saved`);

    if (addAnother && !isEdit) {
      resetFormForNext();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate('/business/products/all');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitProduct(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeader
        kicker="PRODUCTS"
        title={isEdit ? `Edit Product · ${existing?.name}` : 'Create Product'}
        subtitle="Configure retail & wholesale pricing, multi-unit conversions, tax rules, inventory thresholds, and product media."
        actions={
          <BizButton variant="outline" onClick={() => navigate('/business/products/all')}>
            <ArrowLeft className="h-4 w-4" />
            Back to Product List
          </BizButton>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Product Information */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenInfo((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <Info className="h-4 w-4 text-primary" />
              1. Product Information
            </span>
            {openInfo ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openInfo && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Store <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={storeId}
                    onChange={(e) => {
                      const nextStore = e.target.value;
                      setStoreId(nextStore);
                      const matchedWh = resolveBranchWarehouse(app.state, nextStore);
                      if (matchedWh) setWarehouseId(matchedWh.id);
                    }}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    {s.branches.length > 0 ? (
                      s.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({activeOrg.name})
                        </option>
                      ))
                    ) : (
                      <option value="main">{activeOrg.name} — Main Store</option>
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-foreground">
                      Warehouse <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={openWarehouseModal}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Add Warehouse
                    </button>
                  </div>
                  <select
                    required
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    {activeWarehouses.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Product Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Basmati Rice 10kg"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    SKU <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center h-10 rounded-lg border border-input bg-background pl-3 pr-1.5 gap-2 focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary">
                    <input
                      required
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="SKU-10042"
                      className="flex-1 bg-transparent text-sm text-foreground font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSku(generateUniqueSku())}
                      className="h-7 px-3 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Barcode <span className="text-muted-foreground font-normal">(Optional)</span>
                  </label>
                  <div className="flex items-center h-10 rounded-lg border border-input bg-background pl-3 pr-1.5 gap-2 focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary">
                    <input
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="Scan or auto-generate barcode"
                      className="flex-1 bg-transparent text-sm text-foreground font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setBarcode(generateUniqueBarcode())}
                      className="h-7 px-3 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setCatModalOpen(true)}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Add New
                    </button>
                  </div>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    {s.categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Subcategory</label>
                  <input
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    placeholder="e.g. Imported Grains / Soft Drinks"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-foreground">
                      Brand <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={openBrandModal}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Add Brand
                    </button>
                  </div>
                  <select
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    <option value="">Select Brand</option>
                    {registeredBrands.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Selling Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={sellingType}
                    onChange={(e) => setSellingType(e.target.value as 'both' | 'retail' | 'wholesale')}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    <option value="retail">Retail Only</option>
                    <option value="wholesale">Wholesale Only</option>
                    <option value="both">Retail &amp; Wholesale</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Product Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={productStatus}
                    onChange={(e) => setProductStatus(e.target.value as 'active' | 'inactive')}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Description Rich Editor Toolbar */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Description</label>
                <div className="rounded-lg border border-input bg-background overflow-hidden focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary">
                  <div className="px-3 py-2 border-b border-border bg-muted/30 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground pr-2 border-r border-border">Normal</span>
                    <button type="button" onClick={() => applyFormat('**')} title="Bold" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><Bold className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => applyFormat('_')} title="Italic" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><Italic className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => applyFormat('__')} title="Underline" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><Underline className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => applyFormat('[', '](https://)')} title="Link" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><Link2 className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => applyFormat('\n• ', '')} title="Bullet List" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><List className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => applyFormat('\n1. ', '')} title="Numbered List" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><ListOrdered className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => setDescription('')} title="Clear formatting / text" className="p-1 rounded hover:bg-muted hover:text-foreground cursor-pointer"><Eraser className="h-3.5 w-3.5" /></button>
                  </div>
                  <textarea
                    ref={descRef}
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write concise product specifications, packaging rules, or shelf notes..."
                    className="w-full bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none resize-y"
                  />
                </div>
                <div className={`text-xs tabular ${wordCount > 60 ? 'text-rose-600 font-semibold' : 'text-muted-foreground'}`}>
                  Maximum 60 Words ({wordCount}/60)
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Units & Packaging */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenUnits((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <Scale className="h-4 w-4 text-primary" />
              2. Units &amp; Packaging
            </span>
            {openUnits ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openUnits && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Unit Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={unitCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setUnitCategory(nextCat);
                      const match = normalizedUnits.find((u) => u.unitCategory === nextCat);
                      if (match) {
                        setUnit(match.short);
                        setRetailUnit(match.short);
                        setOpeningStockUnit(match.short);
                      }
                    }}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    {unitCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-foreground">
                      Base Unit <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={openUnitModal}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Add Unit
                    </button>
                  </div>
                  <select
                    required
                    value={unit}
                    onChange={(e) => {
                      const nextBase = e.target.value;
                      setUnit(nextBase);
                      setRetailUnit(nextBase);
                      setOpeningStockUnit(nextBase);
                    }}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                  >
                    {unitsInSelectedCategory.map((u) => (
                      <option key={u.id} value={u.short}>{u.name} ({u.short})</option>
                    ))}
                  </select>
                </div>

                {sellingType !== 'wholesale' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Retail Selling Unit</label>
                    <select
                      value={retailUnit}
                      onChange={(e) => {
                        const short = e.target.value;
                        setRetailUnit(short);
                        const matched = allSelectableUnitOptions.find((u) => u.short.toLowerCase() === short.toLowerCase());
                        if (short.toLowerCase() === unit.toLowerCase()) {
                          setRetailConversionRate('1');
                        } else if (matched && matched.factor >= 1) {
                          setRetailConversionRate(String(matched.factor));
                        }
                      }}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    >
                      {allSelectableUnitOptions.map((u) => (
                        <option key={u.short} value={u.short}>{u.label}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Connected Searchable Purchase & Wholesale Unit Selectors */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SearchableUnitConversionField
                  label="Purchase Unit"
                  conversionLabel={`Purchase Conversion Rate (1 ${purchaseUnitDisplayName} = ? ${unit.toUpperCase()})`}
                  placeholder="Search or select purchase unit..."
                  baseUnitShort={unit}
                  selectedShort={purchaseUnit}
                  conversionRate={purchaseConversionRate}
                  options={searchableUnitOptions}
                  onSelectUnit={(short, defaultFactor) => {
                    setPurchaseUnit(short);
                    setPurchaseConversionRate(String(defaultFactor));
                  }}
                  onChangeConversionRate={(rate) => setPurchaseConversionRate(rate)}
                  onClearUnit={() => {
                    setPurchaseUnit('');
                    setPurchaseConversionRate('1');
                  }}
                  helperText={`Leave empty to purchase in Base Unit (${unit.toUpperCase()}), or search e.g. Carton, Case, Crate.`}
                />

                {sellingType !== 'retail' && (
                  <SearchableUnitConversionField
                    label="Wholesale Unit"
                    conversionLabel={`Wholesale Conversion Rate (1 ${wholesaleUnitDisplayName} = ? ${unit.toUpperCase()})`}
                    placeholder="Search or select wholesale unit..."
                    baseUnitShort={unit}
                    selectedShort={wholesaleUnit}
                    conversionRate={unitsPerPack}
                    options={searchableUnitOptions}
                    onSelectUnit={(short, defaultFactor) => {
                      setWholesaleUnit(short);
                      setUnitsPerPack(String(defaultFactor));
                    }}
                    onChangeConversionRate={(rate) => setUnitsPerPack(rate)}
                    onClearUnit={() => {
                      setWholesaleUnit('');
                      setUnitsPerPack('1');
                    }}
                    actionButton={{
                      label: 'Add Pack Units',
                      onClick: openPackModal,
                    }}
                    minRate={1}
                    rateStep="1"
                    helperText={`Search or select a wholesale packaging unit (e.g. Carton, Case, Crate).`}
                  />
                )}
              </div>

              {/* Base Unit Conversion Rule Summary */}
              <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-foreground">
                  <span>
                    Base Unit: <strong className="uppercase">{unit}</strong>
                  </span>
                  <span>
                    Purchase:{' '}
                    <strong className="tabular">
                      {purchaseUnit.trim()
                        ? `1 ${purchaseUnitDisplayName} = ${safePurchaseRate} ${unit.toUpperCase()}`
                        : `Base Unit (1 ${unit.toUpperCase()})`}
                    </strong>
                  </span>
                  {sellingType !== 'wholesale' && (
                    <span>
                      Retail: <strong className="tabular">1 {retailUnit.toUpperCase()} = {safeRetailRate} {unit.toUpperCase()}</strong>
                    </span>
                  )}
                  {sellingType !== 'retail' && (
                    <span>
                      Wholesale:{' '}
                      <strong className="tabular">
                        {wholesaleUnit.trim()
                          ? `1 ${wholesaleUnitDisplayName} = ${safeWholesalePackFactor} ${unit.toUpperCase()}`
                          : `Base Unit (1 ${unit.toUpperCase()})`}
                      </strong>
                    </span>
                  )}
                </div>
                <span className="text-muted-foreground font-medium">
                  All inventory quantities automatically convert into Base Unit ({unit.toUpperCase()}) before updating stock.
                </span>
              </div>

              {duplicateConversionShorts.size > 0 && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Duplicate unit short code detected ({Array.from(duplicateConversionShorts).join(', ').toUpperCase()}). Each additional unit must be unique and different from the Base Unit.
                </div>
              )}

              {/* Additional Unit Conversions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-foreground">Additional Packaging &amp; Unit Conversions</div>
                    <div className="text-[11px] text-muted-foreground">Optional extra pack sizes (e.g. Half-Carton = 12 {unit}, Pallet = 480 {unit}).</div>
                  </div>
                  <BizButton type="button" size="sm" variant="outline" onClick={addUnitConversionRow}>
                    <Plus className="h-3.5 w-3.5" /> Add Unit Conversion
                  </BizButton>
                </div>

                {unitConversions.length > 0 && (
                  <div className="rounded-xl border border-border overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                          <th className="py-2 px-3">Unit Name</th>
                          <th className="py-2 px-3">Short Code</th>
                          <th className="py-2 px-3">Purpose</th>
                          <th className="py-2 px-3 text-right">1 Unit = ? {unit}</th>
                          <th className="py-2 px-3 w-12" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {unitConversions.map((conv, idx) => (
                          <tr key={conv.id}>
                            <td className="p-2">
                              <input
                                value={conv.unitName}
                                onChange={(e) =>
                                  setUnitConversions((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, unitName: e.target.value } : x))
                                  )
                                }
                                placeholder="e.g. Half Box"
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                value={conv.unitShort}
                                onChange={(e) =>
                                  setUnitConversions((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, unitShort: e.target.value } : x))
                                  )
                                }
                                placeholder="hbox"
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-mono"
                              />
                            </td>
                            <td className="p-2">
                              <select
                                value={conv.purpose}
                                onChange={(e) =>
                                  setUnitConversions((prev) =>
                                    prev.map((x, i) =>
                                      i === idx ? { ...x, purpose: e.target.value as ProductUnitConversion['purpose'] } : x
                                    )
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                              >
                                <option value="additional">Additional</option>
                                <option value="purchase">Purchase</option>
                                <option value="retail">Retail</option>
                                <option value="wholesale">Wholesale</option>
                              </select>
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={0.0001}
                                step="any"
                                value={conv.conversionRate}
                                onChange={(e) =>
                                  setUnitConversions((prev) =>
                                    prev.map((x, i) =>
                                      i === idx ? { ...x, conversionRate: Number(e.target.value) || 1 } : x
                                    )
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-right tabular"
                              />
                            </td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => setUnitConversions((prev) => prev.filter((_, i) => i !== idx))}
                                className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. Pricing & Stocks */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenPricing((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <LifeBuoy className="h-4 w-4 text-primary" />
              3. Pricing &amp; Stocks
            </span>
            {openPricing ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openPricing && (
            <div className="p-5 sm:p-6 space-y-6">
              {/* A. Product Type */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  A. Product Type <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-6">
                  {(['single', 'variable'] as const).map((pt) => (
                    <label key={pt} className="inline-flex items-center gap-2 text-sm text-foreground cursor-pointer">
                      <input
                        type="radio"
                        name="productType"
                        checked={productType === pt}
                        onChange={() => setProductType(pt)}
                        className="h-4 w-4 accent-primary cursor-pointer"
                      />
                      <span>{pt === 'single' ? 'Simple Product' : 'Variable Product'}</span>
                    </label>
                  ))}
                </div>
              </div>

              {productType === 'single' ? (
                <>
                  {/* B. Purchase Cost */}
                  <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        B. Purchase Cost
                      </div>
                      <span className="text-xs font-semibold text-primary tabular">
                        ${(Number(purchaseUnitCost) || 0).toFixed(2)} ÷ {safePurchaseRate} {unit.toUpperCase()} = ${costPerBaseUnit.toFixed(4)} / {unit.toUpperCase()}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">
                          Purchase Cost Price ($ / {purchaseUnitDisplayName}) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          required
                          value={purchaseUnitCost}
                          onChange={(e) => setPurchaseUnitCost(e.target.value)}
                          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">Connected Purchase Unit</label>
                        <input
                          readOnly
                          value={
                            purchaseUnit.trim()
                              ? `${purchaseUnitDisplayName} (${purchaseUnit.toUpperCase()}) · ${safePurchaseRate}×`
                              : `Base Unit (${unit.toUpperCase()}) · 1×`
                          }
                          className="h-10 w-full rounded-lg border border-border bg-background/70 px-3 text-sm text-muted-foreground"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-foreground">
                          Cost Per Base Unit ($ / {unit.toUpperCase()})
                        </label>
                        <div className="h-10 rounded-lg border border-border bg-background/80 px-3 flex items-center justify-between text-sm tabular">
                          <span className="font-bold text-foreground">
                            ${costPerBaseUnit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            ÷ {safePurchaseRate} {unit.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* C. Retail Pricing */}
                  {sellingType !== 'wholesale' && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          C. Retail Pricing
                        </div>
                        <span className="text-xs text-muted-foreground tabular">
                          Cost Per Selling Unit: <strong className="text-foreground">${retailMargin.unitCost.toFixed(4)}</strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">
                            Retail Selling Price ($ / {retailUnit.toUpperCase()}) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            required
                            value={retailSellingPrice}
                            onChange={(e) => setRetailSellingPrice(e.target.value)}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">
                            Minimum Retail Price ($ / {unit.toUpperCase()})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={minRetailPrice}
                            onChange={(e) => setMinRetailPrice(e.target.value)}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">Retail Selling Unit</label>
                          <input
                            readOnly
                            value={`${retailUnit.toUpperCase()} (${safeRetailRate} ${unit.toUpperCase()})`}
                            className="h-10 w-full rounded-lg border border-border bg-background/70 px-3 text-sm text-muted-foreground"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">Profit, Margin &amp; Markup</label>
                          <div className="h-10 rounded-lg border border-border bg-background/80 px-3 flex items-center justify-between text-xs tabular">
                            <span className={`font-bold ${retailMargin.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                              {retailMargin.profit >= 0 ? `+$${retailMargin.profit.toFixed(2)}` : `-$${Math.abs(retailMargin.profit).toFixed(2)}`}
                            </span>
                            <span className={`font-semibold ${retailMargin.profit >= 0 ? 'text-foreground' : 'text-rose-600'}`}>
                              {retailMargin.marginPct}% margin · {retailMargin.markupPct}% markup
                            </span>
                          </div>
                        </div>
                      </div>

                      {Number(minRetailPrice) > retailBaseUnitPrice && retailBaseUnitPrice > 0 && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          Minimum Retail Price (${Number(minRetailPrice).toFixed(2)}) cannot exceed Retail Selling Price (${retailBaseUnitPrice.toFixed(2)} / {unit.toUpperCase()}).
                        </div>
                      )}
                      {retailMargin.profit < 0 && (Number(retailSellingPrice) > 0 || costPerBaseUnit > 0) && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          Warning: Retail Selling Price is below Cost Per Selling Unit (${retailMargin.unitCost.toFixed(2)}), resulting in negative profit (-${Math.abs(retailMargin.profit).toFixed(2)}).
                        </div>
                      )}
                    </div>
                  )}

                  {/* D. Wholesale Pricing */}
                  {sellingType !== 'retail' && (
                    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          D. Wholesale Pricing (Per Base Unit: {unit.toUpperCase()})
                        </div>
                        <span className="text-xs font-semibold text-primary tabular">
                          {wholesaleUnit.trim()
                            ? `1 ${wholesaleUnitDisplayName} (${safeWholesalePackFactor} ${unit.toUpperCase()}) = $${packPreviewPrice.toFixed(2)}`
                            : `1 ${unit.toUpperCase()} = $${(Number(wholesalePrice) || 0).toFixed(2)}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">
                            Wholesale Selling Price ($ / {unit.toUpperCase()}) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            required
                            value={wholesalePrice}
                            onChange={(e) => setWholesalePrice(e.target.value)}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">Connected Wholesale Unit</label>
                          <input
                            readOnly
                            value={
                              wholesaleUnit.trim()
                                ? `${wholesaleUnitDisplayName} (${wholesaleUnit.toUpperCase()}) · ${safeWholesalePackFactor}×`
                                : `Base Unit (${unit.toUpperCase()}) · 1×`
                            }
                            className="h-10 w-full rounded-lg border border-border bg-background/70 px-3 text-sm text-muted-foreground"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">
                            Minimum Wholesale Qty ({unit.toUpperCase()})
                          </label>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={minWholesaleQty}
                            onChange={(e) => setMinWholesaleQty(e.target.value)}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-foreground">
                            Minimum Wholesale Price ($ / {unit.toUpperCase()})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={minWholesalePrice}
                            onChange={(e) => setMinWholesalePrice(e.target.value)}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                          />
                        </div>
                      </div>

                      {Number(minWholesalePrice) > Number(wholesalePrice) && Number(wholesalePrice) > 0 && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          Minimum Wholesale Price (${Number(minWholesalePrice).toFixed(2)}) cannot exceed Wholesale Selling Price (${Number(wholesalePrice).toFixed(2)}).
                        </div>
                      )}
                      {Number(minWholesalePrice) > 0 && Number(minWholesalePrice) < costPerBaseUnit && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          Warning: Minimum Wholesale Price (${Number(minWholesalePrice).toFixed(2)}) is below Cost Per Base Unit (${costPerBaseUnit.toFixed(2)}).
                        </div>
                      )}
                      {wholesaleTierValidationError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          {wholesaleTierValidationError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-foreground cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowQuantityPricing}
                            onChange={(e) => setAllowQuantityPricing(e.target.checked)}
                            className="h-4 w-4 accent-primary cursor-pointer"
                          />
                          <span>Allow Quantity-Based Pricing (Wholesale Price Tiers)</span>
                        </label>
                        {allowQuantityPricing && (
                          <div className="flex items-center gap-2">
                            <BizButton
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setWholesaleTiers(createDefaultWholesaleTiers())}
                            >
                              Reset Sample Tiers
                            </BizButton>
                            <BizButton type="button" size="sm" variant="outline" onClick={addWholesaleTier}>
                              <Plus className="h-3.5 w-3.5" /> Add Tier
                            </BizButton>
                          </div>
                        )}
                      </div>

                      {allowQuantityPricing && (
                        <div className="rounded-xl border border-border bg-card overflow-x-auto">
                          <table className="w-full min-w-[600px] text-left border-collapse text-sm">
                            <thead>
                              <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                                <th className="py-2.5 px-3">Minimum Qty ({unit})</th>
                                <th className="py-2.5 px-3">Maximum Qty ({unit})</th>
                                <th className="py-2.5 px-3 text-right">Unit Price ($ / {unit})</th>
                                <th className="py-2.5 px-3 text-right">1 {wholesaleUnit.toUpperCase()} Price</th>
                                <th className="py-2.5 px-3 w-12" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {wholesaleTiers.map((tier, idx) => {
                                const isUnlimited = tier.maxQty === null || tier.maxQty === undefined;
                                return (
                                  <tr key={tier.id}>
                                    <td className="p-2">
                                      <input
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={tier.minQty}
                                        onChange={(e) =>
                                          setWholesaleTiers((prev) =>
                                            prev.map((x, i) =>
                                              i === idx ? { ...x, minQty: Math.max(1, Math.floor(Number(e.target.value) || 1)) } : x
                                            )
                                          )
                                        }
                                        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm tabular"
                                      />
                                    </td>
                                    <td className="p-2">
                                      <div className="flex items-center gap-2">
                                        {isUnlimited ? (
                                          <span className="h-9 flex-1 rounded-lg border border-border bg-muted/40 px-2.5 inline-flex items-center text-xs font-semibold text-muted-foreground">
                                            Unlimited
                                          </span>
                                        ) : (
                                          <input
                                            type="number"
                                            min={tier.minQty}
                                            step={1}
                                            value={tier.maxQty ?? ''}
                                            onChange={(e) =>
                                              setWholesaleTiers((prev) =>
                                                prev.map((x, i) =>
                                                  i === idx
                                                    ? { ...x, maxQty: Math.max(x.minQty, Math.floor(Number(e.target.value) || x.minQty)) }
                                                    : x
                                                )
                                              )
                                            }
                                            className="h-9 flex-1 rounded-lg border border-input bg-background px-2.5 text-sm tabular"
                                          />
                                        )}
                                        <label className="inline-flex items-center gap-1 text-xs text-muted-foreground cursor-pointer shrink-0">
                                          <input
                                            type="checkbox"
                                            checked={isUnlimited}
                                            onChange={(e) =>
                                              setWholesaleTiers((prev) =>
                                                prev.map((x, i) =>
                                                  i === idx
                                                    ? { ...x, maxQty: e.target.checked ? null : Math.max(x.minQty, x.minQty + 10) }
                                                    : x
                                                )
                                              )
                                            }
                                            className="h-3.5 w-3.5 accent-primary"
                                          />
                                          Unlimited
                                        </label>
                                      </div>
                                    </td>
                                    <td className="p-2">
                                      <input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={tier.unitPrice}
                                        onChange={(e) =>
                                          setWholesaleTiers((prev) =>
                                            prev.map((x, i) =>
                                              i === idx ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) } : x
                                            )
                                          )
                                        }
                                        className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-right tabular"
                                      />
                                    </td>
                                    <td className="p-2 text-right text-xs font-semibold text-primary tabular">
                                      ${(Number(tier.unitPrice || 0) * safeWholesalePackFactor).toFixed(2)}
                                    </td>
                                    <td className="p-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setWholesaleTiers((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                                        }
                                        className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border overflow-x-auto">
                    <table className="w-full min-w-[740px] text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                          <th className="py-2.5 px-3">Variant Name</th>
                          <th className="py-2.5 px-3">Variant SKU</th>
                          <th className="py-2.5 px-3 text-right">Purchase Cost</th>
                          <th className="py-2.5 px-3 text-right">Retail Price</th>
                          <th className="py-2.5 px-3 text-right">Wholesale Price</th>
                          <th className="py-2.5 px-3 text-right">Stock ({unit})</th>
                          <th className="py-2.5 px-3 w-12" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {variants.map((v, idx) => (
                          <tr key={v.id}>
                            <td className="p-2">
                              <input
                                value={v.name}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                                }
                                placeholder="e.g. 500g / Blue / Large"
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                value={v.sku}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)))
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-mono"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={v.purchasePrice ?? 0}
                                onChange={(e) =>
                                  setVariants((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, purchasePrice: Number(e.target.value) || 0 } : x))
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-right tabular"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={v.price}
                                onChange={(e) =>
                                  setVariants((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, price: Number(e.target.value) || 0 } : x))
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-right tabular"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={v.wholesalePrice ?? v.price}
                                onChange={(e) =>
                                  setVariants((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, wholesalePrice: Number(e.target.value) || 0 } : x))
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-right tabular"
                              />
                            </td>
                            <td className="p-2">
                              <input
                                type="number"
                                min={0}
                                value={v.stock}
                                onChange={(e) =>
                                  setVariants((prev) =>
                                    prev.map((x, i) => (i === idx ? { ...x, stock: Math.max(0, Number(e.target.value) || 0) } : x))
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-right tabular"
                              />
                            </td>
                            <td className="p-2 text-center">
                              <button
                                type="button"
                                onClick={() => setVariants((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))}
                                className="h-8 w-8 rounded-lg text-rose-500 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <BizButton
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        {
                          id: `var-${Date.now().toString(36)}`,
                          name: '',
                          sku: `${sku}-V${prev.length + 1}`,
                          purchasePrice: costPerBaseUnit,
                          price: retailBaseUnitPrice,
                          wholesalePrice: Number(wholesalePrice) || 0,
                          stock: 0,
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Variant
                  </BizButton>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. Tax Configuration & Inventory */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenTaxInventory((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <Percent className="h-4 w-4 text-primary" />
              4. Tax Configuration &amp; Inventory
            </span>
            {openTaxInventory ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openTaxInventory && (
            <div className="p-5 sm:p-6 space-y-6">
              {/* E. Tax Configuration */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Tax Configuration
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Apply Tax</label>
                    <select
                      value={applyTax ? 'yes' : 'no'}
                      onChange={(e) => {
                        const yes = e.target.value === 'yes';
                        setApplyTax(yes);
                        if (!yes) setTaxType('none');
                        else if (taxType === 'none') setTaxType('exclusive');
                      }}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Tax Type</label>
                    <select
                      value={applyTax ? taxType : 'none'}
                      disabled={!applyTax}
                      onChange={(e) => {
                        const val = e.target.value as 'exclusive' | 'inclusive' | 'none';
                        setTaxType(val);
                        if (val === 'none') setApplyTax(false);
                      }}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground disabled:opacity-50"
                    >
                      <option value="exclusive">Exclusive</option>
                      <option value="inclusive">Inclusive</option>
                      <option value="none">Exempt</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Tax Rate (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      disabled={!applyTax || taxType === 'none'}
                      value={applyTax && taxType !== 'none' ? taxRate : '0'}
                      onChange={(e) => setTaxRate(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Live Tax Calculation Preview */}
                <div className="rounded-xl border border-border bg-muted/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-muted-foreground font-medium">
                    {!applyTax || taxType === 'none'
                      ? 'Tax disabled (Exempt): No tax will be added.'
                      : taxType === 'inclusive'
                      ? `Inclusive (${Number(taxRate) || 0}%): Tax = Total × ${Number(taxRate) || 0} / (100 + ${Number(taxRate) || 0})`
                      : `Exclusive (${Number(taxRate) || 0}%): Tax = Subtotal × ${Number(taxRate) || 0} / 100`}
                  </span>
                  <div className="flex flex-wrap items-center gap-4 tabular text-foreground">
                    <span>
                      Subtotal: <strong>${taxPreview.subtotal.toFixed(2)}</strong>
                    </span>
                    <span>
                      Tax: <strong className="text-primary">${taxPreview.taxAmount.toFixed(2)}</strong>
                    </span>
                    <span>
                      Total: <strong>${taxPreview.total.toFixed(2)}</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* F. Inventory Configuration */}
              <div className="space-y-4 pt-2 border-t border-border">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Inventory Configuration
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-foreground">
                        {isEdit ? `Current Stock (${unit})` : 'Opening Stock'} <span className="text-rose-500">*</span>
                      </label>
                      {!isEdit && (
                        <span className="text-[11px] font-semibold text-primary tabular">
                          = {convertedBaseStock} {unit}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        required={productType === 'single'}
                        disabled={!trackInventory || productType === 'variable'}
                        value={productType === 'variable' ? String(variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)) : openingStock}
                        onChange={(e) => setOpeningStock(e.target.value)}
                        className="h-10 flex-1 min-w-0 rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground disabled:opacity-50"
                      />
                      {!isEdit && productType === 'single' && (
                        <select
                          disabled={!trackInventory}
                          value={openingStockUnit}
                          onChange={(e) => setOpeningStockUnit(e.target.value)}
                          className="h-10 w-24 rounded-lg border border-input bg-background px-2 text-xs font-semibold text-foreground disabled:opacity-50"
                        >
                          {allSelectableUnitOptions.map((u) => (
                            <option key={u.short} value={u.short}>{u.short.toUpperCase()}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Minimum Stock ({unit})</label>
                    <input
                      type="number"
                      min={0}
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Reorder Level ({unit})</label>
                    <input
                      type="number"
                      min={0}
                      value={reorderLevel}
                      onChange={(e) => setReorderLevel(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Maximum Stock ({unit})</label>
                    <input
                      type="number"
                      min={0}
                      value={maxStock}
                      onChange={(e) => setMaxStock(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular text-foreground"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-xs font-semibold text-foreground">Stock Location (Aisle / Shelf / Bin)</label>
                    <input
                      value={stockLocation}
                      onChange={(e) => setStockLocation(e.target.value)}
                      placeholder="e.g. Zone B · Rack 4 · Shelf 2"
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Track Inventory</label>
                    <select
                      value={trackInventory ? 'yes' : 'no'}
                      onChange={(e) => setTrackInventory(e.target.value === 'yes')}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Track Batch</label>
                    <select
                      value={trackBatch ? 'yes' : 'no'}
                      onChange={(e) => setTrackBatch(e.target.value === 'yes')}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Track Expiry</label>
                    <select
                      value={trackExpiry ? 'yes' : 'no'}
                      onChange={(e) => setTrackExpiry(e.target.value === 'yes')}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>
                </div>

                {trackInventory && (
                  <div className="rounded-xl border border-border bg-muted/20 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                      <span>
                        Stock Status:{' '}
                        <strong
                          className={
                            convertedBaseStock <= 0
                              ? 'text-rose-600'
                              : convertedBaseStock <= Number(minStock || 0)
                              ? 'text-amber-600'
                              : convertedBaseStock <= Number(reorderLevel || 0)
                              ? 'text-amber-600'
                              : Number(maxStock || 0) > 0 && convertedBaseStock > Number(maxStock || 0)
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }
                        >
                          {convertedBaseStock <= 0
                            ? 'Out of Stock'
                            : convertedBaseStock <= Number(minStock || 0)
                            ? 'Low Stock Alert'
                            : convertedBaseStock <= Number(reorderLevel || 0)
                            ? 'Reorder Alert'
                            : Number(maxStock || 0) > 0 && convertedBaseStock > Number(maxStock || 0)
                            ? 'Above Maximum Stock'
                            : 'Healthy Stock'}
                        </strong>
                      </span>
                      {Number(maxStock || 0) > 0 && Number(minStock || 0) > Number(maxStock || 0) && (
                        <span className="text-rose-600 font-semibold">
                          (Minimum Stock exceeds Maximum Stock)
                        </span>
                      )}
                    </div>
                    <span className="text-muted-foreground tabular">
                      Min: {Number(minStock || 0)} · Reorder: {Number(reorderLevel || 0)} · Max: {Number(maxStock || 0)} {unit.toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 5. Product Images */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenImages((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <ImagePlus className="h-4 w-4 text-primary" />
              5. Product Images
            </span>
            {openImages ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openImages && (
            <div className="p-5 sm:p-6 space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleMultiFileChange}
                className="hidden"
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingImages(true);
                }}
                onDragLeave={() => setIsDraggingImages(false)}
                onDrop={handleImageDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                  isDraggingImages
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-muted/20 hover:border-primary/60 hover:bg-muted/35'
                }`}
              >
                <Upload className="h-6 w-6 text-primary mx-auto mb-2" />
                <div className="text-sm font-semibold text-foreground">
                  Drag and drop product images here, or click to browse
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Supports multiple PNG, JPG, or WEBP uploads. The first image is used as the main catalog thumbnail.
                </div>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {images.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className={`group relative rounded-xl border bg-card overflow-hidden flex flex-col ${
                        idx === 0 ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                      }`}
                    >
                      <div className="h-28 w-full bg-muted/20 overflow-hidden">
                        <img src={imgUrl} alt={`Product ${idx + 1}`} className="h-full w-full object-cover" />
                      </div>
                      {idx === 0 ? (
                        <span className="w-full py-1 px-2 bg-primary text-primary-foreground text-[10px] font-bold text-center inline-flex items-center justify-center gap-1">
                          <Star className="h-3 w-3 fill-current" />
                          Main Image
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAsMainImage(idx)}
                          className="w-full py-1 px-2 bg-muted/60 hover:bg-primary hover:text-primary-foreground text-[10px] font-semibold text-foreground transition-colors cursor-pointer"
                        >
                          Set as Main
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Remove image"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 h-5 w-5 rounded bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 max-w-lg">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste product image URL (https://...)"
                  className="h-9 flex-1 rounded-lg border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
                />
                <BizButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const clean = imageUrlInput.trim();
                    if (!clean) return;
                    setImages((prev) => [...prev, clean]);
                    setImageUrlInput('');
                  }}
                >
                  Add URL
                </BizButton>
              </div>
            </div>
          )}
        </div>

        {/* 6. Additional Information */}
        <div className="gp-card overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenAdditional((v) => !v)}
            className="w-full px-5 py-4 border-b border-border flex items-center justify-between text-left bg-card hover:bg-muted/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[15px] font-bold text-foreground">
              <List className="h-4 w-4 text-primary" />
              6. Additional Information
            </span>
            {openAdditional ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>

          {openAdditional && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Preferred Supplier</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">None</option>
                    {s.suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>{sup.company || sup.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Manufacturer</label>
                  <input
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    placeholder="e.g. Al-Watania / Nestle"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Warranty</label>
                  <select
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="">No Warranty</option>
                    <option value="3 Months">3 Months</option>
                    <option value="6 Months">6 Months</option>
                    <option value="1 Year">1 Year</option>
                    <option value="2 Years">2 Years</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Product Weight</label>
                  <input
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="e.g. 10 kg / 500 g"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-semibold text-foreground">Product Dimensions</label>
                  <input
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="e.g. 40 × 30 × 20 cm"
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                  />
                </div>
              </div>

              {trackExpiry && (
                <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Expiry Tracking Dates
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Manufacturing Date</label>
                      <input
                        type="date"
                        value={manufacturedDate}
                        onChange={(e) => setManufacturedDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Expiry Date</label>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                      />
                    </div>
                  </div>
                </div>
              )}

              {trackBatch && (
                <div className="rounded-xl border border-sky-200/80 dark:border-sky-800/50 bg-sky-50/40 dark:bg-sky-950/20 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    Batch Tracking Information
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Initial Batch / Lot Number</label>
                      <input
                        value={batchNo}
                        onChange={(e) => setBatchNo(e.target.value)}
                        placeholder="e.g. LOT-2026-01"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-mono text-foreground"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Batch Notes</label>
                      <input
                        value={batchInfo}
                        onChange={(e) => setBatchInfo(e.target.value)}
                        placeholder="Optional supplier lot or inspection note"
                        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={() => navigate('/business/products/all')}
            className="h-10 px-5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {!isEdit && (
            <button
              type="button"
              onClick={() => submitProduct(true)}
              className="h-10 px-5 rounded-lg border border-primary text-primary bg-background hover:bg-primary/5 text-sm font-semibold transition-colors cursor-pointer"
            >
              Save &amp; Add New
            </button>
          )}
          <button
            type="submit"
            className="h-10 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer"
          >
            {isEdit ? 'Update Product' : 'Save Product'}
          </button>
        </div>
      </form>

      {/* Quick Add New Category Modal */}
      <ModalDialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title="Add New Category"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateCategory} className="space-y-3.5">
          <BizInput
            label="Category Name *"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="e.g. Frozen Foods"
            required
          />
          <div className="space-y-1.5">
            <label className="gp-label">Category Image</label>
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/25 p-3">
              <div className="h-14 w-14 rounded-xl border border-border bg-background overflow-hidden flex items-center justify-center shrink-0">
                {newCatImage ? (
                  <img src={newCatImage} alt="Category preview" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {newCatImage ? 'Change image' : 'Upload image'}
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
                        setNewCatImage(await readImageAsDataUrl(file));
                      } catch {
                        toast.error('Failed to load image');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {newCatImage && (
                  <button
                    type="button"
                    onClick={() => setNewCatImage('')}
                    className="px-2.5 py-1.5 rounded-lg border border-border text-xs font-semibold text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setCatModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Create Category</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Add Warehouse Modal */}
      <ModalDialog
        open={whModalOpen}
        onClose={() => setWhModalOpen(false)}
        title="Add Warehouse"
        subtitle="Warehouses added here become selectable immediately in Product Add and Stock Transfers."
      >
        <form onSubmit={handleCreateWarehouse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Warehouse Name *"
              required
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder="e.g. Dry Goods Depot"
            />
            <BizSelect label="Branch" value={whBranchId} onChange={(e) => setWhBranchId(e.target.value)}>
              {s.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </BizSelect>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Location / District *"
              required
              value={whLocation}
              onChange={(e) => setWhLocation(e.target.value)}
              placeholder="e.g. Jigjiga Yar, Hargeisa"
            />
            <BizInput
              label="Manager"
              value={whManager}
              onChange={(e) => setWhManager(e.target.value)}
              placeholder="e.g. Mohamed Ali"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Phone"
              value={whPhone}
              onChange={(e) => setWhPhone(e.target.value)}
              placeholder="+252 63 000 0000"
            />
            <BizSelect label="Status" value={whStatus} onChange={(e) => setWhStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <BizInput
            label="Notes"
            value={whNotes}
            onChange={(e) => setWhNotes(e.target.value)}
            placeholder="Optional capacity, rack, or cold-storage notes"
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setWhModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Save Warehouse</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Add Brand Modal */}
      <ModalDialog
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title="Add Brand"
        subtitle="Only registered active brands appear in the Product Add / Edit Brand selector."
      >
        <form onSubmit={handleCreateBrand} className="space-y-4">
          <BizInput
            label="Brand Name *"
            required
            value={newBrandName}
            onChange={(e) => setNewBrandName(e.target.value)}
            placeholder="e.g. Royal Pearl, Nestle, Pepsi"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Country *"
              required
              value={newBrandCountry}
              onChange={(e) => setNewBrandCountry(e.target.value)}
              placeholder="e.g. Somaliland, UAE"
            />
            <BizSelect label="Status" value={newBrandStatus} onChange={(e) => setNewBrandStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <BizInput
            label="Notes"
            value={newBrandNotes}
            onChange={(e) => setNewBrandNotes(e.target.value)}
            placeholder="Optional manufacturer or distributor notes"
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setBrandModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Save Brand</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Add Wholesale Pack Unit Modal */}
      <ModalDialog
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        title="Add Wholesale Pack Unit"
        subtitle="Configure pack units available in Add Product and Sales Invoice unit dropdowns."
      >
        <form onSubmit={handleCreatePackUnit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Pack Unit Name *"
              required
              value={packName}
              onChange={(e) => setPackName(e.target.value)}
              placeholder="e.g. Carton, Master Box, Bundle"
            />
            <BizInput
              label="Short Code *"
              required
              value={packShort}
              onChange={(e) => setPackShort(e.target.value)}
              placeholder="e.g. ctn, box, pack"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizSelect label="Unit Category" value={packUnitCategory} onChange={(e) => setPackUnitCategory(e.target.value)}>
              <option value="Wholesale Packaging">Wholesale Packaging</option>
              <option value="Packaging">Packaging</option>
              <option value="Bulk">Bulk</option>
            </BizSelect>
            <BizSelect label="Default Base Unit *" value={packBaseUnitShort} onChange={(e) => setPackBaseUnitShort(e.target.value)}>
              {normalizedUnits.map((u) => (
                <option key={u.id} value={u.short}>
                  {u.name} ({u.short})
                </option>
              ))}
            </BizSelect>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label={`Default Units Per ${(packShort || 'pack').toUpperCase()} *`}
              type="number"
              min={1}
              step={1}
              required
              value={packFactor}
              onChange={(e) => setPackFactor(e.target.value)}
            />
            <BizSelect label="Status" value={packStatus} onChange={(e) => setPackStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <div className="rounded-lg bg-muted/40 border border-border px-3 py-2 text-xs text-muted-foreground tabular">
            Preview: <strong className="text-foreground">1 {(packShort || 'PACK').toUpperCase()}</strong> ={' '}
            <strong className="text-primary">{Math.max(1, Number(packFactor) || 1)}</strong> {packBaseUnitShort}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setPackModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Save Pack Unit</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Quick Add Measurement Unit Modal */}
      <ModalDialog
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title="Add Measurement Unit"
        subtitle="Create a new Base or Measurement unit for Count, Weight, Volume, or Length."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateUnit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Unit Name *"
              required
              value={newUnitName}
              onChange={(e) => setNewUnitName(e.target.value)}
              placeholder="e.g. Bottle, Gram, Liter"
            />
            <BizInput
              label="Short Code *"
              required
              value={newUnitShort}
              onChange={(e) => setNewUnitShort(e.target.value)}
              placeholder="e.g. btl, g, ltr"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizSelect label="Unit Type" value={newUnitCat} onChange={(e) => setNewUnitCat(e.target.value)}>
              {unitCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </BizSelect>
            <BizInput
              label="Default Factor"
              type="number"
              min={0.0001}
              step="any"
              value={newUnitFactor}
              onChange={(e) => setNewUnitFactor(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setUnitModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">Save Unit</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

type ProductDetailTab = 'description' | 'files' | 'insights' | 'inventory';

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { app, fm, logAudit } = useBusiness();
  const { scopedState } = scopeStateToBranch(app.state);
  const prod = (id ? app.state.products.find((p) => p.id === id) : undefined) || scopedState.products[0] || app.state.products[0];
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<ProductDetailTab>('description');
  const addImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActivePhotoIdx(0);
  }, [prod?.id]);

  if (!prod) {
    return (
      <EmptyState
        title="Product not found"
        description="The requested catalog SKU does not exist."
        action={<BizButton onClick={() => navigate('/business/products/all')}>Back to products</BizButton>}
      />
    );
  }

  const category = app.state.categories.find((c) => c.id === prod.categoryId)?.name || 'General';
  const supplier = app.state.suppliers.find((s) => s.id === prod.supplierId);
  const warehouseObj = app.state.warehouses.find((w) => w.id === prod.warehouseId);
  const warehouse = warehouseObj?.name || 'Main Warehouse';
  const warehouseAddress = warehouseObj?.location || app.state.business.address || app.state.business.city || 'Main Branch';
  const movements = scopedState.stockMovements.filter((m) => m.productId === prod.id);
  const soldQty = scopedState.sales
    .filter((sale) => sale.status !== 'cancelled' && sale.orderStatus !== 'cancelled' && sale.orderStatus !== 'draft')
    .reduce(
      (sum, sale) =>
        sum +
        sale.items
          .filter((it) => it.productId === prod.id)
          .reduce((s2, it) => s2 + (it.baseQty ?? it.qty * (it.unitFactor || 1)), 0),
      0
    );
  const margin = prod.price > 0 ? Math.round(((prod.price - prod.purchasePrice) / prod.price) * 100) : 0;
  const gallery = prod.images && prod.images.length > 0 ? prod.images : prod.image ? [prod.image] : [];
  const selectedPhoto = gallery[activePhotoIdx] || gallery[0];
  const stockState = getStockState(prod);
  const packFactor = Math.max(1, Number(prod.unitsPerPack) || 1);
  const availablePacks = prod.wholesaleUnit ? Math.floor(prod.stock / packFactor) : 0;
  const reorderMax = Math.max(prod.reorderLevel * 3, prod.stock, 1);

  const stockLabel = stockState === 'out' ? 'Out of Stock' : stockState === 'low' ? 'Low Stock' : 'In Stock';
  const stockBadgeClass =
    stockState === 'out'
      ? 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
      : stockState === 'low'
      ? 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
  const stockDotClass =
    stockState === 'out' ? 'bg-rose-500' : stockState === 'low' ? 'bg-amber-500' : 'bg-emerald-500';

  const handleAddGalleryFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    try {
      const encoded = await Promise.all(files.map((f) => readImageAsDataUrl(f)));
      const nextImages = [...gallery, ...encoded];
      app.upsertProduct({
        ...prod,
        image: prod.image || nextImages[0] || '',
        images: nextImages,
      });
      setActivePhotoIdx(nextImages.length - encoded.length);
      logAudit('Product Images Updated', 'Products', `Added ${encoded.length} image(s) to ${prod.name}`);
      toast.success(`Added ${encoded.length} image${encoded.length > 1 ? 's' : ''}`);
    } catch {
      toast.error('Failed to process selected image');
    }
  };

  const handleRemoveGalleryImage = (idx: number) => {
    const nextImages = gallery.filter((_, i) => i !== idx);
    app.upsertProduct({
      ...prod,
      image: nextImages[0] || '',
      images: nextImages,
    });
    setActivePhotoIdx((prev) => Math.max(0, Math.min(prev, nextImages.length - 1)));
    toast.success('Image removed');
  };

  const statTiles = [
    {
      label: 'Retail Price',
      value: fm(prod.price),
      hint: `Per ${prod.unit}`,
      icon: ShoppingCart,
      cardClass: 'bg-sky-50/75 border-sky-200/70 dark:bg-sky-950/25 dark:border-sky-800/40',
      iconClass: 'bg-sky-100 text-sky-600 dark:bg-sky-900/50 dark:text-sky-300',
      valueClass: 'text-foreground',
    },
    {
      label: 'Wholesale Price',
      value: fm(prod.wholesalePrice || prod.price),
      hint:
        prod.wholesaleUnit && packFactor > 1
          ? `1 ${prod.wholesaleUnit} = ${fm((prod.wholesalePrice || prod.price) * packFactor)}`
          : `Per ${prod.unit}`,
      icon: Tag,
      cardClass: 'bg-orange-50/75 border-orange-200/70 dark:bg-orange-950/25 dark:border-orange-800/40',
      iconClass: 'bg-orange-100 text-orange-600 dark:bg-orange-900/50 dark:text-orange-300',
      valueClass: 'text-orange-600 dark:text-orange-400',
    },
    {
      label: 'Purchase Cost',
      value: fm(prod.purchasePrice),
      hint: `Min ${fm(prod.minPrice)}`,
      icon: Wallet,
      cardClass: 'bg-emerald-50/75 border-emerald-200/70 dark:bg-emerald-950/25 dark:border-emerald-800/40',
      iconClass: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-300',
      valueClass: 'text-foreground',
    },
    {
      label: 'Available / Sold',
      value: `${prod.stock} / ${soldQty} ${prod.unit}`,
      hint: `${prod.reserved || 0} reserved`,
      icon: Package,
      cardClass: 'bg-violet-50/75 border-violet-200/70 dark:bg-violet-950/25 dark:border-violet-800/40',
      iconClass: 'bg-violet-100 text-violet-600 dark:bg-violet-900/50 dark:text-violet-300',
      valueClass: 'text-violet-700 dark:text-violet-300',
    },
    {
      label: 'Gross Margin',
      value: `${margin}%`,
      hint: prod.taxRate ? `${prod.taxRate}% tax` : 'Tax exempt',
      icon: Percent,
      cardClass: 'bg-teal-50/75 border-teal-200/70 dark:bg-teal-950/25 dark:border-teal-800/40',
      iconClass: 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-300',
      valueClass: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  const healthRows = [
    { icon: Hash, label: 'SKU Code', value: prod.sku, mono: true },
    { icon: Barcode, label: 'Barcode', value: prod.barcode || '—', mono: Boolean(prod.barcode) },
    { icon: Layers, label: 'Category', value: category },
    { icon: Tag, label: 'Brand', value: prod.brand || '—' },
    { icon: Building2, label: 'Warehouse', value: warehouse },
    { icon: Truck, label: 'Supplier', value: supplier?.company || supplier?.name || '—' },
    { icon: PackageCheck, label: 'Reorder Level', value: `${prod.reorderLevel} ${prod.unit}` },
    { icon: ShieldCheck, label: 'Warranty', value: prod.warranty || 'None' },
    ...(prod.expiryDate ? [{ icon: Calendar, label: 'Expiry Date', value: bizDate(prod.expiryDate) }] : []),
    {
      icon: RefreshCw,
      label: 'Tracking',
      value: [prod.batch ? 'Batch' : null, prod.expiry ? 'Expiry' : null].filter(Boolean).join(', ') || 'Standard',
    },
  ];

  const tabs: { id: ProductDetailTab; label: string }[] = [
    { id: 'description', label: 'Description' },
    { id: 'files', label: 'Files' },
    { id: 'insights', label: 'Insights' },
    { id: 'inventory', label: 'Inventory' },
  ];

  const orderHistory = [
    ...scopedState.purchases
      .filter((po) => po.items.some((it) => it.productId === prod.id))
      .map((po) => ({
        id: po.id,
        number: po.number,
        route: `/business/purchases/detail/${po.id}`,
      })),
    ...scopedState.sales
      .filter((sale) => sale.items.some((it) => it.productId === prod.id))
      .map((sale) => ({
        id: sale.id,
        number: sale.number,
        route: `/business/sales/detail/${sale.id}`,
      })),
  ].slice(0, 8);

  const profitPerUnit = +(prod.price - prod.purchasePrice).toFixed(2);
  const barcodeCode = prod.barcode || prod.sku || '8624125836954';

  const specRows: { label: string; value: React.ReactNode }[] = [
    {
      label: 'Description',
      value: prod.description || 'No description provided for this product.',
    },
    {
      label: 'Total be packed',
      value: `${stockLabel} (${prod.stock} ${prod.unit})`,
    },
    {
      label: 'Category',
      value: category,
    },
    {
      label: 'Type',
      value: sellingTypeLabel(prod.sellingType),
    },
    {
      label: 'Variant',
      value: prod.variants && prod.variants.length > 0 ? String(prod.variants.length) : 'Standard',
    },
    {
      label: 'Sales Price (MSRP)',
      value: <span className="tabular font-medium">{fm(prod.price)}</span>,
    },
    {
      label: 'Cost per item (COG)',
      value: <span className="tabular font-medium">{fm(prod.purchasePrice)}</span>,
    },
    {
      label: 'Profit',
      value: (
        <span className={`tabular font-medium ${profitPerUnit >= 0 ? 'text-foreground' : 'text-rose-600'}`}>
          {fm(profitPerUnit)}
        </span>
      ),
    },
    {
      label: 'Margin (%)',
      value: <span className="tabular font-medium">{margin}%</span>,
    },
    {
      label: 'Warehouse',
      value: warehouse,
    },
    {
      label: 'Warehouse address',
      value: warehouseAddress,
    },
  ];

  const renderImagesCard = () => (
    <section className="gp-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ImagePlus className="h-4 w-4 text-primary shrink-0" />
          <h2 className="text-[15px] font-bold text-foreground truncate">Product Images</h2>
        </div>
        <span className="text-xs font-medium text-muted-foreground tabular shrink-0">
          {gallery.length} {gallery.length === 1 ? 'image' : 'images'}
        </span>
      </div>
      <div className="p-5">
        <input
          ref={addImageInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleAddGalleryFiles}
          className="hidden"
        />
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="h-48 w-full sm:w-52 rounded-2xl border border-border bg-muted/20 overflow-hidden flex items-center justify-center shrink-0 p-2">
            {selectedPhoto ? (
              <img src={selectedPhoto} alt={prod.name} className="h-full w-full object-contain rounded-xl" />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
                <Package className="h-9 w-9 opacity-45" />
                <span>No product image</span>
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex flex-wrap gap-3">
              {gallery.map((g, i) => (
                <div key={i} className="relative group">
                  <button
                    type="button"
                    onClick={() => setActivePhotoIdx(i)}
                    className={`h-18 w-18 rounded-xl border bg-background overflow-hidden p-1 cursor-pointer transition-all ${
                      activePhotoIdx === i
                        ? 'border-primary ring-2 ring-primary/25 shadow-sm'
                        : 'border-border opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img src={g} alt={`${prod.name} ${i + 1}`} className="h-full w-full object-contain rounded-lg" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => handleRemoveGalleryImage(i)}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => addImageInputRef.current?.click()}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-border bg-card hover:bg-muted/60 text-xs font-semibold text-foreground transition-colors cursor-pointer"
              >
                <PlusCircle className="h-4 w-4 text-muted-foreground" />
                Add More Images
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  const renderMovementsCard = () => (
    <section className="gp-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ArrowLeftRight className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
          <h2 className="text-[15px] font-bold text-foreground truncate">Stock Movements Timeline</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-medium text-muted-foreground tabular">
            {movements.length} event{movements.length === 1 ? '' : 's'}
          </span>
          <BizButton variant="outline" size="sm" onClick={() => navigate('/business/inventory/adjustments')}>
            Adjust Stock
          </BizButton>
        </div>
      </div>
      {movements.length === 0 ? (
        <div className="p-6 text-xs text-muted-foreground">
          No stock adjustments, purchases, or sales movements recorded for this SKU yet.
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {movements.map((m, idx) => {
            const isPositive = m.qty >= 0;
            const titleType = m.type ? m.type.charAt(0).toUpperCase() + m.type.slice(1) : 'Movement';
            return (
              <div key={m.id} className="relative pl-6 flex items-start justify-between gap-4">
                {idx < movements.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[5px] top-4 bottom-[-18px] w-0.5 bg-sky-500/25"
                  />
                )}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 h-3 w-3 rounded-full bg-sky-500 ring-4 ring-sky-500/15"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-foreground break-words">
                    {titleType} - <span className="font-mono">{m.reference}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {bizDate(m.date)} · {m.warehouse || warehouse} · {m.user || 'Staff'}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold tabular shrink-0 ${
                    isPositive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300'
                  }`}
                >
                  {isPositive ? `+${m.qty}` : m.qty} {prod.unit}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderInventoryHealthCard = () => (
    <section className="gp-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border/80 flex items-center gap-2">
        <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <h2 className="text-[15px] font-bold text-foreground">Inventory Health</h2>
      </div>
      <div className="p-5 space-y-5">
        <ProgressMeter
          label="Stock vs Reorder Target"
          valueLabel={`${prod.stock} / ${reorderMax} ${prod.unit}`}
          value={prod.stock}
          max={reorderMax}
          tone={stockState === 'out' ? 'danger' : stockState === 'low' ? 'warning' : 'success'}
        />

        <dl className="divide-y divide-border/70 border-t border-border/70">
          {healthRows.map((row, idx) => {
            const IconComp = row.icon;
            return (
              <div key={idx} className="py-3 flex items-center justify-between gap-3 text-sm">
                <dt className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground shrink-0">
                  <IconComp className="h-3.5 w-3.5 text-muted-foreground/80 shrink-0" />
                  <span>{row.label}</span>
                </dt>
                <dd
                  className={`text-right text-[13px] font-bold text-foreground break-words min-w-0 ${
                    row.mono ? 'font-mono tabular' : 'tabular'
                  }`}
                >
                  {row.value || '—'}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );

  return (
    <div className="gp-card p-6 sm:p-8 space-y-6">
      {/* Top Header: Title/SKU/Status/Price on Left, Barcode + Print on Right */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground break-words">
              {prod.name}
            </h1>
            <button
              type="button"
              onClick={() => navigate('/business/products/all')}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-border bg-card hover:bg-muted text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer print:hidden"
            >
              <ArrowLeft className="h-3 w-3" />
              Products
            </button>
          </div>
          <div className="text-sm text-muted-foreground font-medium">#{prod.sku}</div>
          <div className="flex items-center gap-3 pt-1">
            <span className="text-xs font-medium text-muted-foreground w-24">Status</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${stockBadgeClass}`}
            >
              {stockLabel}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground w-24">Price (MSRP)</span>
            <span className="text-sm font-bold text-foreground tabular">{fm(prod.price)}</span>
          </div>
        </div>

        {/* Right: Barcode Card + Print Icon */}
        <div className="inline-flex items-center gap-4 rounded-lg border border-border bg-card px-5 py-3 self-start shrink-0">
          <div className="flex flex-col items-center">
            <svg width="160" height="44" viewBox="0 0 160 44" className="text-foreground">
              {Array.from({ length: 34 }, (_, idx) => {
                const w = ((barcodeCode.charCodeAt(idx % barcodeCode.length) + idx) % 3) + 1;
                return <rect key={idx} x={6 + idx * 4.4} y={2} width={w} height={38} fill="currentColor" />;
              })}
            </svg>
            <span className="text-[11px] font-mono tracking-wider text-foreground mt-1">{barcodeCode}</span>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            title="Print Product Detail"
            aria-label="Print Product Detail"
            className="h-8 w-8 rounded-md hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer print:hidden"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs Row + Edit Button */}
      <div className="flex items-center justify-between gap-4 border-b border-border">
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer -mb-px ${
                  active
                    ? 'border-foreground text-foreground'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => navigate(`/business/products/edit/${prod.id}`)}
          className="mb-2 h-8 px-3.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground transition-colors cursor-pointer shrink-0 print:hidden"
        >
          Edit
        </button>
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Left Column */}
        <div className="min-w-0 space-y-6">
          {activeTab === 'description' && (
            <div className="rounded-lg border border-border overflow-hidden bg-card">
              <table className="w-full text-sm border-collapse">
                <tbody className="divide-y divide-border">
                  {specRows.map((row) => (
                    <tr key={row.label} className="align-top">
                      <td className="py-3.5 px-4 w-[210px] text-[13px] text-muted-foreground border-r border-border">
                        {row.label}
                      </td>
                      <td className="py-3.5 px-4 text-[13px] font-medium text-foreground leading-relaxed">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'files' && renderImagesCard()}

          {activeTab === 'insights' && (
            <>
              {renderMovementsCard()}
              {prod.allowQuantityPricing && prod.wholesaleTiers && prod.wholesaleTiers.length > 0 && (
                <DetailSection title="Wholesale Price Tiers" subtitle="Automatic quantity-based pricing rules" noPadding>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                          <th className="py-2.5 px-4">Minimum Qty</th>
                          <th className="py-2.5 px-4">Maximum Qty</th>
                          <th className="py-2.5 px-4 text-right">Unit Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {prod.wholesaleTiers.map((tier) => (
                          <tr key={tier.id}>
                            <td className="py-2.5 px-4 tabular">{tier.minQty} {prod.unit}</td>
                            <td className="py-2.5 px-4 tabular">{tier.maxQty === null ? 'Unlimited' : `${tier.maxQty} ${prod.unit}`}</td>
                            <td className="py-2.5 px-4 text-right tabular font-semibold text-primary">{fm(tier.unitPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DetailSection>
              )}
            </>
          )}

          {activeTab === 'inventory' && (
            <>
              {renderInventoryHealthCard()}
              {prod.variants && prod.variants.length > 0 && (
                <DetailSection title="Product Variations" subtitle={`${prod.variants.length} active variants`} noPadding>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border text-xs font-semibold text-muted-foreground">
                          <th className="py-2.5 px-4">Variant</th>
                          <th className="py-2.5 px-4">SKU</th>
                          <th className="py-2.5 px-4 text-right">Retail</th>
                          <th className="py-2.5 px-4 text-right">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {prod.variants.map((v) => (
                          <tr key={v.id}>
                            <td className="py-2.5 px-4 font-semibold text-foreground">{v.name}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-muted-foreground">{v.sku || '—'}</td>
                            <td className="py-2.5 px-4 text-right tabular font-semibold">{fm(v.price)}</td>
                            <td className="py-2.5 px-4 text-right tabular">{v.stock ?? 0} {prod.unit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DetailSection>
              )}
            </>
          )}
        </div>

        {/* Right Column: Image Showcase + Carousel Controls + Product Order History */}
        <aside className="space-y-6 min-w-0">
          <div className="space-y-4">
            <div className="h-60 w-full rounded-xl border border-border bg-muted/30 overflow-hidden flex items-center justify-center p-4">
              {selectedPhoto ? (
                <img src={selectedPhoto} alt={prod.name} className="h-full w-full object-contain rounded-lg" />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
                  <Package className="h-10 w-10 opacity-40" />
                  <span>No product image</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 px-2">
              <button
                type="button"
                aria-label="Previous image"
                disabled={gallery.length <= 1}
                onClick={() => setActivePhotoIdx((i) => (i - 1 + gallery.length) % Math.max(1, gallery.length))}
                className="h-8 w-8 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center min-w-0">
                <div className="text-sm font-bold text-foreground truncate">{prod.name}</div>
                <div className="text-xs text-muted-foreground truncate">{category}</div>
              </div>
              <button
                type="button"
                aria-label="Next image"
                disabled={gallery.length <= 1}
                onClick={() => setActivePhotoIdx((i) => (i + 1) % Math.max(1, gallery.length))}
                className="h-8 w-8 rounded-full border border-border bg-card hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 cursor-pointer shrink-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Product order history */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-foreground">Product order history</h3>
            <div className="rounded-lg border border-border overflow-hidden bg-card divide-y divide-border">
              <div className="px-4 py-2.5 bg-muted/30 text-xs font-semibold text-muted-foreground">
                No:
              </div>
              {orderHistory.length === 0 ? (
                <div className="px-4 py-3 text-xs text-muted-foreground">No orders recorded yet</div>
              ) : (
                orderHistory.map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => navigate(ord.route)}
                    className="w-full text-left px-4 py-3 text-[13px] font-medium text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                  >
                    {ord.number}
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function BarcodeGeneratorPage() {
  const { app, fm } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);
  const [selectedIds, setSelectedIds] = useState<string[]>(s.products.slice(0, 6).map((p) => p.id));

  useEffect(() => {
    setSelectedIds(s.products.slice(0, 6).map((p) => p.id));
  }, [app.state.prefs.activeBranchId]);

  const toggle = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selectedProducts = s.products.filter((p) => selectedIds.includes(p.id));

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="PRODUCTS"
        title="Barcode Generator"
        subtitle="Select products and generate shelf or item barcode label sheets."
        actions={
          <BizButton onClick={() => { toast.success(`Prepared ${selectedProducts.length} barcode labels`); window.print(); }}>
            <Printer className="h-4 w-4" />
            Print Label Sheet ({selectedProducts.length})
          </BizButton>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start">
        <div className="gp-card p-4 space-y-2 max-h-[540px] overflow-y-auto">
          <div className="gp-label mb-2">Select Products</div>
          {s.products.map((p) => (
            <label key={p.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-muted cursor-pointer text-xs">
              <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => toggle(p.id)} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-foreground truncate">{p.name}</div>
                <div className="text-muted-foreground font-mono">{p.barcode || p.sku}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {selectedProducts.map((p) => (
            <div key={p.id} className="gp-card p-4 flex flex-col items-center text-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Box className="h-3.5 w-3.5 text-primary" />
                {p.name}
              </div>
              <svg width="180" height="44" viewBox="0 0 180 44" className="text-foreground">
                {Array.from({ length: 34 }, (_, idx) => {
                  const w = ((p.sku.charCodeAt(idx % p.sku.length) + idx) % 3) + 1;
                  return <rect key={idx} x={8 + idx * 4.8} y={4} width={w} height={36} fill="currentColor" />;
                })}
              </svg>
              <div className="flex items-center justify-between w-full text-xs pt-1 border-t border-border">
                <span className="font-mono text-muted-foreground">{p.barcode || p.sku}</span>
                <span className="font-bold text-primary tabular">{fm(p.price)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
