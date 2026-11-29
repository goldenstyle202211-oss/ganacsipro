import React, { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Boxes, Calendar, CheckCircle2, CreditCard, DollarSign, Download, Landmark,
  Package, ShoppingBag, ShoppingCart, SlidersHorizontal, TrendingUp, Users, Wallet, X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useBusiness, WidgetState } from '@/src/Business/lib/businessContext';
import { isProductInChannel, isSaleInChannel } from '@/src/store/AppStore';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { bizDate, exportInventoryReportPdf, exportSalesReportPdf, timeAgo } from '@/src/Business/lib/format';
import { getStockState } from '@/src/lib/format';
import { BizButton, ChartCard, KPICard, PageHeader } from '@/src/Business/components/ui/Primitives';

const WIDGET_LABELS: { key: keyof WidgetState; label: string }[] = [
  { key: 'kpis', label: '8 Key Metrics' },
  { key: 'salesTrend', label: 'Sales Trend (14d)' },
  { key: 'paymentMix', label: 'Payment Mix' },
  { key: 'revenueVsExpenses', label: 'Revenue vs Expenses' },
  { key: 'profitTrend', label: 'Net Profit Trend' },
  { key: 'categories', label: 'Sales by Category' },
  { key: 'topProducts', label: 'Top Selling Products' },
  { key: 'alerts', label: 'Needs Attention Alerts' },
  { key: 'activity', label: 'Live Activity Feed' },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const { app, fm, activeOrg, activeUser, widgets, toggleWidget } = useBusiness();
  const { scopedState: s, branchLabel, isAllBranches } = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [dateRange, setDateRange] = useState<'all' | 'today' | 'yesterday' | 'tomorrow' | 'week' | 'custom'>('all');
  const [calendarOpen, setCalendarOpen] = useState(false);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const yesterdayIso = useMemo(() => new Date(Date.now() - 86400000).toISOString().slice(0, 10), []);
  const tomorrowIso = useMemo(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10), []);
  const { weekStartIso, weekEndIso } = useMemo(() => {
    const base = new Date(`${todayIso}T00:00:00Z`);
    const day = base.getUTCDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const mon = new Date(base.getTime() + diffToMonday * 86400000);
    const sun = new Date(mon.getTime() + 6 * 86400000);
    return {
      weekStartIso: mon.toISOString().slice(0, 10),
      weekEndIso: sun.toISOString().slice(0, 10),
    };
  }, [todayIso]);

  const [customFrom, setCustomFrom] = useState(todayIso);
  const [customTo, setCustomTo] = useState(todayIso);

  const normalizedCustom = useMemo(() => {
    const a = customFrom || todayIso;
    const b = customTo || todayIso;
    return a <= b ? { from: a, to: b } : { from: b, to: a };
  }, [customFrom, customTo, todayIso]);

  const matchesDateRange = useCallback(
    (rawDate?: string): boolean => {
      if (dateRange === 'all') return true;
      if (!rawDate) return false;
      const d = rawDate.slice(0, 10);
      if (dateRange === 'today') return d === todayIso;
      if (dateRange === 'yesterday') return d === yesterdayIso;
      if (dateRange === 'tomorrow') return d === tomorrowIso;
      if (dateRange === 'week') return d >= weekStartIso && d <= weekEndIso;
      return d >= normalizedCustom.from && d <= normalizedCustom.to;
    },
    [dateRange, todayIso, yesterdayIso, tomorrowIso, weekStartIso, weekEndIso, normalizedCustom]
  );

  const channel = app.workspaceChannel;
  const channelProducts = useMemo(
    () => s.products.filter((p) => isProductInChannel(p, channel)),
    [s.products, channel]
  );
  const activeSales = useMemo(
    () => s.sales.filter((x) => x.status !== 'cancelled' && isSaleInChannel(x, channel) && matchesDateRange(x.date)),
    [s.sales, channel, matchesDateRange]
  );
  const filteredExpenses = useMemo(
    () => s.expenses.filter((e) => matchesDateRange(e.date)),
    [s.expenses, matchesDateRange]
  );
  const filteredActivity = useMemo(
    () => s.activity.filter((act) => matchesDateRange(act.date)),
    [s.activity, matchesDateRange]
  );

  const totalSales = useMemo(() => activeSales.reduce((a, b) => a + b.total, 0), [activeSales]);
  const totalExpenses = useMemo(() => filteredExpenses.reduce((a, b) => a + b.amount, 0), [filteredExpenses]);
  const receivables = useMemo(
    () => s.debts.filter((d) => d.type === 'receivable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0),
    [s.debts]
  );
  const payables = useMemo(
    () => s.debts.filter((d) => d.type === 'payable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0),
    [s.debts]
  );
  const cashTotal = useMemo(() => s.accounts.reduce((a, b) => a + b.openingBalance, 0), [s.accounts]);
  const lowStockCount = useMemo(() => channelProducts.filter((p) => getStockState(p) !== 'in').length, [channelProducts]);
  const invCostVal = useMemo(() => channelProducts.reduce((a, p) => a + p.stock * p.purchasePrice, 0), [channelProducts]);

  const salesTrendData = useMemo(() => {
    let startIso: string;
    let endIso: string;
    if (dateRange === 'today') {
      startIso = todayIso;
      endIso = todayIso;
    } else if (dateRange === 'yesterday') {
      startIso = yesterdayIso;
      endIso = yesterdayIso;
    } else if (dateRange === 'tomorrow') {
      startIso = tomorrowIso;
      endIso = tomorrowIso;
    } else if (dateRange === 'week') {
      startIso = weekStartIso;
      endIso = weekEndIso;
    } else if (dateRange === 'custom') {
      startIso = normalizedCustom.from;
      endIso = normalizedCustom.to;
    } else {
      const today = new Date(`${todayIso}T00:00:00Z`);
      const start = new Date(today.getTime() - 13 * 86400000);
      startIso = start.toISOString().slice(0, 10);
      endIso = todayIso;
    }

    const startDate = new Date(`${startIso}T00:00:00Z`);
    const endDate = new Date(`${endIso}T00:00:00Z`);
    const spanDays = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);
    const totalDays = Math.min(31, spanDays);
    const effectiveStart = spanDays > 31 ? new Date(endDate.getTime() - 30 * 86400000) : startDate;

    return Array.from({ length: totalDays }, (_, i) => {
      const d = new Date(effectiveStart.getTime() + i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const daySales = activeSales.filter((x) => x.date.slice(0, 10) === iso).reduce((a, b) => a + b.total, 0);
      return {
        day: `${d.getUTCDate()} ${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })}`,
        Sales: +daySales.toFixed(2),
      };
    });
  }, [activeSales, dateRange, todayIso, yesterdayIso, tomorrowIso, weekStartIso, weekEndIso, normalizedCustom]);

  const activeBrandTheme = resolveBrandTheme(s.business.brandTheme);
  const brandPrimary = app.state.prefs.authenticated ? activeBrandTheme.primaryColor : '#FF5A00';
  const brandSecondary = app.state.prefs.authenticated ? activeBrandTheme.secondaryColor : '#0891B2';

  const paymentMixData = useMemo(() => {
    const map = new Map<string, number>();
    activeSales.forEach((sale) =>
      sale.payments.forEach((p) => {
        const key = p.method.toUpperCase();
        map.set(key, (map.get(key) || 0) + p.amount);
      })
    );
    const colors: Record<string, string> = {
      CASH: brandPrimary,
      ZAAD: '#10B981',
      EDAHAB: brandSecondary,
      BANK: '#F59E0B',
      CARD: '#7C3AED',
    };
    return [...map.entries()].map(([name, value]) => ({
      name,
      value: +value.toFixed(2),
      color: colors[name] || '#64748B',
    }));
  }, [activeSales, brandPrimary, brandSecondary]);

  const revVsExpData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rev = activeSales.filter((x) => x.date.startsWith(ym)).reduce((a, b) => a + b.total, 0);
      const exp = filteredExpenses.filter((x) => x.date.startsWith(ym)).reduce((a, b) => a + b.amount, 0);
      return {
        month: d.toLocaleString('en-US', { month: 'short' }),
        Revenue: +rev.toFixed(2),
        Expenses: +exp.toFixed(2),
        Profit: +(rev - exp).toFixed(2),
      };
    });
  }, [activeSales, filteredExpenses]);

  const categorySalesData = useMemo(() => {
    return s.categories.slice(0, 6).map((c) => {
      const catProds = new Set(channelProducts.filter((p) => p.categoryId === c.id).map((p) => p.id));
      const rev = activeSales
        .flatMap((x) => x.items)
        .filter((it) => catProds.has(it.productId))
        .reduce((a, b) => a + b.total, 0);
      return { name: c.name.split(' ')[0], Revenue: +rev.toFixed(2) };
    });
  }, [s.categories, channelProducts, activeSales]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; qty: number }>();
    activeSales.forEach((sale) =>
      sale.items.forEach((it) => {
        const cur = map.get(it.productId) || { name: it.name, revenue: 0, qty: 0 };
        cur.revenue += it.total;
        cur.qty += it.qty;
        map.set(it.productId, cur);
      })
    );
    const list = [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);
    const maxRev = Math.max(1, list[0]?.revenue || 1);
    return list.map((x) => ({ ...x, pct: Math.round((x.revenue / maxRev) * 100) }));
  }, [activeSales]);

  const dateFilterLabel =
    dateRange === 'all'
      ? 'All Dates'
      : dateRange === 'today'
      ? `Today (${todayIso})`
      : dateRange === 'yesterday'
      ? `Yesterday (${yesterdayIso})`
      : dateRange === 'tomorrow'
      ? `Tomorrow (${tomorrowIso})`
      : dateRange === 'week'
      ? `This Week (${weekStartIso} → ${weekEndIso})`
      : `${normalizedCustom.from} → ${normalizedCustom.to}`;

  const kpis = [
    { title: 'Total Sales', value: fm(totalSales), subtitle: `${activeSales.length} invoices`, icon: <ShoppingCart className="h-4 w-4" />, tone: 'primary' as const },
    { title: 'Net Profit', value: fm(totalSales - totalExpenses), subtitle: 'after expenses', icon: <TrendingUp className="h-4 w-4" />, tone: 'success' as const },
    { title: 'Cash & Wallets', value: fm(cashTotal), subtitle: `${s.accounts.length} accounts`, icon: <Landmark className="h-4 w-4" />, tone: 'info' as const },
    { title: 'Inventory Cost', value: fm(invCostVal), subtitle: `${channelProducts.length} active SKUs`, icon: <Boxes className="h-4 w-4" />, tone: 'primary' as const },
    { title: 'Receivables', value: fm(receivables), subtitle: 'customer balances', icon: <Wallet className="h-4 w-4" />, tone: 'warning' as const },
    { title: 'Payables', value: fm(payables), subtitle: 'supplier dues', icon: <ShoppingBag className="h-4 w-4" />, tone: 'danger' as const },
    { title: 'Operating Expenses', value: fm(totalExpenses), subtitle: `${filteredExpenses.length} vouchers`, icon: <CreditCard className="h-4 w-4" />, tone: 'warning' as const },
    { title: 'Low & Out of Stock', value: lowStockCount, subtitle: 'items need restock', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={channel === 'wholesale' ? 'WHOLESALE OVERVIEW' : 'RETAIL OVERVIEW'}
        title={`Good morning, ${activeUser.name.split(' ')[0]}`}
        subtitle={`${activeOrg.name}${isAllBranches ? '' : ` · ${branchLabel}`} · ${channel === 'wholesale' ? 'Wholesale (Jumlo)' : 'Retail (Tafaariiq)'} · ${dateFilterLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 relative">
            {/* Date Filter Pills + Custom Calendar */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-xs">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'today', label: 'Today' },
                  { id: 'yesterday', label: 'Yesterday' },
                  { id: 'tomorrow', label: 'Tomorrow' },
                  { id: 'week', label: 'This Week' },
                ] as const
              ).map((opt) => {
                const active = dateRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setDateRange(opt.id);
                      setCalendarOpen(false);
                    }}
                    className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setDateRange('custom');
                  setCalendarOpen((v) => !v);
                }}
                className={`h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  dateRange === 'custom'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {dateRange === 'custom'
                    ? `${normalizedCustom.from} → ${normalizedCustom.to}`
                    : 'Custom'}
                </span>
              </button>
            </div>

            {calendarOpen && (
              <div className="absolute right-0 top-11 w-72 rounded-xl border border-border bg-popover p-3.5 shadow-xl z-40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Custom Calendar
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="h-6 w-6 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-muted-foreground block">From Date</span>
                    <input
                      type="date"
                      value={customFrom}
                      onChange={(e) => {
                        setCustomFrom(e.target.value);
                        setDateRange('custom');
                      }}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-muted-foreground block">To Date</span>
                    <input
                      type="date"
                      value={customTo}
                      onChange={(e) => {
                        setCustomTo(e.target.value);
                        setDateRange('custom');
                      }}
                      className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                    />
                  </label>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDateRange('all');
                      setCalendarOpen(false);
                    }}
                    className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Reset
                  </button>
                  <BizButton
                    size="sm"
                    onClick={() => {
                      setDateRange('custom');
                      setCalendarOpen(false);
                    }}
                  >
                    Apply Range
                  </BizButton>
                </div>
              </div>
            )}

            <BizButton
              variant="outline"
              onClick={async () => {
                await exportSalesReportPdf({
                  businessName: activeOrg.name,
                  businessCity: activeOrg.city,
                  businessPhone: s.business.phone,
                  generatedBy: activeUser.name,
                  sales: activeSales,
                  formatMoney: fm,
                  formatDate: bizDate,
                  filename: `${channel}-sales-financial-report.pdf`,
                });
                toast.success('Sales PDF downloaded');
              }}
            >
              <Download className="h-4 w-4" />
              Sales PDF
            </BizButton>
            <BizButton
              variant="outline"
              onClick={async () => {
                await exportInventoryReportPdf({
                  businessName: activeOrg.name,
                  businessCity: activeOrg.city,
                  businessPhone: s.business.phone,
                  generatedBy: activeUser.name,
                  products: channelProducts,
                  categories: s.categories,
                  warehouses: s.warehouses,
                  formatMoney: fm,
                  filename: `${channel}-inventory-valuation-report.pdf`,
                });
                toast.success('Inventory PDF downloaded');
              }}
            >
              <Download className="h-4 w-4" />
              Inventory PDF
            </BizButton>
            <BizButton variant="outline" onClick={() => navigate('/business/pos/terminal')}>
              <ShoppingCart className="h-4 w-4" />
              Open POS
            </BizButton>
            <BizButton
              variant="outline"
              onClick={() => {
                setCalendarOpen(false);
                setCustomizeOpen((v) => !v);
              }}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Customize
            </BizButton>
            {customizeOpen && (
              <div className="absolute right-0 top-11 w-60 rounded-xl border border-border bg-popover p-2 shadow-xl z-40 space-y-1">
                <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Dashboard Widgets
                </div>
                {WIDGET_LABELS.map((w) => (
                  <label
                    key={w.key}
                    className="flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-medium hover:bg-muted cursor-pointer"
                  >
                    <span>{w.label}</span>
                    <input
                      type="checkbox"
                      checked={widgets[w.key]}
                      onChange={() => toggleWidget(w.key)}
                      className="rounded border-input text-primary"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        }
      />

      {/* 8 KPI Grid */}
      {widgets.kpis && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((k) => (
            <KPICard key={k.title} {...k} />
          ))}
        </div>
      )}

      {/* Row 1 Charts: Sales Trend (8 cols) + Payment Mix (4 cols) */}
      {(widgets.salesTrend || widgets.paymentMix) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {widgets.salesTrend && (
            <div className={widgets.paymentMix ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <ChartCard title="Sales Trend" subtitle={`Daily invoice & POS revenue · ${dateFilterLabel}`}>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={salesTrendData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                      <Area type="monotone" dataKey="Sales" stroke={brandPrimary} strokeWidth={2.5} fill={brandPrimary} fillOpacity={0.14} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>
          )}

          {widgets.paymentMix && (
            <div className={widgets.salesTrend ? 'lg:col-span-4' : 'lg:col-span-12'}>
              <ChartCard title="Payment Mix" subtitle="Collections by method">
                {paymentMixData.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-xs text-muted-foreground">
                    No collections recorded yet.
                  </div>
                ) : (
                  <>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={paymentMixData} dataKey="value" nameKey="name" innerRadius={44} outerRadius={70} paddingAngle={3}>
                            {paymentMixData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-border">
                      {paymentMixData.map((m) => (
                        <div key={m.name} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2 font-medium text-foreground">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                            {m.name}
                          </span>
                          <span className="font-semibold tabular">{fm(m.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </ChartCard>
            </div>
          )}
        </div>
      )}

      {/* Row 2 Charts: Revenue vs Expenses + Profit Trend */}
      {(widgets.revenueVsExpenses || widgets.profitTrend) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {widgets.revenueVsExpenses && (
            <ChartCard title="Revenue vs Expenses" subtitle="6-month financial comparison">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revVsExpData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                    <Bar dataKey="Revenue" fill={brandPrimary} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expenses" fill={brandSecondary} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}

          {widgets.profitTrend && (
            <ChartCard title="Net Profit Trend" subtitle="Monthly operating margin">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revVsExpData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                    <Line type="monotone" dataKey="Profit" stroke="#10B981" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}
        </div>
      )}

      {/* Row 3: Sales by Category + Top Products */}
      {(widgets.categories || widgets.topProducts) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {widgets.categories && (
            <ChartCard title="Sales by Category" subtitle="Top performing store departments">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categorySalesData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={85} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                    <Bar dataKey="Revenue" fill="#06B6D4" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}

          {widgets.topProducts && (
            <ChartCard title="Top Selling Products" subtitle="Ranked by invoice revenue">
              {topProducts.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-muted-foreground">
                  Complete sales invoices to see top selling products.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {topProducts.map((p, i) => (
                    <div key={p.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground">
                          {i + 1}. {p.name}
                        </span>
                        <span className="tabular font-semibold text-foreground">
                          {fm(p.revenue)} <span className="text-muted-foreground font-normal">({p.qty} sold)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${p.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>
          )}
        </div>
      )}

      {/* Row 4: Needs Attention + Live Activity Feed */}
      {(widgets.alerts || widgets.activity) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {widgets.alerts && (
            <ChartCard title="Needs Attention" subtitle="Actionable stock, debt and batch alerts">
              <div className="divide-y divide-border">
                <Link to="/business/inventory/low-stock" className="py-3 flex items-center justify-between hover:bg-muted/40 px-2 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                      <Package className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">{lowStockCount} Low or Out-of-Stock Products</div>
                      <div className="text-xs text-muted-foreground">Create purchase orders before stock runs out</div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary">Review →</span>
                </Link>

                <Link to="/business/debts/overdue" className="py-3 flex items-center justify-between hover:bg-muted/40 px-2 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                      <DollarSign className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">{fm(receivables)} Open Receivables</div>
                      <div className="text-xs text-muted-foreground">Follow up on due customer accounts</div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary">Collect →</span>
                </Link>

                <Link to="/business/inventory/expiry" className="py-3 flex items-center justify-between hover:bg-muted/40 px-2 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-accent text-accent-foreground flex items-center justify-center">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">{s.batches.length} Active Perishable Batches</div>
                      <div className="text-xs text-muted-foreground">
                        {s.batches.length > 0 ? `Next expiry check ${bizDate(s.batches[0].expiry)}` : 'No perishable batches registered'}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary">Inspect →</span>
                </Link>
              </div>
            </ChartCard>
          )}

          {widgets.activity && (
            <ChartCard title="Live Activity Feed" subtitle={`Synced POS, invoice & stock events · ${dateFilterLabel}`}>
              {filteredActivity.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No activity recorded for {dateFilterLabel}.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {filteredActivity.slice(0, 5).map((act) => (
                    <div key={act.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <Users className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-foreground">
                            {act.actor} · <span className="text-primary">{act.target}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">{act.action} — {act.subtitle}</div>
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">{timeAgo(act.date)}</span>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>
          )}
        </div>
      )}
    </div>
  );
}
