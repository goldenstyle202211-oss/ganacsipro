import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award, Edit3, Layers, Mail, MapPin, MessageSquare, Phone, Plus, Search,
  Trash2, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { DetailButton, MetricStrip, SpecListCard } from '@/src/components/DetailKit';
import {
  Avatar, Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader,
  Pill, ProgressBar, SectionHeader, Select, Sheet, StickyFooter, TabBar, Tag, TextArea, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { formatDate } from '@/src/lib/format';

export function CustomersScreen() {
  const { state, money } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [groupId, setGroupId] = useState('all');

  const getDebtBalance = (custId: string, opening: number) =>
    (isAllBranches ? opening : 0) + scopedState.debts.filter((d) => d.type === 'receivable' && d.partyId === custId).reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (groupId !== 'all' && c.groupId !== groupId) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.phone.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.customers, groupId, query]);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Customers"
          subtitle={`${state.customers.length} registered accounts`}
          backTo="/mobile/app/more"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/customers/add')}
              className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center gap-1.5 press"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          }
        />

        <TextInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4" />}
          placeholder="Search customer name or phone"
        />

        <Chips
          value={groupId}
          onChange={setGroupId}
          items={[
            { id: 'all', label: 'All Groups' },
            ...state.customerGroups.map((g) => ({ id: g.id, label: g.name })),
          ]}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="No customers found"
            description="Try a different filter or add a new customer."
            actionLabel="Add Customer"
            onAction={() => navigate('/mobile/app/customers/add')}
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((cust) => {
              const owed = getDebtBalance(cust.id, cust.openingBalance);
              const grp = state.customerGroups.find((g) => g.id === cust.groupId);
              return (
                <Card key={cust.id} onClick={() => navigate(`/mobile/app/customers/detail/${cust.id}`)} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={cust.name} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13.5px] font-bold text-foreground truncate">{cust.name}</span>
                        {grp && <Tag tone="primary">{grp.name}</Tag>}
                      </div>
                      <div className="text-[11.5px] text-muted-foreground truncate">
                        {cust.phone}{cust.email ? ` · ${cust.email}` : ''} · {cust.loyaltyPoints} pts
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`tnum text-[13px] font-bold ${owed > 0 ? 'text-warning' : 'text-success'}`}>
                      {owed > 0 ? money(owed) : 'Settled'}
                    </div>
                    <div className="text-[10px] text-muted-foreground">{owed > 0 ? 'Balance' : 'Clear'}</div>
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

export function CustomerFormScreen() {
  const { id } = useParams();
  const { state, upsertCustomer } = useAppStore();
  const navigate = useNavigate();

  const existing = id ? state.customers.find((c) => c.id === id) : undefined;
  const [name, setName] = useState(existing?.name || '');
  const [phone, setPhone] = useState(existing?.phone || '');
  const [email, setEmail] = useState(existing?.email || '');
  const [address, setAddress] = useState(existing?.address || '');
  const [groupId, setGroupId] = useState(existing?.groupId || state.customerGroups[0]?.id || '');
  const [openingBalance, setOpeningBalance] = useState(String(existing?.openingBalance ?? 0));
  const [creditLimit, setCreditLimit] = useState(String(existing?.creditLimit ?? 500));
  const [notes, setNotes] = useState(existing?.notes || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Customer name is required');
      return;
    }
    const saved = upsertCustomer({
      id: existing?.id,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim() || state.business.city || '',
      groupId,
      openingBalance: Number(openingBalance) || 0,
      creditLimit: Number(creditLimit) || 500,
      notes: notes.trim(),
      loyaltyPoints: existing?.loyaltyPoints ?? 0,
    });
    toast.success(existing ? 'Customer updated' : 'Customer created');
    navigate(`/mobile/app/customers/detail/${saved.id}`);
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={handleSave} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title={existing ? 'Edit Customer' : 'Add Customer'} subtitle="Contact & credit profile" backTo="/mobile/app/customers" />
        <Card className="space-y-3">
          <Field label="Full Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Halima Warsame" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252 63..." /></Field>
            <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@..." /></Field>
          </div>
          <Field label="Address"><TextInput value={address} onChange={(e) => setAddress(e.target.value)} placeholder="District, City" /></Field>
          <Field label="Customer Group">
            <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              {state.customerGroups.map((g) => (
                <option key={g.id} value={g.id}>{g.name} ({g.discount}% discount)</option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Opening Balance ($)"><TextInput type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} /></Field>
            <Field label="Credit Limit ($)"><TextInput type="number" step="1" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} /></Field>
          </div>
          <Field label="Notes"><TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferred payment or delivery notes" /></Field>
        </Card>
        <StickyFooter>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">
            {existing ? 'Update Customer' : 'Save Customer'}
          </button>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function CustomerDetailScreen() {
  const { id } = useParams();
  const { state, money, deleteCustomer } = useAppStore();
  const { scopedState, isAllBranches } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [tab, setTab] = useState('sales');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const cust = state.customers.find((c) => c.id === id);
  if (!cust) {
    return (
      <AppShell>
        <div className="p-4"><EmptyState icon={<Users className="w-5 h-5" />} title="Customer not found" description="Return to customer list." actionLabel="Back" onAction={() => navigate('/mobile/app/customers')} /></div>
      </AppShell>
    );
  }

  const grp = state.customerGroups.find((g) => g.id === cust.groupId);
  const sales = scopedState.sales.filter((s) => s.customerId === cust.id);
  const debts = scopedState.debts.filter((d) => d.type === 'receivable' && d.partyId === cust.id);
  const totalSpent = sales.reduce((s, x) => s + x.total, 0);
  const outstanding = (isAllBranches ? cust.openingBalance : 0) + debts.reduce((s, d) => s + Math.max(0, d.original - d.paid), 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title={cust.name}
          subtitle={cust.phone}
          backTo="/mobile/app/customers"
          right={
            <button
              type="button"
              onClick={() => navigate(`/mobile/app/customers/edit/${cust.id}`)}
              aria-label="Edit customer"
              className="w-11 h-11 rounded-full border border-border bg-card flex items-center justify-center press"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          }
        />

        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={cust.name} size="lg" />
              <div className="min-w-0">
                <div className="font-heading text-[16px] font-extrabold text-foreground truncate">{cust.name}</div>
                <div className="text-[12px] text-muted-foreground truncate mt-0.5">
                  {grp ? `${grp.name} · ${grp.discount}% off` : 'Standard Customer'}
                  {cust.address ? ` · ${cust.address}` : ''}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toast.info(`Calling ${cust.phone}`)}
                aria-label="Call customer"
                className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center press"
              >
                <Phone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toast.info(`SMS reminder queued for ${cust.name}`)}
                aria-label="Message customer"
                className="w-11 h-11 rounded-2xl bg-info/10 text-info flex items-center justify-center press"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </div>
          </div>

          {cust.creditLimit > 0 && (
            <div className="pt-3 border-t border-border/70 space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-muted-foreground">Credit Limit Usage</span>
                <span className="tnum font-bold text-foreground">
                  {money(outstanding)} / {money(cust.creditLimit)}
                </span>
              </div>
              <ProgressBar
                value={outstanding}
                max={Math.max(1, cust.creditLimit)}
                tone={outstanding > cust.creditLimit ? 'danger' : outstanding > cust.creditLimit * 0.75 ? 'warning' : 'success'}
              />
            </div>
          )}
        </Card>

        <MetricStrip
          items={[
            { label: 'Total Spent', value: money(totalSpent) },
            { label: 'Outstanding', value: money(outstanding), tone: outstanding > 0 ? 'warning' : 'success' },
            { label: 'Orders', value: sales.length },
            { label: 'Loyalty Pts', value: `${cust.loyaltyPoints}`, tone: 'primary' },
          ]}
        />

        <TabBar
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'sales', label: `Sales (${sales.length})` },
            { id: 'debts', label: `Debts (${debts.length})` },
            { id: 'notes', label: 'Profile & Notes' },
          ]}
        />

        {tab === 'sales' && (
          sales.length === 0 ? (
            <EmptyState icon={<Users className="w-5 h-5" />} title="No invoices yet" description="Sales billed to this customer appear here." />
          ) : (
            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-border/70">
                {sales.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigate(`/mobile/app/sales/detail/${s.id}`)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-muted/35 press"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-foreground font-mono">{s.number}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{formatDate(s.date)}</div>
                    </div>
                    <div className="text-right">
                      <div className="tnum text-[13px] font-bold text-foreground">{money(s.total)}</div>
                      <div className="mt-0.5"><Pill status={s.status} /></div>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          )
        )}

        {tab === 'debts' && (
          debts.length === 0 ? (
            <EmptyState icon={<Award className="w-5 h-5" />} title="No open debts" description="All invoices for this customer are settled." />
          ) : (
            <Card className="p-0 overflow-hidden">
              <div className="divide-y divide-border/70">
                {debts.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => navigate(`/mobile/app/debts/detail/${d.id}`)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-muted/35 press"
                  >
                    <div>
                      <div className="text-[13px] font-bold text-foreground font-mono">{d.reference}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Due {d.dueDate}</div>
                    </div>
                    <div className="text-right">
                      <div className="tnum text-[13px] font-bold text-warning">{money(d.original - d.paid)}</div>
                      <div className="text-[10.5px] text-muted-foreground">of {money(d.original)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          )
        )}

        {tab === 'notes' && (
          <SpecListCard
            title="Account Profile"
            rows={[
              { label: 'Phone', value: cust.phone },
              { label: 'Email', value: cust.email },
              { label: 'Address', value: cust.address },
              { label: 'Customer Group', value: grp ? `${grp.name} (${grp.discount}% off)` : 'Standard' },
              { label: 'Credit Limit', value: money(cust.creditLimit) },
              { label: 'Opening Balance', value: money(cust.openingBalance) },
            ]}
            note={cust.notes || 'No notes saved for this customer.'}
          />
        )}

        <DetailButton
          variant="danger"
          fullWidth
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Customer"
          onClick={() => setConfirmOpen(true)}
        />

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete customer?"
          description={`Remove ${cust.name} from your customer directory?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteCustomer(cust.id);
            toast.success('Customer deleted');
            navigate('/mobile/app/customers');
          }}
        />
      </div>
    </AppShell>
  );
}

export function CustomerGroupsScreen() {
  const { state, upsertCustomerGroup, deleteCustomerGroup } = useAppStore();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [discount, setDiscount] = useState('5');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const openAdd = () => {
    setEditId(undefined);
    setName('');
    setDiscount('5');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Customer Groups"
          subtitle="Pricing tiers & wholesale discounts"
          backTo="/mobile/app/more"
          right={
            <button type="button" onClick={openAdd} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">
              + Add
            </button>
          }
        />

        <div className="space-y-2.5">
          {state.customerGroups.length === 0 ? (
            <EmptyState icon={<Layers className="w-5 h-5" />} title="No customer groups yet" description="Create pricing tiers and wholesale discounts." actionLabel="+ Add Group" onAction={openAdd} />
          ) : state.customerGroups.map((g) => {
            const count = state.customers.filter((c) => c.groupId === g.id).length;
            return (
              <Card
                key={g.id}
                onClick={() => {
                  setEditId(g.id);
                  setName(g.name);
                  setDiscount(String(g.discount));
                  setOpen(true);
                }}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <IconBubble icon={<Layers className="w-4 h-4" />} tone="primary" />
                  <div>
                    <div className="text-[13.5px] font-bold text-foreground">{g.name}</div>
                    <div className="text-[11.5px] text-muted-foreground">{count} customers</div>
                  </div>
                </div>
                <Tag tone="success">{g.discount}% discount</Tag>
              </Card>
            );
          })}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title={editId ? 'Edit Group' : 'New Customer Group'}>
          <div className="space-y-3">
            <Field label="Group Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VIP Pharmacy" /></Field>
            <Field label="Default Discount (%)"><TextInput type="number" min="0" max="50" value={discount} onChange={(e) => setDiscount(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) return toast.error('Group name is required');
                upsertCustomerGroup({ id: editId, name: name.trim(), discount: Number(discount) || 0, color: resolveBrandTheme(state.business.brandTheme).primaryColor });
                setOpen(false);
                toast.success('Customer group saved');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Group
            </button>
            {editId && state.customerGroups.length > 1 && (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Group
              </button>
            )}
          </div>
        </Sheet>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete customer group?"
          description={`Remove "${name}"? Customers in this group will remain intact.`}
          confirmLabel="Delete"
          onConfirm={() => {
            if (editId) {
              deleteCustomerGroup(editId);
              toast.success('Customer group deleted');
            }
            setConfirmOpen(false);
            setOpen(false);
          }}
        />
      </div>
    </AppShell>
  );
}

export function LoyaltyScreen() {
  const { state, money } = useAppStore();
  const [pointsPerDollar, setPointsPerDollar] = useState('1');
  const [redeemValue, setRedeemValue] = useState('100');

  const topCustomers = [...state.customers].sort((a, b) => b.loyaltyPoints - a.loyaltyPoints);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Loyalty Program" subtitle="Points rules & top members" backTo="/mobile/app/more" />

        <Card className="space-y-3">
          <SectionHeader title="Earning & Redemption Rules" />
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Points per $1 spent">
              <TextInput type="number" min="1" value={pointsPerDollar} onChange={(e) => setPointsPerDollar(e.target.value)} />
            </Field>
            <Field label="Pts for $5 voucher">
              <TextInput type="number" min="10" value={redeemValue} onChange={(e) => setRedeemValue(e.target.value)} />
            </Field>
          </div>
          <button
            type="button"
            onClick={() => toast.success(`Loyalty rule updated: ${pointsPerDollar} pt/$1 · ${redeemValue} pts = $5`)}
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press"
          >
            Save Loyalty Rules
          </button>
        </Card>

        <SectionHeader title="Leaderboard" subtitle="Highest point balances" />
        <div className="space-y-2.5">
          {topCustomers.length === 0 ? (
            <EmptyState icon={<Award className="w-5 h-5" />} title="No loyalty members yet" description="Add customers and record sales to earn loyalty points." />
          ) : topCustomers.map((c, idx) => (
            <Card key={c.id} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-primary/10 text-primary text-[12px] font-extrabold flex items-center justify-center">
                  #{idx + 1}
                </div>
                <div>
                  <div className="text-[13px] font-bold text-foreground">{c.name}</div>
                  <div className="text-[11px] text-muted-foreground">{c.phone}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="tnum text-[13.5px] font-extrabold text-primary">{c.loyaltyPoints} pts</div>
                <div className="text-[10.5px] text-muted-foreground">≈ {money((c.loyaltyPoints / Math.max(1, Number(redeemValue))) * 5)}</div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
