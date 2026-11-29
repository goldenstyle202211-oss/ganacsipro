import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Ban, CheckCircle2, Download, Edit3, HandCoins, Minus, Plus, Printer,
  ReceiptText, RotateCcw, Search, Share2, SlidersHorizontal, Trash2, User,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { DetailButton, DetailHero, SpecListCard } from '@/src/components/DetailKit';
import { DocumentTemplatePreview } from '@/src/components/DocumentTemplatePreview';
import {
  Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader,
  Pill, ProgressBar, Select, Sheet, StickyFooter, TabBar, TextArea, TextInput,
} from '@/src/components/ui-kit';
import { isProductInChannel, isSaleInChannel, useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveDocumentTemplate } from '@/src/lib/documentTemplate';
import { exportCsv, exportInvoicePdf, exportSalesReportPdf, formatDate, formatShortDate, formatTime } from '@/src/lib/format';
import { PaymentMethod, SaleLineItem } from '@/src/types/store';

export function SalesListScreen() {
  const navigate = useNavigate();
  const { state, money, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [showDateChips, setShowDateChips] = useState(false);

  const channelSales = useMemo(
    () => scopedState.sales.filter((s) => isSaleInChannel(s, workspaceChannel)),
    [scopedState.sales, workspaceChannel]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const thisMonthIso = todayIso.slice(0, 7);
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthIso = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
    return channelSales.filter((s) => {
      if (status !== 'all' && s.status !== status) return false;
      if (dateFilter === 'today' && !s.date.startsWith(todayIso)) return false;
      if (dateFilter === 'this-month' && !s.date.startsWith(thisMonthIso)) return false;
      if (dateFilter === 'last-month' && !s.date.startsWith(lastMonthIso)) return false;
      if (
        q &&
        !s.number.toLowerCase().includes(q) &&
        !s.customerName.toLowerCase().includes(q) &&
        !(s.customerPhone || '').toLowerCase().includes(q) &&
        !s.items.some(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            (it.sku || '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [channelSales, query, status, dateFilter]);

  const totalRevenue = channelSales.filter((s) => s.status !== 'cancelled').reduce((sum, s) => sum + s.total, 0);
  const collected = filtered.filter((s) => s.status !== 'cancelled').reduce((sum, s) => sum + s.paid, 0);
  const outstanding = filtered
    .filter((s) => s.status !== 'cancelled')
    .reduce((sum, s) => sum + Math.max(0, s.total - s.paid), 0);

  const handleExportPdf = async () => {
    await exportSalesReportPdf({
      businessName: state.business.name,
      businessCity: state.business.city,
      businessPhone: state.business.phone,
      generatedBy: state.session.name,
      sales: filtered,
      dateRangeLabel: dateFilter === 'all' ? 'All dates' : dateFilter.toUpperCase(),
      formatMoney: money,
      formatDate,
      filterSummary: `${filtered.length} invoices${status !== 'all' ? ` · ${status}` : ''}`,
      filename: 'ganacsipro-sales-report.pdf',
    });
    toast.success('Sales report PDF downloaded');
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.error('No sales records to export');
      return;
    }
    const branchMap = new Map(state.branches.map((b) => [b.id, b.name]));
    const rows = filtered.map((s) => ({
      'Invoice #': s.number,
      Date: formatDate(s.date),
      Customer: s.customerName,
      Phone: s.customerPhone || '',
      Channel: s.saleMode === 'wholesale' ? 'Wholesale' : 'Retail',
      Branch: branchMap.get(s.branchId) || 'Main Branch',
      Items: s.items.map((it) => `${it.name} (${it.qty} ${it.unitShort || 'pc'})`).join('; '),
      Subtotal: money(s.subtotal),
      Discount: money(s.discount),
      Tax: money(s.tax),
      Total: money(s.total),
      Paid: money(s.paid),
      'Balance Due': money(Math.max(0, s.total - s.paid)),
      Method: (s.payments?.[0]?.method || 'cash').toUpperCase(),
      Status: s.status,
      Cashier: s.employee || '',
    }));
    const activeFiltered = filtered.filter((x) => x.status !== 'cancelled');
    const sumDisc = activeFiltered.reduce((a, b) => a + b.discount, 0);
    const sumTax = activeFiltered.reduce((a, b) => a + b.tax, 0);
    const sumTot = activeFiltered.reduce((a, b) => a + b.total, 0);
    exportCsv(`ganacsipro-sales-${workspaceChannel}.csv`, rows, {
      businessName: state.business.name,
      businessCity: state.business.city,
      businessPhone: state.business.phone,
      reportTitle: 'SALES & FINANCIAL SUMMARY REPORT',
      generatedBy: state.session.name,
      periodLabel: `${dateFilter === 'all' ? 'All dates' : dateFilter.toUpperCase()} · ${filtered.length} Invoices`,
      summaryLines: [
        { label: 'Active Invoices', value: String(activeFiltered.length), hint: `${filtered.length - activeFiltered.length} cancelled` },
        { label: 'Gross Sales', value: money(sumTot), hint: `Tax: ${money(sumTax)} · Disc: ${money(sumDisc)}` },
        { label: 'Collected Cash', value: money(collected), hint: `${sumTot ? Math.round((collected / sumTot) * 100) : 0}% settlement` },
        { label: 'Outstanding Due', value: money(outstanding), hint: 'open receivables' },
      ],
      totalsRow: {
        'Invoice #': 'TOTALS',
        Date: '',
        Customer: `${activeFiltered.length} active`,
        Phone: '',
        Channel: '',
        Branch: '',
        Items: '',
        Subtotal: money(activeFiltered.reduce((a, b) => a + b.subtotal, 0)),
        Discount: money(sumDisc),
        Tax: money(sumTax),
        Total: money(sumTot),
        Paid: money(collected),
        'Balance Due': money(outstanding),
        Method: '',
        Status: '',
        Cashier: '',
      },
    });
    toast.success(`Exported ${rows.length} sales records to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-[21px] font-extrabold tracking-tight text-foreground">Sales</h1>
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
              {channelSales.length} invoices · {money(totalRevenue)}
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
              aria-label="Export Sales PDF"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/sales/new')}
              className="px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1 shadow-float press"
            >
              <Plus className="w-3.5 h-3.5" />
              New Sale
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              placeholder="Search invoice, customer or phone"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowDateChips(!showDateChips)}
            aria-label="Filter by date"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center press ${
              showDateChips ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-foreground'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        <Chips
          value={status}
          onChange={setStatus}
          items={[
            { id: 'all', label: 'All' },
            { id: 'paid', label: 'Paid' },
            { id: 'partial', label: 'Partial' },
            { id: 'unpaid', label: 'Unpaid' },
            { id: 'cancelled', label: 'Cancelled' },
          ]}
        />

        {showDateChips && (
          <Chips
            value={dateFilter}
            onChange={setDateFilter}
            items={[
              { id: 'all', label: 'All dates' },
              { id: 'today', label: 'Today' },
              { id: 'this-month', label: 'This Month' },
              { id: 'last-month', label: 'Last Month' },
            ]}
          />
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <Card className="p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">COLLECTED</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-foreground mt-1">{money(collected)}</div>
          </Card>
          <Card className="p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">OUTSTANDING</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-warning mt-1">{money(outstanding)}</div>
          </Card>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="w-5 h-5" />}
            title="No matching sales"
            description="Try clearing your search or switching invoice filters."
            actionLabel="Create New Sale"
            onAction={() => navigate('/mobile/app/sales/new')}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((s) => {
              const due = Math.max(0, s.total - s.paid);
              return (
                <Card
                  key={s.id}
                  onClick={() => navigate(`/mobile/app/sales/detail/${s.id}`)}
                  className="p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <IconBubble icon={<ReceiptText className="w-4 h-4" />} tone="primary" size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-[13px] font-extrabold text-foreground">{s.number}</span>
                        <Pill status={s.status} />
                      </div>
                      <div className="text-[11.5px] text-muted-foreground truncate mt-0.5">
                        {s.customerName} · {formatShortDate(s.date)} · {s.items.length} items · {(s.payments?.[0]?.method || 'cash').toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="tnum font-heading text-[13.5px] font-extrabold text-foreground">
                      {money(s.total)}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 tnum">
                      {due > 0.01 ? `Paid ${money(s.paid)} · ${money(due)} due` : 'Paid in full'}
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

export function SaleDetailScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, money, recordSalePayment, cancelSale } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [tab, setTab] = useState('overview');
  const [paySheet, setPaySheet] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const sale = state.sales.find((s) => s.id === id) || scopedState.sales[0];
  const balance = sale ? Math.max(0, sale.total - sale.paid) : 0;
  const [payAmount, setPayAmount] = useState(balance.toFixed(2));
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');

  if (!sale) {
    return (
      <AppShell>
        <div className="p-4">
          <EmptyState
            icon={<ReceiptText className="w-5 h-5" />}
            title="Invoice not found"
            description="No sale record matches this link yet."
            actionLabel="Back to Sales"
            onAction={() => navigate('/mobile/app/sales')}
          />
        </div>
      </AppShell>
    );
  }

  const branchName = state.branches.find((b) => b.id === sale.branchId)?.name || 'Main Branch';
  const totalQty = sale.items.reduce((sum, it) => sum + it.qty, 0);

  const tpl = resolveDocumentTemplate(state.business);

  const enrichedSale = {
    ...sale,
    items: sale.items.map((it) => ({
      ...it,
      unitShort: it.unitShort || state.products.find((p) => p.id === it.productId)?.unit || 'pc',
    })),
  };

  const runInvoicePdf = async (share = false) => {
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
      template: tpl,
      sale: enrichedSale,
      formatMoney: money,
      formatDate,
      filename: `${sale.number}.pdf`,
      share,
    });
    toast.success(mode === 'shared' ? `Shared ${sale.number}.pdf` : `${sale.number}.pdf downloaded`);
  };

  return (
    <AppShell>
      {/* Clean Printable A4 Invoice Sheet powered by saved template */}
      <div className="hidden print:block bg-white text-slate-900 p-4">
        <DocumentTemplatePreview
          mode="invoice"
          business={state.business}
          template={tpl}
          sale={enrichedSale}
          branchName={branchName}
          formatMoney={money}
          formatDate={formatDate}
          className="border-0 shadow-none"
        />
      </div>

      <div className="px-4 pt-3 space-y-4 print:hidden">
        <PageHeader
          title={sale.number}
          subtitle={`${formatShortDate(sale.date)} · ${formatTime(sale.date)}`}
          backTo="/mobile/app/sales"
          right={<Pill status={sale.status} />}
        />

        {/* Hero invoice gradient card */}
        <div id="invoice-pdf-area">
          <DetailHero
            tone="brand"
            kicker="INVOICE TOTAL"
            value={money(sale.total)}
            subLabel={balance > 0 ? 'BALANCE DUE' : 'STATUS'}
            subValue={balance > 0 ? money(balance) : 'Settled'}
            meta={
              <>
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>{sale.customerName}</span>
                {sale.customerPhone && (
                  <>
                    <span>·</span>
                    <span>{sale.customerPhone}</span>
                  </>
                )}
                {sale.saleMode && (
                  <>
                    <span>·</span>
                    <span className="uppercase font-semibold">{sale.saleMode}</span>
                  </>
                )}
              </>
            }
            footer={
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-white/80 font-semibold">
                  <span>Payment collected</span>
                  <span className="tnum">
                    {money(sale.paid)} / {money(sale.total)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, (sale.paid / Math.max(1, sale.total)) * 100))}%` }}
                  />
                </div>
              </div>
            }
          />
        </div>

        <TabBar
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'items', label: `Items (${sale.items.length})` },
            { id: 'payments', label: `Payments (${sale.payments.length})` },
            { id: 'activity', label: 'Activity' },
          ]}
        />

        {tab === 'overview' && (
          <div className="space-y-3.5">
            <SpecListCard
              title="Invoice Specification"
              rows={[
                { label: 'Invoice Number', value: sale.number, mono: true },
                { label: 'Date', value: formatDate(sale.date) },
                { label: 'Branch', value: branchName },
                { label: 'Created by', value: sale.employee },
                { label: 'Channel', value: (sale.saleMode || 'retail').toUpperCase() },
                { label: 'Line Items', value: `${sale.items.length} lines · ${totalQty} qty` },
              ]}
              note={sale.notes ? `Note: ${sale.notes}` : undefined}
            />

            {balance > 0 && sale.status !== 'cancelled' && (
              <DetailButton
                variant="primary"
                fullWidth
                icon={<HandCoins className="w-4 h-4" />}
                label="Record Payment"
                onClick={() => {
                  setPayAmount(balance.toFixed(2));
                  setPaySheet(true);
                }}
              />
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <DetailButton
                icon={<Download className="w-4 h-4" />}
                label="Download PDF"
                onClick={() => runInvoicePdf(false)}
              />
              <DetailButton
                icon={<Share2 className="w-4 h-4" />}
                label="Share Invoice"
                onClick={() => runInvoicePdf(true)}
              />
              <DetailButton
                icon={<Printer className="w-4 h-4" />}
                label="Print Invoice"
                onClick={() => window.print()}
              />
              <DetailButton
                icon={<Edit3 className="w-4 h-4" />}
                label="Edit Sale"
                onClick={() => navigate(`/mobile/app/sales/edit/${sale.id}`)}
              />
              <DetailButton
                icon={<RotateCcw className="w-4 h-4" />}
                label="Return Items"
                onClick={() => navigate('/mobile/app/sales/returns')}
              />
              {sale.status !== 'cancelled' && (
                <DetailButton
                  variant="danger"
                  icon={<Ban className="w-4 h-4" />}
                  label="Cancel Sale"
                  onClick={() => setCancelOpen(true)}
                />
              )}
            </div>
          </div>
        )}

        {tab === 'items' && (
          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
              <h3 className="font-heading text-[14px] font-bold text-foreground">Line Items</h3>
              <span className="text-[11.5px] font-semibold text-muted-foreground">{sale.items.length} lines</span>
            </div>
            <div className="divide-y divide-border/70 px-4">
              {enrichedSale.items.map((it, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-foreground truncate">{it.name}</div>
                    <div className="text-[11.5px] text-muted-foreground tnum mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span>Qty: <strong className="text-foreground">{it.qty}</strong></span>
                      <span>·</span>
                      <span>Unit: <strong className="uppercase text-foreground">{it.unitShort || 'pc'}</strong></span>
                      <span>× {money(it.price)}</span>
                      {it.discount > 0 ? <span>· Disc -{money(it.discount)}</span> : null}
                    </div>
                  </div>
                  <div className="tnum text-[13.5px] font-extrabold text-foreground shrink-0">{money(it.total)}</div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3.5 border-t border-border/70 bg-muted/25 space-y-2 text-[12.5px]">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tnum font-semibold text-foreground">{money(sale.subtotal)}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between text-destructive">
                  <span>Discount</span>
                  <span className="tnum font-semibold">-{money(sale.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>VAT / Tax</span>
                <span className="tnum font-semibold text-foreground">{money(sale.tax)}</span>
              </div>
              <div className="flex justify-between font-bold text-[14px] text-foreground pt-2 border-t border-border/70">
                <span>Total</span>
                <span className="tnum font-extrabold">{money(sale.total)}</span>
              </div>
              <div className="flex justify-between text-success font-semibold">
                <span>Paid</span>
                <span className="tnum">{money(sale.paid)}</span>
              </div>
              {balance > 0.01 && (
                <div className="flex justify-between text-warning font-bold">
                  <span>Balance Due</span>
                  <span className="tnum">{money(balance)}</span>
                </div>
              )}
            </div>
          </Card>
        )}

        {tab === 'payments' && (
          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between">
              <h3 className="font-heading text-[14px] font-bold text-foreground">Payments</h3>
              <span className="text-[11.5px] font-semibold text-success tnum">{money(sale.paid)} received</span>
            </div>
            <div className="divide-y divide-border/70 px-4">
              {sale.payments.length === 0 ? (
                <div className="py-5 text-[12px] text-muted-foreground">No payments recorded yet.</div>
              ) : (
                sale.payments.map((p, i) => (
                  <div key={i} className="min-h-[48px] py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-bold text-foreground uppercase">{p.method}</div>
                      <div className="text-[11px] text-muted-foreground">{formatDate(p.date)}</div>
                    </div>
                    <div className="tnum text-[13.5px] font-extrabold text-success">{money(p.amount)}</div>
                  </div>
                ))
              )}
            </div>
            {balance > 0.01 && (
              <div className="px-4 py-3 bg-warning/12 border-t border-warning/20 flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-warning">Outstanding balance</span>
                <span className="tnum text-[13.5px] font-extrabold text-warning">{money(balance)}</span>
              </div>
            )}
          </Card>
        )}

        {tab === 'activity' && (
          <Card className="space-y-3.5">
            <h3 className="font-heading text-[14px] font-bold text-foreground">Activity History</h3>
            <div className="space-y-3.5">
              <div className="flex items-start gap-3">
                <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <div className="text-[12.5px] font-bold text-foreground">Sale created · {sale.employee}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {formatShortDate(sale.date)} · {formatTime(sale.date)}
                  </div>
                </div>
              </div>
              {sale.payments.map((p, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-success mt-1.5 shrink-0" />
                  <div>
                    <div className="text-[12.5px] font-bold text-foreground capitalize">
                      {p.method} payment recorded ({money(p.amount)})
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {formatShortDate(p.date)} · {formatTime(p.date)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <Sheet
        open={paySheet}
        onOpenChange={setPaySheet}
        title="Record payment"
        description={`Remaining balance: ${money(balance)}`}
        footer={
          <button
            type="button"
            onClick={() => {
              const amt = Number(payAmount);
              if (!amt || amt <= 0) {
                toast.error('Enter a valid amount');
                return;
              }
              const accId =
                payMethod === 'zaad'
                  ? 'acc-zaad'
                  : payMethod === 'edahab'
                  ? 'acc-edahab'
                  : payMethod === 'bank' || payMethod === 'card'
                  ? 'acc-bank'
                  : 'acc-cash';
              recordSalePayment(sale.id, {
                method: payMethod,
                amount: amt,
                accountId: accId,
                date: new Date().toISOString(),
              });
              setPaySheet(false);
              toast.success('Payment recorded');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold press"
          >
            Save Payment
          </button>
        }
      >
        <Field label="Amount">
          <TextInput type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
        </Field>
        <Field label="Payment method">
          <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
            <option value="cash">Cash</option>
            <option value="zaad">Zaad</option>
            <option value="edahab">eDahab</option>
            <option value="bank">Bank transfer</option>
          </Select>
        </Field>
      </Sheet>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this sale?"
        description={`Invoice ${sale.number} will be marked as cancelled.`}
        confirmLabel="Cancel sale"
        onConfirm={() => {
          cancelSale(sale.id);
          toast.success(`${sale.number} cancelled`);
        }}
      />
    </AppShell>
  );
}

export function SaleFormScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state, money, createSale, updateSale, upsertCustomer, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const editing = state.sales.find((s) => s.id === id);

  const channel: 'retail' | 'wholesale' =
    editing?.saleMode === 'wholesale'
      ? 'wholesale'
      : editing?.saleMode === 'retail'
      ? 'retail'
      : workspaceChannel;
  const [customerId, setCustomerId] = useState(editing?.customerId || '');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [lines, setLines] = useState<SaleLineItem[]>(editing?.items || []);
  const [discount, setDiscount] = useState(String(editing?.discount || 0));
  const [notes, setNotes] = useState(editing?.notes || '');
  const [search, setSearch] = useState('');

  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custCredit, setCustCredit] = useState('0');

  const subtotal = lines.reduce((sum, l) => sum + (l.qty * l.price - l.discount), 0);
  const discVal = Number(discount) || 0;
  const tax = Math.max(0, (subtotal - discVal) * (state.business.taxRate / 100));
  const total = Math.max(0, subtotal - discVal + tax);

  const addProductLine = (productId: string) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    if (prod.status !== 'active' || prod.stock <= 0) {
      toast.error(`${prod.name} is unavailable`);
      return;
    }
    const mode = channel;
    const usePack = mode === 'wholesale' && Boolean(prod.wholesaleUnit && (prod.unitsPerPack || 0) >= 1);
    const factor = usePack ? Math.max(1, Number(prod.unitsPerPack) || 1) : 1;
    const unitShort = usePack && prod.wholesaleUnit ? prod.wholesaleUnit : prod.unit;
    const baseSelling = mode === 'wholesale' && prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price;
    const unitPrice = +(baseSelling * factor).toFixed(2);
    const unitPurchase = +(prod.purchasePrice * factor).toFixed(2);

    const existing = lines.find((l) => l.productId === prod.id && (l.unitShort || prod.unit) === unitShort);
    if (existing) {
      setLines(
        lines.map((l) =>
          l.productId === prod.id && (l.unitShort || prod.unit) === unitShort
            ? {
                ...l,
                qty: l.qty + 1,
                baseQty: +((l.qty + 1) * (l.unitFactor || 1)).toFixed(4),
                total: +((l.qty + 1) * l.price - l.discount).toFixed(2),
              }
            : l
        )
      );
    } else {
      setLines([
        ...lines,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          qty: 1,
          saleMode: mode,
          unitCategory: prod.unitCategory || 'Count',
          unitShort,
          unitFactor: factor,
          baseQty: factor,
          price: unitPrice,
          purchaseCost: unitPurchase,
          retailCost: unitPrice,
          unitCost: unitPrice,
          discount: 0,
          total: unitPrice,
        },
      ]);
    }
    setSearch('');
  };

  const switchLineUnit = (idx: number, unitShort: string, factor: number, mode: 'retail' | 'wholesale') => {
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const prod = state.products.find((p) => p.id === l.productId);
        if (!prod) return l;
        const baseSelling = mode === 'wholesale' && prod.wholesalePrice > 0 ? prod.wholesalePrice : prod.price;
        const unitPrice = +(baseSelling * factor).toFixed(2);
        const unitPurchase = +(prod.purchasePrice * factor).toFixed(2);
        return {
          ...l,
          saleMode: mode,
          unitShort,
          unitFactor: factor,
          baseQty: +(l.qty * factor).toFixed(4),
          price: unitPrice,
          purchaseCost: unitPurchase,
          retailCost: unitPrice,
          unitCost: unitPrice,
          total: +(l.qty * unitPrice - l.discount).toFixed(2),
        };
      })
    );
  };

  const handleSave = () => {
    if (!lines.length) {
      toast.error('Add at least one product line');
      return;
    }
    if (payMethod === 'credit' && !customerId) {
      toast.error('Credit sales require selecting or registering a customer.');
      setQuickCustOpen(true);
      return;
    }
    if (editing) {
      updateSale(editing.id, {
        customerId: customerId || 'walk-in',
        customerName: state.customers.find((c) => c.id === customerId)?.name || 'Walk-in customer',
        items: lines,
        subtotal,
        discount: discVal,
        tax,
        total,
        notes,
      });
      toast.success(`${editing.number} updated`);
      navigate(`/mobile/app/sales/detail/${editing.id}`);
    } else {
      const accountId =
        payMethod === 'zaad' ? 'acc-zaad' : payMethod === 'edahab' ? 'acc-edahab' : payMethod === 'bank' || payMethod === 'card' ? 'acc-bank' : 'acc-cash';
      const created = createSale({
        customerId: customerId || 'walk-in',
        branchId: resolveTargetBranchId(state),
        saleMode: channel,
        items: lines,
        discount: discVal,
        tax,
        payments: payMethod === 'credit' ? [] : [{ method: payMethod, amount: total, accountId, date: new Date().toISOString() }],
        notes,
      });
      toast.success(`${created.number} created`);
      navigate(`/mobile/app/sales/detail/${created.id}`);
    }
  };

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title={editing ? `Edit ${editing.number}` : channel === 'wholesale' ? 'New Wholesale Sale' : 'New Retail Sale'}
          backTo={-1}
          right={
            <span
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide ${
                channel === 'wholesale'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-accent text-accent-foreground'
              }`}
            >
              {channel === 'wholesale' ? 'Wholesale' : 'Retail'}
            </span>
          }
        />

        <Card className="space-y-3">
          <Field label="Customer">
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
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
                className="px-3 py-2.5 rounded-xl border border-primary/40 bg-primary/10 text-primary text-[12px] font-bold shrink-0"
              >
                + Add
              </button>
            </div>
          </Field>
          <Field label="Add product">
            <TextInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
              placeholder="Search products by name, SKU, or barcode..."
            />
            {search.trim() && (
              <div className="mt-1.5 rounded-xl border border-border bg-card divide-y divide-border/70 max-h-48 overflow-y-auto">
                {scopedState.products
                  .filter(
                    (p) =>
                      isProductInChannel(p, channel) &&
                      `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(search.toLowerCase())
                  )
                  .slice(0, 6)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addProductLine(p.id)}
                      className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-muted/50"
                    >
                      <span className="text-[12.5px] font-semibold">
                        {p.emoji} {p.name}
                      </span>
                      <span className="tnum text-[12px] font-bold text-primary">
                        {money(channel === 'wholesale' && p.wholesalePrice > 0 ? p.wholesalePrice : p.price)}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </Field>
        </Card>

        <Card className="space-y-3">
          <h3 className="font-heading text-[14px] font-bold text-foreground">Line items</h3>
          <div className="space-y-2.5">
            {lines.map((l, idx) => {
              const prod = state.products.find((p) => p.id === l.productId);
              const unitList =
                channel === 'retail'
                  ? [{ short: prod?.unit || 'pc', factor: 1, mode: 'retail' as const, label: `${(prod?.unit || 'pc').toUpperCase()} (Retail 1×)` }]
                  : [
                      ...(prod?.wholesaleUnit
                        ? [{
                            short: prod.wholesaleUnit,
                            factor: Math.max(1, Number(prod.unitsPerPack) || 1),
                            mode: 'wholesale' as const,
                            label: `${prod.wholesaleUnit.toUpperCase()} (×${Math.max(1, Number(prod.unitsPerPack) || 1)})`,
                          }]
                        : []),
                      ...state.wholesalePackUnits
                        .filter((w) => w.status === 'active' && w.short !== prod?.wholesaleUnit && w.short !== prod?.unit)
                        .map((w) => ({
                          short: w.short,
                          factor: w.factor,
                          mode: 'wholesale' as const,
                          label: `${w.name} (${w.short.toUpperCase()} ×${w.factor})`,
                        })),
                      { short: prod?.unit || 'pc', factor: 1, mode: 'wholesale' as const, label: `${(prod?.unit || 'pc').toUpperCase()} (1×)` },
                    ];
              return (
                <div key={`${l.productId}-${idx}`} className="rounded-xl bg-muted/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-bold text-foreground truncate">{l.name}</span>
                    <button
                      type="button"
                      onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                      className="text-destructive shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={`${l.unitShort || prod?.unit || 'pc'}::${l.unitFactor || 1}`}
                      onChange={(e) => {
                        const [uShort, uFacStr] = e.target.value.split('::');
                        const hit = unitList.find((u) => u.short === uShort && String(u.factor) === uFacStr);
                        if (hit) switchLineUnit(idx, hit.short, hit.factor, hit.mode);
                      }}
                      className="h-8 rounded-lg border border-input bg-card px-2 text-[11.5px] font-semibold"
                    >
                      {unitList.map((u) => (
                        <option key={`${u.short}-${u.factor}`} value={`${u.short}::${u.factor}`}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                    <div className="text-right text-[11.5px] text-muted-foreground tnum self-center">
                      {money(l.price)} / {l.unitShort || prod?.unit || 'pc'}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setLines(
                            lines.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    qty: Math.max(1, x.qty - 1),
                                    baseQty: +(Math.max(1, x.qty - 1) * (x.unitFactor || 1)).toFixed(4),
                                    total: +(Math.max(1, x.qty - 1) * x.price - x.discount).toFixed(2),
                                  }
                                : x
                            )
                          )
                        }
                        className="w-7 h-7 rounded-lg border border-border bg-card flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="tnum text-[13px] font-bold w-6 text-center">{l.qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines(
                            lines.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    qty: x.qty + 1,
                                    baseQty: +((x.qty + 1) * (x.unitFactor || 1)).toFixed(4),
                                    total: +((x.qty + 1) * x.price - x.discount).toFixed(2),
                                  }
                                : x
                            )
                          )
                        }
                        className="w-7 h-7 rounded-lg border border-border bg-card flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="tnum text-[13px] font-extrabold text-foreground">{money(l.total)}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Order discount ($)">
              <TextInput type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </Field>
            <Field label="Payment method">
              <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                <option value="cash">Cash</option>
                <option value="zaad">Zaad</option>
                <option value="edahab">eDahab</option>
                <option value="bank">Bank</option>
                <option value="card">Card</option>
                <option value="credit">Credit</option>
              </Select>
            </Field>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-border/70">
            <span className="text-[13px] font-bold text-foreground">Total</span>
            <span className="font-heading text-[16px] font-extrabold text-primary tnum">{money(total)}</span>
          </div>
          <Field label="Notes">
            <TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes..." />
          </Field>
        </Card>
      </div>

      <Sheet
        open={quickCustOpen}
        onOpenChange={setQuickCustOpen}
        title="Register Customer"
        description="Save a customer for Credit or Wholesale sales."
        footer={
          <button
            type="button"
            onClick={() => {
              if (!custName.trim() || !custPhone.trim()) {
                toast.error('Name and phone are required');
                return;
              }
              const created = upsertCustomer({
                name: custName.trim(),
                phone: custPhone.trim(),
                email: '',
                address: '',
                groupId: state.customerGroups[0]?.id || '',
                openingBalance: 0,
                creditLimit: Number(custCredit) || 0,
                notes: 'Registered from Mobile New Sale',
                loyaltyPoints: 0,
              });
              setCustomerId(created.id);
              setCustName('');
              setCustPhone('');
              setCustCredit('0');
              setQuickCustOpen(false);
              toast.success(`${created.name} selected`);
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Save &amp; Select Customer
          </button>
        }
      >
        <Field label="Customer Name" required>
          <TextInput value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="e.g. Hassan Jama" />
        </Field>
        <Field label="Phone" required>
          <TextInput value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="+252 63..." />
        </Field>
        <Field label="Credit Limit ($)">
          <TextInput type="number" value={custCredit} onChange={(e) => setCustCredit(e.target.value)} />
        </Field>
      </Sheet>

      <StickyFooter>
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold shadow-float press"
        >
          {editing ? 'Save Changes' : `Save & Record Sale · ${money(total)}`}
        </button>
      </StickyFooter>
    </AppShell>
  );
}

export function InvoicesScreen() {
  return <SalesListScreen />;
}

export function ReturnsScreen() {
  const { state, money, createSaleReturn } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState(scopedState.sales[0]?.number || '');
  const [productId, setProductId] = useState(scopedState.products[0]?.id || '');
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('Damaged packaging');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Sales Returns"
          subtitle={`${scopedState.saleReturns.length} returns recorded`}
          backTo={-1}
          right={
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="px-3 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold press"
            >
              + Return
            </button>
          }
        />

        {scopedState.saleReturns.length === 0 ? (
          <EmptyState
            icon={<RotateCcw className="w-5 h-5" />}
            title="No sales returns"
            description="Process customer item returns and stock restocks here."
          />
        ) : (
          <div className="space-y-2.5">
            {scopedState.saleReturns.map((r) => (
              <Card key={r.id} className="p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[13px] font-bold text-foreground">
                    {r.productName} ({r.qty})
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">
                    {r.invoiceNumber} · {r.reason}
                  </div>
                </div>
                <div className="text-right">
                  <div className="tnum text-[13px] font-extrabold text-destructive">-{money(r.amount)}</div>
                  <div className="text-[10.5px] text-muted-foreground capitalize">{r.refundMethod}</div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Create Sale Return"
        footer={
          <button
            type="button"
            onClick={() => {
              const prod = scopedState.products.find((p) => p.id === productId) || state.products.find((p) => p.id === productId);
              const sale = scopedState.sales.find((s) => s.number === invoiceNumber) || scopedState.sales[0] || state.sales[0];
              if (!sale || !prod) {
                toast.error('Create a product and sale invoice first');
                return;
              }
              const q = Number(qty) || 1;
              createSaleReturn({
                saleId: sale.id,
                invoiceNumber: sale.number,
                branchId: sale.branchId || resolveTargetBranchId(state),
                productId: prod.id,
                productName: prod.name,
                qty: q,
                amount: prod.price * q,
                reason,
                refundMethod: 'cash',
              });
              setOpen(false);
              toast.success('Return processed & stock updated');
            }}
            className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13px] font-bold press"
          >
            Process Return
          </button>
        }
      >
        <Field label="Invoice number">
          <Select value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)}>
            {scopedState.sales.map((s) => (
              <option key={s.id} value={s.number}>
                {s.number} · {s.customerName}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Product">
          <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
            {scopedState.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Quantity">
          <TextInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
        <Field label="Reason">
          <TextInput value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </Sheet>
    </AppShell>
  );
}
