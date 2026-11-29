import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Lock, MessageCircle, Printer, RefreshCw, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import type { CashRegisterShift, MethodTotals } from '@/src/lib/platformApi';
import { erpApi, getOwnerToken } from '@/src/lib/platformApi';
import { exportZReportPdf } from '@/src/lib/pdfReports';
import { formatWhatsAppZReportMessage, openWhatsAppMessage } from '@/src/lib/whatsappShare';
import { useAppStore } from '@/src/store/AppStore';
import { isAllBranchesSelected, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';

const LOCAL_Z_KEY = 'ganacsipro.zreports.v1';

function loadLocalShifts(): CashRegisterShift[] {
  try {
    const raw = localStorage.getItem(LOCAL_Z_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function ZReportPanel({ variant = 'business' }: { variant?: 'business' | 'mobile' }) {
  const { state, money, activeOwnerId } = useAppStore();
  const [shifts, setShifts] = useState<CashRegisterShift[]>(loadLocalShifts);
  const [openingFloat, setOpeningFloat] = useState('100');
  const [countedCash, setCountedCash] = useState('');
  const [countedZaad, setCountedZaad] = useState('');
  const [countedEdahab, setCountedEdahab] = useState('');
  const [countedBank, setCountedBank] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAllBranches = isAllBranchesSelected(state.prefs.activeBranchId);
  const targetBranchId = resolveTargetBranchId(state);
  const { scopedState, activeBranch } = scopeStateToBranch(state);
  const targetBranch = activeBranch || state.branches.find((b) => b.id === targetBranchId) || state.branches[0];
  const branchId = targetBranch?.id || targetBranchId;
  const branchName = targetBranch?.name || 'Main Branch';

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_Z_KEY, JSON.stringify(shifts));
    } catch {
      // ignore
    }
  }, [shifts]);

  useEffect(() => {
    if (!activeOwnerId || !getOwnerToken()) return;
    erpApi
      .listZReports()
      .then((res) => {
        if (Array.isArray(res.shifts)) {
          setShifts(res.shifts);
        }
      })
      .catch(() => {
        // stay on local cache when offline
      });
  }, [activeOwnerId]);

  const branchShifts = useMemo(
    () =>
      isAllBranches
        ? shifts
        : shifts.filter(
            (s) =>
              s.branchId === branchId ||
              (!s.branchId && s.branchName?.toLowerCase() === branchName.toLowerCase())
          ),
    [shifts, isAllBranches, branchId, branchName]
  );

  const openShift = useMemo(
    () => branchShifts.find((s) => s.status === 'open') || null,
    [branchShifts]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const liveMetrics = useMemo(() => {
    const openedSince = openShift?.openedAt?.slice(0, 10) || todayStr;
    const relevantSales = scopedState.sales.filter(
      (s) => s.status !== 'cancelled' && (s.date || '').slice(0, 10) >= openedSince
    );

    const byMethod: MethodTotals = { cash: 0, zaad: 0, edahab: 0, bank: 0 };
    relevantSales.forEach((s) => {
      s.payments.forEach((p) => {
        if (p.method === 'cash') byMethod.cash += p.amount;
        else if (p.method === 'zaad') byMethod.zaad += p.amount;
        else if (p.method === 'edahab') byMethod.edahab += p.amount;
        else if (p.method === 'bank' || p.method === 'card') byMethod.bank += p.amount;
      });
    });

    // Include debt collections received since shift opened
    scopedState.debts
      .filter((d) => d.type === 'receivable')
      .forEach((d) => {
        (d.payments || []).forEach((p) => {
          if ((p.date || '').slice(0, 10) >= openedSince) {
            if (p.method === 'cash') byMethod.cash += p.amount;
            else if (p.method === 'zaad') byMethod.zaad += p.amount;
            else if (p.method === 'edahab') byMethod.edahab += p.amount;
            else if (p.method === 'bank' || p.method === 'card') byMethod.bank += p.amount;
          }
        });
      });

    const todayExpenses = scopedState.expenses
      .filter((e) => (e.date || '').slice(0, 10) >= openedSince)
      .reduce((sum, e) => sum + e.amount, 0);

    const cashExpenses = scopedState.expenses
      .filter((e) => (e.date || '').slice(0, 10) >= openedSince && e.accountId === 'acc-cash')
      .reduce((sum, e) => sum + e.amount, 0);

    const baseFloat = openShift?.openingFloat ?? (Number(openingFloat) || 0);
    const expectedByMethod: MethodTotals = {
      cash: +Math.max(0, baseFloat + byMethod.cash - cashExpenses).toFixed(2),
      zaad: +byMethod.zaad.toFixed(2),
      edahab: +byMethod.edahab.toFixed(2),
      bank: +byMethod.bank.toFixed(2),
    };
    const expectedTotal = +(
      expectedByMethod.cash +
      expectedByMethod.zaad +
      expectedByMethod.edahab +
      expectedByMethod.bank
    ).toFixed(2);
    const totalSales = +relevantSales.reduce((sum, s) => sum + s.total, 0).toFixed(2);

    return {
      salesCount: relevantSales.length,
      totalSales,
      totalExpenses: +todayExpenses.toFixed(2),
      baseFloat,
      expectedByMethod,
      expectedTotal,
    };
  }, [scopedState.sales, scopedState.debts, scopedState.expenses, openShift, openingFloat, todayStr]);

  useEffect(() => {
    if (countedCash === '') setCountedCash(String(liveMetrics.expectedByMethod.cash));
    if (countedZaad === '') setCountedZaad(String(liveMetrics.expectedByMethod.zaad));
    if (countedEdahab === '') setCountedEdahab(String(liveMetrics.expectedByMethod.edahab));
    if (countedBank === '') setCountedBank(String(liveMetrics.expectedByMethod.bank));
  }, [liveMetrics.expectedByMethod]);

  const countedByMethod: MethodTotals = {
    cash: Number(countedCash) || 0,
    zaad: Number(countedZaad) || 0,
    edahab: Number(countedEdahab) || 0,
    bank: Number(countedBank) || 0,
  };
  const countedTotal = +(
    countedByMethod.cash +
    countedByMethod.zaad +
    countedByMethod.edahab +
    countedByMethod.bank
  ).toFixed(2);
  const liveVariance = +(countedTotal - liveMetrics.expectedTotal).toFixed(2);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const fl = Math.max(0, Number(openingFloat) || 0);
    setSubmitting(true);
    try {
      if (getOwnerToken()) {
        const res = await erpApi.openZReport({ openingFloat: fl, branchId, branchName });
        setShifts((prev) => [res.shift, ...prev]);
        toast.success(`Shift ${res.shift.code} opened with ${money(fl)}`);
      } else {
        const localShift: CashRegisterShift = {
          id: `zr-${Date.now()}`,
          ownerId: activeOwnerId || 'local',
          code: `Z-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${shifts.length + 1}`,
          branchId,
          branchName,
          cashierId: state.session.email || 'local-user',
          cashierName: state.session.name || 'Cashier',
          openedAt: new Date().toISOString(),
          openingFloat: fl,
          expectedByMethod: { cash: fl, zaad: 0, edahab: 0, bank: 0 },
          countedByMethod: { cash: fl, zaad: 0, edahab: 0, bank: 0 },
          expectedTotal: fl,
          countedTotal: fl,
          variance: 0,
          salesCount: 0,
          totalSales: 0,
          totalExpenses: 0,
          status: 'open',
        };
        setShifts((prev) => [localShift, ...prev]);
        toast.success(`Shift opened locally (${money(fl)})`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open cash register shift');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let closedShift: CashRegisterShift;
      if (getOwnerToken()) {
        const res = await erpApi.closeZReport({
          shiftId: openShift?.id,
          branchId,
          branchName,
          openedAt: openShift?.openedAt,
          openingFloat: liveMetrics.baseFloat,
          expectedByMethod: liveMetrics.expectedByMethod,
          countedByMethod,
          salesCount: liveMetrics.salesCount,
          totalSales: liveMetrics.totalSales,
          totalExpenses: liveMetrics.totalExpenses,
          notes: closingNotes.trim() || undefined,
        });
        closedShift = res.shift;
      } else {
        closedShift = {
          id: openShift?.id || `zr-${Date.now()}`,
          ownerId: activeOwnerId || 'local',
          code: openShift?.code || `Z-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${shifts.length + 1}`,
          branchId,
          branchName,
          cashierId: state.session.email || 'local-user',
          cashierName: state.session.name || 'Cashier',
          openedAt: openShift?.openedAt || new Date().toISOString(),
          closedAt: new Date().toISOString(),
          openingFloat: liveMetrics.baseFloat,
          expectedByMethod: liveMetrics.expectedByMethod,
          countedByMethod,
          expectedTotal: liveMetrics.expectedTotal,
          countedTotal,
          variance: liveVariance,
          salesCount: liveMetrics.salesCount,
          totalSales: liveMetrics.totalSales,
          totalExpenses: liveMetrics.totalExpenses,
          notes: closingNotes.trim() || undefined,
          status: 'closed',
        };
      }

      setShifts((prev) => {
        const exists = prev.some((s) => s.id === closedShift.id);
        return exists ? prev.map((s) => (s.id === closedShift.id ? closedShift : s)) : [closedShift, ...prev];
      });
      setClosingNotes('');
      toast.success(
        Math.abs(closedShift.variance) < 0.01
          ? `Z-Report ${closedShift.code} closed · Balanced!`
          : `Z-Report ${closedShift.code} closed · Variance: ${money(closedShift.variance)}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not close Z-Report');
    } finally {
      setSubmitting(false);
    }
  };

  const resetCountedToExpected = () => {
    setCountedCash(String(liveMetrics.expectedByMethod.cash));
    setCountedZaad(String(liveMetrics.expectedByMethod.zaad));
    setCountedEdahab(String(liveMetrics.expectedByMethod.edahab));
    setCountedBank(String(liveMetrics.expectedByMethod.bank));
  };

  const closedShifts = branchShifts.filter((s) => s.status === 'closed');

  const methodsConfig: Array<{
    key: keyof MethodTotals;
    label: string;
    value: string;
    setter: (v: string) => void;
  }> = [
    { key: 'cash', label: 'Cash Drawer (incl. Float)', value: countedCash, setter: setCountedCash },
    { key: 'zaad', label: 'ZAAD Mobile Money', value: countedZaad, setter: setCountedZaad },
    { key: 'edahab', label: 'eDahab Mobile Money', value: countedEdahab, setter: setCountedEdahab },
    { key: 'bank', label: 'Bank & Card', value: countedBank, setter: setCountedBank },
  ];

  return (
    <div className="space-y-5">
      {/* Top Status & Open/Close Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`rounded-2xl border border-border bg-card p-4 space-y-3 ${variant === 'business' ? 'gp-card' : ''}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Shift Control</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                openShift
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
              }`}
            >
              {openShift ? `Open · ${openShift.code}` : 'Ready to Reconcile'}
            </span>
          </div>

          {!openShift ? (
            <form onSubmit={handleOpenShift} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                  Opening Cash Float ({branchName})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  className="w-full h-9 rounded-xl border border-border bg-background px-3 text-sm font-bold text-foreground"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
              >
                Open New Cashier Shift
              </button>
            </form>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cashier</span>
                <span className="font-bold text-foreground">{openShift.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Opened</span>
                <span className="font-semibold text-foreground">
                  {openShift.openedAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Opening Float</span>
                <span className="font-bold text-foreground">{money(openShift.openingFloat)}</span>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-muted/40 p-2.5">
              <div className="text-[10px] text-muted-foreground">Shift Sales ({liveMetrics.salesCount})</div>
              <div className="font-bold text-foreground mt-0.5">{money(liveMetrics.totalSales)}</div>
            </div>
            <div className="rounded-xl bg-muted/40 p-2.5">
              <div className="text-[10px] text-muted-foreground">Day Expenses</div>
              <div className="font-bold text-rose-600 mt-0.5">{money(liveMetrics.totalExpenses)}</div>
            </div>
          </div>
        </div>

        {/* End-of-Day Reconciliation Form */}
        <form
          onSubmit={handleCloseShift}
          className={`lg:col-span-2 rounded-2xl border border-border bg-card p-4 space-y-4 ${variant === 'business' ? 'gp-card' : ''}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground">End-of-Day Count &amp; Z-Report Closing</h3>
              <p className="text-[11px] text-muted-foreground">
                Count Cash drawer, ZAAD, eDahab, and Bank totals. Differences appear immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={resetCountedToExpected}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-[11px] font-semibold hover:bg-muted cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Fill Expected
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {methodsConfig.map((m) => {
              const exp = liveMetrics.expectedByMethod[m.key];
              const cnt = Number(m.value) || 0;
              const diff = +(cnt - exp).toFixed(2);
              return (
                <div key={m.key} className="rounded-xl border border-border p-3 space-y-1.5 bg-background/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-foreground">{m.label}</span>
                    <span className="text-[11px] text-muted-foreground">Exp: {money(exp)}</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={m.value}
                    onChange={(e) => m.setter(e.target.value)}
                    className="w-full h-9 rounded-lg border border-border bg-card px-2.5 text-sm font-bold text-foreground"
                  />
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Variance</span>
                    <span
                      className={`font-bold ${
                        Math.abs(diff) < 0.01
                          ? 'text-emerald-600'
                          : diff > 0
                            ? 'text-sky-600'
                            : 'text-rose-600'
                      }`}
                    >
                      {Math.abs(diff) < 0.01
                        ? 'Balanced (0)'
                        : `${diff > 0 ? '+' : ''}${money(diff)} (${diff > 0 ? 'Over' : 'Short'})`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Variance Banner */}
          <div
            className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
              Math.abs(liveVariance) < 0.01
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200'
                : liveVariance > 0
                  ? 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/30 dark:border-sky-900 dark:text-sky-200'
                  : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 text-xs">
              {Math.abs(liveVariance) < 0.01 ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0" />
              )}
              <div>
                <div className="font-bold">
                  Expected: {money(liveMetrics.expectedTotal)} · Counted: {money(countedTotal)}
                </div>
                <div className="text-[11px] opacity-85">
                  {Math.abs(liveVariance) < 0.01
                    ? 'Exact match — zero cash/mobile money discrepancy.'
                    : liveVariance > 0
                      ? `Overage of +${money(liveVariance)} detected.`
                      : `Shortage of ${money(liveVariance)} detected — please recount or explain in notes.`}
                </div>
              </div>
            </div>
            <div className="text-sm font-extrabold">
              {liveVariance > 0 ? '+' : ''}
              {money(liveVariance)}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              placeholder="Closing notes or shortage/overage reason (optional)"
              className="flex-1 h-10 rounded-xl border border-border bg-background px-3 text-xs text-foreground"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" /> Close Day &amp; Lock Z-Report
            </button>
          </div>
        </form>
      </div>

      {/* Closed Z-Report History */}
      {closedShifts.length > 0 && (
        <div className={`rounded-2xl border border-border bg-card overflow-hidden ${variant === 'business' ? 'gp-card' : ''}`}>
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Closed Z-Reports ({closedShifts.length})
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print History
            </button>
          </div>
          <div className="divide-y divide-border">
            {closedShifts.map((sh) => (
              <div key={sh.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">{sh.code}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {sh.branchName} · {sh.cashierName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        Math.abs(sh.variance) < 0.01
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : sh.variance > 0
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {Math.abs(sh.variance) < 0.01
                        ? 'Balanced'
                        : `${sh.variance > 0 ? '+' : ''}${money(sh.variance)}`}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Closed {(sh.closedAt || sh.openedAt).slice(0, 16).replace('T', ' ')} · Expected{' '}
                    {money(sh.expectedTotal)} · Counted {money(sh.countedTotal)}
                  </div>
                  <div className="text-[11px] text-muted-foreground flex flex-wrap gap-3">
                    <span>Cash: {money(sh.countedByMethod.cash)}</span>
                    <span>ZAAD: {money(sh.countedByMethod.zaad)}</span>
                    <span>eDahab: {money(sh.countedByMethod.edahab)}</span>
                    <span>Bank: {money(sh.countedByMethod.bank)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = formatWhatsAppZReportMessage(sh, state.business, money);
                      void openWhatsAppMessage({ phone: state.business.phone, text: msg }).then(() =>
                        toast.success('Z-Report summary ready for WhatsApp')
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void exportZReportPdf({
                        businessName: state.business.name || 'GanacsiPro',
                        branchName: sh.branchName,
                        cashierName: sh.cashierName,
                        code: sh.code,
                        openedAt: sh.openedAt,
                        closedAt: sh.closedAt || sh.openedAt,
                        openingFloat: sh.openingFloat,
                        salesCount: sh.salesCount,
                        totalSales: sh.totalSales,
                        totalExpenses: sh.totalExpenses,
                        expectedByMethod: sh.expectedByMethod,
                        countedByMethod: sh.countedByMethod,
                        expectedTotal: sh.expectedTotal,
                        countedTotal: sh.countedTotal,
                        variance: sh.variance,
                        notes: sh.notes,
                        formatMoney: money,
                      }).then(() => toast.success(`Exported ${sh.code}.pdf`))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
