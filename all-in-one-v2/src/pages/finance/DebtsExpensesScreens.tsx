import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BadgeDollarSign, Calendar, CheckCircle2, Download, Edit3, FileText, ImagePlus, Plus, Receipt,
  Search, Trash2, TrendingDown, Wallet, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader,
  Pill, ProgressBar, SectionHeader, Segmented, Select, Sheet, StickyFooter,
  TextArea, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { exportCsv, formatDate } from '@/src/lib/format';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { PaymentMethod } from '@/src/types/store';
import { DetailButton, DetailHero, DetailSectionTitle, SpecListCard } from '@/src/components/DetailKit';

export function DebtsScreen({ filterType = 'all' }: { filterType?: 'all' | 'receivable' | 'payable' }) {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [tab, setTab] = useState<string>(filterType);
  const [query, setQuery] = useState('');

  const receivables = scopedState.debts
    .filter((d) => d.type === 'receivable')
    .reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const payables = scopedState.debts
    .filter((d) => d.type === 'payable')
    .reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedState.debts.filter((d) => {
      if (tab !== 'all' && d.type !== tab) return false;
      if (q && !d.partyName.toLowerCase().includes(q) && !d.reference.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [scopedState.debts, tab, query]);

  const handleExportDebtsCsv = () => {
    if (filtered.length === 0) {
      toast.error('No debt records to export');
      return;
    }
    const branchMap = new Map(state.branches.map((b) => [b.id, b.name]));
    const sumOrig = filtered.reduce((a, b) => a + b.original, 0);
    const sumPaid = filtered.reduce((a, b) => a + b.paid, 0);
    const sumBal = filtered.reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
    exportCsv(
      `ganacsipro-debts-${tab}.csv`,
      filtered.map((d) => {
        const balance = Math.max(0, d.original - d.paid);
        const status = balance <= 0 ? 'Paid' : d.paid > 0 ? 'Partial' : 'Overdue';
        return {
          Reference: d.reference,
          Party: d.partyName,
          Type: d.type === 'receivable' ? 'Receivable' : 'Payable',
          Branch: branchMap.get(d.branchId) || 'Main Branch',
          'Due Date': d.dueDate,
          Original: money(d.original),
          Paid: money(d.paid),
          'Balance Due': money(balance),
          Status: status,
          Notes: d.notes || '',
        };
      }),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: `DEBTS & CREDIT REPORT (${tab.toUpperCase()})`,
        generatedBy: state.session.name,
        periodLabel: `${filtered.length} Debt Accounts`,
        summaryLines: [
          { label: 'Receivables Open', value: money(receivables) },
          { label: 'Payables Open', value: money(payables) },
          { label: 'Filtered Balance', value: money(sumBal) },
        ],
        totalsRow: {
          Reference: 'TOTALS',
          Party: `${filtered.length} accounts`,
          Type: '',
          Branch: '',
          'Due Date': '',
          Original: money(sumOrig),
          Paid: money(sumPaid),
          'Balance Due': money(sumBal),
          Status: '',
          Notes: '',
        },
      }
    );
    toast.success(`Exported ${filtered.length} debt records to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title={tab === 'receivable' ? 'Receivables' : tab === 'payable' ? 'Payables' : 'Debts & Credit'}
          subtitle="Track customer & supplier balances"
          backTo="/mobile/app/more"
          right={
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={handleExportDebtsCsv}
                className="px-2.5 py-2 rounded-xl border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
                aria-label="Export to CSV"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                Export to CSV
              </button>
              <button
                type="button"
                onClick={() => navigate('/mobile/app/debts/record-payment')}
                className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press"
              >
                Record Pay
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Card onClick={() => setTab('receivable')} className="p-3.5">
            <div className="text-[10.5px] font-bold uppercase text-muted-foreground">Receivables</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-info mt-1">{money(receivables)}</div>
            <div className="text-[11px] text-muted-foreground">Customers owe you</div>
          </Card>
          <Card onClick={() => setTab('payable')} className="p-3.5">
            <div className="text-[10.5px] font-bold uppercase text-muted-foreground">Payables</div>
            <div className="tnum font-heading text-[18px] font-extrabold text-warning mt-1">{money(payables)}</div>
            <div className="text-[11px] text-muted-foreground">You owe suppliers</div>
          </Card>
        </div>

        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'receivable', label: 'Receivable' },
            { id: 'payable', label: 'Payable' },
            { id: 'all', label: 'All' },
          ]}
        />

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search party or invoice ref" />
          </div>
          <button
            type="button"
            onClick={() => navigate('/mobile/app/debts/ledger')}
            className="px-3 py-2.5 rounded-xl border border-border bg-card text-[12px] font-bold text-foreground press shrink-0"
          >
            Ledger
          </button>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<Wallet className="w-5 h-5" />} title="No debt records" description="All balances in this category are cleared." />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((d) => {
              const balance = Math.max(0, d.original - d.paid);
              const status = balance <= 0 ? 'paid' : d.paid > 0 ? 'partial' : 'overdue';
              const daysOver = Math.max(0, Math.floor((Date.now() - new Date(d.dueDate).getTime()) / (1000 * 60 * 60 * 24)));
              return (
                <Card key={d.id} onClick={() => navigate(`/mobile/app/debts/detail/${d.id}`)} className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[13.5px] font-bold text-foreground">{d.partyName}</div>
                      <div className="text-[11.5px] text-muted-foreground">
                        {d.reference} · {d.type === 'receivable' ? 'Customer' : 'Supplier'} · Due {d.dueDate}
                        {balance > 0 && daysOver > 0 ? ` (${daysOver}d overdue)` : ''}
                      </div>
                    </div>
                    <Pill status={status} />
                  </div>
                  <ProgressBar value={d.paid} max={d.original} tone={balance <= 0 ? 'success' : 'warning'} />
                  <div className="flex items-center justify-between text-[12px] tnum">
                    <span className="text-muted-foreground">Orig {money(d.original)} · Paid {money(d.paid)}</span>
                    <span className="font-bold text-foreground">{money(balance)} due</span>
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

export function DebtDetailScreen() {
  const { id } = useParams();
  const { state, money } = useAppStore();
  const navigate = useNavigate();

  const debt = state.debts.find((d) => d.id === id);
  if (!debt) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<Wallet className="w-5 h-5" />} title="Debt not found" description="Return to debts overview." actionLabel="Back" onAction={() => navigate('/mobile/app/debts')} /></div>
      </AppShell>
    );
  }

  const balance = Math.max(0, debt.original - debt.paid);
  const status = balance <= 0 ? 'paid' : debt.paid > 0 ? 'partial' : 'overdue';
  const pct = Math.min(100, Math.round((debt.paid / Math.max(1, debt.original)) * 100));
  const branch = state.branches.find((b) => b.id === debt.branchId);
  const payments = debt.payments || [];

  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader title={debt.reference} subtitle={debt.partyName} backTo="/mobile/app/debts" badge={<Pill status={status} />} />

        <DetailHero
          tone="brand"
          kicker={debt.type === 'receivable' ? 'Remaining Receivable' : 'Remaining Payable'}
          value={money(balance)}
          subLabel={debt.type === 'receivable' ? 'Collected' : 'Settled'}
          subValue={`${pct}%`}
          meta={
            <>
              <span>Orig {money(debt.original)}</span>
              <span>·</span>
              <span>Paid {money(debt.paid)}</span>
              <span>·</span>
              <span>Due {debt.dueDate}</span>
            </>
          }
          footer={
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold text-white/85">
                <span>Repayment Progress</span>
                <span className="tnum">{pct}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/25 overflow-hidden">
                <div className="h-full rounded-full bg-white transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          }
        />

        {balance > 0 && (
          <DetailButton
            icon={<CheckCircle2 className="w-4 h-4" />}
            label="Record Payment"
            variant="primary"
            fullWidth
            onClick={() => navigate(`/mobile/app/debts/record-payment?debtId=${debt.id}`)}
          />
        )}

        <SpecListCard
          title="Debt Account Details"
          rows={[
            { label: 'Party', value: debt.partyName },
            { label: 'Account Type', value: debt.type === 'receivable' ? 'Receivable (Customer)' : 'Payable (Supplier)' },
            { label: 'Reference', value: debt.reference, mono: true },
            { label: 'Branch', value: branch?.name || 'Main Branch' },
            { label: 'Due Date', value: debt.dueDate },
            { label: 'Original Amount', value: money(debt.original) },
            { label: 'Paid to Date', value: money(debt.paid), highlight: 'success' },
            { label: 'Remaining Balance', value: money(balance), highlight: balance > 0 ? 'warning' : 'success' },
          ]}
          note={debt.notes}
        />

        <DetailSectionTitle title="Payment History" meta={`${payments.length} ${payments.length === 1 ? 'entry' : 'entries'}`} />
        {payments.length === 0 ? (
          <EmptyState icon={<BadgeDollarSign className="w-5 h-5" />} title="No partial payments logged" description="Recorded installments appear here." />
        ) : (
          <Card className="p-0 overflow-hidden divide-y divide-border/70">
            {payments.map((p) => (
              <div key={p.id} className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold uppercase text-foreground">{p.method}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {formatDate(p.date)} {p.note ? `· ${p.note}` : ''}
                  </div>
                </div>
                <div className="tnum text-[14px] font-extrabold text-success shrink-0">+{money(p.amount)}</div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </AppShell>
  );
}

export function RecordPaymentScreen() {
  const { state, money, recordDebtPayment } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const openDebts = scopedState.debts.filter((d) => d.original - d.paid > 0.01);
  const debtOptions = scopedState.debts.length > 0 ? scopedState.debts : state.debts;
  const availableAccounts = scopedState.accounts.length > 0 ? scopedState.accounts : state.accounts;

  const initialDebtId = params.get('debtId') || openDebts[0]?.id || debtOptions[0]?.id || '';
  const [debtId, setDebtId] = useState(initialDebtId);
  const selected = state.debts.find((d) => d.id === debtId);
  const remaining = selected ? Math.max(0, selected.original - selected.paid) : 0;

  const [amount, setAmount] = useState(remaining ? String(remaining) : '');
  const [accountId, setAccountId] = useState(availableAccounts[0]?.id || 'acc-cash');
  const [method, setMethod] = useState<PaymentMethod>('zaad');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!debtId || !Number.isFinite(amt) || amt <= 0) {
      toast.error('Enter a valid payment amount');
      return;
    }
    recordDebtPayment({ debtId, amount: amt, accountId, method, date, note });
    toast.success(`Recorded payment of ${money(amt)}`);
    navigate(`/mobile/app/debts/detail/${debtId}`);
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={handleSubmit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title="Record Debt Payment" subtitle="Settle customer or supplier balance" backTo="/mobile/app/debts" />
        <Card className="space-y-3">
          <Field label="Debt Account" required>
            <Select
              value={debtId}
              onChange={(e) => {
                const nextId = e.target.value;
                setDebtId(nextId);
                const d = state.debts.find((x) => x.id === nextId);
                if (d) setAmount(String(Math.max(0, d.original - d.paid)));
              }}
            >
              {debtOptions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.partyName} ({d.reference}) — {money(Math.max(0, d.original - d.paid))} due
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount ($)" required>
            <TextInput type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Deposit / Pay Account">
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {availableAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Method">
              <Select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                <option value="zaad">ZAAD</option>
                <option value="edahab">eDahab</option>
                <option value="cash">Cash</option>
                <option value="bank">Bank Transfer</option>
              </Select>
            </Field>
          </div>
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Note">
            <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Receipt reference or installment note" />
          </Field>
        </Card>
        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">
            Confirm Payment
          </button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function DebtLedgerScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  let running = 0;
  const rows = scopedState.debts.map((d) => {
    const net = d.type === 'receivable' ? d.original - d.paid : -(d.original - d.paid);
    running += net;
    return { ...d, net, balanceAfter: running };
  });

  const handleExportLedgerCsv = () => {
    if (rows.length === 0) {
      toast.error('No ledger entries to export');
      return;
    }
    exportCsv(
      'ganacsipro-debt-ledger.csv',
      rows.map((r) => ({
        Reference: r.reference,
        Party: r.partyName,
        Type: r.type === 'receivable' ? 'Receivable' : 'Payable',
        'Due Date': r.dueDate,
        Original: money(r.original),
        Paid: money(r.paid),
        'Net Impact': money(r.net),
        'Running Balance': money(r.balanceAfter),
      })),
      {
        businessName: state.business.name,
        businessCity: state.business.city,
        businessPhone: state.business.phone,
        reportTitle: 'DEBT LEDGER STATEMENT',
        generatedBy: state.session.name,
        periodLabel: `${rows.length} Ledger Entries`,
      }
    );
    toast.success(`Exported ${rows.length} ledger entries to CSV`);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Debt Ledger"
          subtitle="Chronological debit & credit log"
          backTo="/mobile/app/debts"
          right={
            <button
              type="button"
              onClick={handleExportLedgerCsv}
              className="px-2.5 py-1.5 rounded-xl border border-border bg-card text-foreground text-[11.5px] font-bold flex items-center gap-1 press"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              Export to CSV
            </button>
          }
        />
        <div className="space-y-2">
          {rows.length === 0 ? (
            <EmptyState icon={<Wallet className="w-5 h-5" />} title="No ledger entries yet" description="Customer receivables and supplier payables appear here chronologically." />
          ) : rows.map((r) => (
            <Card key={r.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-foreground truncate">{r.partyName}</div>
                <div className="text-[11px] text-muted-foreground">{r.reference} · {r.type} · Due {r.dueDate}</div>
              </div>
              <div className="text-right shrink-0">
                <div className={`tnum text-[13px] font-bold ${r.net >= 0 ? 'text-info' : 'text-warning'}`}>
                  {r.net >= 0 ? `+${money(r.net)}` : money(r.net)}
                </div>
                <div className="tnum text-[10.5px] text-muted-foreground">Net {money(r.balanceAfter)}</div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function ExpensesScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [catId, setCatId] = useState('all');
  const [query, setQuery] = useState('');

  const totalMonth = scopedState.expenses.reduce((s, e) => s + e.amount, 0);
  const filtered = scopedState.expenses.filter((e) => {
    if (catId !== 'all' && e.categoryId !== catId) return false;
    const q = query.trim().toLowerCase();
    return !q || e.payee.toLowerCase().includes(q) || e.note.toLowerCase().includes(q);
  });

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Expenses"
          subtitle="Operating costs & bills"
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/expenses/add')}
              className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1 press"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          }
        />

        <Card className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase text-muted-foreground">Total This Month</div>
            <div className="tnum font-heading text-[22px] font-extrabold text-destructive mt-0.5">{money(totalMonth)}</div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/mobile/app/expenses/categories')}
            className="px-3 py-2 rounded-xl bg-muted text-[12px] font-bold text-foreground press"
          >
            Categories
          </button>
        </Card>

        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search payee or note" />

        <Chips
          value={catId}
          onChange={setCatId}
          items={[
            { id: 'all', label: 'All' },
            ...state.expenseCategories.map((c) => ({ id: c.id, label: c.name })),
          ]}
        />

        {filtered.length === 0 ? (
          <EmptyState icon={<TrendingDown className="w-5 h-5" />} title="No expenses recorded" description="Tap Add to log a bill, rent, or salary payment." actionLabel="Add Expense" onAction={() => navigate('/mobile/app/expenses/add')} />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((exp) => {
              const cat = state.expenseCategories.find((c) => c.id === exp.categoryId);
              const acc = state.accounts.find((a) => a.id === exp.accountId);
              return (
                <Card key={exp.id} onClick={() => navigate(`/mobile/app/expenses/detail/${exp.id}`)} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-destructive/10 overflow-hidden flex items-center justify-center text-[13px] font-bold text-destructive shrink-0">
                      {cat?.image ? (
                        <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                      ) : (
                        <Receipt className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-foreground truncate">{exp.payee}</div>
                      <div className="text-[11.5px] text-muted-foreground truncate">
                        {cat?.name || 'Expense'} · {acc?.name || 'Cash'} · {formatDate(exp.date)}
                        {exp.receipt ? ` · #${exp.receipt}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="tnum text-[14px] font-extrabold text-destructive shrink-0">-{money(exp.amount)}</div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function ExpenseFormScreen() {
  const { state, addExpense } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const availableAccounts = scopedState.accounts.length > 0 ? scopedState.accounts : state.accounts;
  const navigate = useNavigate();
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(state.expenseCategories[0]?.id || '');
  const [accountId, setAccountId] = useState(availableAccounts[0]?.id || '');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payee, setPayee] = useState('');
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0 || !payee.trim()) {
      toast.error('Enter amount and payee');
      return;
    }
    const chosenAcc = state.accounts.find((a) => a.id === accountId);
    const created = addExpense({
      amount: amt,
      categoryId,
      accountId,
      branchId: resolveTargetBranchId(state, chosenAcc?.branchId),
      date,
      payee: payee.trim(),
      note: note.trim(),
      receipt: receipt.trim(),
    });
    toast.success('Expense recorded');
    navigate(`/mobile/app/expenses/detail/${created.id}`);
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={submit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title="Add Expense" subtitle="Record outgoing cash or bill" backTo="/mobile/app/expenses" />
        <Card className="space-y-3">
          <Field label="Amount ($)" required><TextInput type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
          <Field label="Category">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {state.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Paid From">
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {availableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            <Field label="Date"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          <Field label="Payee / Vendor" required><TextInput value={payee} onChange={(e) => setPayee(e.target.value)} placeholder="e.g. Sompower Electric" /></Field>
          <Field label="Note"><TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bill details" /></Field>
          <Field label="Receipt Ref"><TextInput value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="Optional receipt # or memo" /></Field>
        </Card>
        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Expense</button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function ExpenseCategoriesScreen() {
  const { state, money, addExpenseCategory } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [image, setImage] = useState('');
  const [budget, setBudget] = useState('250');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Expense Categories"
          subtitle="Monthly spend vs budget"
          backTo="/mobile/app/expenses"
          right={<button type="button" onClick={() => setOpen(true)} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>}
        />
        <div className="space-y-2.5">
          {state.expenseCategories.map((c) => {
            const spent = scopedState.expenses.filter((e) => e.categoryId === c.id).reduce((s, e) => s + e.amount, 0);
            return (
              <Card key={c.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.image ? (
                      <img src={c.image} alt={c.name} className="w-9 h-9 rounded-xl object-cover border border-border shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-muted border border-border flex items-center justify-center text-[12px] font-extrabold text-muted-foreground shrink-0">
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-[13.5px] font-bold text-foreground truncate">{c.name}</span>
                  </div>
                  <div className="tnum text-[12.5px] font-bold shrink-0">{money(spent)} / {money(c.budget)}</div>
                </div>
                <ProgressBar value={spent} max={c.budget} tone={spent > c.budget ? 'danger' : 'primary'} />
              </Card>
            );
          })}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title="Add Expense Category">
          <div className="space-y-3">
            <Field label="Category Image">
              <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 p-3">
                <div className="w-12 h-12 rounded-xl bg-background border border-border overflow-hidden flex items-center justify-center shrink-0">
                  {image ? (
                    <img src={image} alt="Category" className="w-full h-full object-cover" />
                  ) : (
                    <ImagePlus className="w-5 h-5 text-muted-foreground" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold cursor-pointer press">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {image ? 'Change' : 'Upload Image'}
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
                          setImage(await readImageAsDataUrl(file));
                        } catch {
                          toast.error('Unable to load image');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {image && (
                    <button
                      type="button"
                      onClick={() => setImage('')}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border border-border text-[11px] font-semibold text-destructive press"
                    >
                      <X className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </Field>
            <Field label="Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fuel" /></Field>
            <Field label="Monthly Budget ($)"><TextInput type="number" min="1" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) return toast.error('Name required');
                addExpenseCategory({ name: name.trim(), icon: '🧾', image: image || undefined, budget: Number(budget) || 200 });
                setOpen(false);
                setName('');
                setImage('');
                toast.success('Category added');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Category
            </button>
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function ExpenseDetailScreen() {
  const { id } = useParams();
  const { state, money, updateExpense, deleteExpense } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const exp = state.expenses.find((e) => e.id === id);
  const accountOptions = useMemo(() => {
    const list = scopedState.accounts.length > 0 ? scopedState.accounts : state.accounts;
    if (exp && !list.some((a) => a.id === exp.accountId)) {
      const orig = state.accounts.find((a) => a.id === exp.accountId);
      return orig ? [orig, ...list] : list;
    }
    return list;
  }, [scopedState.accounts, state.accounts, exp]);
  const [editAmount, setEditAmount] = useState(exp ? String(exp.amount) : '');
  const [editCatId, setEditCatId] = useState(exp?.categoryId || state.expenseCategories[0]?.id || '');
  const [editAccId, setEditAccId] = useState(exp?.accountId || accountOptions[0]?.id || '');
  const [editDate, setEditDate] = useState(exp?.date?.slice(0, 10) || '');
  const [editPayee, setEditPayee] = useState(exp?.payee || '');
  const [editReceipt, setEditReceipt] = useState(exp?.receipt || '');
  const [editNote, setEditNote] = useState(exp?.note || '');

  if (!exp) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<Receipt className="w-5 h-5" />} title="Expense not found" description="Return to expenses list." actionLabel="Back" onAction={() => navigate('/mobile/app/expenses')} /></div>
      </AppShell>
    );
  }
  const cat = state.expenseCategories.find((c) => c.id === exp.categoryId);
  const acc = state.accounts.find((a) => a.id === exp.accountId);

  const openEdit = () => {
    setEditAmount(String(exp.amount));
    setEditCatId(exp.categoryId);
    setEditAccId(exp.accountId);
    setEditDate(exp.date.slice(0, 10));
    setEditPayee(exp.payee);
    setEditReceipt(exp.receipt || '');
    setEditNote(exp.note || '');
    setEditOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader title="Expense Detail" subtitle={exp.payee} backTo="/mobile/app/expenses" />

        <DetailHero
          tone="danger"
          kicker={`${cat?.icon || '🧾'} ${cat?.name || 'Expense'}`}
          value={`-${money(exp.amount)}`}
          subLabel="Paid From"
          subValue={acc?.name || 'Cash Drawer'}
          meta={
            <>
              <span>{exp.payee}</span>
              <span>·</span>
              <span>{formatDate(exp.date)}</span>
              {exp.receipt ? (
                <>
                  <span>·</span>
                  <span className="font-mono">#{exp.receipt}</span>
                </>
              ) : null}
            </>
          }
        />

        <SpecListCard
          title="Expense Breakdown"
          rows={[
            { label: 'Payee / Vendor', value: exp.payee },
            { label: 'Category', value: `${cat?.icon || '🧾'} ${cat?.name || 'Expense'}` },
            { label: 'Paid From', value: acc?.name || 'Cash Drawer' },
            { label: 'Date', value: formatDate(exp.date) },
            { label: 'Receipt Ref', value: exp.receipt || '—', mono: Boolean(exp.receipt) },
            { label: 'Amount', value: `-${money(exp.amount)}`, highlight: 'danger' },
          ]}
          note={exp.note}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            icon={<Edit3 className="w-4 h-4" />}
            label="Edit Expense"
            variant="outline"
            fullWidth
            onClick={openEdit}
          />
          <DetailButton
            icon={<Trash2 className="w-4 h-4" />}
            label="Delete"
            variant="danger"
            fullWidth
            onClick={() => setConfirmOpen(true)}
          />
        </div>

        <Sheet open={editOpen} onOpenChange={setEditOpen} title="Edit Expense">
          <div className="space-y-3">
            <Field label="Amount ($)" required><TextInput type="number" step="0.01" min="0.01" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} /></Field>
            <Field label="Payee" required><TextInput value={editPayee} onChange={(e) => setEditPayee(e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Category">
                <Select value={editCatId} onChange={(e) => setEditCatId(e.target.value)}>
                  {state.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </Select>
              </Field>
              <Field label="Account">
                <Select value={editAccId} onChange={(e) => setEditAccId(e.target.value)}>
                  {accountOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Date"><TextInput type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} /></Field>
              <Field label="Receipt Ref"><TextInput value={editReceipt} onChange={(e) => setEditReceipt(e.target.value)} /></Field>
            </div>
            <Field label="Note"><TextArea rows={2} value={editNote} onChange={(e) => setEditNote(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                const amt = Number(editAmount);
                if (!Number.isFinite(amt) || amt <= 0 || !editPayee.trim()) {
                  toast.error('Enter valid amount and payee');
                  return;
                }
                updateExpense(exp.id, {
                  amount: amt,
                  payee: editPayee.trim(),
                  categoryId: editCatId,
                  accountId: editAccId,
                  date: editDate || exp.date,
                  receipt: editReceipt.trim(),
                  note: editNote.trim(),
                });
                setEditOpen(false);
                toast.success('Expense updated');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Changes
            </button>
          </div>
        </Sheet>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete expense?"
          description="Remove this expense record permanently?"
          confirmLabel="Delete"
          onConfirm={() => {
            deleteExpense(exp.id);
            toast.success('Expense deleted');
            navigate('/mobile/app/expenses');
          }}
        />
      </div>
    </AppShell>
  );
}
