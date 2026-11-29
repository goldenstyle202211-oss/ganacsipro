import React, { useMemo } from 'react';
import { BusinessProfile, DocumentTemplateConfig, Sale } from '@/src/types/store';

interface QrVisualProps {
  seed: string;
  accentColor: string;
  size?: number;
}

function QrVerificationStamp({ seed, accentColor, size = 54 }: QrVisualProps) {
  const cells = useMemo(() => {
    const grid = 11;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const matrix: boolean[] = [];
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const inTopLeft = r < 3 && c < 3;
        const inTopRight = r < 3 && c >= grid - 3;
        const inBottomLeft = r >= grid - 3 && c < 3;
        if (inTopLeft || inTopRight || inBottomLeft) {
          const isInner =
            (r === 1 && c === 1) ||
            (r === 1 && c === grid - 2) ||
            (r === grid - 2 && c === 1);
          const isOuter =
            (r === 0 || r === 2 || c === 0 || c === 2) ||
            (inTopRight && (r === 0 || r === 2 || c === grid - 3 || c === grid - 1)) ||
            (inBottomLeft && (r === grid - 3 || r === grid - 1 || c === 0 || c === 2));
          matrix.push(isInner || isOuter);
        } else {
          hash ^= (r * 31 + c * 17) & 0xff;
          hash = Math.imul(hash, 16777619);
          matrix.push(((hash >>> 0) & 3) !== 0);
        }
      }
    }
    return { grid, matrix };
  }, [seed]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${cells.grid} ${cells.grid}`}
      className="rounded border border-slate-200 bg-white p-1 shrink-0"
      aria-label="Verification QR code"
    >
      {cells.matrix.map((on, idx) =>
        on ? (
          <rect
            key={idx}
            x={idx % cells.grid}
            y={Math.floor(idx / cells.grid)}
            width={1}
            height={1}
            fill={idx < 33 ? accentColor : '#0f172a'}
          />
        ) : null
      )}
    </svg>
  );
}

export interface DocumentTemplatePreviewProps {
  mode: 'invoice' | 'receipt';
  receiptWidth?: '58mm' | '80mm';
  business: BusinessProfile;
  template: DocumentTemplateConfig;
  sale: Sale;
  branchName: string;
  formatMoney: (usd: number) => string;
  formatDate: (iso: string) => string;
  className?: string;
}

export function DocumentTemplatePreview({
  mode,
  receiptWidth = '80mm',
  business,
  template,
  sale,
  branchName,
  formatMoney,
  formatDate,
  className = '',
}: DocumentTemplatePreviewProps) {
  const accent = template.accentColor || '#FF5A00';
  const fontClass =
    template.fontStyle === 'serif'
      ? 'font-serif'
      : template.fontStyle === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const bizName = business.name?.trim() || 'Your Business Name';
  const locationText = [business.address, business.city, business.country].filter(Boolean).join(', ');
  const contactLine = [business.phone, business.email].filter(Boolean).join(' · ');
  const balanceDue = Math.max(0, +(sale.total - sale.paid).toFixed(2));
  const qrSeed = `${bizName}|${sale.number}|${sale.total.toFixed(2)}`;

  if (mode === 'receipt') {
    const isNarrow = receiptWidth === '58mm';
    return (
      <div
        className={`mx-auto bg-white text-slate-900 border border-slate-200 shadow-lg rounded-xl overflow-hidden ${fontClass} ${
          isNarrow ? 'w-[248px] text-[10.5px]' : 'w-[320px] text-[11.5px]'
        } ${className}`}
      >
        {template.layout === 'modern' && (
          <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
        )}

        <div className={isNarrow ? 'p-3.5 space-y-2.5' : 'p-4.5 space-y-3'}>
          <div
            className={`text-center pb-2.5 ${
              template.layout === 'classic'
                ? 'border-b-2 border-slate-900'
                : 'border-b border-dashed border-slate-300'
            }`}
          >
            {template.showLogo && (
              <div className="mb-2 flex justify-center">
                {business.logo ? (
                  <img
                    src={business.logo}
                    alt={bizName}
                    className="h-11 w-11 rounded-lg object-contain border border-slate-200 bg-white p-0.5"
                  />
                ) : (
                  <div
                    className="h-10 w-10 rounded-lg text-white flex items-center justify-center font-extrabold text-base"
                    style={{
                      backgroundColor: template.layout === 'compact' ? '#0f172a' : accent,
                    }}
                  >
                    {bizName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            )}

            <div className="font-bold text-[13.5px] leading-tight text-slate-900">{bizName}</div>

            {template.showBusinessContact && (
              <div className="text-[10px] text-slate-500 mt-0.5 space-y-0.5">
                {locationText && <div>{locationText}</div>}
                {contactLine && <div>{contactLine}</div>}
              </div>
            )}

            {template.showTaxId && business.regNo && (
              <div className="text-[9.5px] text-slate-500 mt-0.5 font-medium">
                {business.taxName || 'Tax'} ID: {business.regNo}
              </div>
            )}

            <div
              className="mt-2 inline-block px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.12em] rounded"
              style={
                template.layout === 'modern'
                  ? { backgroundColor: `${accent}18`, color: accent }
                  : { color: '#0f172a', border: '1px solid #cbd5e1' }
              }
            >
              {template.receiptTitle || 'SALES RECEIPT'}
            </div>

            {template.headerNote.trim() && (
              <div className="mt-1.5 text-[9.5px] text-slate-600">{template.headerNote}</div>
            )}
          </div>

          <div className="space-y-1 text-[10.5px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Receipt #</span>
              <span className="font-semibold text-slate-900 tabular-nums">{sale.number}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Date</span>
              <span className="text-slate-800 tabular-nums">{formatDate(sale.date)}</span>
            </div>
            {template.showCustomerInfo && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Customer</span>
                <span className="font-medium text-slate-900 truncate max-w-[155px] text-right">
                  {sale.customerName}
                </span>
              </div>
            )}
            {template.showCashierAndBranch && (
              <>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Branch</span>
                  <span className="text-slate-800 truncate max-w-[155px] text-right">{branchName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Cashier</span>
                  <span className="text-slate-800 truncate max-w-[155px] text-right">
                    {sale.employee || 'Staff'}
                  </span>
                </div>
              </>
            )}
          </div>

          <div
            className={`py-2 space-y-1.5 ${
              template.layout === 'classic'
                ? 'border-y border-slate-800'
                : 'border-y border-dashed border-slate-300'
            }`}
          >
            <div className="flex justify-between text-[9.5px] font-bold uppercase tracking-wider text-slate-500 pb-0.5">
              <span>Item</span>
              <span>Amount</span>
            </div>
            {sale.items.map((it, idx) => (
              <div key={idx} className="space-y-0.5">
                <div className="flex justify-between gap-2 items-start">
                  <div className="font-medium text-slate-900 leading-snug">
                    {it.qty}
                    {it.unitShort ? ` ${it.unitShort}` : 'x'} {it.name}
                    {template.showSku && it.sku ? (
                      <span className="block text-[9px] text-slate-400">SKU: {it.sku}</span>
                    ) : null}
                  </div>
                  <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatMoney(it.total)}
                  </span>
                </div>
                {template.showDiscountColumn && (it.discount || 0) > 0 && (
                  <div className="text-[9.5px] text-rose-600 tabular-nums">
                    Disc: -{formatMoney(it.discount || 0)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1 text-[10.5px]">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-slate-900">{formatMoney(sale.subtotal)}</span>
            </div>
            {template.showDiscountColumn && sale.discount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Discount</span>
                <span className="tabular-nums">-{formatMoney(sale.discount)}</span>
              </div>
            )}
            {template.showTaxRow && (
              <div className="flex justify-between text-slate-600">
                <span>{business.taxName || 'Tax'}</span>
                <span className="tabular-nums">{formatMoney(sale.tax)}</span>
              </div>
            )}
            <div
              className="flex justify-between items-center pt-1.5 mt-1 border-t border-slate-300 font-bold text-[13px]"
              style={{ color: template.layout === 'compact' ? '#0f172a' : accent }}
            >
              <span>TOTAL</span>
              <span className="tabular-nums">{formatMoney(sale.total)}</span>
            </div>

            {template.showPaymentBreakdown && (
              <div className="pt-1 space-y-0.5 text-[10px] text-slate-600">
                {sale.payments.map((p, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="uppercase">{p.method} Paid</span>
                    <span className="tabular-nums font-medium text-slate-900">{formatMoney(p.amount)}</span>
                  </div>
                ))}
                {balanceDue > 0.01 && (
                  <div className="flex justify-between text-rose-600 font-semibold">
                    <span>Balance Due</span>
                    <span className="tabular-nums">{formatMoney(balanceDue)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t border-dashed border-slate-300 text-center space-y-2">
            {template.showQrCode && (
              <div className="flex flex-col items-center gap-1">
                <QrVerificationStamp seed={qrSeed} accentColor={accent} size={46} />
                <span className="text-[8.5px] uppercase tracking-widest text-slate-400">
                  Scan to verify {sale.number}
                </span>
              </div>
            )}
            <div className="text-[10px] text-slate-500 leading-relaxed">
              {business.receiptFooter || `Thank you for shopping with ${bizName}!`}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // A4 INVOICE PREVIEW
  return (
    <div
      className={`w-full bg-white text-slate-900 border border-slate-200 shadow-lg rounded-xl overflow-hidden ${fontClass} ${className}`}
    >
      {template.layout === 'modern' && (
        <div className="h-2 w-full" style={{ backgroundColor: accent }} />
      )}
      {template.layout === 'classic' && (
        <div className="h-1.5 w-full bg-slate-900" />
      )}

      <div className={template.layout === 'compact' ? 'p-5 sm:p-6 space-y-4' : 'p-6 sm:p-8 space-y-6'}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-start gap-3.5">
            {template.showLogo &&
              (business.logo ? (
                <img
                  src={business.logo}
                  alt={bizName}
                  className="h-12 w-12 rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                />
              ) : (
                <div
                  className="h-12 w-12 rounded-xl text-white flex items-center justify-center font-extrabold text-lg shrink-0"
                  style={{
                    backgroundColor: template.layout === 'compact' ? '#0f172a' : accent,
                  }}
                >
                  {bizName.charAt(0).toUpperCase()}
                </div>
              ))}
            <div>
              <div className="text-base font-bold text-slate-900">{bizName}</div>
              {template.showBusinessContact && (
                <div className="text-xs text-slate-500 mt-0.5 space-y-0.5">
                  {locationText && <div>{locationText}</div>}
                  {contactLine && <div>{contactLine}</div>}
                </div>
              )}
              {template.showTaxId && business.regNo && (
                <div className="text-[11px] font-medium text-slate-600 mt-1">
                  {business.taxName || 'Tax'} Reg: {business.regNo}
                </div>
              )}
            </div>
          </div>

          <div className="sm:text-right">
            <div
              className="text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ color: template.layout === 'compact' ? '#334155' : accent }}
            >
              {template.invoiceTitle || 'INVOICE'}
            </div>
            <div className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">{sale.number}</div>
            <div className="text-xs text-slate-500 mt-0.5">{formatDate(sale.date)}</div>
            {template.headerNote.trim() && (
              <div className="text-[11px] text-slate-600 mt-1 max-w-[220px] sm:ml-auto">
                {template.headerNote}
              </div>
            )}
          </div>
        </div>

        {/* Metadata row */}
        {(template.showCustomerInfo || template.showCashierAndBranch) && (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-5 border-b border-slate-200 ${
              template.layout === 'classic' ? 'bg-slate-50/80 p-3.5 rounded-lg border border-slate-200' : ''
            }`}
          >
            {template.showCustomerInfo && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1">
                  BILL TO
                </div>
                <div className="font-bold text-slate-900">{sale.customerName}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {sale.customerPhone || 'Registered Account'}
                </div>
              </div>
            )}
            {template.showCashierAndBranch && (
              <div className={template.showCustomerInfo ? 'sm:text-right' : ''}>
                <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-1">
                  BRANCH &amp; STAFF
                </div>
                <div className="font-semibold text-slate-900">{branchName}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Served by {sale.employee || 'Staff'}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-left border-collapse">
            <thead>
              <tr
                className="text-[10.5px] font-semibold uppercase tracking-[0.06em]"
                style={
                  template.layout === 'modern'
                    ? { backgroundColor: `${accent}12`, color: '#334155', borderBottom: `2px solid ${accent}` }
                    : { borderBottom: '2px solid #0f172a', color: '#475569' }
                }
              >
                <th className="py-2.5 px-2.5">Item</th>
                <th className="py-2.5 px-2.5 text-right">Qty</th>
                <th className="py-2.5 px-2.5 text-left">Unit</th>
                <th className="py-2.5 px-2.5 text-right">Price</th>
                {template.showDiscountColumn && <th className="py-2.5 px-2.5 text-right">Discount</th>}
                <th className="py-2.5 px-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
              {sale.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-2.5 font-medium text-slate-900">
                    <div>{it.name}</div>
                    {template.showSku && it.sku && (
                      <div className="text-[10.5px] text-slate-400 mt-0.5">SKU: {it.sku}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap text-slate-700">
                    {it.qty}
                  </td>
                  <td className="py-2.5 px-2.5 text-left uppercase text-[11.5px] font-medium whitespace-nowrap text-slate-600">
                    {it.unitShort || 'pc'}
                  </td>
                  <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700">
                    {formatMoney(it.price)}
                  </td>
                  {template.showDiscountColumn && (
                    <td className="py-2.5 px-2.5 text-right tabular-nums text-rose-600">
                      {formatMoney(it.discount || 0)}
                    </td>
                  )}
                  <td className="py-2.5 px-2.5 text-right font-semibold tabular-nums text-slate-900">
                    {formatMoney(it.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary & QR / Payments */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-4 border-t border-slate-200">
          <div className="flex items-start gap-3.5 max-w-sm">
            {template.showQrCode && (
              <QrVerificationStamp seed={qrSeed} accentColor={accent} size={58} />
            )}
            <div className="space-y-2 text-xs text-slate-500">
              {template.showPaymentBreakdown && sale.payments.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    PAYMENT BREAKDOWN
                  </div>
                  {sale.payments.map((p, idx) => (
                    <div key={idx} className="text-slate-700 font-medium tabular-nums">
                      {p.method.toUpperCase()}: {formatMoney(p.amount)}
                    </div>
                  ))}
                </div>
              )}
              <p className="leading-relaxed">
                {business.receiptFooter || `Thank you for shopping with ${bizName}.`}
              </p>
            </div>
          </div>

          <div className="w-full sm:max-w-[240px] space-y-1.5 text-xs sm:text-sm ml-auto">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-slate-900">{formatMoney(sale.subtotal)}</span>
            </div>
            {template.showDiscountColumn && sale.discount > 0 && (
              <div className="flex justify-between text-rose-600">
                <span>Discount</span>
                <span className="tabular-nums font-medium">-{formatMoney(sale.discount)}</span>
              </div>
            )}
            {template.showTaxRow && (
              <div className="flex justify-between text-slate-500">
                <span>{business.taxName || 'Tax'}</span>
                <span className="tabular-nums font-medium text-slate-900">{formatMoney(sale.tax)}</span>
              </div>
            )}
            <div
              className="flex justify-between text-base font-bold pt-2 border-t border-slate-300"
              style={{ color: template.layout === 'compact' ? '#0f172a' : accent }}
            >
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(sale.total)}</span>
            </div>
            {template.showPaymentBreakdown && (
              <>
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Paid</span>
                  <span className="tabular-nums">{formatMoney(sale.paid)}</span>
                </div>
                {balanceDue > 0.01 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>Balance due</span>
                    <span className="tabular-nums">{formatMoney(balanceDue)}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {template.showSignatureLine && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 pt-6 border-t border-slate-100 text-[11px] text-slate-500">
            <div>
              <div className="h-6 border-b border-slate-300" />
              <div className="mt-1 font-medium">Authorized Signature</div>
            </div>
            <div>
              <div className="h-6 border-b border-slate-300" />
              <div className="mt-1 font-medium">Customer Acknowledgment</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
