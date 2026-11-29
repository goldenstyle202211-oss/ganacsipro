import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Landmark, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { bizDate, exportElementPdf } from '@/src/Business/lib/format';
import {
  BizButton, BizInput, BizSelect, KPICard, ModalDialog, PageHeader, StatusBadge,
} from '@/src/Business/components/ui/Primitives';
import { DataTable } from '@/src/Business/components/ui/DataTable';

export function CashbookPage() {
  const { app, fm, logAudit } = useBusiness();
  const { scopedState: s } = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const accountOptions = s.accounts.length > 0 ? s.accounts : app.state.accounts;
  const inflows = s.transactions.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
  const outflows = s.transactions.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
  const totalLiquidity = s.accounts.reduce((a, b) => a + b.openingBalance, 0);

  const [addOpen, setAddOpen] = useState(false);
  const [viewTx, setViewTx] = useState<typeof s.transactions[number] | null>(null);
  const [editTx, setEditTx] = useState<typeof s.transactions[number] | null>(null);
  const [delTx, setDelTx] = useState<typeof s.transactions[number] | null>(null);

  const [txType, setTxType] = useState<'income' | 'expense' | 'transfer'>('income');
  const [txAcc, setTxAcc] = useState(accountOptions[0]?.id || 'acc-cash');
  const [txAmount, setTxAmount] = useState('100');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));

  const openCreate = () => {
    setTxType('income');
    setTxAcc(accountOptions[0]?.id || 'acc-cash');
    setTxAmount('100');
    setTxDesc('');
    setTxDate(new Date().toISOString().slice(0, 10));
    setAddOpen(true);
  };

  const openEdit = (r: typeof s.transactions[number]) => {
    setEditTx(r);
    setTxType(r.type);
    setTxAcc(r.accountId);
    setTxAmount(String(r.amount));
    setTxDesc(r.description);
    setTxDate(r.date);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="FINANCE"
        title="Cashbook"
        subtitle="Daily chronological register of cash, Zaad, eDahab and bank entries."
        actions={
          <BizButton onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Entry
          </BizButton>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <KPICard title="Treasury Balance" value={fm(totalLiquidity)} subtitle="all wallets" icon={<Landmark className="h-4 w-4" />} tone="primary" />
        <KPICard title="Total Inflows" value={fm(inflows)} subtitle="receipts" icon={<BookOpen className="h-4 w-4" />} tone="success" />
        <KPICard title="Total Outflows" value={fm(outflows)} subtitle="payments" icon={<BookOpen className="h-4 w-4" />} tone="danger" />
        <KPICard title="Net Cashflow" value={fm(inflows - outflows)} subtitle="period net" icon={<Landmark className="h-4 w-4" />} tone="info" />
      </div>
      <DataTable
        rows={s.transactions}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.reference} ${r.description}`}
        filters={[
          {
            key: 'type',
            label: 'All types',
            options: [
              { label: 'Income', value: 'income' },
              { label: 'Expense', value: 'expense' },
              { label: 'Transfer', value: 'transfer' },
            ],
            predicate: (r, v) => r.type === v,
          },
          {
            key: 'account',
            label: 'All accounts',
            options: s.accounts.map((a) => ({ label: a.name, value: a.id })),
            predicate: (r, v) => r.accountId === v,
          },
        ]}
        onView={(r) => setViewTx(r)}
        onEdit={openEdit}
        onDelete={(r) => setDelTx(r)}
        columns={[
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'ref', label: 'Ref', sortValue: (r) => r.reference, render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'desc', label: 'Description', sortValue: (r) => r.description, render: (r) => r.description },
          { key: 'acc', label: 'Account', render: (r) => s.accounts.find((a) => a.id === r.accountId)?.name || r.accountId },
          { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type === 'income' ? 'paid' : r.type === 'transfer' ? 'info' : 'overdue'} label={r.type.toUpperCase()} /> },
          { key: 'amt', label: 'Amount', align: 'right', sortValue: (r) => r.amount, render: (r) => fm(r.amount) },
        ]}
      />

      <ModalDialog open={addOpen || Boolean(editTx)} onClose={() => { setAddOpen(false); setEditTx(null); }} title={editTx ? `Edit Entry · ${editTx.reference}` : 'New Cashbook Entry'}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editTx) {
              app.updateTransaction(editTx.id, {
                type: txType,
                accountId: txAcc,
                amount: Number(txAmount) || 0,
                description: txDesc,
                date: txDate,
              });
              toast.success('Cashbook entry updated');
              setEditTx(null);
            } else {
              app.addTransaction({
                type: txType,
                accountId: txAcc,
                amount: Number(txAmount) || 0,
                description: txDesc || 'Cashbook adjustment',
                date: txDate,
                reference: `TX-${100 + s.transactions.length}`,
                category: txType === 'income' ? 'Other Income' : txType === 'transfer' ? 'Transfer' : 'Operating Expense',
              });
              logAudit('Cashbook Entry', 'Finance', `${txType.toUpperCase()} ${fm(Number(txAmount) || 0)}`);
              toast.success('Cashbook entry added');
              setAddOpen(false);
            }
          }}
          className="space-y-3.5"
        >
          <BizSelect label="Type" value={txType} onChange={(e) => setTxType(e.target.value as any)}>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="transfer">Transfer</option>
          </BizSelect>
          <BizSelect label="Account" value={txAcc} onChange={(e) => setTxAcc(e.target.value)}>
            {accountOptions.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </BizSelect>
          <BizInput label="Description" value={txDesc} onChange={(e) => setTxDesc(e.target.value)} required />
          <BizInput label="Amount ($)" type="number" step="0.01" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} required />
          <BizInput label="Date" type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} required />
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => { setAddOpen(false); setEditTx(null); }}>Cancel</BizButton>
            <BizButton type="submit">{editTx ? 'Update Entry' : 'Save Entry'}</BizButton>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={Boolean(viewTx)} onClose={() => setViewTx(null)} title={`Cashbook · ${viewTx?.reference || ''}`}>
        {viewTx && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border p-3"><div className="gp-label">Date</div><div className="font-semibold">{bizDate(viewTx.date)}</div></div>
              <div className="rounded-xl border border-border p-3"><div className="gp-label">Amount</div><div className="font-semibold tabular">{fm(viewTx.amount)}</div></div>
              <div className="rounded-xl border border-border p-3 col-span-2"><div className="gp-label">Description</div><div className="font-medium">{viewTx.description}</div></div>
            </div>
            <div className="flex justify-end gap-2">
              <BizButton variant="outline" onClick={() => { const t = viewTx; setViewTx(null); openEdit(t); }}>Edit</BizButton>
              <BizButton onClick={() => setViewTx(null)}>Close</BizButton>
            </div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog open={Boolean(delTx)} onClose={() => setDelTx(null)} title="Delete Cashbook Entry" maxWidth="max-w-md">
        {delTx && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Delete transaction <strong>{delTx.reference}</strong>?</p>
            <div className="flex justify-end gap-2">
              <BizButton variant="outline" onClick={() => setDelTx(null)}>Cancel</BizButton>
              <BizButton variant="danger" onClick={() => { app.deleteTransaction(delTx.id); toast.success('Entry deleted'); setDelTx(null); }}>Delete</BizButton>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

export function JournalEntryPage() {
  const { app, fm, logAudit } = useBusiness();
  const { scopedState: s } = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const [memo, setMemo] = useState('');
  const [debitAcc, setDebitAcc] = useState('Cash & Wallets');
  const [creditAcc, setCreditAcc] = useState('Sales Revenue');
  const [amount, setAmount] = useState('150');

  const [viewJe, setViewJe] = useState<typeof s.journalEntries[number] | null>(null);
  const [editJe, setEditJe] = useState<typeof s.journalEntries[number] | null>(null);
  const [editMemo, setEditMemo] = useState('');
  const [editPosted, setEditPosted] = useState<'true' | 'false'>('true');
  const [delJe, setDelJe] = useState<typeof s.journalEntries[number] | null>(null);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0.01, Number(amount) || 0);
    app.addJournalEntry({
      date: new Date().toISOString().slice(0, 10),
      reference: `JE-${105 + s.journalEntries.length}`,
      memo: memo || `${debitAcc} / ${creditAcc}`,
      posted: true,
      lines: [
        { account: debitAcc, debit: val, credit: 0 },
        { account: creditAcc, debit: 0, credit: val },
      ],
    });
    logAudit('Journal Posted', 'Finance', `Posted ${fm(val)} (${debitAcc} → ${creditAcc})`);
    setMemo('');
    toast.success('Double-entry journal posted');
  };

  return (
    <div className="space-y-6">
      <PageHeader kicker="FINANCE" title="Journal Entries" subtitle="Post balanced double-entry accounting adjustments and accruals." />

      <form onSubmit={handlePost} className="gp-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <BizInput label="Debit Account" value={debitAcc} onChange={(e) => setDebitAcc(e.target.value)} required />
        <BizInput label="Credit Account" value={creditAcc} onChange={(e) => setCreditAcc(e.target.value)} required />
        <BizInput label="Amount ($)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        <BizInput label="Memo" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="Monthly adjustment..." />
        <BizButton type="submit">
          <Plus className="h-4 w-4" /> Post Entry
        </BizButton>
      </form>

      <DataTable
        rows={s.journalEntries}
        rowKey={(r) => r.id}
        searchText={(r) => `${r.reference} ${r.memo}`}
        filters={[
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Posted', value: 'posted' },
              { label: 'Draft', value: 'draft' },
            ],
            predicate: (r, v) => (r.posted ? 'posted' : 'draft') === v,
          },
        ]}
        onView={(r) => setViewJe(r)}
        onEdit={(r) => {
          setEditJe(r);
          setEditMemo(r.memo);
          setEditPosted(r.posted ? 'true' : 'false');
        }}
        onDelete={(r) => setDelJe(r)}
        columns={[
          { key: 'ref', label: 'Entry #', sortValue: (r) => r.reference, render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'memo', label: 'Memo', render: (r) => r.memo },
          { key: 'debit', label: 'Debit Total', align: 'right', render: (r) => fm(r.lines.reduce((a, b) => a + b.debit, 0)) },
          { key: 'credit', label: 'Credit Total', align: 'right', render: (r) => fm(r.lines.reduce((a, b) => a + b.credit, 0)) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.posted ? 'posted' : 'draft'} /> },
        ]}
      />

      <ModalDialog open={Boolean(viewJe)} onClose={() => setViewJe(null)} title={`Journal Entry · ${viewJe?.reference || ''}`}>
        {viewJe && (
          <div className="space-y-3 text-sm">
            <div className="text-muted-foreground">{bizDate(viewJe.date)} · {viewJe.memo}</div>
            <div className="divide-y divide-border border border-border rounded-xl">
              {viewJe.lines.map((l, idx) => (
                <div key={idx} className="p-3 flex justify-between">
                  <span className="font-medium">{l.account}</span>
                  <span className="tabular">{l.debit > 0 ? `DR ${fm(l.debit)}` : `CR ${fm(l.credit)}`}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end"><BizButton onClick={() => setViewJe(null)}>Close</BizButton></div>
          </div>
        )}
      </ModalDialog>

      <ModalDialog open={Boolean(editJe)} onClose={() => setEditJe(null)} title={`Edit Journal · ${editJe?.reference || ''}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editJe) return;
            app.updateJournalEntry(editJe.id, { memo: editMemo, posted: editPosted === 'true' });
            toast.success('Journal entry updated');
            setEditJe(null);
          }}
          className="space-y-3.5"
        >
          <BizInput label="Memo" value={editMemo} onChange={(e) => setEditMemo(e.target.value)} required />
          <BizSelect label="Status" value={editPosted} onChange={(e) => setEditPosted(e.target.value as 'true' | 'false')}>
            <option value="true">Posted</option>
            <option value="false">Draft</option>
          </BizSelect>
          <div className="flex justify-end gap-2 pt-2">
            <BizButton variant="outline" onClick={() => setEditJe(null)}>Cancel</BizButton>
            <BizButton type="submit">Update Journal</BizButton>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={Boolean(delJe)} onClose={() => setDelJe(null)} title="Delete Journal Entry" maxWidth="max-w-md">
        {delJe && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Delete journal entry <strong>{delJe.reference}</strong>?</p>
            <div className="flex justify-end gap-2">
              <BizButton variant="outline" onClick={() => setDelJe(null)}>Cancel</BizButton>
              <BizButton variant="danger" onClick={() => { app.deleteJournalEntry(delJe.id); toast.success('Journal deleted'); setDelJe(null); }}>Delete</BizButton>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

export function FinancialStatementPage({
  type,
}: {
  type: 'general-ledger' | 'trial-balance' | 'profit-loss' | 'balance-sheet' | 'cash-flow';
}) {
  const { app, fm, activeOrg } = useBusiness();
  const { scopedState: s, branchLabel, isAllBranches } = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const [addOpen, setAddOpen] = useState(false);
  const [glAcc, setGlAcc] = useState('Cash & Wallets');
  const [glCreditAcc, setGlCreditAcc] = useState('Sales Revenue');
  const [glAmt, setGlAmt] = useState('100');
  const [glMemo, setGlMemo] = useState('');
  const [viewLine, setViewLine] = useState<{ id: string; jeId: string; ref: string; date: string; memo: string; account: string; debit: number; credit: number } | null>(null);
  const [editLine, setEditLine] = useState<{ jeId: string; ref: string; memo: string } | null>(null);
  const [delLine, setDelLine] = useState<{ jeId: string; ref: string } | null>(null);

  const stats = useMemo(() => {
    const revenue = s.sales.filter((x) => x.status !== 'cancelled').reduce((a, b) => a + b.total, 0);
    const cogs = +(revenue * 0.64).toFixed(2);
    const grossProfit = +(revenue - cogs).toFixed(2);
    const opEx = s.expenses.reduce((a, b) => a + b.amount, 0);
    const netProfit = +(grossProfit - opEx).toFixed(2);
    const cash = s.accounts.reduce((a, b) => a + b.openingBalance, 0);
    const invVal = s.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
    const receivables = s.debts.filter((d) => d.type === 'receivable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
    const fixedAssets = s.assets.reduce((a, b) => a + b.currentValue, 0);
    const payables = s.debts.filter((d) => d.type === 'payable').reduce((a, b) => a + Math.max(0, b.original - b.paid), 0);
    return { revenue, cogs, grossProfit, opEx, netProfit, cash, invVal, receivables, fixedAssets, payables };
  }, [s]);

  const titles = {
    'general-ledger': 'General Ledger',
    'trial-balance': 'Trial Balance',
    'profit-loss': 'Profit & Loss Statement',
    'balance-sheet': 'Balance Sheet',
    'cash-flow': 'Cash Flow Statement',
  };

  if (type === 'general-ledger') {
    const lines = s.journalEntries.flatMap((je) =>
      je.lines.map((l, idx) => ({ id: `${je.id}-${idx}`, jeId: je.id, ref: je.reference, date: je.date, memo: je.memo, ...l }))
    );
    const accountsList = Array.from(new Set(lines.map((l) => l.account)));
    return (
      <div className="space-y-6">
        <PageHeader
          kicker="FINANCE"
          title="General Ledger"
          subtitle="Account-by-account posted debits and credits."
          actions={
            <BizButton onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Post Ledger Entry
            </BizButton>
          }
        />
        <DataTable
          rows={lines}
          rowKey={(r) => r.id}
          searchText={(r) => `${r.ref} ${r.account} ${r.memo}`}
          filters={[
            {
              key: 'account',
              label: 'All accounts',
              options: accountsList.map((a) => ({ label: a, value: a })),
              predicate: (r, v) => r.account === v,
            },
            {
              key: 'side',
              label: 'Debit / Credit',
              options: [
                { label: 'Debit > 0', value: 'debit' },
                { label: 'Credit > 0', value: 'credit' },
              ],
              predicate: (r, v) => (v === 'debit' ? r.debit > 0 : r.credit > 0),
            },
          ]}
          onView={(r) => setViewLine(r)}
          onEdit={(r) => setEditLine({ jeId: r.jeId, ref: r.ref, memo: r.memo })}
          onDelete={(r) => setDelLine({ jeId: r.jeId, ref: r.ref })}
          columns={[
            { key: 'ref', label: 'Journal #', sortValue: (r) => r.ref, render: (r) => <span className="font-semibold">{r.ref}</span> },
            { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
            { key: 'acc', label: 'Account', sortValue: (r) => r.account, render: (r) => r.account },
            { key: 'memo', label: 'Memo', render: (r) => r.memo },
            { key: 'deb', label: 'Debit', align: 'right', sortValue: (r) => r.debit, render: (r) => fm(r.debit) },
            { key: 'cred', label: 'Credit', align: 'right', sortValue: (r) => r.credit, render: (r) => fm(r.credit) },
          ]}
        />

        <ModalDialog open={addOpen} onClose={() => setAddOpen(false)} title="Post Ledger Entry">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Math.max(0.01, Number(glAmt) || 0);
              app.addJournalEntry({
                date: new Date().toISOString().slice(0, 10),
                reference: `JE-${105 + s.journalEntries.length}`,
                memo: glMemo || `${glAcc} / ${glCreditAcc}`,
                posted: true,
                lines: [
                  { account: glAcc, debit: val, credit: 0 },
                  { account: glCreditAcc, debit: 0, credit: val },
                ],
              });
              toast.success('Ledger entry posted');
              setAddOpen(false);
            }}
            className="space-y-3.5"
          >
            <BizInput label="Debit Account" value={glAcc} onChange={(e) => setGlAcc(e.target.value)} required />
            <BizInput label="Credit Account" value={glCreditAcc} onChange={(e) => setGlCreditAcc(e.target.value)} required />
            <BizInput label="Amount ($)" type="number" step="0.01" value={glAmt} onChange={(e) => setGlAmt(e.target.value)} required />
            <BizInput label="Memo" value={glMemo} onChange={(e) => setGlMemo(e.target.value)} required />
            <div className="flex justify-end gap-2 pt-2">
              <BizButton variant="outline" onClick={() => setAddOpen(false)}>Cancel</BizButton>
              <BizButton type="submit">Post Entry</BizButton>
            </div>
          </form>
        </ModalDialog>

        <ModalDialog open={Boolean(viewLine)} onClose={() => setViewLine(null)} title={`Ledger Line · ${viewLine?.ref || ''}`}>
          {viewLine && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border p-3"><div className="gp-label">Account</div><div className="font-semibold">{viewLine.account}</div></div>
                <div className="rounded-xl border border-border p-3"><div className="gp-label">Date</div><div className="font-semibold">{bizDate(viewLine.date)}</div></div>
                <div className="rounded-xl border border-border p-3"><div className="gp-label">Debit</div><div className="font-semibold tabular">{fm(viewLine.debit)}</div></div>
                <div className="rounded-xl border border-border p-3"><div className="gp-label">Credit</div><div className="font-semibold tabular">{fm(viewLine.credit)}</div></div>
              </div>
              <div className="flex justify-end"><BizButton onClick={() => setViewLine(null)}>Close</BizButton></div>
            </div>
          )}
        </ModalDialog>

        <ModalDialog open={Boolean(editLine)} onClose={() => setEditLine(null)} title={`Edit Journal · ${editLine?.ref || ''}`}>
          {editLine && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                app.updateJournalEntry(editLine.jeId, { memo: editLine.memo });
                toast.success('Ledger memo updated');
                setEditLine(null);
              }}
              className="space-y-3.5"
            >
              <BizInput label="Memo" value={editLine.memo} onChange={(e) => setEditLine({ ...editLine, memo: e.target.value })} required />
              <div className="flex justify-end gap-2 pt-2">
                <BizButton variant="outline" onClick={() => setEditLine(null)}>Cancel</BizButton>
                <BizButton type="submit">Save</BizButton>
              </div>
            </form>
          )}
        </ModalDialog>

        <ModalDialog open={Boolean(delLine)} onClose={() => setDelLine(null)} title="Delete Journal Entry" maxWidth="max-w-md">
          {delLine && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Delete journal entry <strong>{delLine.ref}</strong> and its ledger lines?</p>
              <div className="flex justify-end gap-2">
                <BizButton variant="outline" onClick={() => setDelLine(null)}>Cancel</BizButton>
                <BizButton variant="danger" onClick={() => { app.deleteJournalEntry(delLine.jeId); toast.success('Journal removed'); setDelLine(null); }}>Delete</BizButton>
              </div>
            </div>
          )}
        </ModalDialog>
      </div>
    );
  }

  const rowsByType: Record<string, { section: string; label: string; amount: number; bold?: boolean }[]> = {
    'trial-balance': [
      { section: 'Assets (Debit)', label: 'Cash, Zaad, eDahab & Bank', amount: stats.cash },
      { section: 'Assets (Debit)', label: 'Inventory on Hand', amount: stats.invVal },
      { section: 'Assets (Debit)', label: 'Accounts Receivable', amount: stats.receivables },
      { section: 'Assets (Debit)', label: 'Property & Equipment', amount: stats.fixedAssets },
      { section: 'Liabilities & Revenue (Credit)', label: 'Accounts Payable', amount: stats.payables },
      { section: 'Liabilities & Revenue (Credit)', label: 'Sales Revenue', amount: stats.revenue },
      { section: 'Expenses (Debit)', label: 'Operating Expenses', amount: stats.opEx },
    ],
    'profit-loss': [
      { section: 'Income', label: 'Sales Revenue', amount: stats.revenue },
      { section: 'Cost of Goods Sold', label: 'Cost of Inventory Sold', amount: -stats.cogs },
      { section: 'Gross Margin', label: 'Gross Profit', amount: stats.grossProfit, bold: true },
      { section: 'Expenses', label: 'Operating & Administrative Expenses', amount: -stats.opEx },
      { section: 'Bottom Line', label: 'Net Operating Profit', amount: stats.netProfit, bold: true },
    ],
    'balance-sheet': [
      { section: 'Current Assets', label: 'Cash & Wallets', amount: stats.cash },
      { section: 'Current Assets', label: 'Inventory Valuation', amount: stats.invVal },
      { section: 'Current Assets', label: 'Accounts Receivable', amount: stats.receivables },
      { section: 'Non-Current Assets', label: 'Fixed Assets (Net Book Value)', amount: stats.fixedAssets },
      { section: 'Total Assets', label: 'Total Assets', amount: stats.cash + stats.invVal + stats.receivables + stats.fixedAssets, bold: true },
      { section: 'Liabilities', label: 'Accounts Payable', amount: stats.payables },
      { section: 'Equity', label: 'Retained Earnings & Capital', amount: stats.cash + stats.invVal + stats.receivables + stats.fixedAssets - stats.payables, bold: true },
    ],
    'cash-flow': [
      { section: 'Operating Activities', label: 'Cash Collected from Customers', amount: s.sales.reduce((a, b) => a + b.paid, 0) },
      { section: 'Operating Activities', label: 'Payments to Suppliers', amount: -s.purchases.reduce((a, b) => a + b.paid, 0) },
      { section: 'Operating Activities', label: 'Operating Expense Outflows', amount: -stats.opEx },
      { section: 'Closing Cash', label: 'Ending Cash & Mobile Wallets', amount: stats.cash, bold: true },
    ],
  };

  const rows = rowsByType[type] || [];

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="FINANCIAL STATEMENTS"
        title={titles[type]}
        subtitle={`${activeOrg.name}${isAllBranches ? '' : ` · ${branchLabel}`} · Generated live from posted sales, purchases, expenses & balances.`}
        actions={
          <BizButton variant="outline" onClick={() => exportElementPdf('biz-statement', `${type}.pdf`)}>
            <Download className="h-4 w-4" /> Export PDF
          </BizButton>
        }
      />

      <div id="biz-statement" className="gp-card p-6 divide-y divide-border">
        {rows.map((r, i) => (
          <div key={i} className={`py-3.5 flex items-center justify-between ${r.bold ? 'font-bold text-foreground bg-muted/35 px-3 rounded-lg' : 'text-sm'}`}>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{r.section}</div>
              <div>{r.label}</div>
            </div>
            <div className={`tabular ${r.amount < 0 ? 'text-rose-600' : 'text-foreground'}`}>{fm(r.amount)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
