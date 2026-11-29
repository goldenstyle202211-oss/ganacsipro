import React, { useEffect, useMemo, useState } from 'react';
import {
  Check, Contrast, Eye, Monitor, Moon, Palette, RotateCcw, Save, Smartphone, Sparkles, Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { DEFAULT_BRAND_THEME } from '@/src/data/seed';
import {
  BRAND_SURFACE_OPTIONS,
  BRAND_THEME_PRESETS,
  computeBrandCssVars,
  getReadableForeground,
  isValidHex,
  normalizeHex,
  resolveBrandTheme,
} from '@/src/lib/brandTheme';
import { useAppStore } from '@/src/store/AppStore';
import { BrandSurfaceStyle, BrandThemeConfig } from '@/src/types/store';

interface ColorFieldRowProps {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
  fallback: string;
  showContrastBadge?: boolean;
}

function ColorFieldRow({
  label,
  hint,
  value,
  onChange,
  fallback,
  showContrastBadge = false,
}: ColorFieldRowProps) {
  const [hexInput, setHexInput] = useState(value);

  useEffect(() => {
    setHexInput(value);
  }, [value]);

  const valid = isValidHex(hexInput);
  const contrast = useMemo(() => getReadableForeground(value), [value]);

  const handleHexChange = (raw: string) => {
    const formatted = raw.startsWith('#') ? raw.toUpperCase() : `#${raw.toUpperCase()}`;
    setHexInput(formatted.slice(0, 7));
    if (isValidHex(formatted)) {
      onChange(formatted);
    }
  };

  const handleBlur = () => {
    const normalized = normalizeHex(hexInput, fallback);
    setHexInput(normalized);
    onChange(normalized);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[13px] font-bold text-foreground">{label}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
        {showContrastBadge && (
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-bold border"
            style={{
              backgroundColor: value,
              color: contrast.hex,
              borderColor: contrast.isLightText ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.18)',
            }}
            title={`Auto-selected ${contrast.isLightText ? 'white' : 'dark'} text (${contrast.ratio}:1 contrast)`}
          >
            <Contrast className="w-3 h-3" />
            {contrast.isLightText ? 'White text' : 'Dark text'} · {contrast.ratio}:1
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <label className="relative h-10 w-12 rounded-lg border border-border overflow-hidden shrink-0 cursor-pointer shadow-xs">
          <input
            type="color"
            value={value}
            onChange={(e) => {
              const next = e.target.value.toUpperCase();
              setHexInput(next);
              onChange(next);
            }}
            aria-label={`${label} color picker`}
            className="absolute -inset-2 w-16 h-16 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={hexInput}
            onChange={(e) => handleHexChange(e.target.value)}
            onBlur={handleBlur}
            maxLength={7}
            spellCheck={false}
            placeholder={fallback}
            aria-label={`${label} hex code`}
            className={`h-10 w-full rounded-lg border px-3 font-mono text-[13px] font-semibold bg-background text-foreground focus:outline-none focus:ring-2 ${
              valid
                ? 'border-input focus:ring-primary/25 focus:border-primary'
                : 'border-destructive focus:ring-destructive/25'
            }`}
          />
        </div>
      </div>
      {!valid && (
        <div className="text-[11px] font-medium text-destructive">
          Enter a valid 6-digit hex color (e.g. {fallback})
        </div>
      )}
    </div>
  );
}

export function BrandThemeCustomizer({
  variant = 'business',
  onSaved,
}: {
  variant?: 'business' | 'mobile' | 'onboarding';
  onSaved?: (theme: BrandThemeConfig) => void;
}) {
  const { state, updateBusiness, setTheme } = useAppStore();
  const savedTheme = useMemo(
    () => resolveBrandTheme(state.business.brandTheme),
    [state.business.brandTheme]
  );

  const [draft, setDraft] = useState<BrandThemeConfig>(savedTheme);
  const [previewDark, setPreviewDark] = useState(state.prefs.theme === 'dark');

  useEffect(() => {
    setDraft(savedTheme);
  }, [savedTheme]);

  useEffect(() => {
    setPreviewDark(state.prefs.theme === 'dark');
  }, [state.prefs.theme]);

  const isDirty =
    draft.primaryColor !== savedTheme.primaryColor ||
    draft.secondaryColor !== savedTheme.secondaryColor ||
    draft.surfaceAccent !== savedTheme.surfaceAccent ||
    draft.surfaceStyle !== savedTheme.surfaceStyle;

  const isDefault =
    draft.primaryColor === DEFAULT_BRAND_THEME.primaryColor &&
    draft.secondaryColor === DEFAULT_BRAND_THEME.secondaryColor &&
    draft.surfaceAccent === DEFAULT_BRAND_THEME.surfaceAccent &&
    draft.surfaceStyle === DEFAULT_BRAND_THEME.surfaceStyle;

  const primaryContrast = useMemo(() => getReadableForeground(draft.primaryColor), [draft.primaryColor]);
  const secondaryContrast = useMemo(() => getReadableForeground(draft.secondaryColor), [draft.secondaryColor]);
  const previewCssVars = useMemo(
    () => computeBrandCssVars(draft, { darkMode: previewDark }),
    [draft, previewDark]
  );

  const applyUpdate = (next: BrandThemeConfig, message?: string) => {
    const resolved = resolveBrandTheme(next);
    setDraft(resolved);
    updateBusiness({ brandTheme: resolved });
    onSaved?.(resolved);
    if (message) toast.success(message);
  };

  const handleSave = () => {
    applyUpdate(draft, 'Brand theme saved and applied globally');
  };

  const handleReset = () => {
    applyUpdate(DEFAULT_BRAND_THEME, 'Reset to default GanacsiPro Orange');
  };

  const updateDraftField = <K extends keyof BrandThemeConfig>(key: K, value: BrandThemeConfig[K]) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (variant === 'onboarding') {
        updateBusiness({ brandTheme: resolveBrandTheme(next) });
      }
      return next;
    });
  };

  const bizName = state.business.name || 'Your Business';

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
            style={{
              backgroundColor: draft.primaryColor,
              color: primaryContrast.hex,
            }}
          >
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm sm:text-base font-extrabold text-foreground">
              Brand Color &amp; Theme Customizer
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Personalize colors for your business workspace, mobile POS, and branded header with automatic WCAG text contrast.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault && !isDirty}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default (GanacsiPro Orange)
          </button>
          {variant !== 'onboarding' && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold shadow-xs cursor-pointer transition-opacity hover:opacity-95"
              style={{
                backgroundColor: draft.primaryColor,
                color: primaryContrast.hex,
              }}
            >
              <Save className="w-3.5 h-3.5" />
              {isDirty ? 'Save Brand Theme' : 'Theme Active'}
            </button>
          )}
        </div>
      </div>

      {/* Quick Curated Palettes */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Quick Brand Presets
            </span>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => {
                setPreviewDark(false);
                if (variant !== 'onboarding') setTheme('light');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                !previewDark ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              <Sun className="w-3 h-3" /> Light
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewDark(true);
                if (variant !== 'onboarding') setTheme('dark');
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                previewDark ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              <Moon className="w-3 h-3" /> Dark
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {BRAND_THEME_PRESETS.map((preset) => {
            const active =
              draft.primaryColor === preset.theme.primaryColor &&
              draft.secondaryColor === preset.theme.secondaryColor &&
              draft.surfaceStyle === preset.theme.surfaceStyle;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setDraft({ ...preset.theme });
                  if (variant === 'onboarding') {
                    updateBusiness({ brandTheme: preset.theme });
                  }
                }}
                className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                  active
                    ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                    : 'border-border bg-background hover:bg-muted/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center -space-x-1">
                    <span
                      className="h-5 w-5 rounded-full border border-white/70 shadow-xs"
                      style={{ backgroundColor: preset.theme.primaryColor }}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-white/70 shadow-xs"
                      style={{ backgroundColor: preset.theme.secondaryColor }}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-border shadow-xs"
                      style={{ backgroundColor: preset.theme.surfaceAccent }}
                    />
                  </div>
                  {active && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </div>
                <div className="mt-2 text-[12px] font-bold text-foreground truncate">{preset.name}</div>
                <div className="text-[10.5px] text-muted-foreground truncate">{preset.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Editor + Live Preview Grid */}
      <div
        className={`grid gap-5 items-start ${
          variant === 'business' ? 'grid-cols-1 xl:grid-cols-[1.05fr_0.95fr]' : 'grid-cols-1'
        }`}
      >
        {/* Color Pickers + Surface Options */}
        <div className="space-y-3">
          <ColorFieldRow
            label="Primary Brand Color"
            hint="Buttons, active nav highlights, hero accents & POS charge bar"
            value={draft.primaryColor}
            fallback={DEFAULT_BRAND_THEME.primaryColor}
            onChange={(hex) => updateDraftField('primaryColor', hex)}
            showContrastBadge
          />
          <ColorFieldRow
            label="Secondary / Accent Color"
            hint="Analytics charts, info badges & secondary highlights"
            value={draft.secondaryColor}
            fallback={DEFAULT_BRAND_THEME.secondaryColor}
            onChange={(hex) => updateDraftField('secondaryColor', hex)}
            showContrastBadge
          />
          <ColorFieldRow
            label="Sidebar / Surface Accent"
            hint="Soft tint for sidebar surfaces, callouts & pill highlights"
            value={draft.surfaceAccent}
            fallback={DEFAULT_BRAND_THEME.surfaceAccent}
            onChange={(hex) => updateDraftField('surfaceAccent', hex)}
          />

          {/* Surface Style Selector */}
          <div className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
            <div className="text-[13px] font-bold text-foreground">Sidebar &amp; Chrome Surface</div>
            <div className="grid grid-cols-2 gap-2">
              {BRAND_SURFACE_OPTIONS.map((opt) => {
                const selected = draft.surfaceStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDraftField('surfaceStyle', opt.id as BrandSurfaceStyle)}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-primary bg-primary/8 ring-1 ring-primary/30'
                        : 'border-border bg-background hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[12px] font-bold text-foreground">{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </div>
                    <div className="text-[10.5px] text-muted-foreground mt-0.5 leading-snug">
                      {opt.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Unsaved Preview Canvas */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 bg-muted/30">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-primary" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
                Live Brand Preview
              </span>
              {isDirty && (
                <span className="rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                  Unsaved Draft
                </span>
              )}
            </div>
            <span className="text-[11px] text-muted-foreground">
              {previewDark ? 'Dark Mode' : 'Light Mode'}
            </span>
          </div>

          {/* Isolated CSS-variable preview sandbox */}
          <div
            style={previewCssVars as React.CSSProperties}
            className={`p-4 space-y-3.5 transition-colors ${
              previewDark ? 'bg-[#0B111E] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'
            }`}
          >
            {/* Mini Business Portal Frame */}
            <div
              className="rounded-xl border overflow-hidden shadow-sm"
              style={{ borderColor: previewDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0' }}
            >
              <div className="flex items-center gap-1.5 px-3 py-2 border-b text-[10px] font-semibold text-muted-foreground"
                style={{
                  backgroundColor: previewDark ? '#131A26' : '#FFFFFF',
                  borderColor: previewDark ? 'rgba(148,163,184,0.18)' : '#E2E8F0',
                }}
              >
                <Monitor className="w-3 h-3" />
                <span>Business Portal &amp; Landing Preview</span>
              </div>

              <div className="grid grid-cols-[126px_1fr] min-h-[178px]">
                {/* Sidebar preview */}
                <div
                  className="p-2.5 border-r space-y-2"
                  style={{
                    backgroundColor: 'var(--brand-sidebar-bg)',
                    color: 'var(--brand-sidebar-fg)',
                    borderColor: 'var(--brand-sidebar-border)',
                    backdropFilter: draft.surfaceStyle === 'glass' ? 'blur(14px)' : undefined,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="h-6 w-6 rounded-md flex items-center justify-center font-extrabold text-[11px] shrink-0"
                      style={{
                        backgroundColor: draft.primaryColor,
                        color: primaryContrast.hex,
                      }}
                    >
                      {bizName.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-[11px] font-extrabold truncate">{bizName}</span>
                  </div>

                  <div className="space-y-1 pt-1">
                    <div
                      className="rounded-md px-2 py-1.5 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-sidebar-active-bg)',
                        color: 'var(--brand-sidebar-active-fg)',
                      }}
                    >
                      Dashboard
                    </div>
                    <div
                      className="rounded-md px-2 py-1 text-[10.5px]"
                      style={{ color: 'var(--brand-sidebar-muted)' }}
                    >
                      POS Terminal
                    </div>
                    <div
                      className="rounded-md px-2 py-1 text-[10.5px]"
                      style={{ color: 'var(--brand-sidebar-muted)' }}
                    >
                      Inventory
                    </div>
                  </div>
                </div>

                {/* Main workspace preview */}
                <div
                  className="p-3 space-y-2.5"
                  style={{
                    backgroundColor: previewDark ? '#0F172A' : '#FFFFFF',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11.5px] font-extrabold">Today&apos;s Revenue</div>
                      <div className="text-[10px] opacity-70">Auto-contrast UI controls</div>
                    </div>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-secondary-tint)',
                        color: draft.secondaryColor,
                      }}
                    >
                      +18.4% Growth
                    </span>
                  </div>

                  <div
                    className="rounded-lg p-2.5 border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: previewDark ? 'rgba(255,255,255,0.04)' : draft.surfaceAccent,
                      borderColor: 'var(--brand-primary-tint)',
                    }}
                  >
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-wider opacity-70">
                        Net Balance
                      </div>
                      <div className="text-sm font-extrabold tabular-nums">$12,480.00</div>
                    </div>
                    <span
                      className="rounded-lg px-2.5 py-1 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: draft.primaryColor,
                        color: primaryContrast.hex,
                      }}
                    >
                      New Sale
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-lg px-2.5 py-1 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: draft.primaryColor,
                        color: primaryContrast.hex,
                      }}
                    >
                      Primary Action
                    </span>
                    <span
                      className="rounded-lg px-2.5 py-1 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: draft.secondaryColor,
                        color: secondaryContrast.hex,
                      }}
                    >
                      Secondary Badge
                    </span>
                    <span
                      className="rounded-lg px-2 py-1 text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-primary-tint)',
                        color: 'var(--brand-accent-fg)',
                      }}
                    >
                      Active Tag
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mini Mobile POS Strip */}
            <div
              className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
              style={{
                backgroundColor: previewDark ? '#131A26' : '#FFFFFF',
                borderColor: previewDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--brand-primary-tint)',
                    color: 'var(--brand-accent-fg)',
                  }}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">Mobile POS Checkout</div>
                  <div className="text-[10px] opacity-70 truncate">3 items · Ready to charge</div>
                </div>
              </div>
              <span
                className="rounded-lg px-3 py-1.5 text-[11px] font-extrabold shrink-0"
                style={{
                  backgroundColor: draft.primaryColor,
                  color: primaryContrast.hex,
                }}
              >
                Charge $84.50
              </span>
            </div>

            {/* Contrast Verification Summary */}
            <div
              className="rounded-xl border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: previewDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
                borderColor: previewDark ? 'rgba(148,163,184,0.18)' : '#E2E8F0',
              }}
            >
              <span className="font-semibold">
                Button Text Auto-Contrast:
              </span>
              <span className="font-mono text-[10.5px]">
                Primary uses <strong>{primaryContrast.isLightText ? '#FFFFFF' : '#0F172A'}</strong> ({primaryContrast.ratio}:1) ·
                Secondary uses <strong>{secondaryContrast.isLightText ? '#FFFFFF' : '#0F172A'}</strong> ({secondaryContrast.ratio}:1)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Save Action for Mobile / Settings */}
      {variant !== 'onboarding' && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleReset}
            disabled={isDefault && !isDirty}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default (GanacsiPro Orange)
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold shadow-float cursor-pointer transition-opacity hover:opacity-95"
            style={{
              backgroundColor: draft.primaryColor,
              color: primaryContrast.hex,
            }}
          >
            <Save className="w-4 h-4" />
            Save Brand Theme
          </button>
        </div>
      )}
    </div>
  );
}
