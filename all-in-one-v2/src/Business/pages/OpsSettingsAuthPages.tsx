import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, Boxes, Building2, Check, CheckCircle2, HelpCircle, ImagePlus, Palette, Plus, ShieldCheck, Smartphone, Store, Upload, User, X } from 'lucide-react';
import { toast } from 'sonner';
import { BIZ_CURRENCY_RATES, BizCurrency, bizDate, initials } from '@/src/Business/lib/format';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { scopeStateToBranch } from '@/src/lib/branchFilter';
import { BizButton, BizInput, BizSelect, EmptyState, PageHeader, StatusBadge } from '@/src/Business/components/ui/Primitives';
import { BrandThemeCustomizer } from '@/src/components/BrandThemeCustomizer';
import { TemplateCustomizerStudio } from '@/src/components/TemplateCustomizerStudio';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { getOwnerToken, ownerApi } from '@/src/lib/platformApi';
import { WorkspaceChannel } from '@/src/types/store';

export function NotificationsPage() {
  const navigate = useNavigate();
  const { app } = useBusiness();
  const { scopedState: s } = scopeStateToBranch(app.state);

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker="OPERATIONS"
        title="Notifications"
        subtitle="Real-time alerts for low inventory, overdue invoices and branch activity."
        actions={
          s.notifications.length > 0 ? (
            <BizButton variant="outline" onClick={() => { app.markAllNotificationsRead(); toast.success('All marked read'); }}>
              Mark all as read
            </BizButton>
          ) : undefined
        }
      />

      {s.notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Alerts for low stock, overdue invoices, and branch activity will appear here automatically."
          action={<BizButton variant="outline" onClick={() => navigate('/business/dashboard')}>Back to dashboard</BizButton>}
        />
      ) : (
        <div className="gp-card divide-y divide-border">
          {s.notifications.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-primary/[0.03]' : ''}`}>
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground flex items-center gap-2">
                    {n.title}
                    {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                  <div className="text-[11px] text-muted-foreground mt-1">{bizDate(n.date)}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!n.read && (
                  <BizButton size="sm" variant="outline" onClick={() => app.markNotificationRead(n.id)}>
                    Mark read
                  </BizButton>
                )}
                <BizButton size="sm" variant="ghost" onClick={() => navigate('/business/dashboard')}>
                  Open
                </BizButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const SETTINGS_TABS = [
  { key: 'business-profile', label: 'Business Profile' },
  { key: 'brand-theme', label: 'Brand & Theme' },
  { key: 'general', label: 'General' },
  { key: 'branches', label: 'Branches' },
  { key: 'currency', label: 'Currency' },
  { key: 'exchange-rates', label: 'Exchange Rates' },
  { key: 'tax', label: 'Tax' },
  { key: 'invoice', label: 'Invoice' },
  { key: 'receipt', label: 'Receipt' },
  { key: 'templates', label: 'Invoice & Receipt Templates' },
  { key: 'payment-methods', label: 'Payment Methods' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'security', label: 'Security' },
  { key: 'integrations', label: 'Integrations' },
  { key: 'backup', label: 'Backup' },
  { key: 'preferences', label: 'Preferences' },
];

export function SettingsPage({ tab }: { tab: string }) {
  const navigate = useNavigate();
  const { app, currency, setCurrency, exchangeRates, setExchangeRate, activeOrg } = useBusiness();
  const b = app.state.business;
  const importRef = useRef<HTMLInputElement | null>(null);
  const logoRef = useRef<HTMLInputElement | null>(null);

  const [bizName, setBizName] = useState(activeOrg.name || b.name);
  const [city, setCity] = useState(b.city);
  const [phone, setPhone] = useState(b.phone);
  const [email, setEmail] = useState(b.email);
  const [logo, setLogo] = useState(b.logo || '');
  const [taxName, setTaxName] = useState(b.taxName);
  const [taxRate, setTaxRate] = useState(String(b.taxRate));
  const [invPrefix, setInvPrefix] = useState(b.invoicePrefix);
  const [receiptFooter, setReceiptFooter] = useState(b.receiptFooter);

  useEffect(() => {
    setBizName(activeOrg.name || b.name);
    setCity(b.city);
    setPhone(b.phone);
    setEmail(b.email);
    setLogo(b.logo || '');
    setTaxName(b.taxName);
    setTaxRate(String(b.taxRate));
    setInvPrefix(b.invoicePrefix);
    setReceiptFooter(b.receiptFooter);
  }, [activeOrg.name, b]);

  const activeTab = SETTINGS_TABS.find((t) => t.key === tab) || SETTINGS_TABS[0];
  const canSave = activeTab.key !== 'backup';

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 480);
      setLogo(dataUrl);
      app.updateBusiness({ logo: dataUrl });
      toast.success('Business logo uploaded');
    } catch {
      toast.error('Could not upload logo image');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    app.updateBusiness({
      name: bizName,
      city,
      phone,
      email,
      logo: logo || undefined,
      taxName,
      taxRate: Number(taxRate) || 0,
      invoicePrefix: invPrefix,
      receiptFooter,
    });
    toast.success(`${activeTab.label} settings saved`);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') {
        toast.error('Invalid backup file format');
        return;
      }
      app.importWorkspaceData(parsed);
      toast.success('Workspace data restored from backup');
    } catch {
      toast.error('Could not parse JSON backup file');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader kicker="SETTINGS" title={activeTab.label} subtitle="Configure workspace preferences, currencies, tax rules and integrations." />

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
        <div className="gp-card p-2 space-y-0.5">
          {SETTINGS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => navigate(`/business/settings/${t.key}`)}
              className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab.key === t.key ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground hover:bg-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab.key === 'templates' ? (
          <TemplateCustomizerStudio variant="business" />
        ) : activeTab.key === 'brand-theme' ? (
          <BrandThemeCustomizer variant="business" />
        ) : (
        <form onSubmit={handleSave} className="gp-card p-6 space-y-5">
          {(activeTab.key === 'invoice' || activeTab.key === 'receipt') && (
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-foreground">Customize Invoice &amp; Receipt Layout Visually</div>
                <div className="text-xs text-muted-foreground">
                  Edit accent colors, typography, paper width, QR verification, and line-item columns with live preview.
                </div>
              </div>
              <BizButton type="button" size="sm" onClick={() => navigate('/business/settings/templates')}>
                <Palette className="h-3.5 w-3.5" />
                Open Template Studio
              </BizButton>
            </div>
          )}
          {activeTab.key === 'currency' || activeTab.key === 'exchange-rates' ? (
            <div className="space-y-4">
              <BizSelect label="Active Display Currency" value={currency} onChange={(e) => setCurrency(e.target.value as BizCurrency)}>
                {(Object.keys(BIZ_CURRENCY_RATES) as BizCurrency[]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </BizSelect>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(Object.keys(exchangeRates) as BizCurrency[]).map((cur) => (
                  <BizInput
                    key={cur}
                    label={`1 USD -> ${cur}`}
                    type="number"
                    step="0.01"
                    value={String(exchangeRates[cur])}
                    onChange={(e) => setExchangeRate(cur, Number(e.target.value) || 1)}
                  />
                ))}
              </div>
            </div>
          ) : activeTab.key === 'payment-methods' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.entries(b.enabledPaymentMethods).map(([k, enabled]) => (
                <label key={k} className="flex items-center justify-between p-3 rounded-xl border border-border cursor-pointer">
                  <span className="text-sm font-semibold uppercase">{k}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() =>
                      app.updateBusiness({
                        enabledPaymentMethods: { ...b.enabledPaymentMethods, [k]: !enabled },
                      })
                    }
                  />
                </label>
              ))}
            </div>
          ) : activeTab.key === 'backup' ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Export your workspace data as a JSON snapshot, restore from a previous backup, or clear all local records.
              </p>
              <input ref={importRef} type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
              <div className="flex flex-wrap gap-3">
                <BizButton
                  variant="outline"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `ganacsipro-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success('Backup exported');
                  }}
                >
                  Export JSON Snapshot
                </BizButton>
                <BizButton variant="outline" onClick={() => importRef.current?.click()}>
                  <Upload className="h-4 w-4" /> Restore JSON Backup
                </BizButton>
                <BizButton variant="danger" onClick={() => { app.clearWorkspaceData(); toast.success('Workspace data cleared'); }}>
                  Clear Workspace Data
                </BizButton>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {activeTab.key === 'business-profile' && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-foreground">Brand Colors &amp; Workspace Theme</div>
                    <div className="text-xs text-muted-foreground">
                      Match GanacsiPro&apos;s buttons, sidebar, POS terminal, and accents to your own brand identity.
                    </div>
                  </div>
                  <BizButton type="button" size="sm" onClick={() => navigate('/business/settings/brand-theme')}>
                    <Palette className="h-3.5 w-3.5" />
                    Customize Brand Colors
                  </BizButton>
                </div>
              )}
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="h-20 w-20 rounded-xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
                  {logo ? (
                    <img src={logo} alt={bizName || 'Business Logo'} className="h-full w-full object-contain p-1" />
                  ) : (
                    <span className="text-xl font-extrabold text-primary">{(bizName || 'G').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="text-sm font-semibold text-foreground">Business Logo</div>
                  <p className="text-xs text-muted-foreground">Upload your company logo (PNG, JPG, WEBP) to display on invoices, receipts, and the portal.</p>
                  <input ref={logoRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  <div className="flex flex-wrap items-center gap-2">
                    <BizButton type="button" size="sm" variant="outline" onClick={() => logoRef.current?.click()}>
                      <ImagePlus className="h-3.5 w-3.5" />
                      {logo ? 'Change Logo' : 'Upload Logo'}
                    </BizButton>
                    {logo && (
                      <BizButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setLogo('');
                          app.updateBusiness({ logo: undefined });
                          toast.success('Business logo removed');
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </BizButton>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <BizInput label="Business Name" value={bizName} onChange={(e) => setBizName(e.target.value)} placeholder="Enter business name" />
                <BizInput label="City" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Enter city" />
                <BizInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+252..." />
                <BizInput label="Email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@company.com" />
                <BizInput label="Tax Name" value={taxName} onChange={(e) => setTaxName(e.target.value)} />
                <BizInput label="Tax Rate (%)" type="number" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
                <BizInput label="Invoice Prefix" value={invPrefix} onChange={(e) => setInvPrefix(e.target.value)} />
                <BizInput label="Receipt Footer Note" value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} placeholder="Thank you for your business" />
              </div>

              {(activeTab.key === 'general' || activeTab.key === 'preferences') && (
                <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-semibold text-foreground">Allow Negative Stock</div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      When disabled (recommended), POS and sales orders block selling quantities above available warehouse stock.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(b.allowNegativeStock)}
                    onChange={(e) => {
                      app.updateBusiness({ allowNegativeStock: e.target.checked });
                      toast.success(e.target.checked ? 'Negative stock allowed' : 'Negative stock disabled');
                    }}
                    className="h-4 w-4 accent-primary cursor-pointer"
                  />
                </label>
              )}
            </div>
          )}

          {canSave && (
            <div className="pt-4 border-t border-border flex justify-end">
              <BizButton type="submit">Save {activeTab.label}</BizButton>
            </div>
          )}
        </form>
        )}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { activeUser, activeOrg, app } = useBusiness();
  const [name, setName] = useState(activeUser.name);
  const [phone, setPhone] = useState(activeUser.phone);

  useEffect(() => {
    setName(activeUser.name);
    setPhone(activeUser.phone);
  }, [activeUser.name, activeUser.phone]);

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader kicker="ACCOUNT" title="User Profile" subtitle="Manage your personal credentials, active organization and device sessions." />
      <div className="gp-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-primary/15 text-primary font-extrabold text-lg flex items-center justify-center">
            {initials(activeUser.name)}
          </div>
          <div>
            <div className="text-lg font-bold text-foreground">{activeUser.name}</div>
            <div className="text-xs text-muted-foreground">
              {activeUser.email || 'No email set'} · {activeUser.role} · {activeOrg.name}
            </div>
          </div>
        </div>
        <StatusBadge status="active" label="Active Session" />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          app.updateSession({ name, phone });
          toast.success('Profile updated');
        }}
        className="gp-card p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        <BizInput label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <BizInput label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="sm:col-span-2 flex justify-end">
          <BizButton type="submit"><User className="h-4 w-4" /> Update Profile</BizButton>
        </div>
      </form>
    </div>
  );
}

export function SupportPage() {
  const { app } = useBusiness();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader kicker="ACCOUNT" title="Help & Support" subtitle="Log support requests and onboarding questions for your team." />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const cleanSub = subject.trim();
          const cleanMsg = message.trim();
          if (!cleanSub || !cleanMsg) return;
          app.addTicket({ subject: cleanSub, category: 'Technical Support', message: cleanMsg });
          if (getOwnerToken()) {
            try {
              await ownerApi.submitSupportTicket({
                subject: cleanSub,
                category: 'Technical Support',
                message: cleanMsg,
              });
            } catch {
              // Saved locally even if owner session token isn't active
            }
          }
          setSubject('');
          setMessage('');
          toast.success('Support ticket opened');
        }}
        className="gp-card p-6 space-y-4"
      >
        <BizInput label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Receipt printer setup on counter 2" required />
        <BizInput label="Message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe what you need help with..." required />
        <BizButton type="submit"><HelpCircle className="h-4 w-4" /> Submit Ticket</BizButton>
      </form>

      {app.state.tickets.length === 0 ? (
        <EmptyState
          title="No support tickets"
          description="Submit a ticket above whenever your team needs assistance."
        />
      ) : (
        <div className="gp-card divide-y divide-border">
          {app.state.tickets.map((t) => (
            <div key={t.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-foreground">{t.subject}</div>
                <div className="text-xs text-muted-foreground">{t.category} · {bizDate(t.date)}</div>
              </div>
              <StatusBadge status={t.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AuthSplitPage({ mode }: { mode: 'login' | 'forgot' | 'reset' | 'select-org' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { app, loginUser, orgs, activeOrg, switchOrg, addOrg } = useBusiness();

  const modeParam = searchParams.get('mode');
  const [selectedChannel, setSelectedChannel] = useState<WorkspaceChannel>(
    modeParam === 'wholesale' ? 'wholesale' : modeParam === 'retail' ? 'retail' : app.workspaceChannel
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');

  // Inline Create Organization state
  const [orgName, setOrgName] = useState('');
  const [orgCity, setOrgCity] = useState('');

  useEffect(() => {
    if (modeParam === 'wholesale' || modeParam === 'retail') {
      setSelectedChannel(modeParam);
      app.setWorkspaceChannel(modeParam);
    }
  }, [modeParam]);

  const chooseChannel = (ch: WorkspaceChannel) => {
    setSelectedChannel(ch);
    app.setWorkspaceChannel(ch);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'login') {
      try {
        const apiRes = await ownerApi.login({ identifier: email.trim(), password });
        app.syncBackendOwnerSession({
          owner: apiRes.owner,
          applications: apiRes.applications,
          businesses: apiRes.businesses,
          subscriptions: apiRes.subscriptions,
          payments: apiRes.payments,
          supportTickets: apiRes.supportTickets,
        });
        app.setWorkspaceChannel(selectedChannel);
        loginUser(apiRes.owner.email || apiRes.owner.phone, apiRes.owner.fullName, 'owner');
        toast.success(`Signed in to ${selectedChannel === 'wholesale' ? 'Wholesale' : 'Retail'} Business Portal`);
        navigate('/business/dashboard');
        return;
      } catch {
        const res = app.authenticateLocalUser(email, password);
        if (res.ok) {
          app.setWorkspaceChannel(selectedChannel);
          loginUser(res.user?.email || res.user?.phone || email, res.user?.name, res.user?.role);
          toast.success(`Signed in to ${selectedChannel === 'wholesale' ? 'Wholesale' : 'Retail'} Portal`);
          navigate('/business/dashboard');
          return;
        }
        setError(
          app.hasRegisteredAccount
            ? 'Invalid email/phone or password.'
            : 'No matching account found. Register an Owner Account (/register) or add a user in Mobile App.'
        );
        return;
      }
    }

    if (mode === 'forgot') {
      if (!email.trim()) {
        setError('Enter your registered email address or phone.');
        return;
      }
      navigate('/business/reset-password');
      return;
    }

    if (mode === 'reset') {
      if (!email.trim() || newPassword.length < 4) {
        setError('Enter your registered email/phone and a new password (min 4 characters).');
        return;
      }
      const updated = app.resetLocalPassword(email.trim(), newPassword);
      if (!updated.ok) {
        setError(updated.error || 'No local account matches that email or phone.');
        return;
      }
      toast.success('Password updated. Sign in with your new password.');
      navigate('/business/login');
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] bg-background">
      {/* Left Hero Panel */}
      <div
        className="hidden lg:flex flex-col justify-between p-12 transition-colors"
        style={
          selectedChannel === 'wholesale'
            ? {
                backgroundImage: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, var(--brand-primary-deep) 100%)',
                color: '#FFFFFF',
              }
            : {
                backgroundImage: 'linear-gradient(135deg, var(--brand-primary-light) 0%, var(--brand-primary) 52%, var(--brand-primary-deep) 100%)',
                color: 'var(--brand-primary-fg)',
              }
        }
      >
        <div className="flex items-center gap-3">
          {app.state.business.logo ? (
            <img
              src={app.state.business.logo}
              alt={app.state.business.name || 'Business Logo'}
              className="h-10 w-10 rounded-xl object-contain bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="h-10 w-10 rounded-xl bg-white text-[var(--brand-primary)] flex items-center justify-center font-extrabold text-lg">
              {(app.state.business.name || 'G').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <div className="font-extrabold text-lg">{app.state.business.name || 'GanacsiPro'}</div>
            <div className="text-[11px] uppercase tracking-[0.14em] opacity-80">
              {selectedChannel === 'wholesale' ? 'WHOLESALE BUSINESS PORTAL' : 'RETAIL BUSINESS PORTAL'}
            </div>
          </div>
        </div>

        <div className="space-y-4 max-w-md">
          <div className="inline-flex items-center gap-2 text-xs font-semibold opacity-90">
            <ShieldCheck className="h-4 w-4" />{' '}
            {selectedChannel === 'wholesale'
              ? 'Dedicated Wholesale (Jumlo) Trade & Bulk OS'
              : 'Dedicated Retail (Tafaariiq) Counter & Store OS'}
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Your Business. Under Control.
          </h1>
          <p className="text-sm opacity-85 leading-relaxed">
            {selectedChannel === 'wholesale'
              ? 'Operate bulk pack/carton units, wholesale price tiers, B2B invoices and warehouse stock in a dedicated Wholesale workspace.'
              : 'Operate fast retail POS counters, piece/base pricing, customer receipts and branch cash registers in a dedicated Retail workspace.'}
          </p>
        </div>

        <div className="flex items-center justify-between text-xs opacity-85">
          <span>GanacsiPro Business OS · Cloud & Offline Synced Workspace</span>
          <div className="flex items-center gap-3">
            <Link to="/" className="font-semibold hover:underline">Website</Link>
            <Link to="/mobile" className="font-semibold hover:underline">Mobile App</Link>
          </div>
        </div>
      </div>

      {/* Right Auth / Org Panel */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          {mode === 'select-org' ? (
            <>
              <div>
                <h2 className="text-2xl font-bold text-foreground">Organizations</h2>
                <p className="text-sm text-muted-foreground mt-1">Select an active workspace or create a new business entity.</p>
              </div>

              <div className="space-y-3">
                {orgs.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      switchOrg(o.id);
                      navigate('/business/dashboard');
                    }}
                    className={`w-full text-left gp-card p-4 flex items-center justify-between hover:border-primary/50 cursor-pointer ${
                      activeOrg.id === o.id ? 'border-primary ring-2 ring-primary/15' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-bold text-foreground">{o.name}</div>
                        <div className="text-xs text-muted-foreground">{o.city || 'Main Location'} · {o.branchesCount} branch</div>
                      </div>
                    </div>
                    <StatusBadge status="active" label={o.plan} />
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!orgName.trim()) return;
                  addOrg({
                    name: orgName.trim(),
                    city: orgCity.trim() || 'Main Location',
                    plan: 'Starter',
                    branchesCount: 1,
                    tagline: 'Business Workspace',
                  });
                  setOrgName('');
                  setOrgCity('');
                  toast.success('Organization created and selected');
                  navigate('/business/dashboard');
                }}
                className="gp-card p-4 space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Create New Organization</div>
                <BizInput label="Organization Name" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Enter organization name" required />
                <BizInput label="City / Location" value={orgCity} onChange={(e) => setOrgCity(e.target.value)} placeholder="Enter city" />
                <BizButton type="submit" className="w-full"><Plus className="h-4 w-4" /> Create & Switch</BizButton>
              </form>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-2xl font-bold text-foreground">
                  {mode === 'forgot'
                    ? 'Reset Password'
                    : mode === 'reset'
                      ? 'Set New Password'
                      : 'Sign in to Business Portal'}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {mode === 'login'
                    ? 'Select whether you are entering Retail or Wholesale, then sign in.'
                    : 'Recover access to your local GanacsiPro workspace.'}
                </p>
              </div>

              {mode === 'login' && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => chooseChannel('retail')}
                    className={`rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                      selectedChannel === 'retail'
                        ? 'border-primary bg-primary/[0.06] ring-2 ring-primary/15'
                        : 'border-border bg-card hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                          selectedChannel === 'retail' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Store className="h-4.5 w-4.5" />
                      </div>
                      {selectedChannel === 'retail' && (
                        <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-foreground">Retail Portal</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Tafaariiq · Store POS &amp; unit sales
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => chooseChannel('wholesale')}
                    className={`rounded-xl border-2 p-3.5 text-left transition-all cursor-pointer ${
                      selectedChannel === 'wholesale'
                        ? 'border-amber-600 bg-amber-500/[0.08] ring-2 ring-amber-500/20'
                        : 'border-border bg-card hover:border-amber-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                          selectedChannel === 'wholesale' ? 'bg-amber-600 text-white' : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Boxes className="h-4.5 w-4.5" />
                      </div>
                      {selectedChannel === 'wholesale' && (
                        <span className="h-5 w-5 rounded-full bg-amber-600 text-white flex items-center justify-center">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-foreground">Wholesale Portal</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      Jumlo · Bulk cartons &amp; B2B trade
                    </div>
                  </button>
                </div>
              )}

              {mode === 'login' && !app.hasRegisteredAccount && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                  <div className="font-semibold">Get started with an account</div>
                  <p>Sign in with an Owner Account created during registration or add team members under Users &amp; Roles.</p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
                    >
                      Register Business
                    </Link>
                    <Link
                      to="/mobile/app/users"
                      className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
                    >
                      <Smartphone className="h-3.5 w-3.5" /> Open Mobile Users Module
                    </Link>
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {(mode === 'login' || mode === 'forgot' || mode === 'reset') && (
                  <BizInput
                    label="Email or Phone"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com or +252..."
                    required
                  />
                )}
                {mode === 'login' && (
                  <BizInput label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" required />
                )}
                {mode === 'reset' && (
                  <BizInput label="New Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 4 characters" required />
                )}

                <BizButton type="submit" size="lg" className="w-full">
                  <CheckCircle2 className="h-4 w-4" />
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'forgot'
                      ? 'Continue'
                      : 'Update Password'}
                </BizButton>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-2 border-t border-border">
                {mode === 'login' ? (
                  <Link to="/business/forgot-password" className="hover:text-primary">Forgot password?</Link>
                ) : (
                  <Link to="/business/login" className="hover:text-primary">Back to Sign In</Link>
                )}
                <div className="flex items-center gap-3">
                  <Link to="/mobile" className="inline-flex items-center gap-1 text-primary font-semibold hover:underline">
                    <Smartphone className="h-3.5 w-3.5" /> Open Mobile App
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

