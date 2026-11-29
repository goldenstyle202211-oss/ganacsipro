import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Check, ChevronRight, CreditCard, Fingerprint, Globe, HelpCircle, KeyRound,
  LogOut, MessageSquare, Moon, Plus, RefreshCw, ScanFace, Shield, ShieldCheck,
  Smartphone, Sparkles, Sun, Trash2, User,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { BiometricPromptSheet } from '@/src/components/BiometricPromptSheet';
import {
  Avatar, Card, ConfirmDialog, EmptyState, Field, IconBubble, PageHeader, Pill,
  SectionHeader, Segmented, Select, StickyFooter, Tag, TextArea, TextInput, Toggle,
} from '@/src/components/ui-kit';
import { BiometricCapability, getBiometricCapability } from '@/src/lib/biometrics';
import { getOwnerToken, ownerApi, PlanRecord, publicApi } from '@/src/lib/platformApi';
import { useAppStore } from '@/src/store/AppStore';
import { CurrencyCode } from '@/src/types/store';
import { DetailSectionTitle, SpecListCard } from '@/src/components/DetailKit';

export function SubscriptionScreen() {
  const { state, money } = useAppStore();
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Subscription" subtitle="Plan, billing & invoices" backTo="/mobile/app/more" />
        <Card className="bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-deep))] text-[var(--brand-primary-fg)] border-0 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">Current Plan</span>
            <Pill status="active" label={state.subscription.status} />
          </div>
          <div className="font-heading text-[24px] font-extrabold">{state.subscription.plan} Plan</div>
          <div className="text-[12px] opacity-85">
            {state.subscription.renewalDate ? `Renews on ${state.subscription.renewalDate}` : 'Managed via GanacsiPro Admin'}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button type="button" onClick={() => navigate('/mobile/app/subscription/plans')} className="py-2.5 rounded-xl bg-white text-[var(--brand-accent-fg)] text-[12px] font-extrabold press">
              Change Plan
            </button>
            <button type="button" onClick={() => navigate('/mobile/app/subscription/invoices')} className="py-2.5 rounded-xl bg-white/15 text-[var(--brand-primary-fg)] text-[12px] font-bold press">
              Invoices
            </button>
          </div>
        </Card>

        <SectionHeader title="Billing History" />
        <div className="space-y-2">
          {state.subscription.invoices.length === 0 ? (
            <EmptyState icon={<CreditCard className="w-5 h-5" />} title="No billing invoices yet" description="Subscription payments and receipts will appear here." />
          ) : state.subscription.invoices.map((inv) => (
            <Card key={inv.id} className="flex items-center justify-between">
              <div><div className="text-[13px] font-bold">{inv.number} · {inv.plan}</div><div className="text-[11px] text-muted-foreground">{inv.date} · {inv.method}</div></div>
              <div className="text-right"><div className="tnum text-[13.5px] font-extrabold">{money(inv.amount)}</div><Pill status={inv.status} /></div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function SubscriptionPlansScreen() {
  const { state } = useAppStore();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    publicApi
      .bootstrap()
      .then((res) => {
        if (active) setPlans(res.plans || []);
      })
      .catch(() => {
        if (active) setPlans([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Choose Plan" subtitle="Live plans managed by Super Admin" backTo="/mobile/app/subscription" />
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-36 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="w-5 h-5" />}
            title="No plans available"
            description="Plans configured in Super Admin will appear here automatically."
          />
        ) : (
          <div className="space-y-3">
            {plans.map((p) => {
              const current = state.subscription.plan.toLowerCase() === p.name.toLowerCase();
              return (
                <Card key={p.id} className={`space-y-3 ${current ? 'border-primary ring-2 ring-primary/15' : ''}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-heading text-[16px] font-extrabold">{p.name}</span>
                        {current && <Tag tone="primary">Current</Tag>}
                      </div>
                      <div className="text-[11.5px] text-muted-foreground mt-0.5">
                        {p.limits.maxBranches} branches · {p.limits.maxUsers} users · {p.tagline}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="tnum font-heading text-[20px] font-extrabold">{p.currency} {p.monthlyPrice}</span>
                      <span className="text-[11px] text-muted-foreground">/mo</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {p.features.map((f) => (
                      <div key={f} className="flex items-center gap-2 text-[12px] text-foreground"><Check className="w-3.5 h-3.5 text-success" /> {f}</div>
                    ))}
                  </div>
                  {!current && (
                    <button
                      type="button"
                      onClick={() => navigate(`/mobile/app/subscription/payment?plan=${encodeURIComponent(p.name)}&amount=${p.monthlyPrice}`)}
                      className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press"
                    >
                      Select {p.name}
                    </button>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export function SubscriptionPaymentScreen() {
  const { state, updateSubscriptionPlan } = useAppStore();
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const plan = params.get('plan') || state.subscription.plan || 'Starter';
  const amountParam = Number(params.get('amount') || 0);
  const [method, setMethod] = useState('ZAAD');
  const [phone, setPhone] = useState(state.session.phone || state.business.phone || '');

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateSubscriptionPlan(plan, { amount: amountParam || undefined, method });
          if (getOwnerToken()) {
            toast.success(`Plan request recorded — complete payment & verification in Registration`);
          } else {
            toast.success(`Selected ${plan} plan`);
          }
          navigate('/mobile/app/subscription');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="Plan Checkout" subtitle={`Selected: ${plan}`} backTo="/mobile/app/subscription/plans" />
        <Card className="space-y-3">
          <Field label="Payment Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="ZAAD">ZAAD Mobile Money</option>
              <option value="eDahab">eDahab Wallet</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </Select>
          </Field>
          <Field label="Account / Mobile Number"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        </Card>
        <StickyFooter>
          <div className="space-y-2">
            <button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">
              Confirm Selection
            </button>
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="w-full py-2.5 rounded-xl border border-border bg-card text-foreground text-[12px] font-bold press"
            >
              Open Web Application &amp; Payment Proof →
            </button>
          </div>
        </StickyFooter>
      </form>
    </AppShell>
  );
}

export function SubscriptionInvoicesScreen() {
  const { state, money } = useAppStore();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Billing Invoices" subtitle="Past subscription receipts" backTo="/mobile/app/subscription" />
        <div className="space-y-2.5">
          {state.subscription.invoices.length === 0 ? (
            <EmptyState icon={<CreditCard className="w-5 h-5" />} title="No billing invoices" description="Past subscription receipts appear here." />
          ) : state.subscription.invoices.map((inv) => (
            <Card key={inv.id} className="flex items-center justify-between">
              <div><div className="text-[13.5px] font-bold">{inv.number} · {inv.plan}</div><div className="text-[11px] text-muted-foreground">{inv.date} · {inv.method}</div></div>
              <div className="text-right"><div className="tnum text-[13.5px] font-extrabold">{money(inv.amount)}</div><Pill status={inv.status} /></div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function SupportScreen() {
  const { state } = useAppStore();
  const navigate = useNavigate();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Help & Support"
          subtitle="Tickets & workspace support"
          backTo="/mobile/app/more"
          right={<button type="button" onClick={() => navigate('/mobile/app/support/new')} className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold press">+ Ticket</button>}
        />
        <Card onClick={() => navigate('/mobile/app/help')} className="flex items-center justify-between">
          <div className="flex items-center gap-3"><IconBubble icon={<HelpCircle className="w-4 h-4" />} tone="info" /><div><div className="text-[13.5px] font-bold">Quick Guides & FAQs</div><div className="text-[11.5px] text-muted-foreground">POS, thermal printing & ZAAD setup</div></div></div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Card>
        <SectionHeader title="Support Tickets" />
        <div className="space-y-2.5">
          {state.tickets.length === 0 ? (
            <EmptyState icon={<MessageSquare className="w-5 h-5" />} title="No support tickets" description="Open a ticket if you need help setting up your store." actionLabel="New Ticket" onAction={() => navigate('/mobile/app/support/new')} />
          ) : state.tickets.map((t) => (
            <Card key={t.id} onClick={() => navigate(`/mobile/app/support/detail/${t.id}`)} className="flex items-center justify-between">
              <div><div className="text-[13.5px] font-bold">{t.subject}</div><div className="text-[11px] text-muted-foreground">{t.category} · {t.date}</div></div>
              <Pill status={t.status} />
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function NewTicketScreen() {
  const { addTicket } = useAppStore();
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('POS & Hardware');
  const [message, setMessage] = useState('');

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!subject.trim() || !message.trim()) return toast.error('Subject and message are required');
          const created = addTicket({ subject: subject.trim(), category, message: message.trim() });
          if (getOwnerToken()) {
            try {
              await ownerApi.submitSupportTicket({
                subject: subject.trim(),
                category,
                message: message.trim(),
              });
            } catch {
              // Stored locally even when offline
            }
          }
          toast.success('Support ticket opened');
          navigate(`/mobile/app/support/detail/${created.id}`);
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="New Support Ticket" subtitle="Average reply under 2 hours" backTo="/mobile/app/support" />
        <Card className="space-y-3">
          <Field label="Subject" required><TextInput value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Receipt printer pairing" /></Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="POS & Hardware">POS & Hardware</option>
              <option value="Billing & Plan">Billing & Plan</option>
              <option value="Inventory & Imports">Inventory & Imports</option>
              <option value="Account Security">Account Security</option>
            </Select>
          </Field>
          <Field label="Message" required><TextArea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue..." /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Submit Ticket</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function TicketDetailScreen() {
  const { id } = useParams();
  const { state, replyTicket } = useAppStore();
  const navigate = useNavigate();
  const [reply, setReply] = useState('');
  const tkt = state.tickets.find((t) => t.id === id);
  if (!tkt) {
    return <AppShell><div className="p-4"><EmptyState icon={<MessageSquare className="w-5 h-5" />} title="Ticket not found" description="Return to support." actionLabel="Back" onAction={() => navigate('/mobile/app/support')} /></div></AppShell>;
  }

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 pb-28 space-y-4">
        <PageHeader title={tkt.subject} subtitle={tkt.category} backTo="/mobile/app/support" badge={<Pill status={tkt.status} />} />

        <SpecListCard
          title="Ticket Summary"
          rows={[
            { label: 'Ticket ID', value: tkt.id, mono: true },
            { label: 'Category', value: tkt.category },
            { label: 'Opened', value: tkt.date },
            { label: 'Messages', value: `${tkt.thread.length}` },
            { label: 'Status', value: <Pill status={tkt.status} /> },
          ]}
        />

        <DetailSectionTitle title="Conversation" meta={`${tkt.thread.length} messages`} />
        <div className="space-y-2.5">
          {tkt.thread.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1.5 mb-1">
                {m.sender === 'user' ? 'You' : 'Support Team'}
              </span>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed ${m.sender === 'user' ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-card border border-border text-foreground'}`}>
                <div>{m.text}</div>
                <div className={`text-[10px] mt-1 tnum ${m.sender === 'user' ? 'opacity-75' : 'text-muted-foreground'}`}>{m.date}</div>
              </div>
            </div>
          ))}
        </div>
        <StickyFooter>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reply.trim()) return;
              replyTicket(tkt.id, reply.trim());
              setReply('');
            }}
            className="flex items-center gap-2"
          >
            <div className="flex-1"><TextInput value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply..." /></div>
            <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold press shrink-0">Send</button>
          </form>
        </StickyFooter>
      </div>
    </AppShell>
  );
}

export function ProfileScreen() {
  const { state, setLanguage, setTheme, setCurrency, signOut } = useAppStore();
  const navigate = useNavigate();

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="My Profile" subtitle="Preferences & workspace account" backTo="/mobile/app/more" />

        <Card className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={state.session.name} size="lg" />
            <div className="min-w-0">
              <div className="font-heading text-[16px] font-extrabold truncate">{state.session.name}</div>
              <div className="text-[12px] text-muted-foreground truncate">{state.session.email}</div>
              <Tag tone="primary">{state.session.role.toUpperCase()}</Tag>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/mobile/app/profile/edit')} className="px-3 py-1.5 rounded-xl border border-border text-[12px] font-bold press">Edit</button>
        </Card>

        <Card className="space-y-3">
          <SectionHeader title="Language & Display" />
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-muted-foreground flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> Language</div>
            <Segmented
              value={state.prefs.language}
              onChange={(l) => {
                setLanguage(l as 'en' | 'so');
                toast.success(l === 'so' ? 'Luqadda waxaa loo beddelay Soomaali' : 'Language switched to English');
              }}
              options={[
                { id: 'en', label: '🇬🇧 English' },
                { id: 'so', label: '🇸🇴 Soomaali' },
              ]}
            />
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-[12px] font-semibold text-muted-foreground">Display Currency</div>
            <Segmented
              value={state.prefs.displayCurrency}
              onChange={(c) => setCurrency(c as CurrencyCode)}
              options={[
                { id: 'USD', label: 'USD ($)' },
                { id: 'SOS', label: 'SOS' },
                { id: 'SLS', label: 'SLS' },
              ]}
            />
          </div>

          <Toggle
            title="Dark Mode"
            description="Calm slate theme for evening counters"
            checked={state.prefs.theme === 'dark'}
            onCheckedChange={(on) => setTheme(on ? 'dark' : 'light')}
          />
        </Card>

        <div className="space-y-2">
          <Card onClick={() => navigate('/mobile/app/profile/security')} className="flex items-center justify-between">
            <div className="flex items-center gap-3"><IconBubble icon={<Shield className="w-4 h-4" />} tone="primary" size="sm" /><span className="text-[13px] font-bold">Password & Security</span></div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Card>
          <Card onClick={() => navigate('/mobile/app/profile/sessions')} className="flex items-center justify-between">
            <div className="flex items-center gap-3"><IconBubble icon={<Smartphone className="w-4 h-4" />} tone="info" size="sm" /><span className="text-[13px] font-bold">Active Devices ({state.sessions.length})</span></div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </Card>
        </div>

        <button
          type="button"
          onClick={() => {
            signOut();
            toast.success('Signed out');
            navigate('/mobile/login');
          }}
          className="w-full py-3.5 rounded-2xl border border-destructive/30 text-destructive text-[13px] font-bold flex items-center justify-center gap-2 press"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </AppShell>
  );
}

export function ProfileEditScreen() {
  const { state, updateSession } = useAppStore();
  const navigate = useNavigate();
  const [name, setName] = useState(state.session.name);
  const [email, setEmail] = useState(state.session.email);
  const [phone, setPhone] = useState(state.session.phone);

  return (
    <AppShell hideBottomNav>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateSession({ name, email, phone });
          toast.success('Profile updated');
          navigate('/mobile/app/profile');
        }}
        className="px-4 pt-3 pb-28 space-y-4"
      >
        <PageHeader title="Edit Profile" subtitle="Personal account info" backTo="/mobile/app/profile" />
        <Card className="space-y-3">
          <Field label="Full Name"><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email"><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Phone"><TextInput value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        </Card>
        <StickyFooter><button type="submit" className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press">Save Profile</button></StickyFooter>
      </form>
    </AppShell>
  );
}

export function ProfileSecurityScreen() {
  const { state, updatePrefs, changeLocalPassword } = useAppStore();
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [promptMode, setPromptMode] = useState<'enroll' | 'verify' | null>(null);
  const [pendingAction, setPendingAction] = useState<'password' | 'test' | 'enable' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const biometricEnabled = state.prefs.biometricEnabled;
  const credential = state.prefs.biometricCredential;
  const requireOn = state.prefs.biometricRequireOn || {
    appUnlock: true,
    sensitiveActions: true,
    payments: false,
  };

  useEffect(() => {
    let active = true;
    getBiometricCapability().then((cap) => {
      if (active) setCapability(cap);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleBiometric = (next: boolean) => {
    if (next) {
      if (!credential) {
        setPendingAction('enable');
        setPromptMode('enroll');
      } else {
        setPendingAction('enable');
        setPromptMode('verify');
      }
    } else {
      updatePrefs({ biometricEnabled: false });
      toast.success('Biometric authentication disabled');
    }
  };

  const handleUpdateRequireOn = (key: keyof typeof requireOn, value: boolean) => {
    updatePrefs({
      biometricRequireOn: {
        ...requireOn,
        [key]: value,
      },
    });
    toast.success('Security rule updated');
  };

  const commitPasswordUpdate = () => {
    const res = changeLocalPassword(currentPw, newPw);
    if (!res.ok) {
      toast.error(res.error || 'Could not update password');
      return;
    }
    toast.success('Password updated');
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw.trim()) {
      toast.error('Enter your current password');
      return;
    }
    if (!newPw || newPw.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (confirmPw && newPw !== confirmPw) {
      toast.error('New passwords do not match');
      return;
    }
    if (biometricEnabled && requireOn.sensitiveActions) {
      setPendingAction('password');
      setPromptMode('verify');
      return;
    }
    commitPasswordUpdate();
  };

  const isFace = (credential?.method || capability?.recommendedMethod) === 'faceid';
  const sensorTitle = isFace ? 'Face ID' : 'Fingerprint';

  const formatShortDate = (iso?: string) => {
    if (!iso) return 'Just now';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <AppShell hideBottomNav>
      <div className="px-4 pt-3 pb-10 space-y-4">
        <PageHeader title="Password & Security" subtitle="Biometrics, passkeys & password" backTo="/mobile/app/profile" />

        <Card className="space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <IconBubble
                icon={isFace ? <ScanFace className="w-4.5 h-4.5" /> : <Fingerprint className="w-4.5 h-4.5" />}
                tone={biometricEnabled ? 'success' : 'primary'}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-extrabold text-foreground">Biometric Authentication</span>
                  <Tag tone={biometricEnabled ? 'success' : 'neutral'}>
                    {biometricEnabled ? 'Active' : 'Off'}
                  </Tag>
                </div>
                <div className="text-[11.5px] text-muted-foreground truncate">
                  {capability?.sensorLabel || 'Face ID / Fingerprint'} · On-device hardware
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-border/70 pt-1">
            <Toggle
              title={`Enable ${sensorTitle} Unlock`}
              description="Use mobile biometrics for quick sign-in & sensitive actions"
              checked={biometricEnabled}
              onCheckedChange={handleToggleBiometric}
            />
          </div>

          {biometricEnabled && (
            <div className="space-y-3 pt-1">
              <div className="rounded-2xl border border-border/80 bg-muted/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Smartphone className="w-4 h-4 text-primary shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-foreground truncate">
                        {credential?.deviceName || `${capability?.deviceLabel || 'Mobile Device'} · ${sensorTitle}`}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Enrolled {formatShortDate(credential?.enrolledAt)}
                        {credential?.lastVerifiedAt ? ` · Verified ${formatShortDate(credential.lastVerifiedAt)}` : ''}
                      </div>
                    </div>
                  </div>
                  <Tag tone={credential?.mode === 'webauthn' ? 'success' : 'info'}>
                    {credential?.mode === 'webauthn' ? 'WebAuthn' : 'Device'}
                  </Tag>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingAction('test');
                      setPromptMode('verify');
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center gap-1.5 press"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verify Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingAction('enable');
                      setPromptMode('enroll');
                    }}
                    className="py-2 px-3 rounded-xl border border-border bg-card text-[12px] font-bold text-foreground flex items-center justify-center gap-1.5 press"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Re-enroll
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    aria-label="Remove biometric passkey"
                    className="p-2 rounded-xl border border-destructive/30 text-destructive bg-card press"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="divide-y divide-border/70 border-t border-border/70 pt-1">
                <Toggle
                  title="App Sign-In & Unlock"
                  description="Allow Face ID / Fingerprint on login screen"
                  checked={requireOn.appUnlock}
                  onCheckedChange={(v) => handleUpdateRequireOn('appUnlock', v)}
                />
                <Toggle
                  title="Password & Security Changes"
                  description="Require biometric check before changing password"
                  checked={requireOn.sensitiveActions}
                  onCheckedChange={(v) => handleUpdateRequireOn('sensitiveActions', v)}
                />
                <Toggle
                  title="High-Value POS & Transfers"
                  description="Confirm voids, refunds & wallet transfers with biometrics"
                  checked={requireOn.payments}
                  onCheckedChange={(v) => handleUpdateRequireOn('payments', v)}
                />
              </div>
            </div>
          )}
        </Card>

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <IconBubble icon={<KeyRound className="w-4 h-4" />} tone="info" size="sm" />
                <div>
                  <div className="text-[13.5px] font-extrabold text-foreground">Change Password</div>
                  <div className="text-[11px] text-muted-foreground">Minimum 6 characters</div>
                </div>
              </div>
              {biometricEnabled && requireOn.sensitiveActions && (
                <Tag tone="primary">Biometric Protected</Tag>
              )}
            </div>
            <Field label="Current Password" required>
              <TextInput
                type="password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <Field label="New Password" required>
              <TextInput
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="At least 6 characters"
              />
            </Field>
            <Field label="Confirm New Password">
              <TextInput
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Re-enter new password"
              />
            </Field>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-primary text-primary-foreground text-[13.5px] font-bold shadow-float press"
            >
              Update Password
            </button>
          </Card>
        </form>

        <BiometricPromptSheet
          open={promptMode !== null}
          onOpenChange={(open) => {
            if (!open) {
              setPromptMode(null);
              setPendingAction(null);
            }
          }}
          mode={promptMode || 'verify'}
          title={
            pendingAction === 'password'
              ? 'Verify to Update Password'
              : promptMode === 'enroll'
              ? 'Enroll Biometric Sensor'
              : 'Verify Biometric Identity'
          }
          subtitle={
            pendingAction === 'password'
              ? 'Confirm with Face ID or Fingerprint before saving your new password'
              : undefined
          }
          userId={state.session.email || 'owner-1'}
          userName={state.session.email}
          userDisplayName={state.session.name}
          credential={credential}
          onSuccess={({ credential: newCred, verifiedAt, method }) => {
            if (newCred) {
              updatePrefs({
                biometricEnabled: true,
                biometricCredential: newCred,
              });
              toast.success(`${method === 'faceid' ? 'Face ID' : 'Fingerprint'} enrolled successfully`);
            } else {
              updatePrefs({
                biometricEnabled: true,
                biometricCredential: credential
                  ? { ...credential, lastVerifiedAt: verifiedAt }
                  : {
                      id: `bio-device-${Math.random().toString(36).slice(2, 8)}`,
                      deviceName: capability?.deviceLabel || 'Mobile Device',
                      method,
                      enrolledAt: verifiedAt,
                      lastVerifiedAt: verifiedAt,
                      mode: 'device',
                    },
              });
              if (pendingAction === 'password') {
                commitPasswordUpdate();
              } else if (pendingAction === 'enable') {
                toast.success(`${method === 'faceid' ? 'Face ID' : 'Fingerprint'} unlocked & enabled`);
              } else {
                toast.success(`${method === 'faceid' ? 'Face ID' : 'Fingerprint'} verified`);
              }
            }
            setPromptMode(null);
            setPendingAction(null);
          }}
        />

        <ConfirmDialog
          open={confirmRemove}
          onOpenChange={setConfirmRemove}
          title="Remove biometric passkey?"
          description="You will need to re-enroll Face ID or Fingerprint on this device to use biometric sign-in again."
          confirmLabel="Remove"
          onConfirm={() => {
            updatePrefs({
              biometricEnabled: false,
              biometricCredential: null,
            });
            toast.success('Biometric passkey removed');
          }}
        />
      </div>
    </AppShell>
  );
}

export function ProfileSessionsScreen() {
  const { state, revokeSession } = useAppStore();
  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Active Sessions" subtitle="Logged-in terminals & phones" backTo="/mobile/app/profile" />
        <div className="space-y-2.5">
          {state.sessions.map((s) => (
            <Card key={s.id} className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-bold">{s.device}</span>
                  {s.current && <Tag tone="success">This device</Tag>}
                </div>
                <div className="text-[11px] text-muted-foreground">{s.location} · {s.lastActive}</div>
              </div>
              {!s.current && (
                <button
                  type="button"
                  onClick={() => {
                    revokeSession(s.id);
                    toast.success('Session revoked');
                  }}
                  className="px-3 py-1.5 rounded-xl border border-destructive/30 text-destructive text-[11.5px] font-bold press"
                >
                  Revoke
                </button>
              )}
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
