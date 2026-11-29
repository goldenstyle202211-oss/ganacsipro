import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  BizButton, BizInput, BizSelect, ChartCard, KPICard, KpiCardProps, ModalDialog, PageHeader,
} from '@/src/Business/components/ui/Primitives';
import { ColumnDef, DataTable, RowAction, TableFilter } from '@/src/Business/components/ui/DataTable';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';

export interface CreateField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'image';
  placeholder?: string;
  defaultValue?: string;
  options?: { label: string; value: string }[];
  required?: boolean;
}

export interface ModuleChartSpec {
  title: string;
  subtitle?: string;
  render: () => React.ReactNode;
}

export interface ModuleConfig<T = any> {
  kicker: string;
  title: string;
  subtitle: string;
  showDateRange?: boolean;
  primaryCtaLabel?: string;
  primaryCtaTo?: string;
  primaryCtaOnClick?: () => void;
  primaryCtaIcon?: React.ReactNode;
  createModalTitle?: string;
  createFields?: CreateField[];
  onCreateSubmit?: (values: Record<string, string>) => void;
  editModalTitle?: string;
  editFields?: CreateField[];
  getEditValues?: (row: T) => Record<string, string>;
  onEditSubmit?: (row: T, values: Record<string, string>) => void;
  onEditRow?: (row: T) => void;
  onViewRow?: (row: T) => void;
  viewFields?: (row: T) => { label: string; value: React.ReactNode }[];
  onDeleteRow?: (row: T) => void;
  deleteConfirmLabel?: (row: T) => string;
  headerExtras?: React.ReactNode;
  kpis: KpiCardProps[];
  charts?: ModuleChartSpec[];
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  filters?: TableFilter<T>[];
  rowActions?: (row: T) => RowAction<T>[];
  onRowClick?: (row: T) => void;
  exportName?: string;
  onExportPdf?: (filteredRows: T[]) => Promise<void> | void;
  banner?: React.ReactNode;
}

export function ModulePage({ config }: { config: ModuleConfig<any> }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { app, dateRange, setDateRange, activeOrg } = useBusiness();
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState<Record<string, string>>({});
  const [viewRow, setViewRow] = useState<any | null>(null);
  const [editRow, setEditRow] = useState<any | null>(null);
  const [editState, setEditState] = useState<Record<string, string>>({});
  const [deleteRow, setDeleteRow] = useState<any | null>(null);

  useEffect(() => {
    setModalOpen(false);
    setViewRow(null);
    setEditRow(null);
    setDeleteRow(null);
  }, [pathname]);

  const effectiveEditFields = config.editFields || config.createFields;
  const canEdit = Boolean(config.onEditRow || (config.onEditSubmit && effectiveEditFields && effectiveEditFields.length > 0));
  const canDelete = Boolean(config.onDeleteRow);

  const openModal = () => {
    const init: Record<string, string> = {};
    (config.createFields || []).forEach((f) => {
      init[f.key] = f.defaultValue ?? (f.options?.[0]?.value || '');
    });
    setFormState(init);
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    if (config.onEditRow) {
      config.onEditRow(row);
      return;
    }
    const fields = effectiveEditFields || [];
    const custom = config.getEditValues ? config.getEditValues(row) : {};
    const init: Record<string, string> = {};
    fields.forEach((f) => {
      if (custom[f.key] !== undefined) {
        init[f.key] = String(custom[f.key]);
      } else if (row && row[f.key] !== undefined && row[f.key] !== null) {
        init[f.key] = String(row[f.key]);
      } else {
        init[f.key] = f.defaultValue ?? (f.options?.[0]?.value || '');
      }
    });
    setEditState(init);
    setEditRow(row);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (config.onCreateSubmit) {
      config.onCreateSubmit(formState);
      setModalOpen(false);
    } else {
      toast.success(`${config.title} saved`);
      setModalOpen(false);
    }
  };

  const handleEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editRow && config.onEditSubmit) {
      config.onEditSubmit(editRow, editState);
    }
    setEditRow(null);
  };

  const handleView = (row: any) => {
    if (config.onViewRow) {
      config.onViewRow(row);
    } else {
      setViewRow(row);
    }
  };

  const renderFields = (
    fields: CreateField[],
    values: Record<string, string>,
    setValues: React.Dispatch<React.SetStateAction<Record<string, string>>>
  ) =>
    fields.map((f) =>
      f.type === 'select' ? (
        <BizSelect
          key={f.key}
          label={f.label}
          value={values[f.key] ?? ''}
          onChange={(e) => setValues((s) => ({ ...s, [f.key]: e.target.value }))}
        >
          {(f.options || []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </BizSelect>
      ) : f.type === 'textarea' ? (
        <div key={f.key} className="space-y-1.5">
          <label className="gp-label">{f.label}</label>
          <textarea
            rows={3}
            placeholder={f.placeholder}
            required={f.required}
            value={values[f.key] ?? ''}
            onChange={(e) => setValues((s) => ({ ...s, [f.key]: e.target.value }))}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
          />
        </div>
      ) : f.type === 'image' ? (
        <div key={f.key} className="space-y-1.5">
          <label className="gp-label">{f.label}</label>
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/25 p-3">
            <div className="h-16 w-16 rounded-xl border border-border bg-background overflow-hidden flex items-center justify-center shrink-0">
              {values[f.key] && /^(data:image\/|https?:\/\/)/i.test(values[f.key]) ? (
                <img src={values[f.key]} alt={f.label} className="h-full w-full object-cover" />
              ) : (
                <ImagePlus className="h-6 w-6 text-muted-foreground" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5" />
                {values[f.key] ? 'Change image' : 'Upload image'}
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
                      const dataUrl = await readImageAsDataUrl(file);
                      setValues((s) => ({ ...s, [f.key]: dataUrl }));
                    } catch {
                      toast.error('Unable to read selected image');
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {values[f.key] && (
                <button
                  type="button"
                  onClick={() => setValues((s) => ({ ...s, [f.key]: '' }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
              <p className="w-full text-[11px] text-muted-foreground">PNG, JPG, or WebP stored in your workspace.</p>
            </div>
          </div>
        </div>
      ) : (
        <BizInput
          key={f.key}
          label={f.label}
          type={f.type || 'text'}
          step={f.type === 'number' ? 'any' : undefined}
          placeholder={f.placeholder}
          required={f.required}
          value={values[f.key] ?? ''}
          onChange={(e) => setValues((s) => ({ ...s, [f.key]: e.target.value }))}
        />
      )
    );

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={config.kicker}
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <>
            {config.showDateRange && (
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as 'all' | '7' | '30' | '90')}
                className="h-9 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            )}
            {config.headerExtras}
            {config.primaryCtaLabel && (
              <BizButton
                onClick={() => {
                  if (config.primaryCtaOnClick) config.primaryCtaOnClick();
                  else if (config.primaryCtaTo) navigate(config.primaryCtaTo);
                  else openModal();
                }}
              >
                {config.primaryCtaIcon || <Plus className="h-4 w-4" />}
                {config.primaryCtaLabel}
              </BizButton>
            )}
          </>
        }
      />

      {config.banner}

      {config.kpis.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {config.kpis.map((k) => (
            <KPICard key={k.title} {...k} />
          ))}
        </div>
      )}

      {config.charts && config.charts.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {config.charts.map((ch) => (
            <ChartCard key={ch.title} title={ch.title} subtitle={ch.subtitle}>
              <div className="h-64 w-full">{ch.render()}</div>
            </ChartCard>
          ))}
        </div>
      )}

      <DataTable
        key={`${pathname}::${app.state.prefs.activeBranchId}`}
        rows={config.rows}
        columns={config.columns}
        rowKey={config.rowKey}
        searchPlaceholder={config.searchPlaceholder}
        searchText={config.searchText}
        filters={config.filters}
        rowActions={config.rowActions}
        onView={handleView}
        onEdit={canEdit ? openEditModal : undefined}
        onDelete={canDelete ? (row) => setDeleteRow(row) : undefined}
        onRowClick={config.onRowClick || handleView}
        exportName={config.exportName || `${config.title.toLowerCase().replace(/\s+/g, '-')}.csv`}
        reportTitle={config.title}
        reportSubtitle={config.subtitle}
        businessName={activeOrg.name}
        businessCity={activeOrg.city || app.state.business.city}
        businessPhone={app.state.business.phone}
        generatedBy={app.state.session.name}
        pdfKpis={config.kpis.slice(0, 4).map((k) => ({ label: k.title, value: String(k.value), hint: k.subtitle }))}
        onExportPdf={config.onExportPdf}
      />

      {config.createFields && (
        <ModalDialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={config.createModalTitle || config.primaryCtaLabel || 'Create Record'}
          subtitle={`Add a new entry to ${config.title}`}
        >
          <form onSubmit={handleSave} className="space-y-3.5">
            {renderFields(config.createFields, formState, setFormState)}
            <div className="pt-2 flex items-center justify-end gap-2">
              <BizButton variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </BizButton>
              <BizButton type="submit">Save record</BizButton>
            </div>
          </form>
        </ModalDialog>
      )}

      {effectiveEditFields && config.onEditSubmit && (
        <ModalDialog
          open={Boolean(editRow)}
          onClose={() => setEditRow(null)}
          title={config.editModalTitle || `Edit ${config.title.replace(/s$/, '')}`}
          subtitle="Update record fields and save changes."
        >
          <form onSubmit={handleEditSave} className="space-y-3.5">
            {renderFields(effectiveEditFields, editState, setEditState)}
            <div className="pt-2 flex items-center justify-end gap-2">
              <BizButton variant="outline" onClick={() => setEditRow(null)}>
                Cancel
              </BizButton>
              <BizButton type="submit">Update record</BizButton>
            </div>
          </form>
        </ModalDialog>
      )}

      <ModalDialog
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        title={`${config.title} · Details`}
        subtitle="Complete record specification"
        maxWidth="max-w-2xl"
      >
        {viewRow && (
          <div className="space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-border/80">
              {(config.viewFields
                ? config.viewFields(viewRow)
                : config.columns.map((c) => ({ label: c.label, value: c.render(viewRow) }))
              ).map((item) => (
                <div
                  key={item.label}
                  className="py-3 px-1 sm:px-3 border-b border-border/70 flex flex-col gap-1 min-w-0"
                >
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="text-sm font-medium text-foreground tabular break-words">
                    {item.value || '—'}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              {canEdit && (
                <BizButton
                  variant="outline"
                  onClick={() => {
                    const target = viewRow;
                    setViewRow(null);
                    openEditModal(target);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </BizButton>
              )}
              {canDelete && (
                <BizButton
                  variant="danger"
                  onClick={() => {
                    const target = viewRow;
                    setViewRow(null);
                    setDeleteRow(target);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </BizButton>
              )}
              <BizButton onClick={() => setViewRow(null)}>Close</BizButton>
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteRow)}
        onClose={() => setDeleteRow(null)}
        title="Confirm Delete"
        subtitle="This action removes the selected record from the workspace."
        maxWidth="max-w-md"
      >
        {deleteRow && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to delete{' '}
              <strong className="text-foreground">
                {config.deleteConfirmLabel ? config.deleteConfirmLabel(deleteRow) : 'this record'}
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2">
              <BizButton variant="outline" onClick={() => setDeleteRow(null)}>
                Cancel
              </BizButton>
              <BizButton
                variant="danger"
                onClick={() => {
                  config.onDeleteRow?.(deleteRow);
                  setDeleteRow(null);
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </BizButton>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
