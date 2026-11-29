import { CurrencyCode, Product, UserRole } from '@/src/types/store';

export const CURRENCY_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  SOS: 8500,
  SLS: 7000,
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  SOS: 'SOS ',
  SLS: 'SLS ',
};

export function formatMoney(amountUsd: number, currency: CurrencyCode = 'USD'): string {
  const rate = CURRENCY_RATES[currency] ?? 1;
  const converted = (Number.isFinite(amountUsd) ? amountUsd : 0) * rate;
  const isZeroDec = currency === 'SOS' || currency === 'SLS';
  const absVal = Math.abs(converted);
  const formatted = absVal.toLocaleString('en-US', {
    minimumFractionDigits: isZeroDec ? 0 : 2,
    maximumFractionDigits: isZeroDec ? 0 : 2,
  });
  const sign = converted < 0 ? '-' : '';
  return `${sign}${CURRENCY_SYMBOLS[currency]}${formatted}`;
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return String(Math.round(value));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatLongHeaderDate(d = new Date()): string {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${FULL_MONTHS[d.getMonth()]}`;
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${ampm}`;
}

export function timeAgo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

export function getStockState(product: Pick<Product, 'stock' | 'reorderLevel'>): 'out' | 'low' | 'in' {
  if (product.stock <= 0) return 'out';
  if (product.stock <= product.reorderLevel) return 'low';
  return 'in';
}

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  owner: ['*'],
  admin: ['*'],
  manager: [
    'sales.view', 'sales.create', 'pos.use', 'products.view', 'products.edit',
    'inventory.view', 'inventory.adjust', 'purchases.view', 'customers.view',
    'debts.view', 'expenses.view', 'reports.view', 'employees.view', 'ai.use',
  ],
  cashier: ['sales.view', 'sales.create', 'pos.use', 'customers.view', 'products.view'],
  accountant: [
    'sales.view', 'purchases.view', 'debts.view', 'finance.view',
    'finance.approve', 'expenses.view', 'reports.view', 'payroll.view',
  ],
  inventory: [
    'products.view', 'products.edit', 'inventory.view', 'inventory.adjust',
    'purchases.view', 'suppliers.view',
  ],
  sales: ['sales.view', 'sales.create', 'pos.use', 'customers.view', 'products.view', 'debts.view'],
};

export function hasPermission(
  role: UserRole,
  permission: string,
  matrix: Record<UserRole, string[]> = DEFAULT_ROLE_PERMISSIONS
): boolean {
  const perms = matrix[role] || [];
  if (perms.includes('*')) return true;
  return perms.includes(permission);
}

export interface CsvExportMeta {
  businessName?: string;
  businessCity?: string;
  businessPhone?: string;
  reportTitle?: string;
  generatedBy?: string;
  periodLabel?: string;
  generatedAt?: string;
  summaryLines?: { label: string; value: string; hint?: string }[];
  totalsRow?: Record<string, string | number>;
}

const csvCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

function buildCsvHeaderLines(meta?: CsvExportMeta): string[] {
  if (!meta) return [];
  const hasAny =
    meta.businessName ||
    meta.businessCity ||
    meta.businessPhone ||
    meta.reportTitle ||
    meta.generatedBy ||
    meta.periodLabel ||
    (meta.summaryLines && meta.summaryLines.length > 0);
  if (!hasAny) return [];

  const nowStr =
    meta.generatedAt ||
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const contactMeta = [meta.businessCity, meta.businessPhone].filter(Boolean).join(' · ');
  const lines: string[] = [];

  lines.push([csvCell(meta.businessName || 'GanacsiPro'), csvCell(contactMeta), csvCell('Generated'), csvCell(nowStr)].join(','));
  lines.push(
    [
      csvCell((meta.reportTitle || 'REPORT EXPORT').toUpperCase()),
      csvCell(meta.generatedBy ? `Prepared by: ${meta.generatedBy}` : ''),
      csvCell('Period / Filter'),
      csvCell(meta.periodLabel || 'All time'),
    ].join(',')
  );

  if (meta.summaryLines && meta.summaryLines.length > 0) {
    lines.push('');
    lines.push(meta.summaryLines.map((s) => csvCell(s.label.toUpperCase())).join(','));
    lines.push(meta.summaryLines.map((s) => csvCell(s.hint ? `${s.value} (${s.hint})` : s.value)).join(','));
  }

  lines.push('');
  return lines;
}

export function exportCsv(
  filename: string,
  rows: Record<string, string | number>[],
  meta?: CsvExportMeta
) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const headerLines = buildCsvHeaderLines(meta);
  const bodyLines = [
    headers.map((h) => csvCell(h)).join(','),
    ...rows.map((r) => headers.map((h) => csvCell(r[h] ?? '')).join(',')),
  ];
  if (meta?.totalsRow) {
    bodyLines.push(headers.map((h) => csvCell(meta.totalsRow?.[h] ?? '')).join(','));
  }
  const csv = [...headerLines, ...bodyLines].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportMultiSectionCsv(
  filename: string,
  sections: {
    title: string;
    rows: Record<string, string | number>[];
    totalsRow?: Record<string, string | number>;
  }[],
  meta?: CsvExportMeta
) {
  const lines: string[] = [...buildCsvHeaderLines(meta)];
  sections.forEach((sec) => {
    if (!sec.rows.length) return;
    const headers = Object.keys(sec.rows[0]);
    lines.push(csvCell(sec.title.toUpperCase()));
    lines.push(headers.map((h) => csvCell(h)).join(','));
    sec.rows.forEach((r) => {
      lines.push(headers.map((h) => csvCell(r[h] ?? '')).join(','));
    });
    if (sec.totalsRow) {
      lines.push(headers.map((h) => csvCell(sec.totalsRow?.[h] ?? '')).join(','));
    }
    lines.push('');
  });
  if (!lines.length) return;
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const exportExcel = exportExcelWithLogo;

function escHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportExcelWithLogo(
  filename: string,
  rows: Record<string, string | number>[],
  meta?: CsvExportMeta & { businessLogo?: string }
) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const colCount = Math.max(1, headers.length);
  const xlsName = filename.replace(/\.(csv|xlsx?)$/i, '') + '.xls';
  const bName = escHtml(meta?.businessName || 'GanacsiPro');
  const bMeta = [meta?.businessCity, meta?.businessPhone].filter(Boolean).map(escHtml).join(' · ');
  const rTitle = escHtml(meta?.reportTitle || filename.replace(/\.(csv|xlsx?)$/i, ''));
  const rPeriod = escHtml(meta?.periodLabel || '');
  const rGen = escHtml(meta?.generatedBy || '');
  const rDate = escHtml(new Date().toLocaleString());

  const logoHtml = meta?.businessLogo
    ? `<img src="${escHtml(meta.businessLogo)}" width="44" height="44" style="object-fit:contain;border-radius:8px;background:#ffffff;border:1px solid #e2e8f0;padding:2px;" />`
    : `<div style="width:42px;height:42px;border-radius:8px;background:#FF5A00;color:#ffffff;font-weight:800;font-size:18px;text-align:center;line-height:42px;">${bName.charAt(0).toUpperCase()}</div>`;

  const summaryHtml =
    meta?.summaryLines && meta.summaryLines.length > 0
      ? `<tr><td colspan="${colCount}" style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11.5px;color:#0f172a;">
          ${meta.summaryLines.map((s) => `<span style="margin-right:16px;"><strong style="color:#64748b;text-transform:uppercase;font-size:10px;">${escHtml(s.label)}:</strong> <strong style="color:#0f172a;">${escHtml(s.value)}</strong></span>`).join('')}
        </td></tr>`
      : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8" />
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Report</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #ffffff; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border-bottom: 1px solid #e2e8f0; border-left: 1px solid #f1f5f9; border-right: 1px solid #f1f5f9; padding: 8px 10px; font-size: 12px; }
  th { background: #f8fafc; color: #475569; font-weight: 700; text-align: left; text-transform: uppercase; font-size: 10.5px; letter-spacing: 0.04em; border-top: 1px solid #e2e8f0; border-bottom: 2px solid #FF5A00; }
</style>
</head>
<body>
<table style="border:1px solid #e2e8f0;">
  <tr>
    <td colspan="${colCount}" style="height:6px;padding:0;background:#FF5A00;border:none;"></td>
  </tr>
  <tr>
    <td colspan="${colCount}" style="border:none;border-bottom:1px solid #e2e8f0;padding:16px 14px;background:#ffffff;color:#0f172a;">
      <table style="width:100%;border:none;">
        <tr>
          <td style="border:none;width:54px;vertical-align:middle;padding:0 12px 0 0;">${logoHtml}</td>
          <td style="border:none;vertical-align:middle;color:#0f172a;padding:0;">
            <div style="font-size:17px;font-weight:800;color:#0f172a;">${bName}</div>
            ${bMeta ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${bMeta}</div>` : ''}
          </td>
          <td style="border:none;text-align:right;vertical-align:middle;padding:0;">
            <div style="font-size:10px;font-weight:700;color:#FF5A00;text-transform:uppercase;letter-spacing:0.08em;">FINANCIAL &amp; OPERATIONAL SHEET</div>
            <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${rTitle}</div>
            <div style="font-size:10.5px;color:#64748b;margin-top:2px;">${rPeriod ? `${rPeriod} · ` : ''}Generated: ${rDate}${rGen ? ` · By ${rGen}` : ''}</div>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  ${summaryHtml}
  <tr>${headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr>
  ${rows
    .map(
      (r, idx) =>
        `<tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">${headers
          .map((h) => `<td>${escHtml(r[h] ?? '')}</td>`)
          .join('')}</tr>`
    )
    .join('')}
  ${
    meta?.totalsRow
      ? `<tr style="background:#fff7ed;font-weight:700;border-top:2px solid #FF5A00;">${headers
          .map((h) => `<td style="color:#0f172a;">${escHtml(meta.totalsRow?.[h] ?? '')}</td>`)
          .join('')}</tr>`
      : ''
  }
  <tr>
    <td colspan="${colCount}" style="border:none;border-top:1px solid #e2e8f0;padding:10px 14px;text-align:center;font-size:10.5px;color:#94a3b8;background:#ffffff;">
      ${bName} · Official Export Sheet
    </td>
  </tr>
</table>
</body>
</html>`;

  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = xlsName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportElementPdf(elementId: string, filename: string) {
  const el = document.getElementById(elementId);
  const { jsPDF } = await import('jspdf');
  if (!el) {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.text(filename.replace('.pdf', ''), 40, 50);
    doc.save(filename);
    return;
  }
  try {
    const html2canvas = (await import('html2canvas')).default;
    const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
    const imgData = canvas.toDataURL('image/png');
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const imgWidth = pageWidth - 48;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    doc.addImage(imgData, 'PNG', 24, 24, imgWidth, imgHeight);
    doc.save(filename);
  } catch {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.text(el.innerText || filename, 40, 50);
    doc.save(filename);
  }
}

export {
  exportFullBusinessReportPdf,
  exportInventoryReportPdf,
  exportInvoicePdf,
  exportQuotationPdf,
  exportSalesReportPdf,
  exportTablePdf,
} from './pdfReports';

