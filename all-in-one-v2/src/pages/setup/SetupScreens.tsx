import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ChevronLeft, ImagePlus, MapPin, Palette, Plus, Rocket, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { BrandThemeCustomizer } from '@/src/components/BrandThemeCustomizer';
import { MobileFrame } from '@/src/components/layout/MobileFrame';
import { Card, Field, Select, StickyFooter, TextArea, TextInput } from '@/src/components/ui-kit';
import { WizardProgressStepper } from '@/src/components/WizardProgressStepper';
import { useAppStore } from '@/src/store/AppStore';
import {
  clearWizardDraft,
  useBusinessWizardDraft,
  WIZARD_STEPS,
} from '@/src/lib/businessWizardSession';
import { resolveTargetBranchId } from '@/src/lib/branchFilter';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
// platformApi removed – frontend-only build
import { CurrencyCode, UserRole } from '@/src/types/store';

function SetupChrome({
  step,
  completedSteps,
  maxStepReached,
  onSelectStep,
  kicker,
  title,
  subtitle,
  children,
  onContinue,
  continueLabel = 'Continue',
}: {
  step: number;
  completedSteps?: number[];
  maxStepReached?: number;
  onSelectStep?: (targetStep: number) => void;
  kicker: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  onContinue: () => void;
  continueLabel?: string;
}) {
  const navigate = useNavigate();
  const handleSelectStep = (targetStep: number) => {
    if (onSelectStep) {
      onSelectStep(targetStep);
      return;
    }
    const meta = WIZARD_STEPS[targetStep - 1];
    if (meta) navigate(`/mobile/setup/${meta.slug}`);
  };

  return (
    <MobileFrame className="px-4 pt-9 pb-28">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => (step > 1 ? handleSelectStep(step - 1) : navigate(-1))}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shrink-0 press mt-0.5"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <WizardProgressStepper
            variant="compact"
            currentStep={step}
            completedSteps={completedSteps}
            maxStepReached={maxStepReached}
            onSelectStep={handleSelectStep}
          />
        </div>
      </div>

      <div className="mt-5 space-y-1">
        <div className="text-[11px] font-bold tracking-[0.14em] text-primary uppercase">{kicker}</div>
        <h1 className="font-heading text-[22px] font-extrabold tracking-tight text-foreground">{title}</h1>
        <p className="text-[12.5px] text-muted-foreground">{subtitle}</p>
      </div>

      <div className="mt-5 space-y-4">{children}</div>

      <StickyFooter>
        <button
          type="button"
          onClick={onContinue}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold flex items-center justify-center gap-2 shadow-float press"
        >
          <span>{continueLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </StickyFooter>
    </MobileFrame>
  );
}

export function BusinessStep() {
  const navigate = useNavigate();
  const { state, updateBusiness } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [showThemePicker, setShowThemePicker] = useState(false);

  useEffect(() => {
    if (draft.currentStep !== 1) {
      updateDraft({ currentStep: 1 });
    }
  }, [draft.currentStep, updateDraft]);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (PNG, JPG, WEBP)');
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 480);
      updateDraft({ logo: dataUrl });
      updateBusiness({ logo: dataUrl });
      toast.success('Business logo uploaded');
    } catch {
      toast.error('Failed to process logo image');
    }
    e.target.value = '';
  };

  return (
    <SetupChrome
      step={1}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="BUSINESS"
      title="Tell us about your business"
      subtitle="This appears on invoices, receipts and reports."
      onContinue={() => {
        if (!draft.name.trim()) {
          toast.error('Business name is required');
          return;
        }
        updateBusiness({
          name: draft.name,
          phone: draft.phone,
          email: draft.email,
          website: draft.website,
          regNo: draft.regNo,
          description: draft.description,
          logo: draft.logo || undefined,
        });
        markStepCompleted(1, 2);
        navigate('/mobile/setup/category');
      }}
    >
      <Card className="space-y-3.5">
        <div className="flex flex-col items-center py-2">
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoFile}
            className="hidden"
          />
          <div className="relative">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              aria-label={draft.logo ? 'Change business logo' : 'Upload business logo'}
              className="w-20 h-20 rounded-2xl border border-dashed border-border bg-muted/50 hover:border-primary/50 hover:bg-primary/5 flex items-center justify-center text-muted-foreground overflow-hidden transition-colors press cursor-pointer"
            >
              {draft.logo ? (
                <img src={draft.logo} alt={draft.name || 'Business Logo'} className="w-full h-full object-contain p-1.5" />
              ) : (
                <Upload className="w-5 h-5" />
              )}
            </button>
            {draft.logo && (
              <button
                type="button"
                onClick={() => {
                  updateDraft({ logo: '' });
                  updateBusiness({ logo: undefined });
                  toast.success('Logo removed');
                }}
                aria-label="Remove business logo"
                className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-destructive text-white flex items-center justify-center shadow-sm press cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 mt-2.5">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-[12px] font-bold text-primary hover:underline cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {draft.logo ? 'Change logo' : 'Upload business logo'}
            </button>
          </div>
          <span className="text-[11px] text-muted-foreground mt-0.5">PNG, JPG or WEBP (optional)</span>
        </div>

        <Field label="Business name" required>
          <TextInput value={draft.name} onChange={(e) => updateDraft({ name: e.target.value })} />
        </Field>
        <Field label="Business phone">
          <TextInput value={draft.phone} onChange={(e) => updateDraft({ phone: e.target.value })} />
        </Field>
        <Field label="Business email">
          <TextInput type="email" value={draft.email} onChange={(e) => updateDraft({ email: e.target.value })} />
        </Field>
        <Field label="Website">
          <TextInput value={draft.website} onChange={(e) => updateDraft({ website: e.target.value })} placeholder="business.so" />
        </Field>
        <Field label="Registration number" hint="Optional">
          <TextInput value={draft.regNo} onChange={(e) => updateDraft({ regNo: e.target.value })} />
        </Field>
        <Field label="Description">
          <TextArea rows={3} value={draft.description} onChange={(e) => updateDraft({ description: e.target.value })} />
        </Field>
      </Card>

      <Card className="space-y-3">
        <button
          type="button"
          onClick={() => setShowThemePicker((v) => !v)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-foreground">Brand Colors &amp; Theme (Optional)</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Keep GanacsiPro Orange or pick your own brand palette
              </div>
            </div>
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showThemePicker ? 'rotate-180' : ''}`} />
        </button>
        {showThemePicker && (
          <div className="pt-2 border-t border-border">
            <BrandThemeCustomizer variant="onboarding" />
          </div>
        )}
      </Card>
    </SetupChrome>
  );
}

const BUSINESS_CATEGORIES = [
  { id: 'Retail Shop', emoji: '🏪' },
  { id: 'Supermarket', emoji: '🛒' },
  { id: 'Pharmacy', emoji: '💊' },
  { id: 'Wholesale', emoji: '📦' },
  { id: 'Distribution', emoji: '🚚' },
  { id: 'Restaurant', emoji: '🍽️' },
  { id: 'Electronics', emoji: '🔌' },
  { id: 'Clothing and Fashion', emoji: '👕' },
  { id: 'Construction Materials', emoji: '🧱' },
  { id: 'Agriculture', emoji: '🌾' },
  { id: 'Service Business', emoji: '🛠️' },
  { id: 'Other', emoji: '🗂️' },
];

export function CategoryStep() {
  const navigate = useNavigate();
  const { state, updateBusiness } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);

  useEffect(() => {
    if (draft.currentStep !== 2) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 2,
        maxStepReached: Math.max(prev.maxStepReached, 2),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  return (
    <SetupChrome
      step={2}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="CATEGORY"
      title="What kind of business is this?"
      subtitle="We pre-configure units, tax and reports for your category."
      onContinue={() => {
        updateBusiness({ category: draft.category || 'Retail Shop' });
        markStepCompleted(2, 3);
        navigate('/mobile/setup/location');
      }}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {BUSINESS_CATEGORIES.map((cat) => {
          const active = draft.category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateDraft({ category: cat.id })}
              className={`rounded-2xl p-3.5 border text-left transition-all press ${
                active ? 'border-primary bg-primary/[0.04] ring-1 ring-primary/30' : 'border-border bg-card'
              }`}
            >
              <div className="text-[22px]">{cat.emoji}</div>
              <div className="text-[12.5px] font-bold text-foreground mt-2 leading-snug">{cat.id}</div>
            </button>
          );
        })}
      </div>
    </SetupChrome>
  );
}

export function LocationStep() {
  const navigate = useNavigate();
  const { state, updateBusiness } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);

  useEffect(() => {
    if (draft.currentStep !== 3) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 3,
        maxStepReached: Math.max(prev.maxStepReached, 3),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  return (
    <SetupChrome
      step={3}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="LOCATION"
      title="Where do you operate?"
      subtitle="Used for tax, delivery and branch defaults."
      onContinue={() => {
        updateBusiness({
          country: draft.country,
          region: draft.region,
          city: draft.city,
          address: draft.address,
        });
        markStepCompleted(3, 4);
        navigate('/mobile/setup/currency');
      }}
    >
      <Card className="space-y-3.5">
        <Field label="Country">
          <Select value={draft.country} onChange={(e) => updateDraft({ country: e.target.value })}>
            <option value="Somaliland">Somaliland</option>
            <option value="Somalia">Somalia</option>
            <option value="Djibouti">Djibouti</option>
            <option value="Kenya">Kenya</option>
          </Select>
        </Field>
        <Field label="Region">
          <Select value={draft.region} onChange={(e) => updateDraft({ region: e.target.value })}>
            <option value="Maroodi Jeex">Maroodi Jeex</option>
            <option value="Sahil">Sahil</option>
            <option value="Togdheer">Togdheer</option>
            <option value="Awdal">Awdal</option>
            <option value="Banaadir">Banaadir</option>
          </Select>
        </Field>
        <Field label="City">
          <TextInput value={draft.city} onChange={(e) => updateDraft({ city: e.target.value })} />
        </Field>
        <Field label="Address">
          <TextInput
            value={draft.address}
            onChange={(e) => updateDraft({ address: e.target.value })}
            placeholder="District, street"
          />
        </Field>
        <div className="rounded-xl bg-muted/60 px-3 py-2.5 flex items-center justify-between">
          <span className="text-[12px] text-muted-foreground flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            {draft.pinnedLocation ? '9.5600° N, 44.0650° E pinned' : 'Pin location on map (optional)'}
          </span>
          <button
            type="button"
            onClick={() => {
              updateDraft({ pinnedLocation: true });
              toast.success('Store coordinates pinned');
            }}
            className="text-[12px] font-bold text-primary"
          >
            {draft.pinnedLocation ? 'Pinned' : 'Set on device'}
          </button>
        </div>
      </Card>
    </SetupChrome>
  );
}

export function CurrencyStep() {
  const navigate = useNavigate();
  const { state, updateBusiness, setCurrency } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);

  useEffect(() => {
    if (draft.currentStep !== 4) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 4,
        maxStepReached: Math.max(prev.maxStepReached, 4),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  return (
    <SetupChrome
      step={4}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="MONEY"
      title="Financial preferences"
      subtitle="You can change these later in settings."
      onContinue={() => {
        updateBusiness({
          currency: draft.currency,
          secondaryCurrency: draft.secondaryCurrency,
          taxName: draft.taxName,
          taxRate: Number(draft.taxRate) || 0,
          taxInclusive: draft.taxInclusive,
          dateFormat: draft.dateFormat,
          numberFormat: draft.numberFormat,
          fyStart: draft.fyStart,
        });
        setCurrency(draft.currency);
        markStepCompleted(4, 5);
        navigate('/mobile/setup/branch');
      }}
    >
      <Card className="space-y-3.5">
        <Field label="Default currency">
          <Select value={draft.currency} onChange={(e) => updateDraft({ currency: e.target.value as CurrencyCode })}>
            <option value="USD">USD</option>
            <option value="SOS">SOS</option>
            <option value="SLS">SLS</option>
          </Select>
        </Field>
        <Field label="Secondary currency">
          <Select
            value={draft.secondaryCurrency}
            onChange={(e) => updateDraft({ secondaryCurrency: e.target.value as CurrencyCode })}
          >
            <option value="SOS">SOS</option>
            <option value="SLS">SLS</option>
            <option value="USD">USD</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tax name">
            <TextInput value={draft.taxName} onChange={(e) => updateDraft({ taxName: e.target.value })} />
          </Field>
          <Field label="Tax rate %">
            <TextInput type="number" value={draft.taxRate} onChange={(e) => updateDraft({ taxRate: e.target.value })} />
          </Field>
        </div>
        <button
          type="button"
          onClick={() => updateDraft({ taxInclusive: !draft.taxInclusive })}
          className="w-full rounded-xl bg-muted/60 px-3 py-2.5 flex items-center justify-between"
        >
          <span className="text-[12.5px] font-semibold text-foreground">Prices include tax</span>
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center ${
              draft.taxInclusive ? 'bg-primary border-primary text-white' : 'border-input bg-card'
            }`}
          >
            {draft.taxInclusive && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>
        <Field label="Date format">
          <Select value={draft.dateFormat} onChange={(e) => updateDraft({ dateFormat: e.target.value })}>
            <option value="DD MMM YYYY">DD MMM YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </Select>
        </Field>
        <Field label="Number format">
          <Select value={draft.numberFormat} onChange={(e) => updateDraft({ numberFormat: e.target.value })}>
            <option value="1,234.56">1,234.56</option>
            <option value="1 234.56">1 234.56</option>
          </Select>
        </Field>
        <Field label="Financial year starts">
          <Select value={draft.fyStart} onChange={(e) => updateDraft({ fyStart: e.target.value })}>
            <option value="January">January</option>
            <option value="July">July</option>
          </Select>
        </Field>
      </Card>
    </SetupChrome>
  );
}

export function BranchStep() {
  const navigate = useNavigate();
  const { state, upsertBranch, upsertWarehouse } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);
  const main = state.branches[0];
  const mainWh = state.warehouses[0];

  useEffect(() => {
    if (draft.currentStep !== 5) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 5,
        maxStepReached: Math.max(prev.maxStepReached, 5),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  return (
    <SetupChrome
      step={5}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="BRANCH"
      title="Set up your first branch"
      subtitle="Branches can share stock through warehouses."
      onContinue={() => {
        if (!draft.branchName.trim()) {
          toast.error('Branch name is required');
          return;
        }
        upsertBranch({
          ...main,
          name: draft.branchName.trim(),
          location: draft.branchLocation.trim(),
          phone: draft.branchPhone.trim(),
        });
        if (draft.warehouseName.trim()) {
          upsertWarehouse({
            ...mainWh,
            name: draft.warehouseName.trim(),
            location: draft.branchLocation.trim() || draft.city,
          });
        }
        markStepCompleted(5, 6);
        navigate('/mobile/setup/team');
      }}
    >
      <Card className="space-y-3.5">
        <Field label="Branch name" required>
          <TextInput value={draft.branchName} onChange={(e) => updateDraft({ branchName: e.target.value })} />
        </Field>
        <Field label="Branch location">
          <TextInput value={draft.branchLocation} onChange={(e) => updateDraft({ branchLocation: e.target.value })} />
        </Field>
        <Field label="Branch phone">
          <TextInput value={draft.branchPhone} onChange={(e) => updateDraft({ branchPhone: e.target.value })} />
        </Field>
        <Field label="Warehouse name">
          <TextInput value={draft.warehouseName} onChange={(e) => updateDraft({ warehouseName: e.target.value })} />
        </Field>
      </Card>
      <p className="text-[11.5px] text-muted-foreground px-1">
        You can add more branches and warehouses anytime from Settings → Branches.
      </p>
    </SetupChrome>
  );
}

export function TeamStep() {
  const navigate = useNavigate();
  const { upsertEmployee, state } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);
  const [empName, setEmpName] = useState('');
  const [contact, setContact] = useState('');
  const [role, setRole] = useState<UserRole>('cashier');

  useEffect(() => {
    if (draft.currentStep !== 6) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 6,
        maxStepReached: Math.max(prev.maxStepReached, 6),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  const handleAdd = () => {
    if (!empName.trim() || !contact.trim()) {
      toast.error('Enter employee name and phone or email');
      return;
    }
    const newMember = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: empName.trim(),
      contact: contact.trim(),
      role,
    };
    updateDraft((prev) => ({
      ...prev,
      invited: [...prev.invited, newMember],
    }));
    upsertEmployee({
      name: empName.trim(),
      jobTitle: role.charAt(0).toUpperCase() + role.slice(1),
      branchId: resolveTargetBranchId(state),
      phone: contact.includes('@') ? '' : contact.trim(),
      email: contact.includes('@') ? contact.trim() : '',
      address: draft.city || state.business.city || '',
      startDate: new Date().toISOString().slice(0, 10),
      salary: 350,
      allowances: 40,
      employmentType: 'Full time',
      status: 'active',
      emergencyContact: '',
      role,
    });
    setEmpName('');
    setContact('');
    toast.success('Team member added');
  };

  return (
    <SetupChrome
      step={6}
      completedSteps={draft.completedSteps}
      maxStepReached={draft.maxStepReached}
      onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
      kicker="TEAM"
      title="Invite your team"
      subtitle="Assign roles now or later — permissions are enforced when they sign in."
      onContinue={() => {
        markStepCompleted(6, 7);
        navigate('/mobile/setup/complete');
      }}
    >
      <Card className="space-y-3.5">
        <Field label="Employee name">
          <TextInput value={empName} onChange={(e) => setEmpName(e.target.value)} placeholder="Full name" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone or email">
            <TextInput value={contact} onChange={(e) => setContact(e.target.value)} placeholder="+252 63..." />
          </Field>
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="manager">Manager</option>
              <option value="cashier">Cashier</option>
              <option value="accountant">Accountant</option>
              <option value="inventory">Inventory Manager</option>
              <option value="sales">Salesperson</option>
            </Select>
          </Field>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="w-full py-2.5 rounded-xl bg-primary/10 text-primary text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
        >
          <Plus className="w-4 h-4" />
          Add team member
        </button>
      </Card>

      {draft.invited.length === 0 ? (
        <p className="text-[12px] text-muted-foreground px-1">
          No team members yet — you can skip this step and invite people later.
        </p>
      ) : (
        <div className="space-y-2">
          {draft.invited.map((m, idx) => (
            <Card key={m.id || idx} className="p-3 flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-foreground">{m.name}</div>
                <div className="text-[11.5px] text-muted-foreground capitalize">{m.role} · {m.contact}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateDraft((prev) => ({
                    ...prev,
                    invited: prev.invited.filter((_, i) => i !== idx),
                  }))
                }
                aria-label={`Remove ${m.name}`}
                className="text-destructive p-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </Card>
          ))}
        </div>
      )}
    </SetupChrome>
  );
}

export function CompleteStep() {
  const navigate = useNavigate();
  const { state, updatePrefs } = useAppStore();
  const { draft, updateDraft, markStepCompleted } = useBusinessWizardDraft(state);

  useEffect(() => {
    if (draft.currentStep !== 7) {
      updateDraft((prev) => ({
        ...prev,
        currentStep: 7,
        maxStepReached: Math.max(prev.maxStepReached, 7),
      }));
    }
  }, [draft.currentStep, updateDraft]);

  return (
    <MobileFrame className="px-4 pt-9 pb-10">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => navigate('/mobile/setup/team')}
          aria-label="Back"
          className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center shrink-0 press mt-0.5"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <WizardProgressStepper
            variant="compact"
            currentStep={7}
            completedSteps={draft.completedSteps}
            maxStepReached={7}
            onSelectStep={(target) => navigate(`/mobile/setup/${WIZARD_STEPS[target - 1].slug}`)}
          />
        </div>
      </div>

      <div className="flex flex-col items-center text-center anim-pop mt-8 px-1">
        <div className="w-24 h-24 rounded-full bg-success/15 flex items-center justify-center">
          <div className="w-16 h-16 rounded-full bg-success text-white flex items-center justify-center shadow-lg">
            <Check className="w-8 h-8 stroke-[3]" />
          </div>
        </div>

        <h1 className="font-heading text-[24px] font-extrabold tracking-tight text-foreground mt-6">
          Your business is ready
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1.5 max-w-[280px]">
          Everything is configured. Open your dashboard to start selling.
        </p>

        <div className="w-full space-y-2.5 mt-7">
          {[
            'Sales, POS and inventory ready',
            'Double-entry books configured',
            'Alerts and reports switched on',
          ].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-border/80 bg-card px-4 py-3 flex items-center gap-3 text-left shadow-card"
            >
              <Check className="w-4 h-4 text-success shrink-0" />
              <span className="text-[12.5px] font-semibold text-foreground">{item}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={async () => {
            markStepCompleted(7, 7);
            clearWizardDraft();
            updatePrefs({ onboarded: true, authenticated: true });
            // Frontend-only: no backend sync needed
            navigate('/mobile/app/dashboard');
          }}
          className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-heading text-[14px] font-bold flex items-center justify-center gap-2 shadow-float press mt-7"
        >
          <Rocket className="w-4 h-4" />
          Open My Dashboard
        </button>
      </div>
    </MobileFrame>
  );
}
