import React, { useMemo, useState } from 'react';
import {
  Boxes, CheckCircle2, Download, Eye, FileText, Globe2, Layers, Package,
  Plus, Ruler, Tag, Warehouse as WarehouseIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { exportExcel, exportTablePdf } from '@/src/Business/lib/format';
import { DataTable } from '@/src/Business/components/ui/DataTable';
import {
  BizButton, BizInput, BizSelect, KPICard, ModalDialog, PageHeader, StatusBadge,
} from '@/src/Business/components/ui/Primitives';
import { Brand, Unit, Warehouse, WholesalePackUnit } from '@/src/types/store';

const DEFAULT_UNIT_CATEGORIES = ['Count', 'Weight', 'Volume', 'Bulk', 'Length', 'Packaging'];

/* ═══════════════════════════════════════════════════════════════════════════════
   1. BRANDS PAGE (/business/products/brands)
   ═══════════════════════════════════════════════════════════════════════════════ */
export function BrandsPage() {
  const { app, brands, addBrand, updateBrand, deleteBrand, logAudit } = useBusiness();
  const s = app.state;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<(Brand & { products: number }) | null>(null);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('Somaliland');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');

  const brandRows = useMemo(
    () =>
      brands.map((b) => ({
        ...b,
        products: s.products.filter((p) => (p.brand || '').trim().toLowerCase() === b.name.trim().toLowerCase()).length,
      })),
    [brands, s.products]
  );

  const countries = useMemo(
    () => Array.from(new Set(brandRows.map((b) => b.country).filter(Boolean))),
    [brandRows]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCountry(s.business.country || 'Somaliland');
    setStatus('active');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (row: Brand & { products: number }) => {
    setEditing(row);
    setName(row.name);
    setCountry(row.country);
    setStatus(row.status);
    setNotes(row.notes || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error('Brand name is required');
      return;
    }
    const duplicate = brands.some(
      (b) => b.name.trim().toLowerCase() === cleanName.toLowerCase() && b.id !== editing?.id
    );
    if (duplicate) {
      toast.error(`Brand "${cleanName}" is already registered`);
      return;
    }
    if (editing) {
      updateBrand(editing.id, {
        name: cleanName,
        country: country.trim() || 'Somaliland',
        status,
        notes: notes.trim() || undefined,
      });
      logAudit('Brand Updated', 'Products', `Updated brand ${cleanName}`);
      toast.success(`${cleanName} updated`);
    } else {
      addBrand({
        name: cleanName,
        country: country.trim() || 'Somaliland',
        products: 0,
        status,
        notes: notes.trim() || undefined,
      });
      logAudit('Brand Created', 'Products', `Added brand ${cleanName}`);
      toast.success(`${cleanName} registered`);
    }
    setModalOpen(false);
  };

  const handleExportExcel = () => {
    exportExcel(
      `brands-${new Date().toISOString().slice(0, 10)}.csv`,
      brandRows.map((b) => ({
        Brand: b.name,
        Country: b.country,
        'Linked Products': b.products,
        Status: b.status,
        Notes: b.notes || '',
      })),
      {
        businessName: s.business.name,
        businessCity: s.business.city,
        businessPhone: s.business.phone,
        reportTitle: 'REGISTERED BRANDS REPORT',
        generatedBy: s.session.name,
        periodLabel: `${brandRows.length} Registered Brands`,
      }
    );
    toast.success('Brands exported to CSV');
  };

  const handleExportPdf = async () => {
    await exportTablePdf({
      title: 'Registered Brands',
      subtitle: `${brandRows.length} brands available in Product Form`,
      businessName: s.business.name,
      businessCity: s.business.city,
      businessPhone: s.business.phone,
      generatedBy: s.session.name,
      columns: ['Brand', 'Country', 'Linked Products', 'Status'],
      alignments: ['left', 'left', 'right', 'left'],
      rows: brandRows.map((b) => [b.name, b.country, b.products, b.status.toUpperCase()]),
      filename: 'brands-list.pdf',
    });
    toast.success('Brands PDF downloaded');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="PRODUCTS · BRANDS"
        title="Brands"
        subtitle="Manage registered manufacturer & supplier brands used across Add Product and catalog filters."
        actions={
          <>
            <BizButton variant="outline" onClick={handleExportExcel}>
              <Download className="h-4 w-4" /> Export Excel
            </BizButton>
            <BizButton variant="outline" onClick={handleExportPdf}>
              <FileText className="h-4 w-4" /> Export PDF
            </BizButton>
            <BizButton onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Brand
            </BizButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Total Brands" value={brandRows.length} subtitle="registered in catalog" icon={<Tag className="h-4 w-4" />} tone="primary" />
        <KPICard
          title="Active Brands"
          value={brandRows.filter((b) => b.status === 'active').length}
          subtitle="selectable in Add Product"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <KPICard title="Origin Markets" value={countries.length} subtitle="distinct countries" icon={<Globe2 className="h-4 w-4" />} tone="info" />
        <KPICard
          title="Linked SKUs"
          value={brandRows.reduce((a, b) => a + b.products, 0)}
          subtitle="assigned products"
          icon={<Package className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <DataTable
        rows={brandRows}
        rowKey={(r) => r.id}
        searchPlaceholder="Search brand name or country..."
        searchText={(r) => `${r.name} ${r.country} ${r.notes || ''}`}
        exportName="brands.csv"
        reportTitle="Brands Directory"
        businessName={s.business.name}
        onEdit={openEdit}
        onDelete={(r) => {
          deleteBrand(r.id);
          logAudit('Brand Deleted', 'Products', `Deleted brand ${r.name}`);
          toast.success(`${r.name} deleted`);
        }}
        filters={[
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'country',
            label: 'All countries',
            options: countries.map((c) => ({ label: c, value: c })),
            predicate: (r, v) => r.country === v,
          },
        ]}
        columns={[
          {
            key: 'name',
            label: 'Brand Name',
            sortValue: (r) => r.name,
            render: (r) => (
              <div>
                <div className="font-semibold text-foreground">{r.name}</div>
                {r.notes && <div className="text-xs text-muted-foreground">{r.notes}</div>}
              </div>
            ),
          },
          { key: 'country', label: 'Origin Country', sortValue: (r) => r.country, render: (r) => r.country || '—' },
          {
            key: 'products',
            label: 'Linked Products',
            align: 'right',
            sortValue: (r) => r.products,
            render: (r) => <span className="tabular font-semibold">{r.products}</span>,
          },
          { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Brand · ${editing.name}` : 'Add Brand'}
        subtitle="Only registered active brands appear in the Product Add / Edit Brand selector."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <BizInput
            label="Brand Name *"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Royal Pearl, Nestle, Pepsi"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Country *"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Somaliland, UAE"
            />
            <BizSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <BizInput
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional manufacturer or distributor notes"
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">{editing ? 'Update Brand' : 'Save Brand'}</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   2. UNITS PAGE (/business/products/units) — Category Unit + Base Unit Together
   ═══════════════════════════════════════════════════════════════════════════════ */
export function UnitsPage() {
  const { app, logAudit } = useBusiness();
  const s = app.state;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [unitCategory, setUnitCategory] = useState('Count');
  const [customCategory, setCustomCategory] = useState('');
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [factor, setFactor] = useState('1');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const categoryOptions = useMemo(() => {
    const existing = s.units.map((u) => u.unitCategory).filter(Boolean);
    return Array.from(new Set([...DEFAULT_UNIT_CATEGORIES, ...existing]));
  }, [s.units]);

  const unitRows = useMemo(
    () =>
      s.units.map((u) => ({
        ...u,
        unitCategory: u.unitCategory || 'Count',
        status: u.status || ('active' as const),
        linkedProducts: s.products.filter(
          (p) => (p.unit || '').trim().toLowerCase() === u.short.trim().toLowerCase()
        ).length,
      })),
    [s.units, s.products]
  );

  const openCreate = () => {
    setEditing(null);
    setUnitCategory('Count');
    setCustomCategory('');
    setName('');
    setShort('');
    setFactor('1');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (row: Unit) => {
    setEditing(row);
    const cat = row.unitCategory || 'Count';
    if (categoryOptions.includes(cat)) {
      setUnitCategory(cat);
      setCustomCategory('');
    } else {
      setUnitCategory('__custom__');
      setCustomCategory(cat);
    }
    setName(row.name);
    setShort(row.short);
    setFactor(String(row.factor || 1));
    setStatus(row.status || 'active');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCategory = (unitCategory === '__custom__' ? customCategory : unitCategory).trim() || 'Count';
    const cleanName = name.trim();
    const cleanShort = short.trim().toLowerCase();
    if (!cleanName || !cleanShort) {
      toast.error('Base unit name and short code are required');
      return;
    }
    const duplicate = s.units.some(
      (u) => u.short.trim().toLowerCase() === cleanShort && u.id !== editing?.id
    );
    if (duplicate) {
      toast.error(`Unit short code "${cleanShort}" already exists`);
      return;
    }
    app.upsertUnit({
      id: editing?.id,
      unitCategory: resolvedCategory,
      name: cleanName,
      short: cleanShort,
      factor: Math.max(1, Number(factor) || 1),
      status,
    });
    logAudit(editing ? 'Unit Updated' : 'Unit Created', 'Products', `${resolvedCategory} · ${cleanName} (${cleanShort})`);
    toast.success(editing ? `${cleanName} updated` : `${cleanName} (${cleanShort}) registered`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="PRODUCTS · UNITS"
        title="Category Units & Base Units"
        subtitle="Register Category Units and Base Units together. Add Product uses strict selections from these registered units."
        actions={
          <>
            <BizButton
              variant="outline"
              onClick={() => {
                exportExcel(
                  `units-${new Date().toISOString().slice(0, 10)}.csv`,
                  unitRows.map((u) => ({
                    'Category Unit': u.unitCategory,
                    'Base Unit': u.name,
                    'Short Code': u.short,
                    Factor: u.factor,
                    'Linked SKUs': u.linkedProducts,
                    Status: u.status,
                  })),
                  {
                    businessName: s.business.name,
                    businessCity: s.business.city,
                    businessPhone: s.business.phone,
                    reportTitle: 'CATEGORY UNITS & BASE UNITS REPORT',
                    generatedBy: s.session.name,
                    periodLabel: `${unitRows.length} Registered Units`,
                  }
                );
                toast.success('Units exported to CSV');
              }}
            >
              <Download className="h-4 w-4" /> Export CSV
            </BizButton>
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportTablePdf({
                  title: 'Category Units & Base Units',
                  subtitle: `${unitRows.length} registered units`,
                  businessName: s.business.name,
                  businessCity: s.business.city,
                  businessPhone: s.business.phone,
                  generatedBy: s.session.name,
                  columns: ['Category Unit', 'Base Unit', 'Short Code', 'Factor', 'Linked SKUs', 'Status'],
                  alignments: ['left', 'left', 'left', 'right', 'right', 'left'],
                  rows: unitRows.map((u) => [u.unitCategory, u.name, u.short, `×${u.factor}`, u.linkedProducts, u.status.toUpperCase()]),
                  filename: 'units-list.pdf',
                });
                toast.success('Units PDF downloaded');
              }}
            >
              <FileText className="h-4 w-4" /> Export PDF
            </BizButton>
            <BizButton onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Category &amp; Base Unit
            </BizButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Category Units" value={new Set(unitRows.map((u) => u.unitCategory)).size} subtitle="unit groups" icon={<Layers className="h-4 w-4" />} tone="primary" />
        <KPICard title="Registered Base Units" value={unitRows.length} subtitle="active base measures" icon={<Ruler className="h-4 w-4" />} tone="success" />
        <KPICard
          title="Active Units"
          value={unitRows.filter((u) => u.status === 'active').length}
          subtitle="selectable in forms"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="info"
        />
        <KPICard
          title="Linked Products"
          value={unitRows.reduce((a, u) => a + u.linkedProducts, 0)}
          subtitle="catalog items"
          icon={<Package className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <DataTable
        rows={unitRows}
        rowKey={(r) => r.id}
        searchPlaceholder="Search category unit, base unit name or short code..."
        searchText={(r) => `${r.unitCategory} ${r.name} ${r.short}`}
        exportName="units.csv"
        reportTitle="Category & Base Units"
        businessName={s.business.name}
        onEdit={(r) => openEdit(r)}
        onDelete={(r) => {
          app.deleteUnit(r.id);
          logAudit('Unit Deleted', 'Products', `Deleted unit ${r.name} (${r.short})`);
          toast.success(`${r.name} deleted`);
        }}
        filters={[
          {
            key: 'unitCategory',
            label: 'All category units',
            options: Array.from(new Set(unitRows.map((u) => u.unitCategory))).map((c) => ({ label: c, value: c })),
            predicate: (r, v) => r.unitCategory === v,
          },
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ]}
        columns={[
          {
            key: 'unitCategory',
            label: 'Category Unit',
            sortValue: (r) => r.unitCategory,
            render: (r) => (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-muted text-xs font-semibold text-foreground">
                {r.unitCategory}
              </span>
            ),
          },
          { key: 'name', label: 'Base Unit', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'short', label: 'Short Code', sortValue: (r) => r.short, render: (r) => <span className="font-mono text-xs font-bold uppercase">{r.short}</span> },
          { key: 'factor', label: 'Base Factor', align: 'right', sortValue: (r) => r.factor, render: (r) => <span className="tabular">×{r.factor}</span> },
          { key: 'linked', label: 'Linked SKUs', align: 'right', sortValue: (r) => r.linkedProducts, render: (r) => <span className="tabular font-semibold">{r.linkedProducts}</span> },
          { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Unit · ${editing.name}` : 'Add Category Unit & Base Unit'}
        subtitle="Pair a Category Unit (e.g. Count, Weight, Volume) with its Base Unit (e.g. Piece / pc, Kilogram / kg)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <BizSelect
            label="Category Unit *"
            value={unitCategory}
            onChange={(e) => setUnitCategory(e.target.value)}
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
            <option value="__custom__">+ Enter Custom Category Unit...</option>
          </BizSelect>

          {unitCategory === '__custom__' && (
            <BizInput
              label="Custom Category Unit *"
              required
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="e.g. Dry Goods, Liquid Volume"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Base Unit Name *"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Piece, Kilogram, Liter"
            />
            <BizInput
              label="Short Code *"
              required
              value={short}
              onChange={(e) => setShort(e.target.value)}
              placeholder="e.g. pc, kg, ltr"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Base Factor"
              type="number"
              min={1}
              value={factor}
              onChange={(e) => setFactor(e.target.value)}
            />
            <BizSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">{editing ? 'Update Unit' : 'Save Unit'}</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   3. WHOLESALE PACK UNITS PAGE (/business/products/pack-units)
   ═══════════════════════════════════════════════════════════════════════════════ */
export function WholesalePackUnitsPage() {
  const { app, logAudit } = useBusiness();
  const s = app.state;

  const baseUnitOptions = useMemo(() => {
    const active = s.units.filter((u) => u.status !== 'inactive');
    return active.length > 0 ? active : [{ id: 'u-pc', name: 'Piece', short: 'pc', factor: 1, unitCategory: 'Count' }];
  }, [s.units]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WholesalePackUnit | null>(null);
  const [name, setName] = useState('');
  const [short, setShort] = useState('');
  const [unitCategory, setUnitCategory] = useState('Wholesale Packaging');
  const [baseUnitShort, setBaseUnitShort] = useState(baseUnitOptions[0]?.short || 'pc');
  const [factor, setFactor] = useState('24');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  const rows = useMemo(
    () =>
      s.wholesalePackUnits.map((wp) => ({
        ...wp,
        linkedProducts: s.products.filter(
          (p) => (p.wholesaleUnit || '').trim().toLowerCase() === wp.short.trim().toLowerCase()
        ).length,
      })),
    [s.wholesalePackUnits, s.products]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setShort('');
    setUnitCategory('Wholesale Packaging');
    setBaseUnitShort(baseUnitOptions[0]?.short || 'pc');
    setFactor('24');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (row: WholesalePackUnit) => {
    setEditing(row);
    setName(row.name);
    setShort(row.short);
    setUnitCategory(row.unitCategory || 'Wholesale Packaging');
    setBaseUnitShort(row.baseUnitShort || baseUnitOptions[0]?.short || 'pc');
    setFactor(String(row.factor || 1));
    setStatus(row.status);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanShort = short.trim().toLowerCase();
    const numFactor = Math.max(1, Math.floor(Number(factor) || 1));
    if (!cleanName || !cleanShort) {
      toast.error('Pack unit name and short code are required');
      return;
    }
    const duplicate = s.wholesalePackUnits.some(
      (wp) => wp.short.trim().toLowerCase() === cleanShort && wp.id !== editing?.id
    );
    if (duplicate) {
      toast.error(`Wholesale pack code "${cleanShort}" already exists`);
      return;
    }
    app.upsertWholesalePackUnit({
      id: editing?.id,
      name: cleanName,
      short: cleanShort,
      unitCategory: unitCategory.trim() || 'Wholesale Packaging',
      baseUnitShort: baseUnitShort || 'pc',
      factor: numFactor,
      status,
    });
    logAudit(
      editing ? 'Wholesale Pack Updated' : 'Wholesale Pack Created',
      'Products',
      `${cleanName} (${cleanShort}) = ${numFactor} ${baseUnitShort}`
    );
    toast.success(editing ? `${cleanName} updated` : `${cleanName} created`);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="PRODUCTS · WHOLESALE PACK UNITS"
        title="Wholesale Pack Units"
        subtitle="Define wholesale packaging units (Carton, Box, Pack, Dozen, Sack) and default conversion factors synced with Add Product & New Sale."
        actions={
          <>
            <BizButton
              variant="outline"
              onClick={() => {
                exportExcel(
                  `wholesale-pack-units-${new Date().toISOString().slice(0, 10)}.csv`,
                  rows.map((w) => ({
                    'Pack Unit': w.name,
                    Code: w.short,
                    Category: w.unitCategory,
                    'Base Unit': w.baseUnitShort,
                    'Conversion Factor': w.factor,
                    'Linked SKUs': w.linkedProducts,
                    Status: w.status,
                  })),
                  {
                    businessName: s.business.name,
                    businessCity: s.business.city,
                    businessPhone: s.business.phone,
                    reportTitle: 'WHOLESALE PACK UNITS REPORT',
                    generatedBy: s.session.name,
                    periodLabel: `${rows.length} Configured Pack Units`,
                  }
                );
                toast.success('Wholesale Pack Units exported to CSV');
              }}
            >
              <Download className="h-4 w-4" /> Export CSV
            </BizButton>
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportTablePdf({
                  title: 'Wholesale Pack Units',
                  subtitle: `${rows.length} configured pack units`,
                  businessName: s.business.name,
                  businessCity: s.business.city,
                  businessPhone: s.business.phone,
                  generatedBy: s.session.name,
                  columns: ['Pack Unit', 'Code', 'Category', 'Conversion', 'Linked SKUs', 'Status'],
                  alignments: ['left', 'left', 'left', 'right', 'right', 'left'],
                  rows: rows.map((w) => [
                    w.name,
                    w.short.toUpperCase(),
                    w.unitCategory,
                    `1 ${w.short.toUpperCase()} = ${w.factor} ${w.baseUnitShort}`,
                    w.linkedProducts,
                    w.status.toUpperCase(),
                  ]),
                  filename: 'wholesale-pack-units.pdf',
                });
                toast.success('Wholesale Pack Units PDF downloaded');
              }}
            >
              <FileText className="h-4 w-4" /> Export PDF
            </BizButton>
            <BizButton onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Pack Unit
            </BizButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Total Pack Units" value={rows.length} subtitle="wholesale containers" icon={<Boxes className="h-4 w-4" />} tone="primary" />
        <KPICard
          title="Active Pack Units"
          value={rows.filter((w) => w.status === 'active').length}
          subtitle="selectable in Add Product"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <KPICard
          title="Avg Conversion"
          value={`${Math.round(rows.reduce((a, b) => a + b.factor, 0) / Math.max(1, rows.length))}×`}
          subtitle="base units per pack"
          icon={<Layers className="h-4 w-4" />}
          tone="info"
        />
        <KPICard
          title="Linked Wholesale SKUs"
          value={rows.reduce((a, w) => a + w.linkedProducts, 0)}
          subtitle="assigned products"
          icon={<Package className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        searchPlaceholder="Search pack unit name, code, or base unit..."
        searchText={(r) => `${r.name} ${r.short} ${r.unitCategory} ${r.baseUnitShort}`}
        exportName="wholesale-pack-units.csv"
        reportTitle="Wholesale Pack Units"
        businessName={s.business.name}
        onEdit={(r) => openEdit(r)}
        onDelete={(r) => {
          app.deleteWholesalePackUnit(r.id);
          logAudit('Wholesale Pack Deleted', 'Products', `Deleted pack unit ${r.name} (${r.short})`);
          toast.success(`${r.name} deleted`);
        }}
        filters={[
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ]}
        columns={[
          { key: 'name', label: 'Pack Unit Name', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'short', label: 'Short Code', sortValue: (r) => r.short, render: (r) => <span className="font-mono text-xs font-bold uppercase">{r.short}</span> },
          { key: 'cat', label: 'Unit Category', sortValue: (r) => r.unitCategory, render: (r) => r.unitCategory },
          {
            key: 'conversion',
            label: 'Conversion Rule',
            sortValue: (r) => r.factor,
            render: (r) => (
              <span className="tabular text-xs font-semibold">
                1 <strong className="uppercase">{r.short}</strong> = <strong className="text-primary">{r.factor}</strong> {r.baseUnitShort}
              </span>
            ),
          },
          { key: 'linked', label: 'Linked SKUs', align: 'right', sortValue: (r) => r.linkedProducts, render: (r) => <span className="tabular font-semibold">{r.linkedProducts}</span> },
          { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Pack Unit · ${editing.name}` : 'Add Wholesale Pack Unit'}
        subtitle="Configure pack units available in Add Product and Sales Invoice unit dropdowns."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Pack Unit Name *"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Carton, Master Box, Bundle"
            />
            <BizInput
              label="Short Code *"
              required
              value={short}
              onChange={(e) => setShort(e.target.value)}
              placeholder="e.g. ctn, box, pack"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizSelect label="Unit Category" value={unitCategory} onChange={(e) => setUnitCategory(e.target.value)}>
              <option value="Wholesale Packaging">Wholesale Packaging</option>
              <option value="Packaging">Packaging</option>
              <option value="Bulk">Bulk</option>
            </BizSelect>
            <BizSelect label="Default Base Unit *" value={baseUnitShort} onChange={(e) => setBaseUnitShort(e.target.value)}>
              {baseUnitOptions.map((u) => (
                <option key={u.id} value={u.short}>
                  {u.name} ({u.short})
                </option>
              ))}
            </BizSelect>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label={`Default Units Per ${(short || 'pack').toUpperCase()} *`}
              type="number"
              min={1}
              step={1}
              required
              value={factor}
              onChange={(e) => setFactor(e.target.value)}
            />
            <BizSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <div className="rounded-lg bg-muted/40 border border-border px-3 py-2 text-xs text-muted-foreground tabular">
            Preview: <strong className="text-foreground">1 {(short || 'PACK').toUpperCase()}</strong> ={' '}
            <strong className="text-primary">{Math.max(1, Number(factor) || 1)}</strong> {baseUnitShort}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">{editing ? 'Update Pack Unit' : 'Save Pack Unit'}</BizButton>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════════
   4. WAREHOUSES PAGE (/business/inventory/warehouses)
   ═══════════════════════════════════════════════════════════════════════════════ */
export function WarehousesPage() {
  const { app, fm, logAudit } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [inspectWarehouse, setInspectWarehouse] = useState<Warehouse | null>(null);

  const [name, setName] = useState('');
  const [branchId, setBranchId] = useState(() => resolveTargetBranchId(app.state));
  const [location, setLocation] = useState('');
  const [manager, setManager] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [notes, setNotes] = useState('');

  const warehouseRows = useMemo(
    () =>
      s.warehouses.map((w) => {
        const prods = s.products.filter((p) => p.warehouseId === w.id);
        const totalUnits = prods.reduce((sum, p) => sum + p.stock, 0);
        const valuation = prods.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0);
        const branchName = s.branches.find((b) => b.id === w.branchId)?.name || 'Main Branch';
        return {
          ...w,
          status: w.status || ('active' as const),
          branchName,
          skuCount: prods.length,
          totalUnits,
          valuation,
        };
      }),
    [s.warehouses, s.products, s.branches]
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setBranchId(resolveTargetBranchId(app.state));
    setLocation(s.business.city || '');
    setManager(s.session.name || 'Owner');
    setPhone(s.business.phone || '');
    setStatus('active');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (w: Warehouse) => {
    setEditing(w);
    setName(w.name);
    setBranchId(resolveTargetBranchId(app.state, w.branchId));
    setLocation(w.location);
    setManager(w.manager);
    setPhone(w.phone);
    setStatus(w.status || 'active');
    setNotes(w.notes || '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error('Warehouse name is required');
      return;
    }
    app.upsertWarehouse({
      id: editing?.id,
      name: cleanName,
      branchId: resolveTargetBranchId(app.state, branchId),
      location: location.trim() || s.business.city || 'Main Location',
      manager: manager.trim() || s.session.name || 'Owner',
      phone: phone.trim() || s.business.phone || '',
      status,
      notes: notes.trim() || undefined,
    });
    logAudit(editing ? 'Warehouse Updated' : 'Warehouse Created', 'Inventory', `${cleanName} (${location})`);
    toast.success(editing ? `${cleanName} updated` : `${cleanName} added`);
    setModalOpen(false);
  };

  const inspectedProducts = useMemo(() => {
    if (!inspectWarehouse) return [];
    return s.products.filter((p) => p.warehouseId === inspectWarehouse.id);
  }, [inspectWarehouse, s.products]);

  return (
    <div className="space-y-5">
      <PageHeader
        kicker="INVENTORY · WAREHOUSES"
        title="Warehouses"
        subtitle="Manage stock storage facilities across branches. Warehouses created here automatically sync to Add Product and Stock Transfers."
        actions={
          <>
            <BizButton
              variant="outline"
              onClick={() => {
                exportExcel(
                  `warehouses-${new Date().toISOString().slice(0, 10)}.csv`,
                  warehouseRows.map((w) => ({
                    Warehouse: w.name,
                    Branch: w.branchName,
                    Location: w.location,
                    Manager: w.manager,
                    Phone: w.phone,
                    SKUs: w.skuCount,
                    'Total Units': w.totalUnits,
                    Valuation: fm(w.valuation),
                    Status: w.status,
                  })),
                  {
                    businessName: s.business.name,
                    businessCity: s.business.city,
                    businessPhone: s.business.phone,
                    reportTitle: 'WAREHOUSES DIRECTORY REPORT',
                    generatedBy: s.session.name,
                    periodLabel: `${warehouseRows.length} Storage Locations`,
                    totalsRow: {
                      Warehouse: 'TOTALS',
                      Branch: `${warehouseRows.length} warehouses`,
                      Location: '',
                      Manager: '',
                      Phone: '',
                      SKUs: warehouseRows.reduce((a, b) => a + b.skuCount, 0),
                      'Total Units': warehouseRows.reduce((a, b) => a + b.totalUnits, 0),
                      Valuation: fm(warehouseRows.reduce((a, b) => a + b.valuation, 0)),
                      Status: '',
                    },
                  }
                );
                toast.success('Warehouses exported to CSV');
              }}
            >
              <Download className="h-4 w-4" /> Export CSV
            </BizButton>
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportTablePdf({
                  title: 'Warehouses Directory',
                  subtitle: `${warehouseRows.length} storage locations`,
                  businessName: s.business.name,
                  businessCity: s.business.city,
                  businessPhone: s.business.phone,
                  generatedBy: s.session.name,
                  columns: ['Warehouse', 'Branch', 'Location', 'Manager', 'SKUs', 'Valuation', 'Status'],
                  alignments: ['left', 'left', 'left', 'left', 'right', 'right', 'left'],
                  rows: warehouseRows.map((w) => [
                    w.name,
                    w.branchName,
                    w.location,
                    w.manager,
                    w.skuCount,
                    fm(w.valuation),
                    w.status.toUpperCase(),
                  ]),
                  totalsRow: [
                    'TOTALS',
                    `${warehouseRows.length} locations`,
                    '',
                    '',
                    warehouseRows.reduce((a, b) => a + b.skuCount, 0),
                    fm(warehouseRows.reduce((a, b) => a + b.valuation, 0)),
                    '',
                  ],
                  filename: 'warehouses-report.pdf',
                });
                toast.success('Warehouses PDF downloaded');
              }}
            >
              <FileText className="h-4 w-4" /> Export PDF
            </BizButton>
            <BizButton onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Warehouse
            </BizButton>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Total Warehouses" value={warehouseRows.length} subtitle="storage locations" icon={<WarehouseIcon className="h-4 w-4" />} tone="primary" />
        <KPICard
          title="Active Warehouses"
          value={warehouseRows.filter((w) => w.status === 'active').length}
          subtitle="ready for dispatch"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <KPICard
          title="Total Stored Units"
          value={warehouseRows.reduce((a, w) => a + w.totalUnits, 0).toLocaleString()}
          subtitle="across all warehouses"
          icon={<Boxes className="h-4 w-4" />}
          tone="info"
        />
        <KPICard
          title="Total Stock Valuation"
          value={fm(warehouseRows.reduce((a, w) => a + w.valuation, 0))}
          subtitle="at purchase cost"
          icon={<Package className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <DataTable
        rows={warehouseRows}
        rowKey={(r) => r.id}
        searchPlaceholder="Search warehouse, branch, location, manager..."
        searchText={(r) => `${r.name} ${r.branchName} ${r.location} ${r.manager} ${r.phone}`}
        exportName="warehouses.csv"
        reportTitle="Warehouses Inventory Summary"
        businessName={s.business.name}
        onView={(r) => setInspectWarehouse(r)}
        onEdit={(r) => openEdit(r)}
        onDelete={(r) => {
          if (s.warehouses.length <= 1) {
            toast.error('At least one warehouse must remain active');
            return;
          }
          app.deleteWarehouse(r.id);
          logAudit('Warehouse Deleted', 'Inventory', `Deleted warehouse ${r.name}`);
          toast.success(`${r.name} deleted`);
        }}
        rowActions={(r) => [
          { label: 'View Stock Items', onClick: () => setInspectWarehouse(r) },
        ]}
        filters={[
          {
            key: 'branch',
            label: 'All branches',
            options: s.branches.map((b) => ({ label: b.name, value: b.id })),
            predicate: (r, v) => r.branchId === v,
          },
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ]}
        columns={[
          {
            key: 'name',
            label: 'Warehouse',
            sortValue: (r) => r.name,
            render: (r) => (
              <div>
                <div className="font-semibold text-foreground">{r.name}</div>
                {r.notes && <div className="text-xs text-muted-foreground">{r.notes}</div>}
              </div>
            ),
          },
          { key: 'branch', label: 'Branch', sortValue: (r) => r.branchName, render: (r) => r.branchName },
          { key: 'location', label: 'Location', sortValue: (r) => r.location, render: (r) => r.location || '—' },
          {
            key: 'manager',
            label: 'Manager / Phone',
            sortValue: (r) => r.manager,
            render: (r) => (
              <div>
                <div className="font-medium text-foreground">{r.manager || '—'}</div>
                <div className="text-xs text-muted-foreground">{r.phone || '—'}</div>
              </div>
            ),
          },
          { key: 'skuCount', label: 'SKUs', align: 'right', sortValue: (r) => r.skuCount, render: (r) => <span className="tabular font-semibold">{r.skuCount}</span> },
          { key: 'units', label: 'Stock Qty', align: 'right', sortValue: (r) => r.totalUnits, render: (r) => <span className="tabular">{r.totalUnits}</span> },
          { key: 'valuation', label: 'Valuation', align: 'right', sortValue: (r) => r.valuation, render: (r) => <span className="tabular font-semibold">{fm(r.valuation)}</span> },
          { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />

      {/* Add / Edit Warehouse Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Warehouse · ${editing.name}` : 'Add Warehouse'}
        subtitle="Warehouses added here become selectable immediately in Product Add and Stock Transfers."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Warehouse Name *"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dry Goods Depot"
            />
            <BizSelect label="Branch" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {s.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </BizSelect>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Location / District *"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Jigjiga Yar, Hargeisa"
            />
            <BizInput
              label="Manager"
              value={manager}
              onChange={(e) => setManager(e.target.value)}
              placeholder="e.g. Mohamed Ali"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BizInput
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+252 63 000 0000"
            />
            <BizSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </BizSelect>
          </div>
          <BizInput
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional capacity, rack, or cold-storage notes"
          />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</BizButton>
            <BizButton type="submit">{editing ? 'Update Warehouse' : 'Save Warehouse'}</BizButton>
          </div>
        </form>
      </ModalDialog>

      {/* Inspect Stored Products Modal */}
      <ModalDialog
        open={Boolean(inspectWarehouse)}
        onClose={() => setInspectWarehouse(null)}
        title={`Stored Products · ${inspectWarehouse?.name || ''}`}
        subtitle={`${inspectedProducts.length} SKUs stored in this warehouse`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {inspectedProducts.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No products are assigned to this warehouse yet.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-border rounded-xl border border-border">
              {inspectedProducts.map((p) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      SKU: {p.sku} · Brand: {p.brand || '—'}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular">
                    <div className="font-bold text-foreground">
                      {p.stock} {p.unit}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Value: {fm(p.stock * p.purchasePrice)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end">
            <BizButton variant="outline" onClick={() => setInspectWarehouse(null)}>Close</BizButton>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
