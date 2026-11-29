import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, Building2, ChevronRight, Coins, CreditCard, Database, FileText,
  ImagePlus, Palette, Percent, Printer, RotateCcw, Shield, Store, Trash2, Upload, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandThemeCustomizer } from '@/src/components/BrandThemeCustomizer';
import { DocumentTemplatePreview } from '@/src/components/DocumentTemplatePreview';
import { TemplateCustomizerStudio } from '@/src/components/TemplateCustomizerStudio';
import { AppShell } from '@/src/components/layout/AppShell';
import {
  Card, ConfirmDialog, Field, IconBubble, PageHeader, SectionHeader,
  Segmented, Select, Sheet, StickyFooter, Tag, TextArea, TextInput, Toggle,
} from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { buildPreviewSale, resolveDocumentTemplate } from '@/src/lib/documentTemplate';
import { formatDate } from '@/src/lib/format';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { CurrencyCode } from '@/src/types/store';

export function SettingsHub() {
  const navigate = useNavigate();
  const items = [
    { title: 'Business Profile', sub: 'Name, category, address & contacts', to: '/mobile/app/settings/business', icon: <Store className="w-4 h-4" /> },
    { title: 'Brand & Theme Colors', sub: 'Primary, accent, sidebar surface & auto contrast', to: '/mobile/app/settings/brand-theme', icon: <Palette className="w-4 h-4" /> },
    { title: 'Branches & Locations', sub: 'Add, switch & manage store branches', to: '/mobile/app/settings/branches', icon: <Building2 className="w-4 h-4" /> },
    { title: 'Currency & Exchange', sub: 'USD, SOS & SLS display rates', to: '/mobile/app/settings/currency', icon: <Coins className="w-4 h-4" /> },
    { title: 'Tax & VAT', sub: 'Tax name, rate & inclusive pricing', to: '/mobile/app/settings/tax', icon: <Percent className="w-4 h-4" /> },
    { title: 'Invoice Settings', sub: 'Prefix, numbering & footer notes', to: '/mobile/app/settings/invoice', icon: <FileText className="w-4 h-4" /> },
    { title: 'Receipt Printer', sub: '58mm / 80mm / A4 thermal preview', to: '/mobile/app/settings/receipt', icon: <Printer className="w-4 h-4" /> },
    { title: 'Invoice & Receipt Templates', sub: 'Live visual customizer, colors & sections', to: '/mobile/app/settings/templates', icon: <Palette className="w-4 h-4" /> },
    { title: 'Payment Methods', sub: 'Cash, ZAAD, eDahab, Bank & Credit', to: '/mobile/app/settings/payment-methods', icon: <CreditCard className="w-4 h-4" /> },
    { title: 'Notification Alerts', sub: 'Low stock, due debts & sales alerts', to: '/mobile/app/settings/notifications', icon: <Bell className="w-4 h-4" /> },
    { title: 'Security & PIN', sub: 'App PIN lock, biometrics & 2FA', to: '/mobile/app/settings/security', icon: <Shield className="w-4 h-4" /> },
    { title: 'Backup & Data', sub: 'Export JSON backup or clear local data', to: '/mobile/app/settings/backup', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Business Settings" subtitle="Configure workspace preferences" backTo="/mobile/app/more" />
        <div className="space-y-2.5">
          {items.map((it) => (
            <Card key={it.to} onClick={() => navigate(it.to)} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <IconBubble icon={it.icon} tone="primary" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-foreground">{it.title}</div>
                  <div className="text-[11.5px] text-muted-foreground truncate">{it.sub}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function BusinessSettingsScreen() {
  const { state, updateBusiness } = useAppStore();
  const logoRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState(state.business.logo || '');
  const [name, setName] = useState(state.business.name);
  const [category, setCategory] = useState(state.business.category);
  const [phone, setPhone] = useState(state.business.phone);
  const [email, setEmail] = useState(state.business.email);
  const [address, setAddress] = useState(state.business.address);
  const [city, setCity] = useState(state.business.city);
  const [description, setDescription] = useState(state.business.description);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, WEBP)');
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 480);
      setLogo(dataUrl);
      updateBusiness({ logo: dataUrl });
      toast.success('Business logo updated');
    } catch {
      toast.error('Failed to process logo image');
    }
    e.target.value = '';
  };

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateBusiness({ name, category, phone, email, address, city, description, logo: logo || undefined });
          toast.success('Business profile saved');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="Business Profile" subtitle="Brand & contact details" backTo="/mobile/app/settings" />
        <Card className="space-y-3">
          <div className="flex items-center gap-3.5 pb-2 border-b border-border/60">
            <input ref={logoRef} type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
            <button
              type="button"
              onClick={() => logoRef.current?.click()}
              className="w-16 h-16 rounded-2xl border border-dashed border-border bg-muted/50 hover:border-primary/50 flex items-center justify-center overflow-hidden shrink-0 press cursor-pointer"
            >
              {logo ? (
                <img src={logo} alt={name || 'Business Logo'} className="w-full h-full object-contain p-1" />
              ) : (
                <Upload className="w-5 h-5 text-muted-foreground" />
              )}
            </button>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="text-[13px] font-bold text-foreground">Business Logo</div>
              <div className="text-[11px] text-muted-foreground">Shown on app header, POS receipts & invoices</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-card text-[11.5px] font-bold text-primary press cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {logo ? 'Change Logo' : 'Upload Logo'}
                </button>
                {logo && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogo('');
                      updateBusiness({ logo: undefined });
                      toast.success('Business logo removed');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-destructive/10 text-[11.5px] font-bold text-destructive press cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <Field label="Business Name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Category"><TextInput value={category} onChange={(e) => setCategory(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="City"><TextInput value={city} onChange={(e) => setCity(e.target.value)} /></Field>
            <Field label="Address"><TextInput value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
          </div>
          <Field label="Description"><TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Profile</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function BranchesSettingsScreen() {
  const { state, setActiveBranch, upsertBranch, deleteBranch } = useAppStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [manager, setManager] = useState('');

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Branches"
          subtitle={`${state.branches.length} locations`}
          backTo="/mobile/app/settings"
          right={<button type="button" onClick={() => setOpen(true)} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Add</button>}
        />
        <div className="space-y-2.5">
          {state.branches.map((br) => {
            const active = br.id === state.prefs.activeBranchId;
            return (
              <Card key={br.id} className="space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-bold">{br.name}</span>
                      {active && <Tag tone="primary">Active</Tag>}
                      {br.isMain && <Tag tone="success">Main</Tag>}
                    </div>
                    <div className="text-[11.5px] text-muted-foreground mt-0.5">{br.location} · {br.manager}</div>
                    <div className="text-[11px] text-muted-foreground">{br.phone}</div>
                  </div>
                  {!br.isMain && (
                    <button type="button" onClick={() => { deleteBranch(br.id); toast.success('Branch removed'); }} className="text-destructive p-1.5">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {!active && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBranch(br.id);
                      toast.success(`Switched to ${br.name}`);
                    }}
                    className="w-full py-2 rounded-xl bg-primary/10 text-primary text-[12px] font-bold press"
                  >
                    Switch to This Branch
                  </button>
                )}
              </Card>
            );
          })}
        </div>

        <Sheet open={open} onOpenChange={setOpen} title="Add Branch">
          <div className="space-y-3">
            <Field label="Branch Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jigjiga Yar Branch" /></Field>
            <Field label="Location"><TextInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="District, City" /></Field>
            <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252 63..." /></Field>
            <Field label="Manager"><TextInput value={manager} onChange={(e) => setManager(e.target.value)} placeholder="Branch manager name" /></Field>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) return toast.error('Branch name required');
                upsertBranch({ name: name.trim(), location: location.trim() || state.business.city || 'Main Location', phone: phone.trim() || state.business.phone || '', manager: manager.trim() || state.session.name || 'Owner', warehouseId: state.warehouses[0]?.id || 'wh-1' });
                setOpen(false);
                setName('');
                toast.success('Branch added');
              }}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold press"
            >
              Save Branch
            </button>
          </div>
        </Sheet>
      </div>
    </AppShell>
  );
}

export function CurrencySettingsScreen() {
  const { state, setCurrency, updateBusiness } = useAppStore();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Currency & Rates" subtitle="Display & secondary currencies" backTo="/mobile/app/settings" />
        <Card className="space-y-3">
          <SectionHeader title="Active Display Currency" subtitle="All KPIs & totals convert instantly" />
          <Segmented
            value={state.prefs.displayCurrency}
            onChange={(c) => {
              setCurrency(c as CurrencyCode);
              updateBusiness({ currency: c as CurrencyCode });
              toast.success(`Display currency switched to ${c}`);
            }}
            options={[
              { id: 'USD', label: 'USD ($)' },
              { id: 'SOS', label: 'SOS (8,500)' },
              { id: 'SLS', label: 'SLS (7,000)' },
            ]}
          />
          <div className="text-[11.5px] text-muted-foreground pt-1">
            Reference rates: 1 USD = 8,500 SOS · 1 USD = 7,000 SLS
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export function TaxSettingsScreen() {
  const { state, updateBusiness } = useAppStore();
  const [taxName, setTaxName] = useState(state.business.taxName);
  const [taxRate, setTaxRate] = useState(String(state.business.taxRate));
  const [inclusive, setInclusive] = useState(state.business.taxInclusive);

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateBusiness({ taxName, taxRate: Number(taxRate) || 0, taxInclusive: inclusive });
          toast.success('Tax configuration updated');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="Tax & VAT" subtitle="Configure default sales tax" backTo="/mobile/app/settings" />
        <Card className="space-y-3">
          <Field label="Tax Label"><TextInput value={taxName} onChange={(e) => setTaxName(e.target.value)} /></Field>
          <Field label="Tax Rate (%)"><TextInput type="number" step="0.1" min="0" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} /></Field>
          <Toggle title="Prices include tax" description="Automatically extract tax from item prices" checked={inclusive} onCheckedChange={setInclusive} />
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Tax Rules</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function InvoiceSettingsScreen() {
  const navigate = useNavigate();
  const { state, updateBusiness } = useAppStore();
  const [prefix, setPrefix] = useState(state.business.invoicePrefix);
  const [footer, setFooter] = useState(state.business.receiptFooter);

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateBusiness({ invoicePrefix: prefix, receiptFooter: footer });
          toast.success('Invoice settings saved');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="Invoice Settings" subtitle="Numbering & footer copy" backTo="/mobile/app/settings" />
        <Card
          onClick={() => navigate('/mobile/app/settings/templates')}
          className="flex items-center justify-between gap-3 border-primary/30 bg-primary/5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <IconBubble icon={<Palette className="w-4 h-4" />} tone="primary" />
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-foreground">Live Visual Template Studio</div>
              <div className="text-[11px] text-muted-foreground truncate">Customize layout, colors, QR code &amp; columns</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-primary shrink-0" />
        </Card>
        <Card className="space-y-3">
          <Field label="Invoice Prefix"><TextInput value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="INV" /></Field>
          <Field label="Receipt Footer Message"><TextArea rows={3} value={footer} onChange={(e) => setFooter(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Settings</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function ReceiptSettingsScreen() {
  const navigate = useNavigate();
  const { state, money, updateBusiness } = useAppStore();
  const [size, setSize] = useState<'58mm' | '80mm' | 'A4'>(state.business.receiptSize);
  const template = resolveDocumentTemplate(state.business);
  const previewSale = buildPreviewSale(state);
  const branchName = state.branches.find((b) => b.id === previewSale.branchId)?.name || 'Main Branch';

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Receipt Printer"
          subtitle="Paper size & live thermal preview"
          backTo="/mobile/app/settings"
          right={
            <button
              type="button"
              onClick={() => navigate('/mobile/app/settings/templates')}
              className="px-3 py-2 rounded-xl bg-primary/10 text-primary text-[12px] font-bold press whitespace-nowrap min-h-[38px]"
            >
              Customize
            </button>
          }
        />
        <Segmented
          value={size}
          onChange={(v) => {
            const next = v as '58mm' | '80mm' | 'A4';
            setSize(next);
            updateBusiness({ receiptSize: next });
            toast.success(`Paper size set to ${next}`);
          }}
          options={[
            { id: '58mm', label: '58mm Thermal' },
            { id: '80mm', label: '80mm Thermal' },
            { id: 'A4', label: 'A4 Invoice' },
          ]}
        />

        <div className="overflow-x-auto pb-2">
          <DocumentTemplatePreview
            mode={size === 'A4' ? 'invoice' : 'receipt'}
            receiptWidth={size === '58mm' ? '58mm' : '80mm'}
            business={state.business}
            template={template}
            sale={previewSale}
            branchName={branchName}
            formatMoney={money}
            formatDate={formatDate}
          />
        </div>
      </div>
    </AppShell>
  );
}

export function TemplateCustomizerScreen() {
  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Invoice & Receipt Templates"
          subtitle="Live visual design studio"
          backTo="/mobile/app/settings"
        />
        <TemplateCustomizerStudio variant="mobile" />
      </div>
    </AppShell>
  );
}

export function BrandThemeSettingsScreen() {
  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 pb-10 space-y-4">
        <PageHeader
          title="Brand & Theme Colors"
          subtitle="Customize your workspace identity"
          backTo="/mobile/app/settings"
        />
        <BrandThemeCustomizer variant="mobile" />
      </div>
    </AppShell>
  );
}

export function PaymentMethodsSettingsScreen() {
  const { state, updateBusiness } = useAppStore();
  const pm = state.business.enabledPaymentMethods;
  const togglePm = (key: keyof typeof pm, val: boolean) => {
    updateBusiness({ enabledPaymentMethods: { ...pm, [key]: val } });
    toast.success('Payment method updated');
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Payment Methods" subtitle="Enable tender types at POS" backTo="/mobile/app/settings" />
        <Card className="divide-y divide-border/70">
          <Toggle title="Cash" description="Physical USD / Shilling drawer" checked={pm.cash} onCheckedChange={(v) => togglePm('cash', v)} />
          <Toggle title="ZAAD Service" description="Telesom mobile money" checked={pm.zaad} onCheckedChange={(v) => togglePm('zaad', v)} />
          <Toggle title="eDahab" description="Somtel mobile money" checked={pm.edahab} onCheckedChange={(v) => togglePm('edahab', v)} />
          <Toggle title="Bank Transfer" description="Dahabshiil / Premier Bank" checked={pm.bank} onCheckedChange={(v) => togglePm('bank', v)} />
          <Toggle title="Card / POS Terminal" description="Debit & credit cards" checked={pm.card} onCheckedChange={(v) => togglePm('card', v)} />
          <Toggle title="Store Credit (Debt)" description="Customer credit ledger" checked={pm.credit} onCheckedChange={(v) => togglePm('credit', v)} />
        </Card>
      </div>
    </AppShell>
  );
}

export function NotificationsSettingsScreen() {
  const [lowStock, setLowStock] = useState(true);
  const [dueDebts, setDueDebts] = useState(true);
  const [dailySummary, setDailySummary] = useState(true);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Notification Alerts" subtitle="Push & in-app alerts" backTo="/mobile/app/settings" />
        <Card className="divide-y divide-border/70">
          <Toggle title="Low Stock Warnings" description="Alert when products cross reorder level" checked={lowStock} onCheckedChange={(v) => { setLowStock(v); toast.success('Preference saved'); }} />
          <Toggle title="Overdue Debt Reminders" description="Notify when customer credit is due" checked={dueDebts} onCheckedChange={(v) => { setDueDebts(v); toast.success('Preference saved'); }} />
          <Toggle title="Daily Closing Summary" description="Evening profit & cash digest" checked={dailySummary} onCheckedChange={(v) => { setDailySummary(v); toast.success('Preference saved'); }} />
        </Card>
      </div>
    </AppShell>
  );
}

export function SecuritySettingsScreen() {
  const { state, updatePrefs } = useAppStore();
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Security & PIN" subtitle="Protect POS & financial books" backTo="/mobile/app/settings" />
        <Card className="divide-y divide-border/70">
          <Toggle title="4-Digit App PIN" description="Require PIN when opening GanacsiPro" checked={state.prefs.pinEnabled} onCheckedChange={(v) => { updatePrefs({ pinEnabled: v }); toast.success('Security updated'); }} />
          <Toggle title="Biometric Unlock" description="Use Face ID / Fingerprint" checked={state.prefs.biometricEnabled} onCheckedChange={(v) => { updatePrefs({ biometricEnabled: v }); toast.success('Security updated'); }} />
          <Toggle title="Two-Factor Verification" description="Extra confirmation for new device sign-ins" checked={state.prefs.twoFactorEnabled} onCheckedChange={(v) => { updatePrefs({ twoFactorEnabled: v }); toast.success('Security updated'); }} />
        </Card>
        <Card onClick={() => navigate('/mobile/app/profile/security')} className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconBubble icon={<Shield className="w-4 h-4" />} tone="primary" size="sm" />
            <div>
              <div className="text-[13px] font-bold text-foreground">Biometric Passkeys & Password</div>
              <div className="text-[11px] text-muted-foreground">Enroll Face ID / Fingerprint & manage rules</div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Card>
      </div>
    </AppShell>
  );
}

export function BackupSettingsScreen() {
  const { state, updatePrefs, clearWorkspaceData } = useAppStore();
  const [confirmReset, setConfirmReset] = useState(false);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ganacsipro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Workspace backup downloaded');
  };

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Backup & Data" subtitle="Export JSON backup or clear local workspace" backTo="/mobile/app/settings" />
        <Card className="space-y-3">
          <Toggle title="Auto Cloud Backup" description="Daily encrypted snapshot" checked={state.prefs.autoBackup} onCheckedChange={(v) => { updatePrefs({ autoBackup: v }); toast.success('Auto backup updated'); }} />
          <button type="button" onClick={exportBackup} className="w-full py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold flex items-center justify-center gap-2 press">
            <Database className="w-4 h-4" />
            Export JSON Backup
          </button>
        </Card>
        <Card className="space-y-2 border-destructive/30">
          <div className="text-[13.5px] font-bold text-destructive">Clear Local Data</div>
          <p className="text-[12px] text-muted-foreground">Erase all locally stored products, invoices, customers, and financial records to start fresh.</p>
          <button type="button" onClick={() => setConfirmReset(true)} className="w-full py-2.5 rounded-xl bg-destructive/12 text-destructive text-[12.5px] font-bold flex items-center justify-center gap-1.5 press">
            <RotateCcw className="w-4 h-4" />
            Clear All Local Data
          </button>
        </Card>

        <ConfirmDialog
          open={confirmReset}
          onOpenChange={setConfirmReset}
          title="Clear all local data?"
          description="Reset all local business data and start fresh. Export a JSON backup first if needed."
          confirmLabel="Clear Data"
          onConfirm={() => {
            clearWorkspaceData();
            toast.success('Local workspace cleared');
          }}
        />
      </div>
    </AppShell>
  );
}
