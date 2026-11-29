import { BusinessProfile, Debt, Sale } from '@/src/types/store';
import type { CashRegisterShift } from '@/src/lib/platformApi';

export function sanitizeWhatsAppPhone(phone?: string): string {
  if (!phone) return '';
  let digits = phone.replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  // Normalize local Somali/Somaliland mobile formats (e.g. 063..., 061..., 63...)
  if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 10) {
    digits = `252${digits.slice(1)}`;
  } else if (!digits.startsWith('252') && digits.length === 9 && /^(6[0-9]|7[0-9]|9[0-9])/.test(digits)) {
    digits = `252${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, text: string): string {
  const cleanPhone = sanitizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(text);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export async function openWhatsAppMessage(options: {
  phone?: string;
  text: string;
}): Promise<{ opened: boolean; copied: boolean; hasPhone: boolean }> {
  const cleanPhone = sanitizeWhatsAppPhone(options.phone);
  const url = buildWhatsAppUrl(cleanPhone, options.text);
  let copied = false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(options.text);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return { opened: true, copied, hasPhone: Boolean(cleanPhone) };
  }

  return { opened: false, copied, hasPhone: Boolean(cleanPhone) };
}

export function formatWhatsAppInvoiceMessage(
  sale: Sale,
  business: BusinessProfile,
  formatMoneyFn: (amount: number) => string
): string {
  const bizName = business.name || 'GanacsiPro';
  const dateStr = (sale.date || '').slice(0, 10);
  const balance = Math.max(0, +(sale.total - sale.paid).toFixed(2));
  const lines = sale.items
    .slice(0, 12)
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.name} (${it.qty}${it.unitShort ? ` ${it.unitShort}` : ''}) — ${formatMoneyFn(it.total)}`
    );
  if (sale.items.length > 12) {
    lines.push(`... +${sale.items.length - 12} more items`);
  }

  const parts = [
    `*${bizName}*`,
    business.phone ? `Tel: ${business.phone}` : '',
    `━━━━━━━━━━━━━━━`,
    `*INVOICE / RASIID: ${sale.number}*`,
    `Customer: ${sale.customerName}`,
    `Date: ${dateStr}`,
    `Status: ${sale.status.toUpperCase()}`,
    `━━━━━━━━━━━━━━━`,
    ...lines,
    `━━━━━━━━━━━━━━━`,
    sale.discount > 0 ? `Discount: -${formatMoneyFn(sale.discount)}` : '',
    sale.tax > 0 ? `Tax: ${formatMoneyFn(sale.tax)}` : '',
    `*Total: ${formatMoneyFn(sale.total)}*`,
    `Paid: ${formatMoneyFn(sale.paid)}`,
    balance > 0.01 ? `*Balance Due: ${formatMoneyFn(balance)}*` : 'Paid in Full',
    '',
    business.receiptFooter || 'Mahadsanid / Thank you for your business!',
  ].filter(Boolean);

  return parts.join('\n');
}

export function formatWhatsAppDebtReminderMessage(
  debt: Debt,
  business: BusinessProfile,
  formatMoneyFn: (amount: number) => string
): string {
  const bizName = business.name || 'GanacsiPro';
  const balance = Math.max(0, +(debt.original - debt.paid).toFixed(2));
  const due = debt.dueDate || '';
  const isOverdue = Boolean(due && due < new Date().toISOString().slice(0, 10) && balance > 0.01);

  return [
    `*${bizName}*`,
    business.phone ? `Tel: ${business.phone}` : '',
    `━━━━━━━━━━━━━━━`,
    isOverdue
      ? `*XASUUSIN DEYN (OVERDUE REMINDER)*`
      : `*XASUUSIN DEYN / PAYMENT REMINDER*`,
    `Asc ${debt.partyName},`,
    `Waxaan ku xasuusineynaa deynta baaqiga kuu ah ee tixraaca *${debt.reference}*:`,
    `• Wadarta / Original: ${formatMoneyFn(debt.original)}`,
    `• La bixiyay / Paid: ${formatMoneyFn(debt.paid)}`,
    `• *Baaqiga / Balance Due: ${formatMoneyFn(balance)}*`,
    due ? `• Ballanta / Due Date: ${due}${isOverdue ? ' (Waqtigii waa dhaafay / Overdue)' : ''}` : '',
    '',
    `Fadlan nagala soo xiriir bixinta ZAAD / eDahab ama xafiiska. Mahadsanid!`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatWhatsAppZReportMessage(
  shift: CashRegisterShift,
  business: BusinessProfile,
  formatMoneyFn: (amount: number) => string
): string {
  const bizName = business.name || 'GanacsiPro';
  const varianceSign = shift.variance > 0 ? '+' : '';
  return [
    `*${bizName} — END-OF-DAY Z-REPORT*`,
    `Register: ${shift.code} · ${shift.branchName}`,
    `Cashier: ${shift.cashierName}`,
    `Opened: ${(shift.openedAt || '').slice(0, 16).replace('T', ' ')}`,
    `Closed: ${(shift.closedAt || '').slice(0, 16).replace('T', ' ')}`,
    `━━━━━━━━━━━━━━━`,
    `Opening Float: ${formatMoneyFn(shift.openingFloat)}`,
    `Sales Count: ${shift.salesCount} (${formatMoneyFn(shift.totalSales)})`,
    `Cash (Exp / Counted): ${formatMoneyFn(shift.expectedByMethod.cash)} / ${formatMoneyFn(shift.countedByMethod.cash)}`,
    `ZAAD (Exp / Counted): ${formatMoneyFn(shift.expectedByMethod.zaad)} / ${formatMoneyFn(shift.countedByMethod.zaad)}`,
    `eDahab (Exp / Counted): ${formatMoneyFn(shift.expectedByMethod.edahab)} / ${formatMoneyFn(shift.countedByMethod.edahab)}`,
    `Bank (Exp / Counted): ${formatMoneyFn(shift.expectedByMethod.bank)} / ${formatMoneyFn(shift.countedByMethod.bank)}`,
    `━━━━━━━━━━━━━━━`,
    `Expected Total: ${formatMoneyFn(shift.expectedTotal)}`,
    `Counted Total: ${formatMoneyFn(shift.countedTotal)}`,
    `*Variance: ${varianceSign}${formatMoneyFn(shift.variance)}*`,
  ].join('\n');
}
