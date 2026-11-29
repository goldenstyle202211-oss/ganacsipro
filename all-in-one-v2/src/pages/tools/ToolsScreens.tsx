import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bell, Briefcase, Calendar, Check, CheckSquare, Plus, Search, ShieldCheck,
  Trash2, Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, Chips, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader, Pill, SectionHeader,
  Select, Sheet, StickyFooter, Tag, TextArea, TextInput,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { formatDate } from '@/src/lib/format';
import { Asset, Booking, TaskItem } from '@/src/types/store';
import { DetailButton, DetailHero, DetailSectionTitle, SpecListCard } from '@/src/components/DetailKit';

export function AssetsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const filtered = scopedState.assets.filter((a) => !query.trim() || a.name.toLowerCase().includes(query.toLowerCase()) || a.code.toLowerCase().includes(query.toLowerCase()));
  const totalValue = scopedState.assets.reduce((s, a) => s + a.currentValue, 0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Business Assets"
          subtitle={`${scopedState.assets.length} registered assets`}
          backTo="/mobile/app/more"
          right={<button type="button" onClick={() => navigate('/mobile/app/assets/add')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>}
        />
        <Card className="flex items-center justify-between">
          <div><div className="text-[10.5px] font-bold uppercase text-muted-foreground">Current Book Value</div><div className="tnum font-heading text-[20px] font-extrabold">{money(totalValue)}</div></div>
          <div className="flex gap-2">
            <button type="button" onClick={() => navigate('/mobile/app/assets/maintenance')} className="px-2.5 py-1.5 rounded-xl bg-muted text-[11px] font-bold press">Service</button>
            <button type="button" onClick={() => navigate('/mobile/app/assets/warranties')} className="px-2.5 py-1.5 rounded-xl bg-muted text-[11px] font-bold press">Warranty</button>
          </div>
        </Card>
        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<Search className="w-4 h-4" />} placeholder="Search asset name or code" />
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <EmptyState icon={<Briefcase className="w-5 h-5" />} title="No business assets" description="Register equipment, vehicles, and store fixtures." actionLabel="Add Asset" onAction={() => navigate('/mobile/app/assets/add')} />
          ) : filtered.map((a) => (
            <Card key={a.id} onClick={() => navigate(`/mobile/app/assets/detail/${a.id}`)} className="flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-bold">{a.name}</div>
                <div className="text-[11px] text-muted-foreground">{a.code} · {a.category} · {a.assignedTo}</div>
              </div>
              <div className="text-right">
                <div className="tnum text-[13.5px] font-extrabold">{money(a.currentValue)}</div>
                <Pill status={a.condition} />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function AssetFormScreen() {
  const { id } = useParams();
  const { state, upsertAsset } = useAppStore();
  const navigate = useNavigate();
  const existing = id ? state.assets.find((a) => a.id === id) : undefined;

  const [name, setName] = useState(existing?.name || '');
  const [code, setCode] = useState(existing?.code || `AST-${10 + state.assets.length}`);
  const [category, setCategory] = useState<Asset['category']>(existing?.category || 'Equipment');
  const [cost, setCost] = useState(String(existing?.cost ?? 500));
  const [currentValue, setCurrentValue] = useState(String(existing?.currentValue ?? 500));
  const [assignedTo, setAssignedTo] = useState(existing?.assignedTo || 'Main Branch');
  const [condition, setCondition] = useState<Asset['condition']>(existing?.condition || 'Excellent');
  const [warrantyExpiry, setWarrantyExpiry] = useState(
    existing?.warrantyExpiry || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Asset name required');
    upsertAsset({
      id: existing?.id,
      name: name.trim(),
      code,
      category,
      purchaseDate: existing?.purchaseDate || new Date().toISOString().slice(0, 10),
      cost: Number(cost) || 0,
      currentValue: Number(currentValue) || 0,
      assignedTo,
      branchId: resolveTargetBranchId(state, existing?.branchId),
      condition,
      maintenanceSchedule: existing?.maintenanceSchedule || 'Quarterly',
      warrantyExpiry,
      notes: existing?.notes || '',
    });
    toast.success(existing ? 'Asset updated' : 'Asset added');
    navigate('/mobile/app/assets');
  };

  return (
    <AppShell hideBottomNav>
      <form onSubmit={submit} className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title={existing ? 'Edit Asset' : 'Add Asset'} subtitle="Equipment & fixed property" backTo="/mobile/app/assets" />
        <Card className="space-y-3">
          <Field label="Asset Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Barcode Scanner" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Asset Code"><TextInput value={code} onChange={(e) => setCode(e.target.value)} /></Field>
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value as Asset['category'])}>
                {(['Vehicles', 'Equipment', 'IT Equipment', 'Fixtures', 'Furniture'] as Asset['category'][]).map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Purchase Cost ($)"><TextInput type="number" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
            <Field label="Current Value ($)"><TextInput type="number" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Condition">
              <Select value={condition} onChange={(e) => setCondition(e.target.value as Asset['condition'])}>
                {(['Excellent', 'Good', 'Needs service', 'Poor'] as Asset['condition'][]).map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Warranty Expiry"><TextInput type="date" value={warrantyExpiry} onChange={(e) => setWarrantyExpiry(e.target.value)} /></Field>
          </div>
          <Field label="Assigned To"><TextInput value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Asset</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function AssetDetailScreen() {
  const { id } = useParams();
  const { state, money, deleteAsset } = useAppStore();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const asset = state.assets.find((a) => a.id === id);
  if (!asset) {
    return (
      <AppShell><div className="p-4"><EmptyState icon={<Briefcase className="w-5 h-5" />} title="Asset not found" description="Return to assets." actionLabel="Back" onAction={() => navigate('/mobile/app/assets')} /></div></AppShell>
    );
  }
  const maintLogs = state.maintenance.filter((m) => m.assetId === asset.id);
  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader
          title={asset.name}
          subtitle={asset.code}
          backTo="/mobile/app/assets"
          badge={<Pill status={asset.condition} />}
        />

        <DetailHero
          tone="surface"
          kicker={asset.category}
          value={money(asset.currentValue)}
          subLabel="Purchase Cost"
          subValue={money(asset.cost)}
          meta={
            <>
              <span className="font-mono">{asset.code}</span>
              <span>·</span>
              <span>Assigned: {asset.assignedTo}</span>
            </>
          }
        />

        <SpecListCard
          title="Asset Specifications"
          rows={[
            { label: 'Asset Code', value: asset.code, mono: true },
            { label: 'Category', value: asset.category },
            { label: 'Condition', value: <Pill status={asset.condition} /> },
            { label: 'Purchase Date', value: formatDate(asset.purchaseDate) },
            { label: 'Warranty Expiry', value: asset.warrantyExpiry },
            { label: 'Service Schedule', value: asset.maintenanceSchedule || 'Quarterly' },
            { label: 'Assigned To', value: asset.assignedTo },
            { label: 'Current Value', value: money(asset.currentValue), highlight: 'primary' },
          ]}
          note={asset.notes}
        />

        <DetailSectionTitle title="Maintenance History" meta={`${maintLogs.length} ${maintLogs.length === 1 ? 'log' : 'logs'}`} />
        {maintLogs.length === 0 ? (
          <EmptyState icon={<Wrench className="w-5 h-5" />} title="No maintenance logs" description="Service and repair records for this asset appear here." />
        ) : (
          <Card className="p-0 overflow-hidden divide-y divide-border/70">
            {maintLogs.map((m) => (
              <div key={m.id} className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-foreground">{m.type} · {m.technician}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {formatDate(m.date)}{m.notes ? ` · ${m.notes}` : ''}
                  </div>
                </div>
                <div className="tnum text-[13.5px] font-extrabold text-foreground shrink-0">{money(m.cost)}</div>
              </div>
            ))}
          </Card>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            label="Edit Asset"
            variant="outline"
            fullWidth
            onClick={() => navigate(`/mobile/app/assets/edit/${asset.id}`)}
          />
          <DetailButton
            icon={<Trash2 className="w-4 h-4" />}
            label="Delete"
            variant="danger"
            fullWidth
            onClick={() => setConfirmOpen(true)}
          />
        </div>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete asset?"
          description={`Remove ${asset.name} (${asset.code}) from fixed assets?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteAsset(asset.id);
            toast.success('Asset deleted');
            navigate('/mobile/app/assets');
          }}
        />
      </div>
    </AppShell>
  );
}

export function MaintenanceScreen() {
  const { state, money, addMaintenance, upsertMaintenance, deleteMaintenance } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [assetId, setAssetId] = useState(scopedState.assets[0]?.id || '');
  const [type, setType] = useState<'Service' | 'Repair' | 'Inspection'>('Service');
  const [cost, setCost] = useState('45');
  const [technician, setTechnician] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const openAdd = () => {
    setEditId(undefined);
    setAssetId(scopedState.assets[0]?.id || '');
    setType('Service');
    setCost('45');
    setTechnician('');
    setDate(new Date().toISOString().slice(0, 10));
    setNotes('');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Asset Maintenance" subtitle="Service & repair history" backTo="/mobile/app/assets" right={<button type="button" onClick={openAdd} className="px-3 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Log</button>} />
        <div className="space-y-2.5">
          {scopedState.maintenance.length === 0 ? (
            <EmptyState icon={<Wrench className="w-5 h-5" />} title="No maintenance logs" description="Track equipment repairs and servicing costs here." actionLabel="+ Log Service" onAction={openAdd} />
          ) : scopedState.maintenance.map((m) => (
            <Card
              key={m.id}
              onClick={() => {
                setEditId(m.id);
                setAssetId(m.assetId);
                setType((m.type as 'Service' | 'Repair' | 'Inspection') || 'Service');
                setCost(String(m.cost));
                setTechnician(m.technician);
                setDate(m.date.slice(0, 10));
                setNotes(m.notes || '');
                setOpen(true);
              }}
              className="flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">{m.assetName}</div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {m.type} · {m.technician} · {formatDate(m.date)}
                  {m.notes ? ` · ${m.notes}` : ''}
                </div>
              </div>
              <div className="tnum text-[13.5px] font-bold shrink-0">{money(m.cost)}</div>
            </Card>
          ))}
        </div>
        <Sheet open={open} onOpenChange={setOpen} title={editId ? 'Edit Maintenance Record' : 'Log Maintenance'}>
          <div className="space-y-3">
            <Field label="Asset">
              <Select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                {scopedState.assets.length === 0 && <option value="">No assets yet</option>}
                {scopedState.assets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Type">
                <Select value={type} onChange={(e) => setType(e.target.value as 'Service' | 'Repair' | 'Inspection')}>
                  <option value="Service">Service</option>
                  <option value="Repair">Repair</option>
                  <option value="Inspection">Inspection</option>
                </Select>
              </Field>
              <Field label="Date"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Cost ($)"><TextInput type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
              <Field label="Technician"><TextInput value={technician} onChange={(e) => setTechnician(e.target.value)} placeholder="Technician or garage" /></Field>
            </div>
            <Field label="Notes"><TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
            <button
              type="button"
              onClick={() => {
                const targetAssetId = assetId || scopedState.assets[0]?.id || state.assets[0]?.id;
                const a = state.assets.find((x) => x.id === targetAssetId);
                if (!a) {
                  toast.error('Add an asset first');
                  return;
                }
                const payload = {
                  assetId: a.id,
                  assetName: a.name,
                  date: date || new Date().toISOString().slice(0, 10),
                  type,
                  cost: Number(cost) || 0,
                  technician: technician || 'In-house',
                  notes,
                };
                if (editId) {
                  upsertMaintenance({ id: editId, ...payload });
                  toast.success('Maintenance updated');
                } else {
                  addMaintenance(payload);
                  toast.success('Maintenance logged');
                }
                setOpen(false);
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              {editId ? 'Update Record' : 'Save Record'}
            </button>
            {editId && (
              <button
                type="button"
                onClick={() => {
                  deleteMaintenance(editId);
                  setOpen(false);
                  toast.success('Maintenance deleted');
                }}
                className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Record
              </button>
            )}
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function WarrantiesScreen() {
  const { state } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Warranties" subtitle="Coverage expiry tracker" backTo="/mobile/app/assets" />
        <div className="space-y-2.5">
          {scopedState.assets.length === 0 ? (
            <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title="No warranty records" description="Asset warranty expiration dates appear here once assets are added." />
          ) : scopedState.assets.map((a) => {
            const expired = a.warrantyExpiry < new Date().toISOString().slice(0, 10);
            return (
              <Card key={a.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <IconBubble icon={<ShieldCheck className="w-4 h-4" />} tone={expired ? 'warning' : 'success'} />
                  <div><div className="text-[13.5px] font-bold">{a.name}</div><div className="text-[11px] text-muted-foreground">{a.code} · Expires {a.warrantyExpiry}</div></div>
                </div>
                <Tag tone={expired ? 'danger' : 'success'}>{expired ? 'Expired' : 'Covered'}</Tag>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function ServicesScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Services" subtitle={`${scopedState.services.length} bookable services`} backTo="/mobile/app/more" right={<button type="button" onClick={() => navigate('/mobile/app/services/add')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>} />
        <div className="space-y-2.5">
          {scopedState.services.length === 0 ? (
            <EmptyState icon={<Wrench className="w-5 h-5" />} title="No services configured" description="Add billable or bookable services offered by your business." actionLabel="Add Service" onAction={() => navigate('/mobile/app/services/add')} />
          ) : scopedState.services.map((s) => {
            const staff = state.employees.find((e) => e.id === s.employeeId)?.name;
            return (
              <Card key={s.id} onClick={() => navigate(`/mobile/app/services/edit/${s.id}`)} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold truncate">{s.name}</div>
                  <div className="text-[11.5px] text-muted-foreground truncate">
                    {s.category} · {s.duration} mins{staff ? ` · ${staff}` : ''}
                  </div>
                </div>
                <div className="tnum text-[14px] font-extrabold text-primary shrink-0">{money(s.price)}</div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function ServiceFormScreen() {
  const { id } = useParams();
  const { state, upsertService, deleteService } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const staffOptions = scopedState.employees.length > 0 ? scopedState.employees : state.employees;
  const navigate = useNavigate();
  const existing = id ? state.services.find((s) => s.id === id) : undefined;
  const [name, setName] = useState(existing?.name || '');
  const [category, setCategory] = useState(existing?.category || 'Delivery');
  const [price, setPrice] = useState(String(existing?.price ?? 15));
  const [duration, setDuration] = useState(String(existing?.duration ?? 45));
  const [employeeId, setEmployeeId] = useState(existing?.employeeId || staffOptions[0]?.id || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return toast.error('Service name required');
          upsertService({
            id: existing?.id,
            name: name.trim(),
            category,
            price: Number(price) || 0,
            duration: Number(duration) || 30,
            employeeId,
            branchId: resolveTargetBranchId(state, existing?.branchId),
            description,
          });
          toast.success(existing ? 'Service updated' : 'Service saved');
          navigate('/mobile/app/services');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title={existing ? 'Edit Service' : 'Add Service'} subtitle="Configure service rate & duration" backTo="/mobile/app/services" />
        <Card className="space-y-3">
          <Field label="Service Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Same-day Delivery" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Category"><TextInput value={category} onChange={(e) => setCategory(e.target.value)} /></Field>
            <Field label="Assigned Staff">
              <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Any Staff</option>
                {staffOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Price ($)"><TextInput type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
            <Field label="Duration (mins)"><TextInput type="number" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
          </div>
          <Field label="Description"><TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </Card>
        {existing && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="w-full py-3 rounded-2xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
          >
            <Trash2 className="w-4 h-4" />
            Delete Service
          </button>
        )}
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">{existing ? 'Update Service' : 'Save Service'}</button></StickyFooter>
      </form>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete service?"
        description={`Remove "${existing?.name}" from your service catalog?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (existing) {
            deleteService(existing.id);
            toast.success('Service deleted');
            navigate('/mobile/app/services');
          }
        }}
      />
    </AppShell>
  );
}

export function BookingsScreen() {
  const { state, money } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Bookings" subtitle={`${scopedState.bookings.length} scheduled appointments`} backTo="/mobile/app/more" right={<button type="button" onClick={() => navigate('/mobile/app/bookings/add')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Book</button>} />
        <div className="space-y-2.5">
          {scopedState.bookings.length === 0 ? (
            <EmptyState icon={<Calendar className="w-5 h-5" />} title="No bookings yet" description="Schedule customer appointments and service jobs." actionLabel="New Booking" onAction={() => navigate('/mobile/app/bookings/add')} />
          ) : scopedState.bookings.map((b) => {
            const cust = state.customers.find((c) => c.id === b.customerId);
            const srv = state.services.find((s) => s.id === b.serviceId);
            return (
              <Card key={b.id} onClick={() => navigate(`/mobile/app/bookings/detail/${b.id}`)} className="flex items-center justify-between">
                <div>
                  <div className="text-[13.5px] font-bold">{srv?.name || 'Service'}</div>
                  <div className="text-[11.5px] text-muted-foreground">{cust?.name || 'Customer'} · {b.date} {b.time}</div>
                </div>
                <div className="text-right">
                  <div className="tnum text-[13.5px] font-bold">{money(b.price)}</div>
                  <Pill status={b.status} />
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

export function BookingFormScreen() {
  const { id } = useParams();
  const { state, upsertBooking } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const serviceOptions = scopedState.services.length > 0 ? scopedState.services : state.services;
  const staffOptions = scopedState.employees.length > 0 ? scopedState.employees : state.employees;
  const navigate = useNavigate();
  const existing = id ? state.bookings.find((b) => b.id === id) : undefined;
  const [customerId, setCustomerId] = useState(existing?.customerId || state.customers[0]?.id || '');
  const [serviceId, setServiceId] = useState(existing?.serviceId || serviceOptions[0]?.id || '');
  const [employeeId, setEmployeeId] = useState(existing?.employeeId || staffOptions[0]?.id || '');
  const [date, setDate] = useState(existing?.date || new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(existing?.time || '10:30');
  const [status, setStatus] = useState<Booking['status']>(existing?.status || 'scheduled');
  const [notes, setNotes] = useState(existing?.notes || '');

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const srv = state.services.find((s) => s.id === serviceId);
          upsertBooking({
            id: existing?.id,
            customerId,
            serviceId,
            branchId: resolveTargetBranchId(state, existing?.branchId),
            date,
            time,
            employeeId,
            price: srv?.price ?? existing?.price ?? 15,
            notes,
            status,
          });
          toast.success(existing ? 'Booking updated' : 'Booking saved');
          navigate('/mobile/app/bookings');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title={existing ? 'Edit Booking' : 'New Booking'} subtitle="Schedule service appointment" backTo="/mobile/app/bookings" />
        <Card className="space-y-3">
          <Field label="Customer"><Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>{state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Service"><Select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>{serviceOptions.map((s) => <option key={s.id} value={s.id}>{s.name} (${s.price})</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Assigned Staff">
              <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Any Staff</option>
                {staffOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as Booking['status'])}>
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Date"><TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Time"><TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          </div>
          <Field label="Notes"><TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Booking</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function BookingDetailScreen() {
  const { id } = useParams();
  const { state, money, upsertBooking, deleteBooking } = useAppStore();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const bk = state.bookings.find((b) => b.id === id);
  if (!bk) {
    return <AppShell><div className="p-4"><EmptyState icon={<Calendar className="w-5 h-5" />} title="Booking not found" description="Back to bookings." actionLabel="Back" onAction={() => navigate('/mobile/app/bookings')} /></div></AppShell>;
  }
  const cust = state.customers.find((c) => c.id === bk.customerId);
  const srv = state.services.find((s) => s.id === bk.serviceId);
  const staff = state.employees.find((e) => e.id === bk.employeeId);

  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader title={srv?.name || 'Booking'} subtitle={`${bk.date} · ${bk.time}`} backTo="/mobile/app/bookings" badge={<Pill status={bk.status} />} />

        <DetailHero
          tone="surface"
          kicker="Service Booking"
          value={money(bk.price)}
          subLabel="Duration"
          subValue={srv ? `${srv.duration} mins` : '—'}
          meta={
            <>
              <span>{cust?.name || 'Customer'}</span>
              <span>·</span>
              <span>{bk.date}</span>
              <span>·</span>
              <span>{bk.time}</span>
            </>
          }
        />

        <SpecListCard
          title="Appointment Details"
          rows={[
            { label: 'Service', value: srv?.name || 'Service' },
            { label: 'Customer', value: cust?.name || 'Customer' },
            { label: 'Assigned Staff', value: staff?.name || 'Unassigned' },
            { label: 'Date', value: bk.date },
            { label: 'Time', value: bk.time },
            ...(srv ? [{ label: 'Duration', value: `${srv.duration} mins` }] : []),
            { label: 'Service Fee', value: money(bk.price), highlight: 'primary' as const },
          ]}
          note={bk.notes}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            icon={<Check className="w-4 h-4" />}
            label="Mark Completed"
            variant="success"
            fullWidth
            onClick={() => {
              upsertBooking({ ...bk, status: 'completed' });
              toast.success('Marked completed');
            }}
          />
          <DetailButton
            label="Edit"
            variant="outline"
            fullWidth
            onClick={() => navigate(`/mobile/app/bookings/edit/${bk.id}`)}
          />
        </div>
        <DetailButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Booking"
          variant="danger"
          fullWidth
          onClick={() => setConfirmOpen(true)}
        />
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete booking?"
          description={`Cancel and remove ${srv?.name || 'this booking'} on ${bk.date}?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteBooking(bk.id);
            toast.success('Booking deleted');
            navigate('/mobile/app/bookings');
          }}
        />
      </div>
    </AppShell>
  );
}

export function TasksScreen() {
  const { state, upsertTask } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const navigate = useNavigate();
  const [status, setStatus] = useState('all');
  const filtered = scopedState.tasks.filter((t) => status === 'all' || t.status === status);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Tasks" subtitle={`${scopedState.tasks.filter((t) => t.status !== 'done').length} open tasks`} backTo="/mobile/app/more" right={<button type="button" onClick={() => navigate('/mobile/app/tasks/add')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Task</button>} />
        <Chips value={status} onChange={setStatus} items={[{ id: 'all', label: 'All' }, { id: 'todo', label: 'To Do' }, { id: 'in_progress', label: 'In Progress' }, { id: 'done', label: 'Done' }]} />
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <EmptyState icon={<CheckSquare className="w-5 h-5" />} title="No tasks found" description="Create tasks and assign them to team members." actionLabel="New Task" onAction={() => navigate('/mobile/app/tasks/add')} />
          ) : filtered.map((tsk) => (
            <Card key={tsk.id} onClick={() => navigate(`/mobile/app/tasks/detail/${tsk.id}`)} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    upsertTask({ ...tsk, status: tsk.status === 'done' ? 'todo' : 'done' });
                  }}
                  className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${tsk.status === 'done' ? 'bg-success border-success text-white' : 'border-border'}`}
                >
                  {tsk.status === 'done' && <Check className="w-3.5 h-3.5" />}
                </button>
                <div className="min-w-0">
                  <div className={`text-[13.5px] font-bold truncate ${tsk.status === 'done' ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{tsk.title}</div>
                  <div className="text-[11px] text-muted-foreground">{tsk.assignee} · Due {tsk.dueDate}</div>
                </div>
              </div>
              <Pill status={tsk.priority} />
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function TaskFormScreen() {
  const { id } = useParams();
  const { state, upsertTask } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const staffOptions = scopedState.employees.length > 0 ? scopedState.employees : state.employees;
  const navigate = useNavigate();
  const existing = id ? state.tasks.find((t) => t.id === id) : undefined;
  const [title, setTitle] = useState(existing?.title || '');
  const [assignee, setAssignee] = useState(existing?.assignee || staffOptions[0]?.name || state.session.name || 'Owner');
  const [priority, setPriority] = useState<TaskItem['priority']>(existing?.priority || 'medium');
  const [status, setStatus] = useState<TaskItem['status']>(existing?.status || 'todo');
  const [dueDate, setDueDate] = useState(existing?.dueDate || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10));
  const [description, setDescription] = useState(existing?.description || '');

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return toast.error('Task title required');
          upsertTask({ id: existing?.id, title: title.trim(), assignee, branchId: resolveTargetBranchId(state, existing?.branchId), priority, dueDate, description, status });
          toast.success(existing ? 'Task updated' : 'Task saved');
          navigate('/mobile/app/tasks');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title={existing ? 'Edit Task' : 'New Task'} subtitle="Assign branch action item" backTo="/mobile/app/tasks" />
        <Card className="space-y-3">
          <Field label="Title" required><TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Stock count beverage aisle" /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Assignee">
              <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                <option value={state.session.name || 'Owner'}>{state.session.name || 'Owner'}</option>
                {staffOptions.map((e) => <option key={e.id} value={e.name}>{e.name}</option>)}
              </Select>
            </Field>
            <Field label="Priority"><Select value={priority} onChange={(e) => setPriority(e.target.value as TaskItem['priority'])}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Due Date"><TextInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as TaskItem['status'])}>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </Select>
            </Field>
          </div>
          <Field label="Description"><TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Task</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function TaskDetailScreen() {
  const { id } = useParams();
  const { state, upsertTask, deleteTask } = useAppStore();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const tsk = state.tasks.find((t) => t.id === id);
  if (!tsk) {
    return <AppShell><div className="p-4"><EmptyState icon={<CheckSquare className="w-5 h-5" />} title="Task not found" description="Return to tasks." actionLabel="Back" onAction={() => navigate('/mobile/app/tasks')} /></div></AppShell>;
  }
  return (
    <AppShell>
      <div className="px-4 pt-3 pb-8 space-y-4">
        <PageHeader title="Task Detail" subtitle={`Due ${tsk.dueDate}`} backTo="/mobile/app/tasks" badge={<Pill status={tsk.priority} />} />

        <DetailHero
          tone="surface"
          kicker="Action Item"
          value={<span className="text-[20px] leading-snug block">{tsk.title}</span>}
          meta={
            <>
              <span>Assigned to {tsk.assignee}</span>
              <span>·</span>
              <span>Due {tsk.dueDate}</span>
            </>
          }
        />

        <SpecListCard
          title="Task Metadata"
          rows={[
            { label: 'Assignee', value: tsk.assignee },
            { label: 'Priority', value: <Pill status={tsk.priority} /> },
            { label: 'Status', value: <Pill status={tsk.status} /> },
            { label: 'Due Date', value: tsk.dueDate },
          ]}
          note={tsk.description}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <DetailButton
            icon={<Check className="w-4 h-4" />}
            label={tsk.status === 'done' ? 'Reopen Task' : 'Mark Done'}
            variant="success"
            fullWidth
            onClick={() => {
              const nextStatus = tsk.status === 'done' ? 'todo' : 'done';
              upsertTask({ ...tsk, status: nextStatus });
              toast.success(nextStatus === 'done' ? 'Task completed' : 'Task reopened');
            }}
          />
          <DetailButton
            label="Edit Task"
            variant="outline"
            fullWidth
            onClick={() => navigate(`/mobile/app/tasks/edit/${tsk.id}`)}
          />
        </div>
        <DetailButton
          icon={<Trash2 className="w-4 h-4" />}
          label="Delete Task"
          variant="danger"
          fullWidth
          onClick={() => setConfirmOpen(true)}
        />
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete task?"
          description={`Remove "${tsk.title}" permanently?`}
          confirmLabel="Delete"
          onConfirm={() => {
            deleteTask(tsk.id);
            toast.success('Task deleted');
            navigate('/mobile/app/tasks');
          }}
        />
      </div>
    </AppShell>
  );
}

export function RemindersScreen() {
  const { state, addReminder, upsertReminder, deleteReminder, toggleReminder } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('17:00');
  const [repeat, setRepeat] = useState<'Daily' | 'Weekly' | 'Monthly'>('Daily');

  const openAdd = () => {
    setEditId(undefined);
    setTitle('');
    setTime('17:00');
    setRepeat('Daily');
    setOpen(true);
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Reminders" subtitle="Scheduled alerts & recurring checks" backTo="/mobile/app/more" right={<button type="button" onClick={openAdd} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>} />
        <div className="space-y-2.5">
          {scopedState.reminders.length === 0 ? (
            <EmptyState icon={<Bell className="w-5 h-5" />} title="No reminders yet" description="Create daily, weekly, or monthly operational reminders." actionLabel="+ Add Reminder" onAction={openAdd} />
          ) : scopedState.reminders.map((r) => (
            <Card
              key={r.id}
              onClick={() => {
                setEditId(r.id);
                setTitle(r.title);
                setTime(r.time);
                setRepeat(r.repeat);
                setOpen(true);
              }}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleReminder(r.id);
                  }}
                  aria-label={`Toggle ${r.title}`}
                  className="shrink-0 press"
                >
                  <IconBubble icon={<Bell className="w-4 h-4" />} tone={r.completed ? 'success' : 'primary'} />
                </button>
                <div className="min-w-0">
                  <div className={`text-[13.5px] font-bold truncate ${r.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{r.title}</div>
                  <div className="text-[11px] text-muted-foreground">{r.time} · {r.repeat}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleReminder(r.id);
                }}
                className="shrink-0"
              >
                <Pill status={r.completed ? 'completed' : 'pending'} />
              </button>
            </Card>
          ))}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title={editId ? 'Edit Reminder' : 'Add Reminder'}>
          <div className="space-y-3">
            <Field label="Title"><TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Lock cash register" /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Time"><TextInput value={time} onChange={(e) => setTime(e.target.value)} /></Field>
              <Field label="Repeat">
                <Select value={repeat} onChange={(e) => setRepeat(e.target.value as 'Daily' | 'Weekly' | 'Monthly')}>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </Select>
              </Field>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!title.trim()) return toast.error('Title required');
                if (editId) {
                  const existing = state.reminders.find((x) => x.id === editId);
                  upsertReminder({ id: editId, title: title.trim(), time, repeat, completed: existing?.completed ?? false, branchId: resolveTargetBranchId(state, existing?.branchId) });
                  toast.success('Reminder updated');
                } else {
                  addReminder({ title: title.trim(), time, repeat, branchId: resolveTargetBranchId(state) });
                  toast.success('Reminder created');
                }
                setOpen(false);
                setTitle('');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              {editId ? 'Update Reminder' : 'Save Reminder'}
            </button>
            {editId && (
              <button
                type="button"
                onClick={() => {
                  deleteReminder(editId);
                  setOpen(false);
                  toast.success('Reminder deleted');
                }}
                className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Reminder
              </button>
            )}
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}
