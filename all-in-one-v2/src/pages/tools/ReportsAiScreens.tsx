import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle, BarChart3, Boxes, Building2, Calendar, ChevronRight, Download, FileText,
  Lightbulb, Receipt, Send, Share2, ShoppingBag, Sparkles, TrendingDown, TrendingUp,
  UserCheck, Users, Wallet,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { Card, Chips, EmptyState, IconBubble, PageHeader, Pill, SectionHeader, Tag, TextInput } from '@/src/components/ui-kit';
import { isProductInChannel, isSaleInChannel, useAppStore } from '@/src/store/AppStore';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import {
  exportCsv, exportInventoryReportPdf, exportSalesReportPdf, exportTablePdf,
  formatDate, getStockState,
} from '@/src/lib/format';

type DatePreset = 'all' | 'today' | 'yesterday' | 'week' | 'month';

function inDatePreset(iso: string, preset: DatePreset): boolean {
  if (preset === 'all') return true;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return true;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === 'today') return d >= startOfToday;
  if (preset === 'yesterday') {
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    return d >= startOfYesterday && d < startOfToday;
  }
  if (preset === 'week') {
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    return d >= startOfWeek;
  }
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  return d >= startOfMonth;
}

const REPORT_CARDS = [
  { type: 'sales', title: 'Sales Report', subtitle: 'Revenue, invoices, paid & balance due', icon: <TrendingUp className="w-4 h-4" /> },
  { type: 'profitability', title: 'Profitability Report', subtitle: 'Real SKU COGS, gross margin & net profit', icon: <BarChart3 className="w-4 h-4" /> },
  { type: 'inventory', title: 'Inventory Valuation', subtitle: 'Stock levels, cost & retail value', icon: <Boxes className="w-4 h-4" /> },
  { type: 'purchases', title: 'Purchases Report', subtitle: 'Supplier orders & unpaid bills', icon: <ShoppingBag className="w-4 h-4" /> },
  { type: 'debts', title: 'Debt & Ageing', subtitle: 'Receivables, payables & overdue days', icon: <Wallet className="w-4 h-4" /> },
  { type: 'customers', title: 'Customer Report', subtitle: 'Top buyers, loyalty & open credit', icon: <Users className="w-4 h-4" /> },
  { type: 'expenses', title: 'Expenses Report', subtitle: 'Operating spend vs monthly budgets', icon: <TrendingDown className="w-4 h-4" /> },
  { type: 'finance', title: 'Cash & Finance', subtitle: 'Account balances, inflow & outflow', icon: <FileText className="w-4 h-4" /> },
  { type: 'branches', title: 'Branch Comparison', subtitle: 'Store sales, expenses & net performance', icon: <Building2 className="w-4 h-4" /> },
  { type: 'employees', title: 'Team & Payroll', subtitle: 'Staff salaries, allowances & deductions', icon: <UserCheck className="w-4 h-4" /> },
  { type: 'tax', title: 'Tax Summary', subtitle: 'Collected VAT & taxable sales', icon: <Receipt className="w-4 h-4" /> },
];

export function ReportsHub() {
  const navigate = useNavigate();
  const { state, money, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);

  const channelSales = useMemo(
    () => scopedState.sales.filter((s) => isSaleInChannel(s, workspaceChannel)),
    [scopedState.sales, workspaceChannel]
  );
  const channelProducts = useMemo(
    () => scopedState.products.filter((p) => isProductInChannel(p, workspaceChannel)),
    [scopedState.products, workspaceChannel]
  );

  const handleQuickPdf = async (e: React.MouseEvent, reportType: string) => {
    e.stopPropagation();
    if (reportType === 'sales') {
      await exportSalesReportPdf({
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        generatedBy: state.session.name,
        sales: channelSales,
        formatMoney: money,
        formatDate,
        filename: 'ganacsipro-sales-report.pdf',
      });
      toast.success('Sales PDF downloaded');
    } else if (reportType === 'inventory') {
      await exportInventoryReportPdf({
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        generatedBy: state.session.name,
        products: channelProducts,
        categories: state.categories,
        warehouses: scopedState.warehouses,
        formatMoney: money,
        filename: 'ganacsipro-inventory-report.pdf',
      });
      toast.success('Inventory PDF downloaded');
    }
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Business Reports"
          subtitle={`Dynamic ${workspaceChannel} analytics · PDF & CSV`}
          backTo="/mobile/app/more"
          right={
            <span
              className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${
                workspaceChannel === 'wholesale'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-accent text-accent-foreground'
              }`}
            >
              {workspaceChannel === 'wholesale' ? 'Wholesale' : 'Retail'}
            </span>
          }
        />
        <div className="space-y-2.5">
          {REPORT_CARDS.map((r) => (
            <Card key={r.type} onClick={() => navigate(`/mobile/app/reports/${r.type}`)} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBubble icon={r.icon} tone="primary" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-foreground truncate">{r.title}</div>
                  <div className="text-[11.5px] text-muted-foreground truncate">{r.subtitle}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {(r.type === 'sales' || r.type === 'inventory') && (
                  <button
                    type="button"
                    onClick={(e) => handleQuickPdf(e, r.type)}
                    className="px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary text-[11px] font-bold flex items-center gap-1 press"
                    aria-label={`Download ${r.title} PDF`}
                  >
                    <Download className="w-3 h-3" />
                    PDF
                  </button>
                )}
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function ReportScreen() {
  const { type = 'sales' } = useParams();
  const { state, money, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const brandTheme = resolveBrandTheme(state.business.brandTheme);
  const [datePreset, setDatePreset] = useState<DatePreset>('all');

  const normalizedType = type === 'profit' ? 'profitability' : type;
  const meta = REPORT_CARDS.find((r) => r.type === normalizedType) || REPORT_CARDS[0];

  const channelSales = useMemo(
    () => scopedState.sales.filter((s) => isSaleInChannel(s, workspaceChannel) && inDatePreset(s.date, datePreset)),
    [scopedState.sales, workspaceChannel, datePreset]
  );
  const activeSales = useMemo(
    () => channelSales.filter((s) => s.status !== 'cancelled'),
    [channelSales]
  );
  const allChannelActiveSales = useMemo(
    () =>
      state.sales.filter(
        (s) => s.status !== 'cancelled' && isSaleInChannel(s, workspaceChannel) && inDatePreset(s.date, datePreset)
      ),
    [state.sales, workspaceChannel, datePreset]
  );
  const channelProducts = useMemo(
    () => scopedState.products.filter((p) => isProductInChannel(p, workspaceChannel)),
    [scopedState.products, workspaceChannel]
  );
  const filteredPurchases = useMemo(
    () => scopedState.purchases.filter((p) => inDatePreset(p.date, datePreset)),
    [scopedState.purchases, datePreset]
  );
  const filteredExpenses = useMemo(
    () => scopedState.expenses.filter((e) => inDatePreset(e.date, datePreset)),
    [scopedState.expenses, datePreset]
  );

  const totalSales = activeSales.reduce((s, x) => s + x.total, 0);
  const totalTax = activeSales.reduce((s, x) => s + x.tax, 0);
  const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
  const stockValue = channelProducts.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
  const totalPurchases = filteredPurchases.reduce((s, p) => s + p.total, 0);
  const totalPayroll = scopedState.employees.reduce((s, e) => s + e.salary + e.allowances, 0);

  const realCogs = useMemo(() => {
    const productById = new Map(state.products.map((p) => [p.id, p]));
    return activeSales.reduce((sum, sale) => {
      return (
        sum +
        sale.items.reduce((itemSum, item) => {
          const prod = productById.get(item.productId);
          const baseUnits = item.qty * Math.max(1, Number(item.unitFactor) || 1);
          const unitCost = prod?.purchasePrice ?? item.price * 0.65;
          return itemSum + baseUnits * unitCost;
        }, 0)
      );
    }, 0);
  }, [activeSales, state.products]);

  const grossProfit = totalSales - realCogs;
  const netProfit = grossProfit - totalExpenses;

  type ReportRow = { label: string; sublabel?: string; value: string; raw: number };
  let rows: ReportRow[] = [];

  if (normalizedType === 'inventory') {
    rows = [...channelProducts]
      .sort((a, b) => b.stock * b.purchasePrice - a.stock * a.purchasePrice)
      .map((p) => {
        const wh = state.warehouses.find((w) => w.id === p.warehouseId)?.name || 'Main';
        const retailVal = p.stock * (workspaceChannel === 'wholesale' ? p.wholesalePrice || p.price : p.price);
        return {
          label: `${p.emoji || '📦'} ${p.name}`,
          sublabel: `${p.stock} ${p.unit} · ${wh} · Retail ${money(retailVal)}`,
          value: money(p.stock * p.purchasePrice),
          raw: p.stock * p.purchasePrice,
        };
      });
  } else if (normalizedType === 'expenses') {
    rows = state.expenseCategories.map((c) => {
      const catExpenses = filteredExpenses.filter((e) => e.categoryId === c.id);
      const sum = catExpenses.reduce((s, e) => s + e.amount, 0);
      const pct = c.budget > 0 ? Math.round((sum / c.budget) * 100) : 0;
      return {
        label: `${c.icon} ${c.name}`,
        sublabel: `${catExpenses.length} bills · Budget ${money(c.budget)} (${pct}%)`,
        value: money(sum),
        raw: sum,
      };
    });
  } else if (normalizedType === 'customers') {
    rows = state.customers
      .map((c) => {
        const custSales = activeSales.filter((s) => s.customerId === c.id);
        const spent = custSales.reduce((sum, s) => sum + s.total, 0);
        const due = scopedState.debts
          .filter((d) => d.type === 'receivable' && d.partyId === c.id)
          .reduce((sum, d) => sum + Math.max(0, d.original - d.paid), 0);
        return {
          label: c.name,
          sublabel: `${custSales.length} invoices · Balance due ${money(due)}`,
          value: money(spent),
          raw: spent,
        };
      })
      .sort((a, b) => b.raw - a.raw);
  } else if (normalizedType === 'purchases') {
    rows = filteredPurchases.map((p) => {
      const due = Math.max(0, p.total - p.paid);
      return {
        label: `${p.number} · ${p.supplierName}`,
        sublabel: `${formatDate(p.date)} · ${p.status.toUpperCase()} · ${due > 0 ? `${money(due)} owed` : 'Paid'}`,
        value: money(p.total),
        raw: p.total,
      };
    });
  } else if (normalizedType === 'debts') {
    rows = scopedState.debts.map((d) => {
      const rem = Math.max(0, d.original - d.paid);
      const daysOver = Math.max(
        0,
        Math.floor((Date.now() - new Date(d.dueDate).getTime()) / (1000 * 60 * 60 * 24))
      );
      return {
        label: `${d.partyName} (${d.reference})`,
        sublabel: `${d.type === 'receivable' ? 'Receivable' : 'Payable'} · Paid ${money(d.paid)} / ${money(d.original)} · ${rem > 0 && daysOver > 0 ? `${daysOver}d overdue` : `Due ${d.dueDate}`}`,
        value: money(rem),
        raw: rem,
      };
    });
  } else if (normalizedType === 'branches') {
    rows = state.branches.map((b) => {
      const brSales = allChannelActiveSales.filter((s) => s.branchId === b.id);
      const brRev = brSales.reduce((sum, s) => sum + s.total, 0);
      const brDue = brSales.reduce((sum, s) => sum + Math.max(0, s.total - s.paid), 0);
      return {
        label: b.name,
        sublabel: `${b.location} · ${brSales.length} sales · ${money(brDue)} credit`,
        value: money(brRev),
        raw: brRev,
      };
    });
  } else if (normalizedType === 'employees') {
    rows = scopedState.employees.map((e) => {
      const net = e.salary + e.allowances;
      return {
        label: `${e.name} (${e.jobTitle})`,
        sublabel: `Base ${money(e.salary)} + Allowances ${money(e.allowances)}`,
        value: money(net),
        raw: net,
      };
    });
  } else if (normalizedType === 'finance') {
    rows = scopedState.accounts.map((a) => {
      const txSum = scopedState.transactions
        .filter((t) => t.accountId === a.id && inDatePreset(t.date, datePreset))
        .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
      return {
        label: a.name,
        sublabel: `${a.type.toUpperCase()} · Period flow ${txSum >= 0 ? `+${money(txSum)}` : money(txSum)}`,
        value: money(a.openingBalance),
        raw: a.openingBalance,
      };
    });
  } else if (normalizedType === 'tax') {
    const taxableBase = Math.max(0, totalSales - totalTax);
    rows = [
      { label: 'Gross Sales (incl. tax)', sublabel: `${activeSales.length} invoices`, value: money(totalSales), raw: totalSales },
      { label: 'Net Taxable Revenue', sublabel: 'Before tax', value: money(taxableBase), raw: taxableBase },
      { label: `${state.business.taxName} Rate`, sublabel: 'Configured store rate', value: `${state.business.taxRate}%`, raw: state.business.taxRate },
      { label: 'Collected Tax', sublabel: 'Total tax payable', value: money(totalTax), raw: totalTax },
    ];
  } else if (normalizedType === 'profitability') {
    const marginPct = totalSales > 0 ? ((grossProfit / totalSales) * 100).toFixed(1) : '0.0';
    rows = [
      { label: 'Total Revenue', sublabel: `${activeSales.length} ${workspaceChannel} invoices`, value: money(totalSales), raw: totalSales },
      { label: 'Cost of Goods Sold (COGS)', sublabel: 'Calculated from live SKU unit costs', value: money(realCogs), raw: realCogs },
      { label: 'Gross Profit', sublabel: `${marginPct}% gross margin`, value: money(grossProfit), raw: grossProfit },
      { label: 'Operating Expenses', sublabel: `${filteredExpenses.length} expense entries`, value: money(totalExpenses), raw: totalExpenses },
      { label: 'Net Operating Profit', sublabel: 'Gross profit minus operating spend', value: money(netProfit), raw: netProfit },
    ];
  } else {
    rows = channelSales.map((s) => {
      const due = Math.max(0, s.total - s.paid);
      const method = (s.payments?.[0]?.method || 'cash').toUpperCase();
      return {
        label: `${s.number} · ${s.customerName}`,
        sublabel: `${formatDate(s.date)} · ${s.items.length} items · ${method}${due > 0 ? ` · ${money(due)} due` : ''}`,
        value: money(s.total),
        raw: s.total,
      };
    });
  }

  const chartData = rows.slice(0, 6).map((r) => ({ name: r.label.slice(0, 10), val: Math.max(0, r.raw) }));

  const handleExportPdf = async (share = false) => {
    const filename = `ganacsipro-${normalizedType}-report.pdf`;
    let mode: 'shared' | 'downloaded' = 'downloaded';
    if (normalizedType === 'inventory') {
      mode = await exportInventoryReportPdf({
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        generatedBy: state.session.name,
        products: channelProducts,
        categories: state.categories,
        warehouses: scopedState.warehouses,
        formatMoney: money,
        filename,
        share,
      });
    } else if (normalizedType === 'sales') {
      mode = await exportSalesReportPdf({
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        generatedBy: state.session.name,
        sales: channelSales,
        dateRangeLabel: datePreset === 'all' ? 'All dates' : datePreset.toUpperCase(),
        formatMoney: money,
        formatDate,
        filename,
        share,
      });
    } else {
      mode = await exportTablePdf({
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        generatedBy: state.session.name,
        title: `${meta.title} (${workspaceChannel})`,
        subtitle: `${meta.subtitle} · ${datePreset.toUpperCase()}`,
        kpis: [
          { label: 'Total Sales', value: money(totalSales) },
          { label: 'Gross Profit', value: money(grossProfit) },
          { label: 'Expenses', value: money(totalExpenses) },
          { label: 'Stock Value', value: money(stockValue) },
        ],
        columns: ['Item / Breakdown', 'Details', 'Amount'],
        alignments: ['left', 'left', 'right'],
        rows: rows.map((r) => [r.label, r.sublabel || '—', r.value]),
        filename,
        share,
      });
    }
    toast.success(mode === 'shared' ? 'PDF shared' : 'PDF downloaded');
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-3.5">
        <PageHeader
          title={meta.title}
          subtitle={`${workspaceChannel.toUpperCase()} · ${meta.subtitle}`}
          backTo="/mobile/app/reports"
        />

        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <div className="flex-1 min-w-0">
            <Chips
              value={datePreset}
              onChange={(v) => setDatePreset(v as DatePreset)}
              items={[
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: '7 Days' },
                { id: 'month', label: 'This Month' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleExportPdf(false)}
            className="py-2.5 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center gap-1.5 press"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => handleExportPdf(true)}
            className="py-2.5 rounded-xl border border-primary/30 bg-primary/8 text-primary text-[12px] font-bold flex items-center justify-center gap-1.5 press"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          <button
            type="button"
            onClick={() => {
              exportCsv(
                `ganacsipro-${normalizedType}-report.csv`,
                rows.map((r) => ({ Item: r.label, Details: r.sublabel || '', Value: r.value, Numeric: r.raw })),
                {
                  businessName: state.business.name,
                  businessCity: state.business.city,
                  businessPhone: state.business.phone,
                  reportTitle: `${meta.title.toUpperCase()} (${workspaceChannel.toUpperCase()})`,
                  generatedBy: state.session.name,
                  periodLabel: datePreset === 'all' ? 'All dates' : datePreset.toUpperCase(),
                  summaryLines: [
                    { label: 'Total Sales', value: money(totalSales) },
                    { label: 'Gross Profit', value: money(grossProfit) },
                    { label: 'Expenses', value: money(totalExpenses) },
                    { label: 'Stock Value', value: money(stockValue) },
                  ],
                }
              );
              toast.success('CSV exported');
            }}
            className="py-2.5 rounded-xl border border-border bg-card text-[12px] font-bold flex items-center justify-center gap-1.5 press"
          >
            <FileText className="w-3.5 h-3.5" />
            CSV
          </button>
        </div>

        <div id="report-printable" className="space-y-4">
          <Card className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-muted-foreground">
              {state.business.name} · Live Snapshot ({datePreset === 'all' ? 'All Time' : datePreset})
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-xl bg-muted/60 p-2">
                <div className="text-[10px] text-muted-foreground">Sales</div>
                <div className="tnum text-[12.5px] font-extrabold">{money(totalSales)}</div>
              </div>
              <div className="rounded-xl bg-muted/60 p-2">
                <div className="text-[10px] text-muted-foreground">Net Profit</div>
                <div className={`tnum text-[12.5px] font-extrabold ${netProfit >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {money(netProfit)}
                </div>
              </div>
              <div className="rounded-xl bg-muted/60 p-2">
                <div className="text-[10px] text-muted-foreground">
                  {normalizedType === 'employees' ? 'Payroll' : normalizedType === 'inventory' ? 'Stock Val' : 'Purchases'}
                </div>
                <div className="tnum text-[12.5px] font-extrabold">
                  {money(normalizedType === 'employees' ? totalPayroll : normalizedType === 'inventory' ? stockValue : totalPurchases)}
                </div>
              </div>
            </div>
            {chartData.length > 0 && (
              <div className="h-[150px] w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="val" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {rows.length === 0 ? (
            <EmptyState icon={<FileText className="w-5 h-5" />} title="No report rows match" description="Try expanding the date filter or recording new transactions." />
          ) : (
            <Card className="divide-y divide-border/70 p-0 overflow-hidden">
              {rows.map((r, i) => (
                <div key={i} className="px-4 py-3 flex items-center justify-between gap-3 text-[12.5px]">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{r.label}</div>
                    {r.sublabel && <div className="text-[11px] text-muted-foreground truncate mt-0.5">{r.sublabel}</div>}
                  </div>
                  <span className="tnum font-bold text-foreground shrink-0">{r.value}</span>
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export function AiHubScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const lowCount = scopedState.products.filter((p) => getStockState(p) !== 'in').length;
  const openDebts = scopedState.debts.filter((d) => d.type === 'receivable' && d.original - d.paid > 0).length;

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="AI Business Assistant" subtitle="Smart insights from your live store data" backTo="/mobile/app/more" />

        <Card className="bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] border-0 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-current/12 px-3 py-1 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" /> Live Store Intelligence
          </div>
          <div className="font-heading text-[18px] font-extrabold leading-snug">
            Ask anything about your sales, stock, cash flow, or customer debts.
          </div>
          <button
            type="button"
            onClick={() => navigate('/mobile/app/ai/chat')}
            className="w-full py-3 rounded-xl bg-white text-[var(--brand-accent-fg)] text-[13px] font-extrabold press"
          >
            Start AI Chat
          </button>
        </Card>

        <div className="space-y-2.5">
          <Card onClick={() => navigate('/mobile/app/ai/insights')} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <IconBubble icon={<AlertTriangle className="w-4 h-4" />} tone="warning" />
              <div>
                <div className="text-[13.5px] font-bold">Smart Insights</div>
                <div className="text-[11.5px] text-muted-foreground">{lowCount} restock alerts · {openDebts} open receivables</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Card>
          <Card onClick={() => navigate('/mobile/app/ai/recommendations')} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <IconBubble icon={<Lightbulb className="w-4 h-4" />} tone="success" />
              <div>
                <div className="text-[13.5px] font-bold">Growth Recommendations</div>
                <div className="text-[11.5px] text-muted-foreground">Pricing, reorder & margin actions</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

export function AiChatScreen() {
  const { state, askAi } = useAppStore();
  const [prompt, setPrompt] = useState('');

  const suggestions = [
    'Which products need restock?',
    'How much do customers owe me?',
    'What are my top selling products?',
    'Summarize profit & expenses',
  ];

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    askAi(clean);
    setPrompt('');
  };

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title="AI Business Chat" subtitle="Powered by live workspace totals" backTo="/mobile/app/ai" />

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => send(s)}
              className="whitespace-nowrap shrink-0 rounded-full border border-primary/30 bg-primary/8 px-3 py-1.5 text-[11.5px] font-semibold text-primary press"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {state.aiMessages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[12.5px] whitespace-pre-line leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground rounded-br-sm'
                    : 'bg-card border border-border text-foreground rounded-bl-sm shadow-card'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
        </div>

        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 glass border-t border-border/80 px-4 py-3 safe-bottom">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(prompt);
            }}
            className="flex items-center gap-2"
          >
            <div className="flex-1">
              <TextInput value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask about stock, debts, or sales..." />
            </div>
            <button type="submit" className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 press">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}

export function AiInsightsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const lowItems = scopedState.products.filter((p) => getStockState(p) !== 'in');
  const openReceivables = scopedState.debts.filter((d) => d.type === 'receivable' && d.original - d.paid > 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="AI Insights" subtitle="Automated risk & opportunity flags" backTo="/mobile/app/ai" />
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-bold">Stockout Risk</span>
            <Tag tone="danger">{lowItems.length} items</Tag>
          </div>
          <p className="text-[12px] text-muted-foreground">
            {lowItems.length === 0
              ? scopedState.products.length === 0
                ? 'Add products to start monitoring reorder alerts automatically.'
                : 'All catalog items are currently stocked above reorder levels.'
              : `${lowItems.slice(0, 3).map((p) => p.name).join(', ')} ${lowItems.length === 1 ? 'is' : 'are'} below reorder threshold.`}
          </p>
          <button type="button" onClick={() => navigate('/mobile/app/purchases/new')} className="text-[12px] font-bold text-primary">Create Purchase Order →</button>
        </Card>

        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[13.5px] font-bold">Receivables Follow-up</span>
            <Tag tone="warning">{openReceivables.length} accounts</Tag>
          </div>
          <p className="text-[12px] text-muted-foreground">
            {openReceivables.length === 0
              ? 'No outstanding customer credit balances right now.'
              : `Total ${money(openReceivables.reduce((s, d) => s + (d.original - d.paid), 0))} waiting to be collected via ZAAD or cash.`}
          </p>
          <button type="button" onClick={() => navigate('/mobile/app/debts/receivables')} className="text-[12px] font-bold text-primary">Review Receivables →</button>
        </Card>
      </div>
    </AppShell>
  );
}

export function AiRecommendationsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();

  const lowItems = scopedState.products.filter((p) => getStockState(p) !== 'in');
  const openReceivables = scopedState.debts.filter((d) => d.type === 'receivable' && d.original - d.paid > 0);
  const topMarginProduct = [...scopedState.products]
    .filter((p) => p.price > p.purchasePrice)
    .sort((a, b) => (b.price - b.purchasePrice) / Math.max(1, b.price) - (a.price - a.purchasePrice) / Math.max(1, a.price))[0];

  const recs: { title: string; impact: string; action: string; to: string }[] = [];

  if (lowItems.length > 0) {
    recs.push({
      title: `Restock ${lowItems.slice(0, 2).map((p) => p.name).join(' & ')}`,
      impact: `${lowItems.length} item${lowItems.length > 1 ? 's' : ''} low`,
      action: 'Open Purchase Form',
      to: '/mobile/app/purchases/new',
    });
  }
  if (openReceivables.length > 0) {
    const totalDue = openReceivables.reduce((s, d) => s + (d.original - d.paid), 0);
    recs.push({
      title: `Follow up with ${openReceivables.slice(0, 2).map((d) => d.partyName).join(' & ')}`,
      impact: `Recover ${money(totalDue)}`,
      action: 'Record Payment',
      to: '/mobile/app/debts/receivables',
    });
  }
  if (topMarginProduct) {
    const pct = (((topMarginProduct.price - topMarginProduct.purchasePrice) / Math.max(1, topMarginProduct.price)) * 100).toFixed(0);
    recs.push({
      title: `Promote high-margin ${topMarginProduct.name}`,
      impact: `${pct}% gross margin`,
      action: 'Review Products',
      to: '/mobile/app/products',
    });
  }

  if (recs.length === 0) {
    recs.push(
      { title: 'Add your first products to the catalog', impact: 'Enable POS', action: 'Add Product', to: '/mobile/app/products/add' },
      { title: 'Open POS register to record a sale', impact: 'Live tracking', action: 'Open POS', to: '/mobile/app/pos' },
      { title: 'Configure payment methods & receipt footer', impact: 'Workspace setup', action: 'Open Settings', to: '/mobile/app/settings' },
    );
  }

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Recommendations" subtitle="Actionable next steps" backTo="/mobile/app/ai" />
        <div className="space-y-2.5">
          {recs.map((r, idx) => (
            <Card key={idx} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-bold">{r.title}</span>
                <Pill status="active" label={r.impact} />
              </div>
              <button type="button" onClick={() => navigate(r.to)} className="text-[12px] font-bold text-primary">
                {r.action} →
              </button>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
