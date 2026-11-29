import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Bell, Calendar,
  ChevronRight, HandCoins, LayoutGrid, Package, Plus, ReceiptText, ShoppingCart,
  SlidersHorizontal, TrendingDown, UserPlus, Wallet,
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, IconBubble, SectionHeader, Segmented, Sheet, StatCard, Toggle,
} from '@/src/components/ui-kit';
import { isProductInChannel, isSaleInChannel, useAppStore } from '@/src/store/AppStore';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { formatLongHeaderDate, getStockState, timeAgo } from '@/src/lib/format';

export function DashboardScreen() {
  const navigate = useNavigate();
  const { state, t, money, updatePrefs, workspaceChannel } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const brandTheme = useMemo(() => resolveBrandTheme(state.business.brandTheme), [state.business.brandTheme]);
  const [range, setRange] = useState<'today' | 'yesterday' | 'week' | 'month' | 'custom'>('month');
  const [chartMode, setChartMode] = useState<'sales' | 'compare'>('sales');
  const [customiseOpen, setCustomiseOpen] = useState(false);

  const firstName = state.session.name.split(' ')[0] || 'there';
  const w = state.prefs.dashboardWidgets;

  const now = useMemo(() => new Date(), []);
  const todayIso = now.toISOString().slice(0, 10);
  const yesterdayIso = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  const weekStartIso = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
  const monthPrefix = todayIso.slice(0, 7);

  const [customFrom, setCustomFrom] = useState(`${monthPrefix}-01`);
  const [customTo, setCustomTo] = useState(todayIso);

  const normalizedCustom = useMemo(() => {
    const a = customFrom || todayIso;
    const b = customTo || todayIso;
    return a <= b ? { from: a, to: b } : { from: b, to: a };
  }, [customFrom, customTo, todayIso]);

  const matchesRange = useCallback(
    (rawDate: string): boolean => {
      if (!rawDate) return false;
      const d = rawDate.slice(0, 10);
      if (range === 'today') return d === todayIso;
      if (range === 'yesterday') return d === yesterdayIso;
      if (range === 'week') return d >= weekStartIso && d <= todayIso;
      if (range === 'month') return d.startsWith(monthPrefix);
      return d >= normalizedCustom.from && d <= normalizedCustom.to;
    },
    [range, todayIso, yesterdayIso, weekStartIso, monthPrefix, normalizedCustom]
  );

  const channelProducts = useMemo(
    () => scopedState.products.filter((p) => isProductInChannel(p, workspaceChannel)),
    [scopedState.products, workspaceChannel]
  );

  const channelSales = useMemo(
    () => scopedState.sales.filter((s) => s.status !== 'cancelled' && isSaleInChannel(s, workspaceChannel)),
    [scopedState.sales, workspaceChannel]
  );

  const filteredSales = useMemo(
    () => channelSales.filter((s) => matchesRange(s.date)),
    [channelSales, matchesRange]
  );

  const filteredExpenses = useMemo(
    () => scopedState.expenses.filter((e) => matchesRange(e.date)),
    [scopedState.expenses, matchesRange]
  );

  const filteredActivity = useMemo(
    () => scopedState.activity.filter((act) => matchesRange(act.date)),
    [scopedState.activity, matchesRange]
  );

  const totalSales = filteredSales.reduce((s, x) => s + x.total, 0);
  const cashReceived = filteredSales.reduce((s, x) => s + x.paid, 0);
  const cogs = filteredSales.reduce(
    (s, sale) =>
      s +
      sale.items.reduce((ls, it) => {
        const p = channelProducts.find((pr) => pr.id === it.productId) || scopedState.products.find((pr) => pr.id === it.productId);
        return ls + (p ? p.purchasePrice * (it.baseQty ?? it.qty * (it.unitFactor || 1)) : it.total * 0.72);
      }, 0),
    0
  );
  const grossProfit = Math.max(0, totalSales - cogs);
  const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = grossProfit - totalExpenses;
  const receivables = scopedState.debts
    .filter((d) => d.type === 'receivable')
    .reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const payables = scopedState.debts
    .filter((d) => d.type === 'payable')
    .reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);

  const lowStockCount = channelProducts.filter((p) => getStockState(p) !== 'in').length;
  const overdueDebts = scopedState.debts.filter((d) => d.type === 'receivable' && d.original - d.paid > 0);
  const expiringBatches = scopedState.batches.filter((b) => {
    const diff = (new Date(b.expiry).getTime() - now.getTime()) / 86400000;
    return diff <= 7;
  });
  const unpaidBills = scopedState.debts.filter((d) => d.type === 'payable' && d.original - d.paid > 0);

  const areaData = useMemo(() => {
    let startDate: Date;
    let endDate: Date;

    if (range === 'today') {
      startDate = new Date(`${todayIso}T00:00:00`);
      endDate = new Date(`${todayIso}T00:00:00`);
    } else if (range === 'yesterday') {
      startDate = new Date(`${yesterdayIso}T00:00:00`);
      endDate = new Date(`${yesterdayIso}T00:00:00`);
    } else if (range === 'week') {
      startDate = new Date(`${weekStartIso}T00:00:00`);
      endDate = new Date(`${todayIso}T00:00:00`);
    } else if (range === 'month') {
      startDate = new Date(`${monthPrefix}-01T00:00:00`);
      endDate = new Date(`${todayIso}T00:00:00`);
    } else {
      startDate = new Date(`${normalizedCustom.from}T00:00:00`);
      endDate = new Date(`${normalizedCustom.to}T00:00:00`);
    }

    const totalDays = Math.max(
      1,
      Math.min(31, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1)
    );
    const effectiveStart =
      Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1 > 31
        ? new Date(endDate.getTime() - 30 * 86400000)
        : startDate;

    return Array.from({ length: totalDays }, (_, idx) => {
      const d = new Date(effectiveStart.getTime() + idx * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const dayLabel = `${d.getDate()}/${d.getMonth() + 1}`;
      const salesSum = channelSales
        .filter((s) => s.date.slice(0, 10) === iso)
        .reduce((sum, s) => sum + s.total, 0);
      const expSum = scopedState.expenses
        .filter((e) => e.date.slice(0, 10) === iso)
        .reduce((sum, e) => sum + e.amount, 0);
      return {
        day: dayLabel,
        sales: Math.round(salesSum * 100) / 100,
        expenses: Math.round(expSum * 100) / 100,
      };
    });
  }, [range, todayIso, yesterdayIso, weekStartIso, monthPrefix, normalizedCustom, channelSales, scopedState.expenses]);

  const rangeSubtitle =
    range === 'today'
      ? `Today · ${todayIso}`
      : range === 'yesterday'
      ? `Yesterday · ${yesterdayIso}`
      : range === 'week'
      ? 'Last 7 days'
      : range === 'month'
      ? 'This month'
      : `${normalizedCustom.from} → ${normalizedCustom.to}`;

  const paymentMix = useMemo(() => {
    let cash = 0;
    let zaad = 0;
    let bank = 0;
    filteredSales.forEach((s) =>
      s.payments.forEach((p) => {
        if (p.method === 'cash') cash += p.amount;
        else if (p.method === 'zaad' || p.method === 'edahab') zaad += p.amount;
        else bank += p.amount;
      })
    );
    return [
      { name: 'Cash', value: Math.round(cash * 100) / 100, color: brandTheme.primaryColor },
      { name: 'Zaad', value: Math.round(zaad * 100) / 100, color: brandTheme.secondaryColor },
      { name: 'Bank transfer', value: Math.round(bank * 100) / 100, color: '#16A36A' },
    ];
  }, [filteredSales, brandTheme.primaryColor, brandTheme.secondaryColor]);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        {/* Greeting */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] font-medium text-muted-foreground">{formatLongHeaderDate(now)}</span>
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
            <h1 className="font-heading text-[21px] font-extrabold tracking-tight text-foreground mt-0.5">
              {t('dash.goodEvening')}, {firstName}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setCustomiseOpen(true)}
            aria-label="Customise dashboard"
            className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center text-foreground shadow-sm press"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Date range chips */}
        <Chips
          value={range}
          onChange={(v) => setRange(v as typeof range)}
          items={[
            { id: 'today', label: t('range.today') },
            { id: 'yesterday', label: t('range.yesterday') },
            { id: 'week', label: t('range.week') },
            { id: 'month', label: t('range.month') },
            { id: 'custom', label: t('range.custom') },
          ]}
        />

        {range === 'custom' && (
          <Card className="p-3 grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground block">
                From
              </span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-[12px] font-semibold text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground block">
                To
              </span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full h-9 rounded-xl border border-input bg-background px-2.5 text-[12px] font-semibold text-foreground outline-none focus:border-primary"
              />
            </label>
          </Card>
        )}

        {/* Primary POS CTA Row */}
        <div className="grid grid-cols-1">
          <button
            type="button"
            onClick={() => navigate('/mobile/app/pos')}
            className="py-3 px-4 rounded-2xl bg-primary text-primary-foreground font-heading text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-float press"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{t('dash.openPos')}</span>
          </button>
        </div>

        {/* Hero Gradient Card */}
        {w.hero && (
          <div className="rounded-[22px] bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] p-4 text-[var(--brand-primary-fg)] relative overflow-hidden shadow-float anim-rise">
            <div className="absolute -top-8 -right-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold tracking-[0.14em] opacity-75 uppercase">
                {t('dash.totalSales')}
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                {filteredSales.length} invoices
              </span>
            </div>
            <div className="tnum font-heading text-[26px] font-extrabold tracking-tight mt-1">
              {money(totalSales)}
            </div>
            <div className="grid grid-cols-2 gap-2.5 mt-3.5">
              <div className="rounded-xl bg-white/10 ring-1 ring-white/15 px-3 py-2.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider opacity-75">
                  {t('dash.cashReceived')}
                </div>
                <div className="tnum font-heading text-[15px] font-extrabold mt-0.5">{money(cashReceived)}</div>
              </div>
              <div className="rounded-xl bg-white/10 ring-1 ring-white/15 px-3 py-2.5">
                <div className="text-[9.5px] font-bold uppercase tracking-wider opacity-75">
                  {t('dash.grossProfit')}
                </div>
                <div className="tnum font-heading text-[15px] font-extrabold mt-0.5">{money(grossProfit)}</div>
              </div>
            </div>
          </div>
        )}

        {/* 2x2 KPI Grid */}
        {w.kpis && (
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label={t('dash.totalExpenses')}
              value={money(totalExpenses)}
              icon={<TrendingDown className="w-4 h-4" />}
              tone="danger"
              onClick={() => navigate('/mobile/app/expenses')}
            />
            <StatCard
              label={t('dash.netProfit')}
              value={money(netProfit)}
              icon={<Wallet className="w-4 h-4" />}
              tone="success"
              onClick={() => navigate('/mobile/app/finance/profit-loss')}
            />
            <StatCard
              label={t('dash.receivables')}
              value={money(receivables)}
              subtext={t('dash.customersOwe')}
              icon={<HandCoins className="w-4 h-4" />}
              tone="info"
              onClick={() => navigate('/mobile/app/debts/receivables')}
            />
            <StatCard
              label={t('dash.payables')}
              value={money(payables)}
              subtext={t('dash.youOwe')}
              icon={<ArrowUpRight className="w-4 h-4" />}
              tone="warning"
              onClick={() => navigate('/mobile/app/debts/payables')}
            />
          </div>
        )}

        {/* Sales Analytics Chart */}
        {w.analytics && (
          <Card className="space-y-3">
            <SectionHeader title={t('dash.salesAnalytics')} subtitle={`${workspaceChannel === 'wholesale' ? 'Wholesale' : 'Retail'} · ${rangeSubtitle}`} />
            <Segmented
              value={chartMode}
              onChange={(v) => setChartMode(v as 'sales' | 'compare')}
              options={[
                { id: 'sales', label: 'Sales' },
                { id: 'compare', label: 'Revenue vs expenses' },
              ]}
            />
            <div className="h-44 w-full -ml-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={areaData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={brandTheme.primaryColor} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={brandTheme.primaryColor} stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="expFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E24C4C" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#E24C4C" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid hsl(var(--border))',
                      backgroundColor: 'hsl(var(--card))',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="sales" stroke={brandTheme.primaryColor} strokeWidth={2.5} fill="url(#salesFill)" />
                  {chartMode === 'compare' && (
                    <Area type="monotone" dataKey="expenses" stroke="#E24C4C" strokeWidth={2} fill="url(#expFill)" />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border/70">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">PERIOD REVENUE</div>
                <div className="tnum font-heading text-[15px] font-extrabold text-foreground mt-0.5">
                  {money(totalSales)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">AVG. ORDER</div>
                <div className="tnum font-heading text-[15px] font-extrabold text-foreground mt-0.5">
                  {money(filteredSales.length ? totalSales / filteredSales.length : 0)}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Quick Actions Grid */}
        {w.quickActions && (
          <Card>
            <div className="grid grid-cols-4 gap-y-4 gap-x-2 text-center">
              {[
                { label: t('qa.newSale'), icon: <ReceiptText className="w-4 h-4" />, tone: 'primary' as const, to: '/mobile/app/sales/new' },
                { label: t('qa.openPos'), icon: <ShoppingCart className="w-4 h-4" />, tone: 'info' as const, to: '/mobile/app/pos' },
                { label: t('qa.addProduct'), icon: <Package className="w-4 h-4" />, tone: 'success' as const, to: '/mobile/app/products/add' },
                { label: t('qa.addExpense'), icon: <ArrowDownRight className="w-4 h-4" />, tone: 'warning' as const, to: '/mobile/app/expenses/add' },
                { label: t('qa.receivePayment'), icon: <HandCoins className="w-4 h-4" />, tone: 'info' as const, to: '/mobile/app/debts/record-payment' },
                { label: t('qa.addCustomer'), icon: <UserPlus className="w-4 h-4" />, tone: 'primary' as const, to: '/mobile/app/customers/add' },
                { label: t('qa.viewReports'), icon: <BarChart3 className="w-4 h-4" />, tone: 'success' as const, to: '/mobile/app/reports' },
                { label: 'All Tools', icon: <LayoutGrid className="w-4 h-4" />, tone: 'neutral' as const, to: '/mobile/app/more' },
              ].map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => navigate(qa.to)}
                  className="flex flex-col items-center gap-1.5 press"
                >
                  <IconBubble icon={qa.icon} tone={qa.tone} size="md" />
                  <span className="text-[10.5px] font-semibold text-foreground leading-tight">{qa.label}</span>
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Payment Methods Donut */}
        {w.paymentMix && (
          <Card className="space-y-3">
            <SectionHeader title={t('dash.paymentMethods')} subtitle={t('dash.howPaid')} />
            {cashReceived <= 0 ? (
              <p className="py-4 text-center text-[12px] text-muted-foreground">No payments recorded in this period yet.</p>
            ) : (
              <div className="flex items-center gap-4">
                <div className="w-28 h-28 relative shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={paymentMix} dataKey="value" innerRadius={34} outerRadius={50} paddingAngle={3}>
                        {paymentMix.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} stroke="none" />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[8.5px] font-bold uppercase text-muted-foreground">TOTAL</span>
                    <span className="tnum text-[11px] font-extrabold text-foreground">{money(cashReceived)}</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  {paymentMix.map((pm) => (
                    <div key={pm.name} className="flex items-center justify-between text-[12px]">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: pm.color }} />
                        <span className="text-muted-foreground font-medium">{pm.name}</span>
                      </div>
                      <span className="tnum font-bold text-foreground">{money(pm.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Alerts & Reminders */}
        {w.alerts && (
          <Card className="space-y-2.5">
            <SectionHeader title={t('dash.alertsReminders')} subtitle={t('dash.needsAttention')} />
            <div className="divide-y divide-border/70">
              {[
                {
                  title: 'Low stock products',
                  sub: `${lowStockCount} items need restocking`,
                  icon: <Package className="w-4 h-4" />,
                  tone: 'warning' as const,
                  to: '/mobile/app/inventory/low-stock',
                },
                {
                  title: 'Overdue customer debts',
                  sub: `${overdueDebts.length} customers · ${money(receivables)}`,
                  icon: <Wallet className="w-4 h-4" />,
                  tone: 'danger' as const,
                  to: '/mobile/app/debts/receivables',
                },
                {
                  title: 'Expiring products',
                  sub: `${expiringBatches.length} batches expiring within 7 days`,
                  icon: <Calendar className="w-4 h-4" />,
                  tone: 'info' as const,
                  to: '/mobile/app/inventory/expiry',
                },
                {
                  title: 'Unpaid supplier bills',
                  sub: `${unpaidBills.length} bills · ${money(payables)}`,
                  icon: <AlertTriangle className="w-4 h-4" />,
                  tone: 'warning' as const,
                  to: '/mobile/app/debts/payables',
                },
              ].map((al) => (
                <button
                  key={al.title}
                  type="button"
                  onClick={() => navigate(al.to)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left press"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <IconBubble icon={al.icon} tone={al.tone} size="md" />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-foreground truncate">{al.title}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{al.sub}</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Recent Activity */}
        {w.activity && (
          <Card className="space-y-2">
            <SectionHeader
              title={t('dash.recentActivity')}
              actionLabel={t('dash.viewAll')}
              onAction={() => navigate('/mobile/app/notifications')}
            />
            <div className="divide-y divide-border/70">
              {filteredActivity.length === 0 ? (
                <p className="py-4 text-center text-[12px] text-muted-foreground">No activity recorded for {rangeSubtitle.toLowerCase()}.</p>
              ) : (
                filteredActivity.slice(0, 5).map((act) => (
                  <div key={act.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <IconBubble
                        icon={
                          act.type === 'sale' ? (
                            <ReceiptText className="w-4 h-4" />
                          ) : act.type === 'payment' ? (
                            <HandCoins className="w-4 h-4" />
                          ) : act.type === 'expense' ? (
                            <TrendingDown className="w-4 h-4" />
                          ) : (
                            <Package className="w-4 h-4" />
                          )
                        }
                        tone={
                          act.type === 'sale'
                            ? 'primary'
                            : act.type === 'payment'
                            ? 'success'
                            : act.type === 'expense'
                            ? 'warning'
                            : 'info'
                        }
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-bold text-foreground truncate">{act.action}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{act.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[10.5px] text-muted-foreground shrink-0">{timeAgo(act.date)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}

        {/* All Modules Banner */}
        <Card
          onClick={() => navigate('/mobile/app/more')}
          className="flex items-center justify-between gap-3 py-3.5"
        >
          <div className="flex items-center gap-3">
            <IconBubble icon={<LayoutGrid className="w-4 h-4" />} tone="neutral" size="md" />
            <div>
              <div className="text-[13px] font-bold text-foreground">{t('dash.allModules')}</div>
              <div className="text-[11px] text-muted-foreground">Finance, team, assets and more</div>
            </div>
          </div>
          <span className="text-[12px] font-bold text-primary inline-flex items-center gap-1">
            {t('dash.browse')}
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Card>
      </div>

      {/* Customise Dashboard Sheet */}
      <Sheet
        open={customiseOpen}
        onOpenChange={setCustomiseOpen}
        title="Customise Dashboard"
        description="Toggle which widgets appear on your home screen"
      >
        <div className="divide-y divide-border/70">
          {(
            [
              ['hero', 'Total Sales Hero Card'],
              ['kpis', 'KPI Summary Grid (2×2)'],
              ['analytics', 'Sales Analytics Chart'],
              ['quickActions', 'Quick Actions Grid'],
              ['paymentMix', 'Payment Methods Donut'],
              ['alerts', 'Alerts & Reminders'],
              ['activity', 'Recent Activity Feed'],
            ] as const
          ).map(([key, label]) => (
            <Toggle
              key={key}
              title={label}
              checked={w[key]}
              onCheckedChange={(val) =>
                updatePrefs({ dashboardWidgets: { ...w, [key]: val } })
              }
            />
          ))}
        </div>
      </Sheet>
    </AppShell>
  );
}
