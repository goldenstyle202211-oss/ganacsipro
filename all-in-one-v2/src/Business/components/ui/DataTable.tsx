import React, { useMemo, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Columns3, Download, Eye, FileSpreadsheet, FileText, MoreHorizontal, Pencil, Search, Trash2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { exportCsv, exportExcelWithLogo, exportTablePdf } from '@/src/Business/lib/format';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { BizButton } from './Primitives';

function reactNodeToText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(reactNodeToText).join(' ').replace(/\s+/g, ' ').trim();
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return reactNodeToText(node.props?.children);
  }
  return '';
}

export interface ColumnDef<T> {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  defaultHidden?: boolean;
}

export interface TableFilter<T> {
  key: string;
  label: string;
  options: { label: string; value: string }[];
  predicate: (row: T, selectedValue: string) => boolean;
}

export interface RowAction<T> {
  label: string;
  onClick: (row: T) => void;
  danger?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchPlaceholder = 'Search records...',
  searchText,
  filters = [],
  rowActions,
  onView,
  onEdit,
  onDelete,
  onRowClick,
  exportName = 'export.csv',
  reportTitle,
  reportSubtitle,
  businessName,
  businessCity,
  businessPhone,
  generatedBy,
  periodLabel,
  pdfKpis,
  onExportPdf,
  pageSize = 8,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  filters?: TableFilter<T>[];
  rowActions?: (row: T) => RowAction<T>[];
  onView?: (row: T) => void;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  onRowClick?: (row: T) => void;
  exportName?: string;
  reportTitle?: string;
  reportSubtitle?: string;
  businessName?: string;
  businessCity?: string;
  businessPhone?: string;
  generatedBy?: string;
  periodLabel?: string;
  pdfKpis?: { label: string; value: string; hint?: string }[];
  onExportPdf?: (filteredRows: T[]) => Promise<void> | void;
  pageSize?: number;
}) {
  const biz = useBusiness();
  const resolvedBusinessName = businessName || biz.activeOrg.name || biz.app.state.business.name;
  const resolvedBusinessCity = businessCity || biz.activeOrg.city || biz.app.state.business.city;
  const resolvedBusinessPhone = businessPhone || biz.app.state.business.phone;
  const resolvedGeneratedBy = generatedBy || biz.activeUser.name || biz.app.state.session.name;
  const resolvedPeriodLabel =
    periodLabel ||
    (biz.dateRange === 'all' ? 'All time' : `Last ${biz.dateRange} days`);

  const [query, setQuery] = useState('');
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [hiddenCols, setHiddenCols] = useState<string[]>(
    columns.filter((c) => c.defaultHidden).map((c) => c.key)
  );
  const [showColMenu, setShowColMenu] = useState(false);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(pageSize);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.key)),
    [columns, hiddenCols]
  );

  const activeFilterCount = useMemo(
    () =>
      (query.trim().length > 0 ? 1 : 0) +
      Object.values(filterValues).filter((v) => v && v !== 'all').length,
    [query, filterValues]
  );
  const hasActiveFilters = activeFilterCount > 0;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows.filter((row) => {
      if (q) {
        const hay = searchText ? searchText(row).toLowerCase() : JSON.stringify(row).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      for (const f of filters) {
        const val = filterValues[f.key];
        if (val && val !== 'all' && !f.predicate(row, val)) return false;
      }
      return true;
    });

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        list = [...list].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av).localeCompare(String(bv));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, query, filterValues, filters, searchText, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedRows = filteredRows.slice(startIdx, startIdx + rowsPerPage);
  const hasActionsCol = Boolean(onView || onEdit || onDelete || rowActions);

  const getCellExportVal = (c: ColumnDef<T>, r: T): string | number => {
    if (c.exportValue) return c.exportValue(r);
    const rendered = reactNodeToText(c.render(r));
    if (rendered) return rendered;
    if (c.sortValue) return c.sortValue(r);
    return '';
  };

  const resolvedTitle = reportTitle || exportName.replace(/\.csv$/i, '').replace(/-/g, ' ');
  const resolvedPeriod = `${resolvedPeriodLabel} · ${filteredRows.length} records`;

  const handleExport = () => {
    if (filteredRows.length === 0) {
      toast.error('No records available to export');
      return;
    }
    const data = filteredRows.map((r) => {
      const obj: Record<string, string | number> = {};
      visibleColumns.forEach((c) => {
        obj[c.label] = getCellExportVal(c, r);
      });
      return obj;
    });
    exportCsv(exportName, data, {
      businessName: resolvedBusinessName,
      businessCity: resolvedBusinessCity,
      businessPhone: resolvedBusinessPhone,
      reportTitle: resolvedTitle,
      generatedBy: resolvedGeneratedBy,
      periodLabel: reportSubtitle ? `${resolvedPeriod} (${reportSubtitle})` : resolvedPeriod,
      summaryLines: pdfKpis,
    });
    toast.success(`Exported ${filteredRows.length} rows to CSV`);
  };

  const handleExportExcel = () => {
    if (filteredRows.length === 0) {
      toast.error('No records available to export');
      return;
    }
    const data = filteredRows.map((r) => {
      const obj: Record<string, string | number> = {};
      visibleColumns.forEach((c) => {
        obj[c.label] = getCellExportVal(c, r);
      });
      return obj;
    });
    exportExcelWithLogo(exportName, data, {
      businessName: resolvedBusinessName,
      businessLogo: biz.app.state.business.logo,
      businessCity: resolvedBusinessCity,
      businessPhone: resolvedBusinessPhone,
      reportTitle: resolvedTitle,
      generatedBy: resolvedGeneratedBy,
      periodLabel: reportSubtitle ? `${resolvedPeriod} (${reportSubtitle})` : resolvedPeriod,
      summaryLines: pdfKpis,
    });
    toast.success(`Exported ${filteredRows.length} rows to Excel`);
  };

  const handleExportPdf = async () => {
    if (onExportPdf) {
      await onExportPdf(filteredRows);
      return;
    }
    const pdfName = exportName.replace(/\.csv$/i, '') + '.pdf';
    await exportTablePdf({
      title: resolvedTitle,
      subtitle: reportSubtitle || `Period: ${resolvedPeriod}`,
      businessName: resolvedBusinessName,
      businessCity: resolvedBusinessCity,
      businessPhone: resolvedBusinessPhone,
      generatedBy: resolvedGeneratedBy,
      columns: visibleColumns.map((c) => c.label),
      alignments: visibleColumns.map((c) => c.align || 'left'),
      rows: filteredRows.map((r) => visibleColumns.map((c) => getCellExportVal(c, r))),
      kpis: pdfKpis,
      filename: pdfName,
    });
    toast.success(`${pdfName} downloaded`);
  };

  return (
    <div className="gp-card overflow-visible">
      <div className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-border">
        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          {filters.map((f) => (
            <select
              key={f.key}
              value={filterValues[f.key] || 'all'}
              onChange={(e) => {
                setFilterValues((prev) => ({ ...prev, [f.key]: e.target.value }));
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">{f.label}</option>
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {hasActiveFilters && (
            <BizButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery('');
                setFilterValues({});
                setPage(1);
              }}
            >
              <X className="h-3.5 w-3.5" />
              Clear filters ({activeFilterCount})
            </BizButton>
          )}

          <div className="relative">
            <BizButton variant="outline" onClick={() => setShowColMenu((v) => !v)}>
              <Columns3 className="h-4 w-4" />
              Columns
            </BizButton>
            {showColMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border bg-popover p-2 shadow-lg z-30 space-y-1">
                {columns.map((c) => {
                  const checked = !hiddenCols.includes(c.key);
                  return (
                    <label
                      key={c.key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setHiddenCols((prev) =>
                            checked ? [...prev, c.key] : prev.filter((k) => k !== c.key)
                          )
                        }
                        className="rounded border-input text-primary"
                      />
                      {c.label}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <BizButton variant="outline" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export Excel
          </BizButton>
          <BizButton variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            CSV
          </BizButton>
          <BizButton variant="outline" onClick={handleExportPdf}>
            <FileText className="h-4 w-4 text-rose-600" />
            PDF
          </BizButton>
        </div>
      </div>

      <div className="gp-scroll">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/35">
              {visibleColumns.map((c) => (
                <th
                  key={c.key}
                  onClick={() => {
                    if (!c.sortValue) return;
                    if (sortKey === c.key) {
                      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                    } else {
                      setSortKey(c.key);
                      setSortDir('asc');
                    }
                  }}
                  className={`py-3 px-4 text-xs font-semibold uppercase tracking-[0.05em] text-muted-foreground whitespace-nowrap ${
                    c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left'
                  } ${c.sortValue ? 'cursor-pointer hover:text-foreground select-none' : ''}`}
                >
                  {c.label}
                  {sortKey === c.key && (sortDir === 'asc' ? ' ↑' : ' ↓')}
                </th>
              ))}
              {hasActionsCol && (
                <th className="py-3 px-4 text-right text-xs font-semibold uppercase tracking-[0.05em] text-muted-foreground whitespace-nowrap">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pagedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + (hasActionsCol ? 1 : 0)}
                  className="py-12 text-center text-sm text-muted-foreground"
                >
                  <div className="flex flex-col items-center gap-2">
                    <span>No matching records found.</span>
                    {hasActiveFilters && (
                      <BizButton
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setQuery('');
                          setFilterValues({});
                          setPage(1);
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                        Reset search &amp; filters
                      </BizButton>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => {
                const id = rowKey(row);
                const actions = rowActions ? rowActions(row) : [];
                return (
                  <tr
                    key={id}
                    onClick={() => (onRowClick ? onRowClick(row) : onView?.(row))}
                    className={`transition-colors ${
                      onRowClick || onView ? 'hover:bg-muted/45 cursor-pointer' : 'hover:bg-muted/30'
                    }`}
                  >
                    {visibleColumns.map((c) => (
                      <td
                        key={c.key}
                        className={`py-3.5 px-4 text-[13.5px] text-foreground whitespace-nowrap ${
                          c.align === 'right'
                            ? 'text-right tabular'
                            : c.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        }`}
                      >
                        {c.render(row)}
                      </td>
                    ))}
                    {hasActionsCol && (
                      <td
                        className="py-3.5 px-4 text-right relative whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          {onView && (
                            <button
                              type="button"
                              title="View"
                              aria-label="View record"
                              onClick={() => onView(row)}
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-primary cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onEdit && (
                            <button
                              type="button"
                              title="Edit"
                              aria-label="Edit record"
                              onClick={() => onEdit(row)}
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {onDelete && (
                            <button
                              type="button"
                              title="Delete"
                              aria-label="Delete record"
                              onClick={() => onDelete(row)}
                              className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {actions.length > 0 && (
                            <div className="relative">
                              <button
                                type="button"
                                title="More actions"
                                onClick={() => setOpenMenuId((cur) => (cur === id ? null : id))}
                                className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                              {openMenuId === id && (
                                <div className="absolute right-0 mt-1 w-44 rounded-xl border border-border bg-popover p-1.5 shadow-lg z-30 text-left">
                                  {actions.map((act) => (
                                    <button
                                      key={act.label}
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        act.onClick(row);
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                        act.danger
                                          ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                          : 'text-foreground hover:bg-muted'
                                      }`}
                                    >
                                      {act.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="tabular">
            Showing{' '}
            <strong className="text-foreground">
              {filteredRows.length === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + rowsPerPage, filteredRows.length)}
            </strong>{' '}
            of {filteredRows.length}
          </span>
          <label className="inline-flex items-center gap-1.5">
            <span className="hidden sm:inline">Rows:</span>
            <select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value) || 8);
                setPage(1);
              }}
              aria-label="Rows per page"
              className="h-7 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {[8, 15, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="h-8 w-8 rounded-lg border border-border flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="tabular font-medium text-foreground px-1">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="h-8 w-8 rounded-lg border border-border flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
