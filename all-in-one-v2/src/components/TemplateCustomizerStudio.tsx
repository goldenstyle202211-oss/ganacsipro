import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  ImagePlus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { DocumentTemplatePreview } from '@/src/components/DocumentTemplatePreview';
import { StickyFooter } from '@/src/components/ui-kit';
import { DEFAULT_DOCUMENT_TEMPLATE } from '@/src/data/seed';
import {
  ACCENT_COLOR_SWATCHES,
  buildPreviewSale,
  DOCUMENT_TEMPLATE_PRESETS,
  resolveDocumentTemplate,
} from '@/src/lib/documentTemplate';
import { exportInvoicePdf, formatDate } from '@/src/lib/format';
import { readImageAsDataUrl } from '@/src/lib/imageUpload';
import { useAppStore } from '@/src/store/AppStore';
import {
  DocumentTemplateConfig,
  DocumentTemplateFont,
  DocumentTemplateLayout,
} from '@/src/types/store';

export interface TemplateCustomizerStudioProps {
  variant?: 'business' | 'mobile';
}

const FONT_OPTIONS: { id: DocumentTemplateFont; label: string; sample: string }[] = [
  { id: 'sans', label: 'Modern Sans', sample: 'Aa' },
  { id: 'serif', label: 'Trade Serif', sample: 'Aa' },
  { id: 'mono', label: 'Receipt Mono', sample: 'Aa' },
];

const TOGGLE_FIELDS: {
  key: keyof Pick<
    DocumentTemplateConfig,
    | 'showLogo'
    | 'showBusinessContact'
    | 'showTaxId'
    | 'showCustomerInfo'
    | 'showCashierAndBranch'
    | 'showSku'
    | 'showDiscountColumn'
    | 'showTaxRow'
    | 'showPaymentBreakdown'
    | 'showQrCode'
    | 'showSignatureLine'
  >;
  label: string;
  hint: string;
}[] = [
  { key: 'showLogo', label: 'Business Logo', hint: 'Show logo mark in header' },
  { key: 'showBusinessContact', label: 'Contact & Address', hint: 'Phone, email, city & address' },
  { key: 'showTaxId', label: 'Tax / Reg Number', hint: 'Display business registration ID' },
  { key: 'showCustomerInfo', label: 'Customer Info', hint: 'Show Bill To customer & phone' },
  { key: 'showCashierAndBranch', label: 'Branch & Cashier', hint: 'Branch location & staff name' },
  { key: 'showSku', label: 'Item SKU Codes', hint: 'Show SKU beneath item names' },
  { key: 'showDiscountColumn', label: 'Discount Line', hint: 'Show item & order discounts' },
  { key: 'showTaxRow', label: 'Tax Summary Row', hint: 'Display VAT / sales tax total' },
  { key: 'showPaymentBreakdown', label: 'Payment Breakdown', hint: 'Paid method & balance due' },
  { key: 'showQrCode', label: 'Verification QR', hint: 'Scannable QR stamp at bottom' },
  { key: 'showSignatureLine', label: 'Signature Lines', hint: 'Authorized & customer sign-off (A4)' },
];

export function TemplateCustomizerStudio({ variant = 'business' }: TemplateCustomizerStudioProps) {
  const { state, updateBusiness, money } = useAppStore();
  const b = state.business;
  const savedTemplate = useMemo(() => resolveDocumentTemplate(b), [b]);

  const [draft, setDraft] = useState<DocumentTemplateConfig>(savedTemplate);
  const [invoicePrefix, setInvoicePrefix] = useState(b.invoicePrefix || 'INV');
  const [receiptFooter, setReceiptFooter] = useState(b.receiptFooter || '');
  const [receiptSize, setReceiptSize] = useState<'58mm' | '80mm' | 'A4'>(b.receiptSize || '80mm');
  const [logo, setLogo] = useState(b.logo || '');

  const [previewMode, setPreviewMode] = useState<'invoice' | 'receipt'>(
    b.receiptSize === 'A4' ? 'invoice' : 'receipt'
  );
  const [thermalWidth, setThermalWidth] = useState<'58mm' | '80mm'>(
    b.receiptSize === '58mm' ? '58mm' : '80mm'
  );
  const [useLatestSale, setUseLatestSale] = useState(false);
  const [mobileSection, setMobileSection] = useState<'style' | 'copy' | 'fields'>('style');
  const [exportingPdf, setExportingPdf] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(savedTemplate);
    setInvoicePrefix(b.invoicePrefix || 'INV');
    setReceiptFooter(b.receiptFooter || '');
    setReceiptSize(b.receiptSize || '80mm');
    setLogo(b.logo || '');
  }, [savedTemplate, b.invoicePrefix, b.receiptFooter, b.receiptSize, b.logo]);

  const hasLatestSale = useMemo(
    () => state.sales.some((s) => s.status !== 'cancelled' && s.items.length > 0),
    [state.sales]
  );

  const previewSale = useMemo(
    () => buildPreviewSale(state, { invoicePrefix, preferLatest: useLatestSale && hasLatestSale }),
    [state, invoicePrefix, useLatestSale, hasLatestSale]
  );

  const branchName = useMemo(
    () =>
      state.branches.find((br) => br.id === previewSale.branchId)?.name ||
      state.branches[0]?.name ||
      'Main Branch',
    [state.branches, previewSale.branchId]
  );

  const previewBusiness = useMemo(
    () => ({
      ...b,
      invoicePrefix,
      receiptFooter,
      receiptSize,
      logo: logo || undefined,
      documentTemplate: draft,
    }),
    [b, invoicePrefix, receiptFooter, receiptSize, logo, draft]
  );

  const isDirty = useMemo(() => {
    return (
      JSON.stringify(draft) !== JSON.stringify(savedTemplate) ||
      invoicePrefix !== (b.invoicePrefix || 'INV') ||
      receiptFooter !== (b.receiptFooter || '') ||
      receiptSize !== (b.receiptSize || '80mm') ||
      (logo || '') !== (b.logo || '')
    );
  }, [draft, savedTemplate, invoicePrefix, receiptFooter, receiptSize, logo, b]);

  const setField = <K extends keyof DocumentTemplateConfig>(
    key: K,
    value: DocumentTemplateConfig[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (layoutId: DocumentTemplateLayout) => {
    const preset = DOCUMENT_TEMPLATE_PRESETS.find((p) => p.id === layoutId);
    if (!preset) return;
    setDraft((prev) => ({ ...prev, ...preset.patch }));
  };

  const handlePaperSelect = (nextPaper: 'A4' | '80mm' | '58mm') => {
    setReceiptSize(nextPaper);
    if (nextPaper === 'A4') {
      setPreviewMode('invoice');
    } else {
      setPreviewMode('receipt');
      setThermalWidth(nextPaper);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file (PNG, JPG, WEBP)');
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 480);
      setLogo(dataUrl);
      setDraft((prev) => ({ ...prev, showLogo: true }));
      toast.success('Logo loaded into live preview');
    } catch {
      toast.error('Failed to read image file');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = () => {
    updateBusiness({
      invoicePrefix: invoicePrefix.trim() || 'INV',
      receiptFooter: receiptFooter.trim(),
      receiptSize,
      logo: logo || undefined,
      documentTemplate: draft,
    });
    toast.success('Invoice & receipt template saved');
  };

  const handleReset = () => {
    setDraft(DEFAULT_DOCUMENT_TEMPLATE);
    setInvoicePrefix('INV');
    setReceiptFooter('Thank you for your business!');
    setReceiptSize('80mm');
    toast.info('Reset to default template — click Save to apply');
  };

  const handleTestPdf = async () => {
    setExportingPdf(true);
    try {
      await exportInvoicePdf({
        businessName: b.name || 'GanacsiPro',
        businessLogo: logo || undefined,
        businessCity: b.city,
        businessCountry: b.country,
        businessPhone: b.phone,
        businessEmail: b.email,
        businessAddress: b.address,
        businessRegNo: b.regNo,
        branchName,
        receiptFooter: receiptFooter.trim() || undefined,
        template: draft,
        sale: previewSale,
        formatMoney: money,
        formatDate,
        filename: `${previewSale.number}-preview.pdf`,
      });
      toast.success('Sample PDF downloaded with your current design');
    } catch {
      toast.error('Failed to generate sample PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const renderStyleControls = () => (
    <div className="space-y-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          Template Preset
        </div>
        <div className="grid grid-cols-3 gap-2">
          {DOCUMENT_TEMPLATE_PRESETS.map((preset) => {
            const active = draft.layout === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left rounded-xl border p-2.5 transition-all cursor-pointer min-h-[44px] ${
                  active
                    ? 'border-primary bg-primary/10 ring-1 ring-primary/30'
                    : 'border-border bg-card hover:bg-muted/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold text-foreground">{preset.label}</span>
                  {active && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          Default Paper Size
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['A4', '80mm', '58mm'] as const).map((paper) => {
            const active = receiptSize === paper;
            return (
              <button
                key={paper}
                type="button"
                onClick={() => handlePaperSelect(paper)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[44px] whitespace-nowrap ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-muted/50'
                }`}
              >
                {paper === 'A4' ? 'A4 Invoice' : `${paper} Thermal`}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Accent Color
          </span>
          <span className="text-[11px] font-mono text-muted-foreground uppercase">
            {draft.accentColor}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_COLOR_SWATCHES.map((sw) => {
            const active = draft.accentColor.toLowerCase() === sw.hex.toLowerCase();
            return (
              <button
                key={sw.hex}
                type="button"
                title={sw.name}
                onClick={() => setField('accentColor', sw.hex)}
                className={`h-9 w-9 rounded-xl border transition-transform cursor-pointer flex items-center justify-center ${
                  active ? 'scale-105 ring-2 ring-offset-2 ring-primary border-white' : 'border-border'
                }`}
                style={{ backgroundColor: sw.hex }}
                aria-label={sw.name}
              >
                {active && <Check className="h-4 w-4 text-white" />}
              </button>
            );
          })}
          <label
            className="h-9 px-2.5 rounded-xl border border-border bg-card flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer hover:bg-muted/40"
            title="Choose custom color"
          >
            <input
              type="color"
              value={draft.accentColor}
              onChange={(e) => setField('accentColor', e.target.value)}
              className="h-5 w-5 rounded border-0 bg-transparent p-0 cursor-pointer"
            />
            <span>Custom</span>
          </label>
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
          Typography
        </div>
        <div className="grid grid-cols-3 gap-2">
          {FONT_OPTIONS.map((f) => {
            const active = draft.fontStyle === f.id;
            const cls =
              f.id === 'serif' ? 'font-serif' : f.id === 'mono' ? 'font-mono' : 'font-sans';
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setField('fontStyle', f.id)}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer min-h-[44px] ${
                  active
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-foreground hover:bg-muted/50'
                }`}
              >
                <div className={`text-sm font-bold ${cls}`}>{f.sample}</div>
                <div className="text-[11px] font-medium truncate">{f.label}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderCopyControls = () => (
    <div className="space-y-3.5">
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={handleLogoUpload}
        className="hidden"
      />
      <div className="rounded-xl border border-border bg-muted/20 p-3 flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl border border-border bg-white overflow-hidden flex items-center justify-center shrink-0">
          {logo ? (
            <img src={logo} alt={b.name || 'Logo'} className="h-full w-full object-contain p-0.5" />
          ) : (
            <span className="text-base font-extrabold text-primary">
              {(b.name || 'G').charAt(0).toUpperCase()}
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold text-foreground">Document Logo</div>
          <div className="text-[11px] text-muted-foreground truncate">
            Shown on invoices, receipts & PDF exports
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer min-h-[36px] whitespace-nowrap"
          >
            {logo ? <ImagePlus className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
            {logo ? 'Change' : 'Upload'}
          </button>
          {logo && (
            <button
              type="button"
              onClick={() => setLogo('')}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-card p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer min-h-[36px] min-w-[36px]"
              aria-label="Remove logo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground">Invoice Prefix</span>
          <input
            type="text"
            value={invoicePrefix}
            onChange={(e) => setInvoicePrefix(e.target.value)}
            placeholder="INV"
            className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground">Invoice Heading</span>
          <input
            type="text"
            value={draft.invoiceTitle}
            onChange={(e) => setField('invoiceTitle', e.target.value)}
            placeholder="INVOICE"
            className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground">Receipt Heading</span>
          <input
            type="text"
            value={draft.receiptTitle}
            onChange={(e) => setField('receiptTitle', e.target.value)}
            placeholder="SALES RECEIPT"
            className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground">Header Subtitle (Optional)</span>
          <input
            type="text"
            value={draft.headerNote}
            onChange={(e) => setField('headerNote', e.target.value)}
            placeholder="e.g. Official Trade Document"
            className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-semibold text-foreground">Footer Thank-You / Terms Note</span>
        <textarea
          rows={2}
          value={receiptFooter}
          onChange={(e) => setReceiptFooter(e.target.value)}
          placeholder="Thank you for your business!"
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </label>
    </div>
  );

  const renderFieldToggles = () => (
    <div className="divide-y divide-border rounded-xl border border-border bg-card overflow-hidden">
      {TOGGLE_FIELDS.map((item) => {
        const enabled = draft[item.key];
        return (
          <label
            key={item.key}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer hover:bg-muted/30 transition-colors min-h-[48px]"
          >
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-foreground">{item.label}</div>
              <div className="text-[11px] text-muted-foreground">{item.hint}</div>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setField(item.key, e.target.checked)}
              className="h-4 w-4 accent-primary rounded cursor-pointer shrink-0"
            />
          </label>
        );
      })}
    </div>
  );

  const renderPreviewToolbar = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
      <div className="inline-flex items-center rounded-xl border border-border bg-card p-1 gap-1">
        <button
          type="button"
          onClick={() => setPreviewMode('invoice')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
            previewMode === 'invoice'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          A4 Invoice
        </button>
        <button
          type="button"
          onClick={() => {
            setPreviewMode('receipt');
            setThermalWidth('80mm');
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
            previewMode === 'receipt' && thermalWidth === '80mm'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Printer className="h-3.5 w-3.5" />
          80mm Receipt
        </button>
        <button
          type="button"
          onClick={() => {
            setPreviewMode('receipt');
            setThermalWidth('58mm');
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
            previewMode === 'receipt' && thermalWidth === '58mm'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          58mm
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {hasLatestSale && (
          <button
            type="button"
            onClick={() => setUseLatestSale((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
              useLatestSale
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-card text-foreground hover:bg-muted/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {useLatestSale ? 'Using Latest Sale' : 'Use Latest Sale'}
          </button>
        )}
        <button
          type="button"
          onClick={handleTestPdf}
          disabled={exportingPdf}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/50 cursor-pointer whitespace-nowrap min-h-[36px] disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {exportingPdf ? 'Generating...' : 'Test PDF'}
        </button>
      </div>
    </div>
  );

  if (variant === 'mobile') {
    return (
      <div className="space-y-4 pb-28">
        {/* Live Preview Stage */}
        <div className="rounded-2xl border border-border bg-muted/35 p-3 space-y-3">
          {renderPreviewToolbar()}
          <div className="overflow-x-auto py-1">
            <DocumentTemplatePreview
              mode={previewMode}
              receiptWidth={thermalWidth}
              business={previewBusiness}
              template={draft}
              sale={previewSale}
              branchName={branchName}
              formatMoney={money}
              formatDate={formatDate}
            />
          </div>
        </div>

        {/* Control Section Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1">
          {[
            { id: 'style' as const, label: 'Style & Color' },
            { id: 'copy' as const, label: 'Brand & Text' },
            { id: 'fields' as const, label: 'Sections' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileSection(tab.id)}
              className={`rounded-xl py-2.5 text-xs font-bold transition-colors cursor-pointer min-h-[44px] ${
                mobileSection === tab.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          {mobileSection === 'style' && renderStyleControls()}
          {mobileSection === 'copy' && renderCopyControls()}
          {mobileSection === 'fields' && renderFieldToggles()}
        </div>

        <StickyFooter>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-3.5 rounded-2xl border border-border bg-card text-foreground text-xs font-bold press shrink-0 whitespace-nowrap min-h-[48px] flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 py-3.5 rounded-2xl bg-primary text-primary-foreground text-[14px] font-bold shadow-float press min-h-[48px] flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {isDirty ? 'Save Template Changes' : 'Template Saved'}
            </button>
          </div>
        </StickyFooter>
      </div>
    );
  }

  // BUSINESS PORTAL SPLIT STUDIO
  return (
    <div className="space-y-5">
      {/* Top Action Strip */}
      <div className="gp-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-foreground">Visual Invoice &amp; Receipt Studio</div>
          <div className="text-xs text-muted-foreground">
            Customize colors, typography, branding, and visible line-item sections with instant live preview.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Save className="h-3.5 w-3.5" />
            {isDirty ? 'Save Template' : 'Saved'}
          </button>
        </div>
      </div>

      {/* 2-Column Split Editor + Sticky Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-6 items-start">
        <div className="space-y-5">
          <div className="gp-card p-5 space-y-4">
            <div className="text-sm font-bold text-foreground border-b border-border pb-2.5">
              1. Layout, Paper &amp; Colors
            </div>
            {renderStyleControls()}
          </div>

          <div className="gp-card p-5 space-y-4">
            <div className="text-sm font-bold text-foreground border-b border-border pb-2.5">
              2. Branding &amp; Document Copy
            </div>
            {renderCopyControls()}
          </div>

          <div className="gp-card p-5 space-y-4">
            <div className="text-sm font-bold text-foreground border-b border-border pb-2.5">
              3. Visible Sections &amp; Fields
            </div>
            {renderFieldToggles()}
          </div>
        </div>

        <div className="xl:sticky xl:top-20 rounded-2xl border border-border bg-muted/35 p-4 sm:p-5 space-y-4">
          {renderPreviewToolbar()}
          <div className="overflow-x-auto py-2">
            <div className={previewMode === 'invoice' ? 'max-w-[680px] mx-auto' : ''}>
              <DocumentTemplatePreview
                mode={previewMode}
                receiptWidth={thermalWidth}
                business={previewBusiness}
                template={draft}
                sale={previewSale}
                branchName={branchName}
                formatMoney={money}
                formatDate={formatDate}
              />
            </div>
          </div>
          <div className="text-center text-[11px] text-muted-foreground">
            Changes preview live immediately. Click <span className="font-semibold text-foreground">Save Template</span> to apply to all future prints, POS receipts, and exported PDFs.
          </div>
        </div>
      </div>
    </div>
  );
}
