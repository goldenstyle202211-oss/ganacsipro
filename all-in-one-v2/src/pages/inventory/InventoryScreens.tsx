import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeftRight, Boxes, Calendar, Download, Layers, Package, PackageX,
  Plus, Search, Trash2, TrendingUp, Warehouse,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, EmptyState, Field, IconBubble, PageHeader, Pill, Select, Sheet, StatCard, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { exportCsv, exportInventoryReportPdf, formatDate, formatShortDate, getStockState } from '@/src/lib/format';
import { StockAdjustment } from '@/src/types/store';

export function InventoryDashboard() {
  const navigate = useNavigate();
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);

  const totalValue = scopedState.products.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
  const totalUnits = scopedState.products.reduce((s, p) => s + p.stock, 0);
  const lowCount = scopedState.products.filter((p) => getStockState(p) === 'low').length;
  const outCount = scopedState.products.filter((p) => getStockState(p) === 'out').length;
  const mainWh = scopedState.warehouses[0];
  const mainWhProducts = scopedState.products.filter((p) => p.warehouseId === mainWh?.id);
  const mainWhValue = mainWhProducts.reduce((s, p) => s + p.purchasePrice * p.stock, 0);

  const handleExportPdf = async () => {
    await exportInventoryReportPdf({
      businessName: state.business.name,
      businessCity: state.business.city,
      businessPhone: state.business.phone,
      generatedBy: state.session.name,
      products: scopedState.products,
      categories: state.categories,
      warehouses: scopedState.warehouses,
      formatMoney: money,
      filename: 'ganacsipro-inventory-report.pdf',
    });
    toast.success('Inventory report PDF downloaded');
  };

  const handleExportCsv = () => {
    if (scopedState.products.length === 0) {
      toast.error('No inventory records to export');
      return;
    }
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
    const whMap = new Map(state.warehouses.map((w) => [w.id, w.name]));
    const rows = scopedState.products.map((p) => ({
      SKU: p.sku,
      Barcode: p.barcode || '',
      Product: p.name,
      Brand: p.brand || '',
      Category: catMap.get(p.categoryId) || 'General',
      Warehouse: whMap.get(p.warehouseId) || 'Main Warehouse',
      'On Hand': `${p.stock} ${p.unit}`,
      'Reorder Level': p.reorderLevel,
      'Unit Cost': money(p.purchasePrice),
      'Retail Price': money(p.price),
      'Cost Value': money(p.stock * p.purchasePrice),
      'Retail Value': money(p.stock * p.price),
      State: getStockState(p).toUpperCase(),
    }));
    const retailTotal = scopedState.products.reduce((s, p) => s + p.stock * p.price, 0);
    exportCsv('ganacsipro-inventory.csv', rows, {
      businessName: state.business.name,
      businessCity: state.business.city,
      businessPhone: state.business.phone,
      reportTitle: 'INVENTORY & STOCK VALUATION REPORT',
      generatedBy: state.session.name,
      periodLabel: `${scopedState.products.length} Active SKUs`,
      summaryLines: [
        { label: 'Total Units', value: totalUnits.toLocaleString() },
        { label: 'Cost Valuation', value: money(totalValue) },
        { label: 'Retail Valuation', value: money(retailTotal) },
        { label: 'Low / Out', value: `${lowCount + outCount} SKUs` },
      ],
      totalsRow: {
        SKU: 'TOTALS',
        Barcode: '',
        Product: `${scopedState.products.length} SKUs`,
        Brand: '',
        Category: '',
        Warehouse: '',
        'On Hand': `${totalUnits.toLocaleString()} units`,
        'Reorder Level': '',
        'Unit Cost': '',
        'Retail Price': '',
        'Cost Value': money(totalValue),
        'Retail Value': money(retailTotal),
        State: '',
      },
    });
    toast.success(`Exported ${rows.length} inventory items to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-heading text-[21px] font-extrabold tracking-tight text-foreground">Inventory</h1>
            <p className="text-[12px] text-muted-foreground">
              {scopedState.warehouses.length} warehouses · {scopedState.products.length} products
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
              onClick={handleExportPdf}
              className="px-2.5 py-2 rounded-full border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
              aria-label="Export Inventory PDF"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/purchases/new')}
              className="px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1 shadow-float press"
            >
              <Plus className="w-3.5 h-3.5" />
              Restock
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <StatCard
            label="INVENTORY VALUE"
            value={money(totalValue)}
            subtext="at cost"
            icon={<TrendingUp className="w-4 h-4" />}
            tone="primary"
            onClick={() => navigate('/mobile/app/inventory/stock')}
          />
          <StatCard
            label="TOTAL UNITS"
            value={totalUnits.toLocaleString()}
            subtext="on hand"
            icon={<Boxes className="w-4 h-4" />}
            tone="info"
            onClick={() => navigate('/mobile/app/inventory/stock')}
          />
          <StatCard
            label="LOW STOCK"
            value={String(lowCount)}
            subtext="reorder soon"
            icon={<AlertTriangle className="w-4 h-4" />}
            tone="warning"
            onClick={() => navigate('/mobile/app/inventory/low-stock')}
          />
          <StatCard
            label="OUT OF STOCK"
            value={String(outCount)}
            subtext="need restocking"
            icon={<PackageX className="w-4 h-4" />}
            tone="danger"
            onClick={() => navigate('/mobile/app/inventory/low-stock')}
          />
        </div>

        {/* Horizontal navigation pills matching IMG_0632 */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 py-0.5">
          {[
            { label: 'Stock levels', to: '/mobile/app/inventory/stock' },
            { label: 'Movements', to: '/mobile/app/inventory/movements' },
            { label: 'Adjustments', to: '/mobile/app/inventory/adjustments' },
            { label: 'Transfers', to: '/mobile/app/inventory/transfers' },
            { label: 'Batches', to: '/mobile/app/inventory/batches' },
          ].map((link) => (
            <button
              key={link.to}
              type="button"
              onClick={() => navigate(link.to)}
              className="whitespace-nowrap shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold bg-card border border-border/80 text-foreground press"
            >
              {link.label}
            </button>
          ))}
        </div>

        {/* Stock by warehouse */}
        {mainWh && (
          <Card className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[14.5px] font-bold text-foreground">Stock by warehouse</h2>
              <button
                type="button"
                onClick={() => navigate('/mobile/app/inventory/warehouses')}
                className="text-[12px] font-bold text-primary"
              >
                Manage
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/inventory/warehouses')}
              className="w-full rounded-2xl bg-muted/40 p-3 flex items-center justify-between text-left press"
            >
              <div className="flex items-center gap-3">
                <IconBubble icon={<Warehouse className="w-4 h-4" />} tone="primary" size="md" />
                <div>
                  <div className="text-[13px] font-bold text-foreground">{mainWh.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {mainWhProducts.length} products · {mainWh.manager}
                  </div>
                </div>
              </div>
              <span className="tnum font-heading text-[13.5px] font-extrabold text-foreground">
                {money(mainWhValue)}
              </span>
            </button>
          </Card>
        )}

        {/* 2x2 Quick Links Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { label: 'Low stock', count: lowCount, icon: <AlertTriangle className="w-4 h-4" />, tone: 'warning' as const, to: '/mobile/app/inventory/low-stock' },
            { label: 'Expiry tracking', count: scopedState.batches.length, icon: <Calendar className="w-4 h-4" />, tone: 'info' as const, to: '/mobile/app/inventory/expiry' },
            { label: 'Batches', count: scopedState.batches.length, icon: <Boxes className="w-4 h-4" />, tone: 'primary' as const, to: '/mobile/app/inventory/batches' },
            { label: 'Warehouses', count: scopedState.warehouses.length, icon: <Warehouse className="w-4 h-4" />, tone: 'success' as const, to: '/mobile/app/inventory/warehouses' },
          ].map((tile) => (
            <Card key={tile.label} onClick={() => navigate(tile.to)} className="p-3.5 space-y-2">
              <IconBubble icon={tile.icon} tone={tile.tone} size="md" />
              <div>
                <div className="text-[12.5px] font-bold text-foreground">{tile.label}</div>
                <div className="tnum font-heading text-[16px] font-extrabold text-foreground">{tile.count}</div>
              </div>
            </Card>
          ))}
        </div>

        {/* Recent movements */}
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-[14.5px] font-bold text-foreground">Recent movements</h2>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/inventory/movements')}
              className="text-[12px] font-bold text-primary"
            >
              All
            </button>
          </div>
          <div className="divide-y divide-border/70">
            {scopedState.stockMovements.length === 0 ? (
              <p className="py-4 text-center text-[12px] text-muted-foreground">No stock movements recorded yet.</p>
            ) : (
              scopedState.stockMovements.slice(0, 6).map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[12.5px] font-bold text-foreground">{m.productName}</div>
                    <div className="text-[11px] text-muted-foreground capitalize">
                      {m.type} · {m.reference}
                    </div>
                  </div>
                  <span className={`tnum font-heading text-[13px] font-extrabold ${m.qty >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {m.qty >= 0 ? `+${m.qty}` : m.qty}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export function StockLevelsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [q, setQ] = useState('');
  const [whId, setWhId] = useState('all');

  const activeWhFilter = whId === 'all' || scopedState.warehouses.some((w) => w.id === whId) ? whId : 'all';

  const items = scopedState.products.filter((p) => {
    if (activeWhFilter !== 'all' && p.warehouseId !== activeWhFilter) return false;
    if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const handleExportStockCsv = () => {
    if (items.length === 0) {
      toast.error('No stock items to export');
      return;
    }
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));
    const whMap = new Map(state.warehouses.map((w) => [w.id, w.name]));
    exportCsv(
      'ganacsipro-stock-levels.csv',
      items.map((p) => ({
        SKU: p.sku,
        Product: p.name,
        Category: catMap.get(p.categoryId) || 'General',
        Warehouse: whMap.get(p.warehouseId) || 'Main',
        Stock: p.stock,
        Unit: p.unit,
        'Reorder Level': p.reorderLevel,
        'Unit Cost': money(p.purchasePrice),
        'Retail Price': money(p.price),
        'Cost Value': money(p.stock * p.purchasePrice),
        'Retail Value': money(p.stock * p.price),
        State: getStockState(p).toUpperCase(),
      })),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: 'STOCK LEVELS REPORT',
        generatedBy: state.session.name,
        periodLabel: `${items.length} Stock Items`,
      }
    );
    toast.success(`Exported ${items.length} stock items to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Stock Levels"
          subtitle={`${items.length} items`}
          backTo={-1}
          right={
            <button
              type="button"
              onClick={handleExportStockCsv}
              className="px-2.5 py-1.5 rounded-full border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Export to CSV
            </button>
          }
        />
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Filter products..." />
        <Chips
          value={activeWhFilter}
          onChange={setWhId}
          items={[{ id: 'all', label: 'All warehouses' }, ...scopedState.warehouses.map((w) => ({ id: w.id, label: w.name }))]}
        />
        <div className="space-y-2">
          {items.length === 0 ? (
            <EmptyState icon={<Boxes className="w-5 h-5" />} title="No stock items found" description="Add products or adjust your warehouse filter." />
          ) : items.map((p) => {
            const st = getStockState(p);
            return (
              <Card key={p.id} className="p-3.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[20px] shrink-0">{p.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-foreground truncate">{p.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {p.sku} · {state.warehouses.find((w) => w.id === p.warehouseId)?.name || 'Main'} · Sell {money(p.price)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="tnum text-[13px] font-extrabold text-foreground">{p.stock} {p.unit}</span>
                    <Pill status={st} />
                  </div>
                  <div className="tnum text-[11px] text-muted-foreground">Cost {money(p.stock * p.purchasePrice)}</div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function LowStockScreen() {
  const navigate = useNavigate();
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const low = scopedState.products.filter((p) => getStockState(p) !== 'in');

  const handleExportLowStockCsv = () => {
    if (low.length === 0) {
      toast.error('No low stock items to export');
      return;
    }
    exportCsv(
      'ganacsipro-low-stock.csv',
      low.map((p) => ({
        SKU: p.sku,
        Product: p.name,
        Stock: p.stock,
        Unit: p.unit,
        'Reorder Level': p.reorderLevel,
        State: getStockState(p).toUpperCase(),
      })),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: 'LOW & OUT OF STOCK REPORT',
        generatedBy: state.session.name,
        periodLabel: `${low.length} Alert Items`,
      }
    );
    toast.success(`Exported ${low.length} low stock items to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Low & Out of Stock"
          subtitle={`${low.length} items need restocking`}
          backTo={-1}
          right={
            <button
              type="button"
              onClick={handleExportLowStockCsv}
              className="px-2.5 py-1.5 rounded-full border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Export to CSV
            </button>
          }
        />
        {low.length === 0 ? (
          <EmptyState icon={<Package className="w-5 h-5" />} title="All stocked up" description="Every product is above its reorder level." />
        ) : (
          <div className="space-y-2.5">
            {low.map((p) => {
              const st = getStockState(p);
              return (
                <Card key={p.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-[22px]">{p.emoji}</span>
                    <div>
                      <div className="text-[13px] font-bold text-foreground">{p.name}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Pill status={st} />
                        <span className="text-[11px] text-muted-foreground">
                          {p.stock} / {p.reorderLevel} {p.unit}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/mobile/app/purchases/new')}
                    className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-[11.5px] font-bold press"
                  >
                    Reorder
                  </button>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function ExpiryScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const nowMs = Date.now();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Expiry Tracking" subtitle="Batch expiry monitor" backTo={-1} />
        {scopedState.batches.length === 0 ? (
          <EmptyState icon={<Calendar className="w-5 h-5" />} title="No expiry batches" description="Batches with expiry dates appear here once received." />
        ) : (
          <div className="space-y-2.5">
            {scopedState.batches.map((b) => {
              const daysLeft = Math.round((new Date(b.expiry).getTime() - nowMs) / 86400000);
              const st = daysLeft <= 7 ? 'out' : daysLeft <= 60 ? 'low' : 'in';
              return (
                <Card key={b.id} className="p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-[13px] font-bold text-foreground">{b.productName}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Batch {b.batchNo} · {b.qty} units · {formatDate(b.expiry)}
                    </div>
                  </div>
                  <Pill status={st} label={daysLeft <= 0 ? 'Expired' : `${daysLeft}d left`} />
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function MovementsScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const handleExportMovementsCsv = () => {
    if (scopedState.stockMovements.length === 0) {
      toast.error('No stock movements to export');
      return;
    }
    exportCsv(
      'ganacsipro-stock-movements.csv',
      scopedState.stockMovements.map((m) => ({
        Reference: m.reference,
        Product: m.productName,
        Type: m.type.toUpperCase(),
        'Qty Delta': m.qty,
        Warehouse: m.warehouse,
        User: m.user,
        Date: formatDate(m.date),
      })),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: 'STOCK MOVEMENTS LOG REPORT',
        generatedBy: state.session.name,
        periodLabel: `${scopedState.stockMovements.length} Movements`,
      }
    );
    toast.success(`Exported ${scopedState.stockMovements.length} movements to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Stock Movements"
          subtitle={`${scopedState.stockMovements.length} entries`}
          backTo={-1}
          right={
            <button
              type="button"
              onClick={handleExportMovementsCsv}
              className="px-2.5 py-1.5 rounded-full border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Export to CSV
            </button>
          }
        />
        <div className="space-y-2.5">
          {scopedState.stockMovements.length === 0 ? (
            <EmptyState icon={<ArrowLeftRight className="w-5 h-5" />} title="No stock movements" description="Sales, purchases, and adjustments will log stock history here." />
          ) : scopedState.stockMovements.map((m) => (
            <Card key={m.id} className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-foreground">{m.productName}</div>
                <div className="text-[11px] text-muted-foreground capitalize">
                  {m.type} · {m.reference} · {formatShortDate(m.date)} · {m.user}
                </div>
              </div>
              <span className={`tnum font-heading text-[14px] font-extrabold ${m.qty >= 0 ? 'text-success' : 'text-destructive'}`}>
                {m.qty >= 0 ? `+${m.qty}` : m.qty}
              </span>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function AdjustmentsScreen() {
  const { state, adjustStock, deleteStockAdjustment } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState(scopedState.products[0]?.id || '');
  const [type, setType] = useState<StockAdjustment['type']>('damage');
  const [qty, setQty] = useState('-1');
  const [reason, setReason] = useState('Damaged item');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Stock Adjustments"
          subtitle="Damage, counts & corrections"
          backTo={-1}
          right={
            <button type="button" onClick={() => setOpen(true)} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Adjust
            </button>
          }
        />
        <div className="space-y-2.5">
          {scopedState.stockAdjustments.length === 0 ? (
            <EmptyState icon={<Layers className="w-5 h-5" />} title="No adjustments yet" description="Log physical counts, spoilage, or manual stock corrections." />
          ) : (
            scopedState.stockAdjustments.map((a) => (
              <Card key={a.id} className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-foreground truncate">{a.productName}</div>
                  <div className="text-[11px] text-muted-foreground capitalize truncate">
                    {a.reference} · {a.type} · {a.reason} · {formatShortDate(a.date)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`tnum font-extrabold ${a.qty >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {a.qty >= 0 ? `+${a.qty}` : a.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete adjustment ${a.reference}`}
                    onClick={() => {
                      deleteStockAdjustment(a.id);
                      toast.success('Adjustment deleted');
                    }}
                    className="w-7 h-7 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-destructive press"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="New Stock Adjustment"
        footer={
          <button
            type="button"
            onClick={() => {
              const targetId = productId || scopedState.products[0]?.id || state.products[0]?.id;
              if (!targetId) {
                toast.error('Add a product first');
                return;
              }
              adjustStock({ productId: targetId, type, qty: Number(qty) || 0, reason });
              setOpen(false);
              toast.success('Stock adjusted');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Apply Adjustment
          </button>
        }
      >
        <Field label="Product">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            {scopedState.products.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>
            ))}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={type} onChange={(e) => setType(e.target.value as StockAdjustment['type'])}>
            <option value="damage">Damage / Spoilage</option>
            <option value="count">Physical Count</option>
            <option value="correction">Correction</option>
          </Select>
        </Field>
        <Field label="Quantity delta (+/-)">
          <TextInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        <Field label="Reason">
          <TextInput value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Sheet>
    </AppShell>
  );
}

export function TransfersScreen() {
  const { state, transferStock, deleteStockTransfer } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const sourceWarehouses = !isAllBranches && scopedState.warehouses.length > 0 ? scopedState.warehouses : state.warehouses;
  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState(sourceWarehouses[0]?.id || '');
  const [toId, setToId] = useState(state.warehouses.find((w) => w.id !== sourceWarehouses[0]?.id)?.id || state.warehouses[0]?.id || '');
  const [productId, setProductId] = useState(scopedState.products[0]?.id || '');
  const [qty, setQty] = useState('10');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Stock Transfers"
          subtitle="Move stock between warehouses"
          backTo={-1}
          right={
            <button type="button" onClick={() => setOpen(true)} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Transfer
            </button>
          }
        />
        <div className="space-y-2.5">
          {scopedState.stockTransfers.length === 0 ? (
            <EmptyState icon={<ArrowLeftRight className="w-5 h-5" />} title="No stock transfers" description="Transfer products between warehouses as needed." />
          ) : (
            scopedState.stockTransfers.map((tr) => {
              const from = state.warehouses.find((w) => w.id === tr.fromWarehouseId)?.name || 'Source';
              const to = state.warehouses.find((w) => w.id === tr.toWarehouseId)?.name || 'Destination';
              return (
                <Card key={tr.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <IconBubble icon={<ArrowLeftRight className="w-4 h-4" />} tone="info" />
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-foreground truncate">{tr.productName} ({tr.qty})</div>
                      <div className="text-[11px] text-muted-foreground truncate">{from} → {to} · {formatShortDate(tr.date)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Pill status={tr.status} />
                    <button
                      type="button"
                      aria-label={`Delete transfer ${tr.productName}`}
                      onClick={() => {
                        deleteStockTransfer(tr.id);
                        toast.success('Transfer removed');
                      }}
                      className="w-7 h-7 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-destructive press"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="New Stock Transfer"
        footer={
          <button
            type="button"
            onClick={() => {
              const targetProd = productId || scopedState.products[0]?.id || state.products[0]?.id;
              const srcWh = fromId || sourceWarehouses[0]?.id || '';
              const dstWh = toId || state.warehouses[1]?.id || state.warehouses[0]?.id || '';
              if (!targetProd || !srcWh || !dstWh) {
                toast.error('Add products and warehouses first');
                return;
              }
              transferStock({ fromWarehouseId: srcWh, toWarehouseId: dstWh, productId: targetProd, qty: Number(qty) || 1 });
              setOpen(false);
              toast.success('Transfer completed');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Confirm Transfer
          </button>
        }
      >
        <Field label="From warehouse">
          <Select value={fromId} onChange={(e) => setFromId(e.target.value)}>
            {sourceWarehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </Field>
        <Field label="To warehouse">
          <Select value={toId} onChange={(e) => setToId(e.target.value)}>
            {state.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        </Field>
        <Field label="Product">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            {scopedState.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Quantity">
          <TextInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
      </Sheet>
    </AppShell>
  );
}

export function WarehousesScreen() {
  const { state, money, upsertWarehouse, deleteWarehouse } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const defaultBranchId = resolveTargetBranchId(state);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [branchId, setBranchId] = useState(defaultBranchId);
  const [location, setLocation] = useState('');
  const [manager, setManager] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setBranchId(resolveTargetBranchId(state));
    setLocation(state.business.city || '');
    setManager(state.session.name || 'Owner');
    setPhone(state.business.phone || '');
    setStatus('active');
    setNotes('');
    setOpen(true);
  };

  const openEdit = (w: (typeof state.warehouses)[number]) => {
    setEditingId(w.id);
    setName(w.name);
    setBranchId(w.branchId || defaultBranchId);
    setLocation(w.location);
    setManager(w.manager);
    setPhone(w.phone);
    setStatus(w.status || 'active');
    setNotes(w.notes || '');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Warehouses"
          subtitle={`${scopedState.warehouses.length} storage locations`}
          backTo={-1}
          right={
            <button type="button" onClick={openCreate} className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold">
              + Add
            </button>
          }
        />
        <div className="space-y-2.5">
          {scopedState.warehouses.length === 0 ? (
            <EmptyState icon={<Warehouse className="w-5 h-5" />} title="No warehouses yet" description="Add a storage location to organize stock across branches." actionLabel="+ Add Warehouse" onAction={openCreate} />
          ) : scopedState.warehouses.map((w) => {
            const prods = scopedState.products.filter((p) => p.warehouseId === w.id);
            const val = prods.reduce((s, p) => s + p.purchasePrice * p.stock, 0);
            const branchName = state.branches.find((b) => b.id === w.branchId)?.name || 'Main Branch';
            return (
              <Card key={w.id} onClick={() => openEdit(w)} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <IconBubble icon={<Warehouse className="w-4 h-4" />} tone="primary" />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-foreground truncate">{w.name}</div>
                      <div className="text-[11.5px] text-muted-foreground truncate">
                        {branchName} · {w.location}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tnum font-heading text-[14px] font-extrabold text-foreground">{money(val)}</div>
                    <Pill status={w.status || 'active'} />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11.5px] text-muted-foreground pt-1 border-t border-border/60">
                  <span>Manager: {w.manager} · {prods.length} SKUs</span>
                  {state.warehouses.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteWarehouse(w.id);
                        toast.success(`${w.name} deleted`);
                      }}
                      className="text-destructive font-bold"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={editingId ? 'Edit Warehouse' : 'Add Warehouse'}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!name.trim()) {
                toast.error('Warehouse name is required');
                return;
              }
              upsertWarehouse({
                id: editingId || undefined,
                name: name.trim(),
                location: location || state.business.city || 'Main Location',
                manager: manager || state.session.name || 'Owner',
                branchId: resolveTargetBranchId(state, branchId),
                phone: phone || state.business.phone,
                status,
                notes: notes.trim() || undefined,
              });
              setOpen(false);
              toast.success(editingId ? 'Warehouse updated' : 'Warehouse added');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save Warehouse
          </button>
        }
      >
        <Field label="Warehouse name" required>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dry Goods Annex" />
        </Field>
        <Field label="Branch">
          <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            {state.branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Location">
            <TextInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="District, City" />
          </Field>
          <Field label="Manager">
            <TextInput value={manager} onChange={(e) => setManager(e.target.value)} placeholder="Staff name" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252..." />
          </Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
        </div>
        <Field label="Notes">
          <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional storage notes" />
        </Field>
      </Sheet>
    </AppShell>
  );
}

export function BatchesScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Product Batches" subtitle={`${scopedState.batches.length} active batches`} backTo={-1} />
        <div className="space-y-2.5">
          {scopedState.batches.length === 0 ? (
            <EmptyState icon={<Boxes className="w-5 h-5" />} title="No product batches yet" description="Batch numbers and expiry tracking appear here." />
          ) : scopedState.batches.map((b) => (
            <Card key={b.id} className="p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-foreground">{b.productName}</div>
                <div className="text-[11px] text-muted-foreground">
                  {b.batchNo} · {b.supplier} · Exp {formatDate(b.expiry)}
                </div>
              </div>
              <span className="tnum text-[13px] font-extrabold text-foreground">{b.qty}</span>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
