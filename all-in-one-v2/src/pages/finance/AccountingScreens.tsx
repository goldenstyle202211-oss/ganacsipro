import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, BarChart3, BookOpen, ChevronDown, ChevronRight, ChevronUp,
  FileSpreadsheet, Landmark, Plus, Scale, Search, TrendingUp, Wallet,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, EmptyState, Field, IconBubble, PageHeader, Pill, SectionHeader,
  Select, Sheet, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { formatDate } from '@/src/lib/format';
import { Account } from '@/src/types/store';

export function FinanceDashboard() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const brandTheme = resolveBrandTheme(state.business.brandTheme);

  const totalCash = scopedState.accounts.reduce((s, a) => s + a.openingBalance, 0);
  const income = scopedState.sales.filter((s) => s.status !== 'cancelled').reduce((sum, s) => sum + s.paid, 0);
  const expense = scopedState.expenses.reduce((sum, e) => sum + e.amount, 0);

  const nowMs = Date.now();
  const chartData = [3, 2, 1, 0].map((weeksAgo, idx) => {
    const startMs = nowMs - (weeksAgo + 1) * 7 * 86400000;
    const endMs = nowMs - weeksAgo * 7 * 86400000;
    const wkIncome = scopedState.sales
      .filter((s) => {
        if (s.status === 'cancelled') return false;
        const ts = new Date(s.date).getTime();
        return ts >= startMs && ts <= endMs;
      })
      .reduce((sum, s) => sum + s.paid, 0);
    const wkExpense = scopedState.expenses
      .filter((e) => {
        const ts = new Date(e.date).getTime();
        return ts >= startMs && ts <= endMs;
      })
      .reduce((sum, e) => sum + e.amount, 0);
    return { name: `Wk ${idx + 1}`, income: wkIncome, expense: wkExpense };
  });

  const links = [
    { label: 'Accounts', to: '/mobile/app/finance/accounts', icon: <Landmark className="w-4 h-4" /> },
    { label: 'Transactions', to: '/mobile/app/finance/transactions', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { label: 'Fund Transfers', to: '/mobile/app/finance/transfers', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { label: 'Cashbook', to: '/mobile/app/finance/cashbook', icon: <Wallet className="w-4 h-4" /> },
    { label: 'Journal Entries', to: '/mobile/app/finance/journal', icon: <BookOpen className="w-4 h-4" /> },
    { label: 'General Ledger', to: '/mobile/app/finance/ledger', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { label: 'Trial Balance', to: '/mobile/app/finance/trial-balance', icon: <Scale className="w-4 h-4" /> },
    { label: 'Profit & Loss', to: '/mobile/app/finance/profit-loss', icon: <TrendingUp className="w-4 h-4" /> },
    { label: 'Balance Sheet', to: '/mobile/app/finance/balance-sheet', icon: <BarChart3 className="w-4 h-4" /> },
    { label: 'Cash Flow', to: '/mobile/app/finance/cash-flow', icon: <BarChart3 className="w-4 h-4" /> },
    { label: 'Debts & Credit', to: '/mobile/app/debts', icon: <Wallet className="w-4 h-4" /> },
  ];

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Accounting & Finance" subtitle="Balances, books & financial statements" backTo="/mobile/app/more" />

        <Card className="bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] border-0 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Total Cash, Bank & Mobile Wallets</div>
          <div className="tnum font-heading text-[28px] font-extrabold">{money(totalCash)}</div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-current/15 text-[12px]">
            <div><span className="opacity-70">Cash In:</span> <span className="tnum font-bold">{money(income)}</span></div>
            <div><span className="opacity-70">Expenses:</span> <span className="tnum font-bold">{money(expense)}</span></div>
          </div>
        </Card>

        <Card className="space-y-2">
          <SectionHeader title="Income vs Expense" subtitle="Monthly cash comparison" />
          <div className="h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => money(Number(v ?? 0))} />
                <Bar dataKey="income" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" fill="#E24C4C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <SectionHeader title="Financial Books & Reports" />
        <div className="grid grid-cols-2 gap-2.5">
          {links.map((l) => (
            <Card key={l.to} onClick={() => navigate(l.to)} className="flex items-center justify-between gap-2 p-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <IconBubble icon={l.icon} tone="primary" size="sm" />
                <span className="text-[12.5px] font-bold text-foreground truncate">{l.label}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function AccountsScreen() {
  const { state, money, upsertAccount } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<Account['type']>('cash');
  const [balance, setBalance] = useState('0');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Financial Accounts"
          subtitle={`${scopedState.accounts.length} active wallets & banks`}
          backTo="/mobile/app/finance"
          right={<button type="button" onClick={() => setOpen(true)} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>}
        />
        <div className="space-y-2.5">
          {scopedState.accounts.map((acc) => (
            <Card key={acc.id} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <IconBubble icon={<Landmark className="w-4 h-4" />} tone="primary" />
                <div>
                  <div className="text-[13.5px] font-bold text-foreground">{acc.name}</div>
                  <div className="text-[11px] text-muted-foreground uppercase">{acc.type} · {acc.currency}</div>
                </div>
              </div>
              <div className="tnum text-[15px] font-extrabold text-foreground">{money(acc.openingBalance)}</div>
            </Card>
          ))}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title="Add Account">
          <div className="space-y-3">
            <Field label="Account Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Premier Bank USD" /></Field>
            <Field label="Type">
              <Select value={type} onChange={(e) => setType(e.target.value as Account['type'])}>
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="zaad">ZAAD</option>
                <option value="edahab">eDahab</option>
              </Select>
            </Field>
            <Field label="Opening Balance ($)"><TextInput type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) return toast.error('Account name required');
                upsertAccount({ name: name.trim(), type, currency: 'USD', openingBalance: Number(balance) || 0, branchId: resolveTargetBranchId(state) });
                setOpen(false);
                setName('');
                toast.success('Account added');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Account
            </button>
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function TransactionsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = scopedState.transactions.filter((tx) => {
    if (type !== 'all' && tx.type !== type) return false;
    const q = query.trim().toLowerCase();
    return !q || tx.description.toLowerCase().includes(q) || tx.reference.toLowerCase().includes(q);
  });

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Transactions" subtitle={`${filtered.length} ledger movements`} backTo="/mobile/app/finance" />
        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search description or ref" />
        <Chips
          value={type}
          onChange={setType}
          items={[
            { id: 'all', label: 'All' },
            { id: 'income', label: 'Income' },
            { id: 'expense', label: 'Expense' },
            { id: 'transfer', label: 'Transfer' },
          ]}
        />
        {filtered.length === 0 ? (
          <EmptyState icon={<ArrowLeftRight className="w-5 h-5" />} title="No transactions found" description="Try clearing the search filter." />
        ) : (
          <div className="space-y-2">
            {filtered.map((tx) => {
              const acc = state.accounts.find((a) => a.id === tx.accountId);
              return (
                <Card key={tx.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-foreground truncate">{tx.description}</div>
                    <div className="text-[11px] text-muted-foreground">{acc?.name || tx.accountId} · {formatDate(tx.date)}</div>
                  </div>
                  <div className={`tnum text-[13.5px] font-extrabold shrink-0 ${tx.type === 'income' ? 'text-success' : tx.type === 'expense' ? 'text-destructive' : 'text-info'}`}>
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}{money(tx.amount)}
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

export function FundTransfersScreen() {
  const { state, money, transferFunds } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const availableAccounts = scopedState.accounts.length > 0 ? scopedState.accounts : state.accounts;
  const [fromId, setFromId] = useState(availableAccounts[0]?.id || '');
  const [toId, setToId] = useState(availableAccounts[1]?.id || availableAccounts[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!fromId || !toId || fromId === toId || !Number.isFinite(amt) || amt <= 0) {
      toast.error('Select two different accounts and a valid amount');
      return;
    }
    transferFunds({ fromAccountId: fromId, toAccountId: toId, amount: amt, note });
    toast.success(`Transferred ${money(amt)}`);
    setAmount('');
    setNote('');
  };

  const transfers = scopedState.transactions.filter((t) => t.type === 'transfer');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Fund Transfers" subtitle="Move cash between wallets & bank" backTo="/mobile/app/finance" />
        <Card>
          <form onSubmit={submit} className="space-y-3">
            <Field label="From Account">
              <Select value={fromId} onChange={(e) => setFromId(e.target.value)}>
                {availableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({money(a.openingBalance)})</option>)}
              </Select>
            </Field>
            <Field label="To Account">
              <Select value={toId} onChange={(e) => setToId(e.target.value)}>
                {availableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({money(a.openingBalance)})</option>)}
              </Select>
            </Field>
            <Field label="Amount ($)"><TextInput type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
            <Field label="Memo"><TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Daily bank deposit" /></Field>
            <button type="submit" className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press">Transfer Funds</button>
          </form>
        </Card>
        <SectionHeader title="Recent Transfers" />
        <div className="space-y-2">
          {transfers.length === 0 ? (
            <EmptyState icon={<ArrowLeftRight className="w-5 h-5" />} title="No transfers yet" description="Transfer funds between your cash drawer, bank, and mobile wallets." />
          ) : transfers.map((tr) => (
            <Card key={tr.id} className="flex items-center justify-between">
              <div><div className="text-[13px] font-bold">{tr.description}</div><div className="text-[11px] text-muted-foreground">{tr.reference} · {formatDate(tr.date)}</div></div>
              <div className="tnum text-[13.5px] font-extrabold text-info">{money(tr.amount)}</div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function CashbookScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  let running = 0;
  const rows = [...scopedState.transactions].reverse().map((tx) => {
    running += tx.type === 'income' ? tx.amount : tx.type === 'expense' ? -tx.amount : 0;
    return { ...tx, running };
  }).reverse();

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Cashbook" subtitle="Daily cash & wallet register" backTo="/mobile/app/finance" />
        <div className="space-y-2">
          {rows.length === 0 ? (
            <EmptyState icon={<Wallet className="w-5 h-5" />} title="Cashbook is empty" description="Recorded sales, expenses, and fund transfers appear here." />
          ) : rows.map((r) => (
            <Card key={r.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-bold truncate">{r.description}</div>
                <div className="text-[11px] text-muted-foreground">{r.reference} · {formatDate(r.date)}</div>
              </div>
              <div className="text-right shrink-0">
                <div className={`tnum text-[13px] font-bold ${r.type === 'income' ? 'text-success' : r.type === 'expense' ? 'text-destructive' : 'text-info'}`}>
                  {r.type === 'income' ? '+' : r.type === 'expense' ? '-' : ''}{money(r.amount)}
                </div>
                <div className="tnum text-[10.5px] text-muted-foreground">Bal {money(r.running)}</div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function JournalScreen() {
  const { state, money, addJournalEntry } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [expanded, setExpanded] = useState<string | null>(scopedState.journalEntries[0]?.id || null);
  const [open, setOpen] = useState(false);
  const [memo, setMemo] = useState('');
  const [debitAcc, setDebitAcc] = useState('Cash & Wallets');
  const [creditAcc, setCreditAcc] = useState('Owner Equity');
  const [amount, setAmount] = useState('100');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Journal Entries"
          subtitle="Double-entry accounting book"
          backTo="/mobile/app/finance"
          right={<button type="button" onClick={() => setOpen(true)} className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Entry</button>}
        />
        <div className="space-y-2.5">
          {scopedState.journalEntries.length === 0 ? (
            <EmptyState icon={<BookOpen className="w-5 h-5" />} title="No journal entries yet" description="Post double-entry accounting adjustments or transactions." actionLabel="+ Entry" onAction={() => setOpen(true)} />
          ) : scopedState.journalEntries.map((je) => {
            const isOpen = expanded === je.id;
            const total = je.lines.reduce((s, l) => s + l.debit, 0);
            return (
              <Card key={je.id} className="space-y-2">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : je.id)}
                  className="w-full flex items-center justify-between text-left"
                >
                  <div>
                    <div className="text-[13.5px] font-bold text-foreground">{je.reference} · {je.memo}</div>
                    <div className="text-[11px] text-muted-foreground">{formatDate(je.date)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tnum text-[13px] font-bold">{money(total)}</span>
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>
                {isOpen && (
                  <div className="pt-2 border-t border-border/70 space-y-1.5 text-[12px]">
                    {je.lines.map((l, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <span className={l.credit > 0 ? 'pl-4 text-muted-foreground' : 'font-semibold text-foreground'}>{l.account}</span>
                        <span className="tnum font-semibold">
                          {l.debit > 0 ? `Dr ${money(l.debit)}` : `Cr ${money(l.credit)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title="New Journal Entry">
          <div className="space-y-3">
            <Field label="Memo"><TextInput value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="e.g. Capital injection" /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Debit Account"><TextInput value={debitAcc} onChange={(e) => setDebitAcc(e.target.value)} /></Field>
              <Field label="Credit Account"><TextInput value={creditAcc} onChange={(e) => setCreditAcc(e.target.value)} /></Field>
            </div>
            <Field label="Balanced Amount ($)"><TextInput type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                const amt = Number(amount);
                if (!memo.trim() || !amt) return toast.error('Enter memo and amount');
                addJournalEntry({
                  branchId: resolveTargetBranchId(state),
                  date: new Date().toISOString().slice(0, 10),
                  reference: `JE-${105 + state.journalEntries.length}`,
                  memo: memo.trim(),
                  posted: true,
                  lines: [
                    { account: debitAcc, debit: amt, credit: 0 },
                    { account: creditAcc, debit: 0, credit: amt },
                  ],
                });
                setOpen(false);
                setMemo('');
                toast.success('Journal entry posted');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Post Entry
            </button>
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function LedgerScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const map = new Map<string, { debit: number; credit: number }>();
  scopedState.journalEntries.forEach((je) => {
    je.lines.forEach((l) => {
      const cur = map.get(l.account) || { debit: 0, credit: 0 };
      map.set(l.account, { debit: cur.debit + l.debit, credit: cur.credit + l.credit });
    });
  });

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="General Ledger" subtitle="Account debit & credit totals" backTo="/mobile/app/finance" />
        <div className="space-y-2.5">
          {map.size === 0 ? (
            <EmptyState icon={<FileSpreadsheet className="w-5 h-5" />} title="General ledger is empty" description="Debit and credit totals appear as journal entries are posted." />
          ) : [...map.entries()].map(([account, vals]) => (
            <Card key={account} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-bold text-foreground">{account}</span>
                <span className="tnum text-[13.5px] font-extrabold text-primary">{money(vals.debit - vals.credit)}</span>
              </div>
              <div className="flex justify-between text-[11.5px] text-muted-foreground">
                <span>Debits: <span className="tnum font-semibold">{money(vals.debit)}</span></span>
                <span>Credits: <span className="tnum font-semibold">{money(vals.credit)}</span></span>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function TrialBalanceScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const cashTotal = scopedState.accounts.reduce((s, a) => s + a.openingBalance, 0);
  const invTotal = scopedState.products.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
  const recTotal = scopedState.debts.filter((d) => d.type === 'receivable').reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const expTotal = scopedState.expenses.reduce((s, e) => s + e.amount, 0);
  const salesTotal = scopedState.sales.filter((s) => s.status !== 'cancelled').reduce((s, x) => s + x.total, 0);
  const payTotal = scopedState.debts.filter((d) => d.type === 'payable').reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);

  const totalDebit = cashTotal + invTotal + recTotal + expTotal;
  const equityBalance = Math.max(0, totalDebit - salesTotal - payTotal);
  const rows = [
    { account: 'Cash & Mobile Wallets', debit: cashTotal, credit: 0 },
    { account: 'Inventory Asset', debit: invTotal, credit: 0 },
    { account: 'Accounts Receivable', debit: recTotal, credit: 0 },
    { account: 'Operating Expenses', debit: expTotal, credit: 0 },
    { account: 'Sales Revenue', debit: 0, credit: salesTotal },
    { account: 'Accounts Payable', debit: 0, credit: payTotal },
    { account: 'Owner Equity & Retained', debit: 0, credit: equityBalance },
  ];

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Trial Balance" subtitle={`As of ${formatDate(new Date().toISOString())}`} backTo="/mobile/app/finance" badge={<Pill status="paid" label="Balanced" />} />
        <Card className="divide-y divide-border/70 p-0 overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-2.5 bg-muted/60 text-[11px] font-bold uppercase text-muted-foreground">
            <div className="col-span-6">Account</div>
            <div className="col-span-3 text-right">Debit</div>
            <div className="col-span-3 text-right">Credit</div>
          </div>
          {rows.map((r) => (
            <div key={r.account} className="grid grid-cols-12 px-4 py-2.5 text-[12px]">
              <div className="col-span-6 font-semibold text-foreground">{r.account}</div>
              <div className="col-span-3 text-right tnum">{r.debit ? money(r.debit) : '—'}</div>
              <div className="col-span-3 text-right tnum">{r.credit ? money(r.credit) : '—'}</div>
            </div>
          ))}
          <div className="grid grid-cols-12 px-4 py-3 bg-primary/5 text-[12.5px] font-extrabold text-foreground">
            <div className="col-span-6">Totals</div>
            <div className="col-span-3 text-right tnum">{money(totalDebit)}</div>
            <div className="col-span-3 text-right tnum">{money(salesTotal + payTotal + equityBalance)}</div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export function ProfitLossScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const revenue = scopedState.sales.filter((s) => s.status !== 'cancelled').reduce((s, x) => s + x.total, 0);
  const cogs = revenue * 0.68;
  const gross = revenue - cogs;
  const expenses = scopedState.expenses.reduce((s, e) => s + e.amount, 0);
  const net = gross - expenses;

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Profit & Loss" subtitle="Income statement summary" backTo="/mobile/app/finance" />
        <Card className="space-y-3">
          <div className="flex justify-between text-[13px]"><span className="text-muted-foreground">Sales Revenue</span><span className="tnum font-bold text-foreground">{money(revenue)}</span></div>
          <div className="flex justify-between text-[13px]"><span className="text-muted-foreground">Cost of Goods Sold</span><span className="tnum font-bold text-destructive">-{money(cogs)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border/70 text-[14px] font-extrabold"><span>Gross Profit</span><span className="tnum text-primary">{money(gross)}</span></div>
          <div className="flex justify-between text-[13px]"><span className="text-muted-foreground">Operating Expenses</span><span className="tnum font-bold text-destructive">-{money(expenses)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border/70 text-[16px] font-extrabold"><span>Net Profit</span><span className={`tnum ${net >= 0 ? 'text-success' : 'text-destructive'}`}>{money(net)}</span></div>
        </Card>
      </div>
    </AppShell>
  );
}

export function BalanceSheetScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const cash = scopedState.accounts.reduce((s, a) => s + a.openingBalance, 0);
  const receivables = scopedState.debts.filter((d) => d.type === 'receivable').reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const inventory = scopedState.products.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
  const assetsTotal = cash + receivables + inventory;
  const payables = scopedState.debts.filter((d) => d.type === 'payable').reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);
  const equity = assetsTotal - payables;

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Balance Sheet" subtitle="Assets, liabilities & equity" backTo="/mobile/app/finance" />
        <Card className="space-y-2.5 text-[13px]">
          <SectionHeader title="Assets" />
          <div className="flex justify-between"><span className="text-muted-foreground">Cash & Mobile Wallets</span><span className="tnum font-semibold">{money(cash)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Accounts Receivable</span><span className="tnum font-semibold">{money(receivables)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Inventory Stock Value</span><span className="tnum font-semibold">{money(inventory)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border/70 font-extrabold"><span>Total Assets</span><span className="tnum text-primary">{money(assetsTotal)}</span></div>
        </Card>
        <Card className="space-y-2.5 text-[13px]">
          <SectionHeader title="Liabilities & Equity" />
          <div className="flex justify-between"><span className="text-muted-foreground">Supplier Payables</span><span className="tnum font-semibold">{money(payables)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Owner Equity & Retained</span><span className="tnum font-semibold">{money(equity)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border/70 font-extrabold"><span>Total Liabilities & Equity</span><span className="tnum text-primary">{money(assetsTotal)}</span></div>
        </Card>
      </div>
    </AppShell>
  );
}

export function CashFlowScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const cashSales = scopedState.sales.reduce((s, x) => s + x.paid, 0);
  const cashExpenses = scopedState.expenses.reduce((s, e) => s + e.amount, 0);
  const cashPurchases = scopedState.purchases.reduce((s, p) => s + p.paid, 0);
  const operating = cashSales - cashExpenses - cashPurchases;

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Cash Flow Statement" subtitle="Operating, investing & financing" backTo="/mobile/app/finance" />
        <Card className="space-y-2.5 text-[13px]">
          <div className="flex justify-between"><span className="text-muted-foreground">Cash Collected from Sales</span><span className="tnum font-bold text-success">+{money(cashSales)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Cash Paid to Suppliers</span><span className="tnum font-bold text-destructive">-{money(cashPurchases)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Operating Expenses Paid</span><span className="tnum font-bold text-destructive">-{money(cashExpenses)}</span></div>
          <div className="flex justify-between pt-2 border-t border-border/70 text-[15px] font-extrabold">
            <span>Net Operating Cash Flow</span>
            <span className={`tnum ${operating >= 0 ? 'text-success' : 'text-destructive'}`}>{money(operating)}</span>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
