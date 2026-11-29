import type { jsPDF } from 'jspdf';
import { DEFAULT_DOCUMENT_TEMPLATE } from '@/src/data/seed';
import { hexToRgb } from '@/src/lib/documentTemplate';
import { Category, DocumentTemplateConfig, Product, Sale, Warehouse } from '@/src/types/store';

function getStockLabel(p: Product): 'In Stock' | 'Low Stock' | 'Out of Stock' {
  if (p.stock <= 0) return 'Out of Stock';
  if (p.stock <= p.reorderLevel) return 'Low Stock';
  return 'In Stock';
}

function pdfSafeText(val: unknown): string {
  // jsPDF built-in Helvetica handles Latin-1; normalize fancy symbols/emojis cleanly
  const raw = String(val ?? '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/→/g, '->')
    .replace(/·/g, '-')
    .replace(/—|–/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  return raw;
}

async function createDoc(orientation: 'portrait' | 'landscape' = 'portrait'): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import('jspdf');
  return new JsPDF({ orientation, unit: 'pt', format: 'a4' });
}

export async function finalizePdfOutput(
  doc: jsPDF,
  filename: string,
  options?: { share?: boolean; title?: string; text?: string }
): Promise<'shared' | 'downloaded'> {
  if (options?.share && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const blob = doc.output('blob');
      const file = new File([blob], filename, { type: 'application/pdf' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : true;
      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title: options.title || filename.replace(/\.pdf$/i, ''),
          text: options.text || 'Financial & operational summary report',
        });
        return 'shared';
      }
    } catch (err) {
      // User canceled share or browser blocked Web Share for files; fall back to download if not AbortError
      if (err instanceof Error && err.name === 'AbortError') {
        return 'downloaded';
      }
    }
  }
  doc.save(filename);
  return 'downloaded';
}

function getActiveBrandAccentRgb(): [number, number, number] {
  if (typeof document !== 'undefined') {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim();
    if (raw) {
      return hexToRgb(raw);
    }
  }
  return [255, 90, 0];
}

function drawHeaderBand(
  doc: jsPDF,
  opts: {
    businessName: string;
    businessMeta?: string;
    reportTitle: string;
    subtitle: string;
    generatedAt: string;
    generatedBy?: string;
  }
): number {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 32;
  const contentW = pageW - margin * 2;
  const accentRgb = getActiveBrandAccentRgb();

  // Clean Invoice-Sheet outer white card + 6pt top accent bar
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin - 10, 20, contentW + 20, pageH - 40, 8, 8, 'FD');

  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.roundedRect(margin - 10, 20, contentW + 20, 6, 3, 3, 'F');

  const y = 36;
  const badgeSize = 34;
  const textLeft = margin + badgeSize + 12;

  // Accent rounded initial badge on left (matching invoice sheet)
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.roundedRect(margin, y, badgeSize, badgeSize, 7, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const logoChar = pdfSafeText(opts.businessName || 'G').charAt(0).toUpperCase() || 'G';
  doc.text(logoChar, margin + badgeSize / 2, y + 22.5, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(pdfSafeText(opts.businessName || 'GanacsiPro'), textLeft, y + 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafeText(opts.businessMeta || 'Business OS · Financial & Operational Summary'), textLeft, y + 27);

  // Right side: Accent kicker + Report Title + Date & Prepared by
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text('OFFICIAL REPORT SHEET', pageW - margin, y + 8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(opts.reportTitle), pageW - margin, y + 23, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const rightMeta = [
    opts.subtitle,
    `Generated: ${opts.generatedAt}`,
    opts.generatedBy ? `By ${opts.generatedBy}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  doc.text(pdfSafeText(rightMeta), pageW - margin, y + 36, { align: 'right' });

  const dividerY = y + 48;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, dividerY, pageW - margin, dividerY);

  return dividerY + 14;
}

function drawKpiRow(
  doc: jsPDF,
  y: number,
  cards: { label: string; value: string; hint?: string }[]
): number {
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 32;
  const gap = 10;
  const count = cards.length;
  const cardW = (pageW - margin * 2 - gap * (count - 1)) / count;
  const cardH = 54;

  cards.forEach((c, idx) => {
    const x = margin + idx * (cardW + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, cardH, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafeText(c.label).toUpperCase(), x + 10, y + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(c.value), x + 10, y + 34, { maxWidth: cardW - 20 });

    if (c.hint) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafeText(c.hint), x + 10, y + 46, { maxWidth: cardW - 20 });
    }
  });

  return y + cardH + 16;
}

interface PdfCol {
  label: string;
  widthWeight: number;
  align?: 'left' | 'right' | 'center';
}

function stampPageFooters(doc: jsPDF, footerTitle: string) {
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(pdfSafeText(footerTitle), 32, ph - 18);
    doc.text(`Page ${p} of ${pageCount}`, pw - 32, ph - 18, { align: 'right' });
  }
}

function drawPaginatedTable(
  doc: jsPDF,
  startY: number,
  cols: PdfCol[],
  rows: (string | number)[][],
  footerTitle: string,
  totalsRow?: (string | number)[],
  skipFooterStamp?: boolean
): number {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 32;
  const tableW = pageW - margin * 2;
  const totalWeight = cols.reduce((a, c) => a + c.widthWeight, 0);
  const colWidths = cols.map((c) => (c.widthWeight / totalWeight) * tableW);

  const rowH = 21;
  const headerH = 23;
  let y = startY;

  const renderTableHeader = (curY: number) => {
    const accentRgb = getActiveBrandAccentRgb();
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, curY, tableW, headerH, 'F');
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(1.2);
    doc.line(margin, curY + headerH, margin + tableW, curY + headerH);
    doc.setLineWidth(0.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);

    let cx = margin;
    cols.forEach((c, i) => {
      const w = colWidths[i];
      const text = pdfSafeText(c.label).toUpperCase();
      if (c.align === 'right') {
        doc.text(text, cx + w - 6, curY + 15, { align: 'right' });
      } else if (c.align === 'center') {
        doc.text(text, cx + w / 2, curY + 15, { align: 'center' });
      } else {
        doc.text(text, cx + 6, curY + 15);
      }
      cx += w;
    });
    return curY + headerH;
  };

  if (y + headerH + rowH > pageH - 42) {
    doc.addPage();
    y = 36;
  }
  y = renderTableHeader(y);

  rows.forEach((r, rowIdx) => {
    if (y + rowH > pageH - 42) {
      doc.addPage();
      y = 36;
      y = renderTableHeader(y);
    }

    if (rowIdx % 2 === 1) {
      doc.setFillColor(249, 250, 251);
      doc.rect(margin, y, tableW, rowH, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowH, margin + tableW, y + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);

    let cx = margin;
    cols.forEach((c, i) => {
      const w = colWidths[i];
      const raw = pdfSafeText(r[i] ?? '');
      // Truncate long single-line strings neatly to fit cell width
      const maxChars = Math.max(6, Math.floor((w - 10) / 4.3));
      const text = raw.length > maxChars ? `${raw.slice(0, maxChars - 1)}...` : raw;
      if (c.align === 'right') {
        doc.text(text, cx + w - 6, y + 14, { align: 'right' });
      } else if (c.align === 'center') {
        doc.text(text, cx + w / 2, y + 14, { align: 'center' });
      } else {
        doc.text(text, cx + 6, y + 14);
      }
      cx += w;
    });
    y += rowH;
  });

  if (totalsRow) {
    if (y + rowH + 4 > pageH - 42) {
      doc.addPage();
      y = 36;
    }
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(147, 197, 253);
    doc.rect(margin, y, tableW, rowH + 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 58, 138);

    let cx = margin;
    cols.forEach((c, i) => {
      const w = colWidths[i];
      const text = pdfSafeText(totalsRow[i] ?? '');
      if (c.align === 'right') {
        doc.text(text, cx + w - 6, y + 14, { align: 'right' });
      } else if (c.align === 'center') {
        doc.text(text, cx + w / 2, y + 14, { align: 'center' });
      } else {
        doc.text(text, cx + 6, y + 14);
      }
      cx += w;
    });
    y += rowH + 2;
  }

  if (!skipFooterStamp) {
    stampPageFooters(doc, footerTitle);
  }

  return y;
}

export async function exportInventoryReportPdf(params: {
  businessName: string;
  businessCity?: string;
  businessPhone?: string;
  generatedBy?: string;
  products: Product[];
  categories: Category[];
  warehouses?: Warehouse[];
  formatMoney: (usd: number) => string;
  filterSummary?: string;
  filename?: string;
  share?: boolean;
}) {
  const {
    businessName,
    businessCity,
    businessPhone,
    generatedBy,
    products,
    categories,
    formatMoney,
    filterSummary,
    filename = 'inventory-valuation-report.pdf',
    share = false,
  } = params;

  const doc = await createDoc('landscape');
  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const totalUnits = products.reduce((a, p) => a + p.stock, 0);
  const totalCost = products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
  const totalRetail = products.reduce((a, p) => a + p.stock * p.price, 0);
  const lowOrOut = products.filter((p) => p.stock <= p.reorderLevel).length;

  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: [businessCity, businessPhone].filter(Boolean).join(' · ') || 'Inventory & Warehouse Valuation',
    reportTitle: 'INVENTORY VALUATION & STOCK REPORT',
    subtitle: filterSummary || `${products.length} SKUs Included`,
    generatedAt: nowStr,
    generatedBy,
  });

  y = drawKpiRow(doc, y, [
    { label: 'Total SKUs', value: String(products.length), hint: `${lowOrOut} low or out of stock` },
    { label: 'Units On Hand', value: totalUnits.toLocaleString(), hint: 'across active warehouses' },
    { label: 'Cost Valuation', value: formatMoney(totalCost), hint: 'at purchase cost' },
    { label: 'Retail Valuation', value: formatMoney(totalRetail), hint: `Potential margin: ${formatMoney(totalRetail - totalCost)}` },
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  // Category Breakdown Section
  const catSummary = categories
    .map((c) => {
      const items = products.filter((p) => p.categoryId === c.id);
      if (!items.length) return null;
      const units = items.reduce((a, p) => a + p.stock, 0);
      const costVal = items.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
      const retVal = items.reduce((a, p) => a + p.stock * p.price, 0);
      return [c.name, items.length, units.toLocaleString(), formatMoney(costVal), formatMoney(retVal)];
    })
    .filter((x): x is (string | number)[] => Boolean(x));

  if (catSummary.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('CATEGORY VALUATION BREAKDOWN', 32, y);
    y += 8;

    y = drawPaginatedTable(
      doc,
      y,
      [
        { label: 'Category', widthWeight: 2.5 },
        { label: 'SKUs', widthWeight: 1, align: 'right' },
        { label: 'Units', widthWeight: 1.2, align: 'right' },
        { label: 'Cost Value', widthWeight: 1.5, align: 'right' },
        { label: 'Retail Value', widthWeight: 1.5, align: 'right' },
      ],
      catSummary,
      `${businessName} · Inventory Valuation Report`
    );
    y += 18;
  }

  // Detailed Product Valuation Table
  if (y + 60 > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
    y = 36;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('ITEMIZED STOCK & VALUATION SCHEDULE', 32, y);
  y += 8;

  const productRows = products.map((p) => [
    p.sku,
    p.name,
    catMap.get(p.categoryId) || p.categoryId,
    `${p.stock} ${p.unit}`,
    p.reorderLevel,
    formatMoney(p.purchasePrice),
    formatMoney(p.price),
    formatMoney(p.stock * p.purchasePrice),
    formatMoney(p.stock * p.price),
    getStockLabel(p),
  ]);

  drawPaginatedTable(
    doc,
    y,
    [
      { label: 'SKU', widthWeight: 1.1 },
      { label: 'Product', widthWeight: 2.5 },
      { label: 'Category', widthWeight: 1.6 },
      { label: 'On Hand', widthWeight: 1.1, align: 'right' },
      { label: 'Reorder', widthWeight: 0.9, align: 'right' },
      { label: 'Unit Cost', widthWeight: 1.2, align: 'right' },
      { label: 'Unit Price', widthWeight: 1.2, align: 'right' },
      { label: 'Cost Value', widthWeight: 1.3, align: 'right' },
      { label: 'Retail Value', widthWeight: 1.3, align: 'right' },
      { label: 'Status', widthWeight: 1.2, align: 'center' },
    ],
    productRows,
    `${businessName} · Inventory Valuation Report`,
    [
      'TOTALS',
      `${products.length} SKUs`,
      '',
      `${totalUnits.toLocaleString()} units`,
      '',
      '',
      '',
      formatMoney(totalCost),
      formatMoney(totalRetail),
      '',
    ]
  );

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - Inventory Valuation Report`,
    text: `Inventory valuation summary (${products.length} SKUs, Cost Value: ${formatMoney(totalCost)})`,
  });
}

export async function exportSalesReportPdf(params: {
  businessName: string;
  businessCity?: string;
  businessPhone?: string;
  generatedBy?: string;
  sales: Sale[];
  dateRangeLabel?: string;
  formatMoney: (usd: number) => string;
  formatDate: (iso: string) => string;
  filterSummary?: string;
  filename?: string;
  share?: boolean;
}) {
  const {
    businessName,
    businessCity,
    businessPhone,
    generatedBy,
    sales,
    dateRangeLabel = 'All time',
    formatMoney,
    formatDate,
    filterSummary,
    filename = 'sales-financial-report.pdf',
    share = false,
  } = params;

  const doc = await createDoc('landscape');
  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const activeSales = sales.filter((s) => s.status !== 'cancelled');
  const grossTotal = activeSales.reduce((a, s) => a + s.total, 0);
  const totalCollected = activeSales.reduce((a, s) => a + s.paid, 0);
  const totalDue = Math.max(0, grossTotal - totalCollected);
  const totalTax = activeSales.reduce((a, s) => a + s.tax, 0);
  const totalDiscount = activeSales.reduce((a, s) => a + s.discount, 0);
  const collectionPct = grossTotal > 0 ? Math.round((totalCollected / grossTotal) * 100) : 0;

  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: [businessCity, businessPhone].filter(Boolean).join(' · ') || 'Sales & Revenue Statement',
    reportTitle: 'SALES & FINANCIAL SUMMARY REPORT',
    subtitle: filterSummary || `Period: ${dateRangeLabel} · ${sales.length} Invoices`,
    generatedAt: nowStr,
    generatedBy,
  });

  y = drawKpiRow(doc, y, [
    { label: 'Active Invoices', value: String(activeSales.length), hint: `${sales.length - activeSales.length} cancelled` },
    { label: 'Gross Sales', value: formatMoney(grossTotal), hint: `Tax: ${formatMoney(totalTax)} · Disc: ${formatMoney(totalDiscount)}` },
    { label: 'Collected Cash', value: formatMoney(totalCollected), hint: `${collectionPct}% settlement rate` },
    { label: 'Outstanding Due', value: formatMoney(totalDue), hint: 'open customer receivables' },
  ]);

  // Payment Mix Breakdown
  const payMap = new Map<string, number>();
  activeSales.forEach((sale) =>
    sale.payments.forEach((p) => {
      const k = p.method.toUpperCase();
      payMap.set(k, (payMap.get(k) || 0) + p.amount);
    })
  );
  const payRows = [...payMap.entries()].map(([method, amt]) => [
    method,
    formatMoney(amt),
    totalCollected > 0 ? `${Math.round((amt / totalCollected) * 100)}%` : '0%',
  ]);

  if (payRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('COLLECTIONS BY PAYMENT CHANNEL', 32, y);
    y += 8;

    y = drawPaginatedTable(
      doc,
      y,
      [
        { label: 'Payment Method', widthWeight: 2 },
        { label: 'Amount Collected', widthWeight: 1.5, align: 'right' },
        { label: 'Share (%)', widthWeight: 1, align: 'right' },
      ],
      payRows,
      `${businessName} · Sales Financial Report`
    );
    y += 18;
  }

  // Itemized Invoices Table
  if (y + 60 > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
    y = 36;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('INVOICE & SALES REGISTER', 32, y);
  y += 8;

  const saleRows = sales.map((s) => [
    s.number,
    s.customerName,
    formatDate(s.date),
    s.employee,
    s.items.length,
    formatMoney(s.subtotal),
    formatMoney(s.discount),
    formatMoney(s.tax),
    formatMoney(s.total),
    formatMoney(s.paid),
    formatMoney(Math.max(0, s.total - s.paid)),
    s.status.toUpperCase(),
  ]);

  drawPaginatedTable(
    doc,
    y,
    [
      { label: 'Invoice #', widthWeight: 1.2 },
      { label: 'Customer', widthWeight: 2.2 },
      { label: 'Date', widthWeight: 1.3 },
      { label: 'Cashier', widthWeight: 1.5 },
      { label: 'Items', widthWeight: 0.7, align: 'right' },
      { label: 'Subtotal', widthWeight: 1.2, align: 'right' },
      { label: 'Disc', widthWeight: 1.0, align: 'right' },
      { label: 'Tax', widthWeight: 1.0, align: 'right' },
      { label: 'Total', widthWeight: 1.2, align: 'right' },
      { label: 'Paid', widthWeight: 1.2, align: 'right' },
      { label: 'Due', widthWeight: 1.2, align: 'right' },
      { label: 'Status', widthWeight: 1.1, align: 'center' },
    ],
    saleRows,
    `${businessName} · Sales Financial Report`,
    [
      'TOTALS',
      `${activeSales.length} active`,
      '',
      '',
      '',
      '',
      formatMoney(totalDiscount),
      formatMoney(totalTax),
      formatMoney(grossTotal),
      formatMoney(totalCollected),
      formatMoney(totalDue),
      '',
    ]
  );

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - Sales Report`,
    text: `Sales financial summary (${activeSales.length} invoices, Gross: ${formatMoney(grossTotal)}, Collected: ${formatMoney(totalCollected)})`,
  });
}

export async function exportTablePdf(params: {
  title: string;
  subtitle?: string;
  businessName?: string;
  businessCity?: string;
  businessPhone?: string;
  businessMeta?: string;
  generatedBy?: string;
  columns: string[];
  rows: (string | number)[][];
  alignments?: ('left' | 'right' | 'center')[];
  kpis?: { label: string; value: string; hint?: string }[];
  totalsRow?: (string | number)[];
  filename?: string;
  share?: boolean;
}) {
  const {
    title,
    subtitle = 'Financial & Operational Summary',
    businessName = 'GanacsiPro Business OS',
    businessCity,
    businessPhone,
    businessMeta,
    generatedBy,
    columns,
    rows,
    alignments = [],
    kpis,
    totalsRow,
    filename = 'report.pdf',
    share = false,
  } = params;

  const orientation = columns.length > 5 ? 'landscape' : 'portrait';
  const doc = await createDoc(orientation);
  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const resolvedMeta =
    businessMeta || [businessCity, businessPhone].filter(Boolean).join(' - ') || 'Financial & Operational Summary';

  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: resolvedMeta,
    reportTitle: title.toUpperCase(),
    subtitle,
    generatedAt: nowStr,
    generatedBy,
  });

  if (kpis && kpis.length > 0) {
    y = drawKpiRow(doc, y, kpis.slice(0, 4));
  }

  const cols: PdfCol[] = columns.map((label, i) => ({
    label,
    widthWeight: i === 0 ? 1.5 : 1.2,
    align: alignments[i] || 'left',
  }));

  drawPaginatedTable(doc, y, cols, rows, `${businessName} · ${title}`, totalsRow);

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - ${title}`,
    text: subtitle,
  });
}

export interface FullReportPdfSection {
  title: string;
  columns: { label: string; widthWeight?: number; align?: 'left' | 'right' | 'center' }[];
  rows: (string | number)[][];
  totalsRow?: (string | number)[];
}

export async function exportFullBusinessReportPdf(params: {
  businessName: string;
  businessCity?: string;
  businessPhone?: string;
  generatedBy?: string;
  reportTitle: string;
  periodLabel: string;
  kpis: { label: string; value: string; hint?: string }[];
  sections: FullReportPdfSection[];
  filename?: string;
  share?: boolean;
}) {
  const {
    businessName,
    businessCity,
    businessPhone,
    generatedBy,
    reportTitle,
    periodLabel,
    kpis,
    sections,
    filename = 'full-business-report.pdf',
    share = false,
  } = params;

  const doc = await createDoc('landscape');
  const pageH = doc.internal.pageSize.getHeight();
  const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const footerTitle = `${businessName} · ${reportTitle}`;

  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: [businessCity, businessPhone].filter(Boolean).join(' - ') || 'Executive Business Report',
    reportTitle: reportTitle.toUpperCase(),
    subtitle: periodLabel,
    generatedAt: nowStr,
    generatedBy,
  });

  if (kpis.length > 0) {
    y = drawKpiRow(doc, y, kpis.slice(0, 4));
    if (kpis.length > 4) {
      y = drawKpiRow(doc, y, kpis.slice(4, 8));
    }
  }

  sections.forEach((sec) => {
    if (y + 72 > pageH - 42) {
      doc.addPage();
      y = 36;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(sec.title.toUpperCase()), 32, y);
    y += 8;

    const cols: PdfCol[] = sec.columns.map((c, idx) => ({
      label: c.label,
      widthWeight: c.widthWeight ?? (idx === 0 ? 1.5 : 1.15),
      align: c.align || 'left',
    }));

    const safeRows = sec.rows.length > 0 ? sec.rows : [['No matching records in selected range', ...Array(Math.max(0, cols.length - 1)).fill('')]];
    y = drawPaginatedTable(doc, y, cols, safeRows, footerTitle, sec.totalsRow, true);
    y += 18;
  });

  stampPageFooters(doc, footerTitle);

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - ${reportTitle}`,
    text: periodLabel,
  });
}

export async function exportInvoicePdf(params: {
  businessName: string;
  businessLogo?: string;
  businessCity?: string;
  businessCountry?: string;
  businessPhone?: string;
  businessEmail?: string;
  businessAddress?: string;
  businessRegNo?: string;
  branchName: string;
  receiptFooter?: string;
  template?: Partial<DocumentTemplateConfig>;
  sale: Sale;
  formatMoney: (usd: number) => string;
  formatDate: (iso: string) => string;
  filename?: string;
  share?: boolean;
}) {
  const {
    businessName,
    businessLogo,
    businessCity = '',
    businessCountry = '',
    businessPhone = '',
    businessEmail = '',
    businessAddress = '',
    businessRegNo = '',
    branchName,
    receiptFooter,
    template: templateInput,
    sale,
    formatMoney,
    formatDate,
    filename = `${sale.number}.pdf`,
    share = false,
  } = params;

  const tpl: DocumentTemplateConfig = {
    ...DEFAULT_DOCUMENT_TEMPLATE,
    ...(templateInput || {}),
  };
  const accentRgb = tpl.layout === 'compact' ? ([15, 23, 42] as [number, number, number]) : hexToRgb(tpl.accentColor);
  const fontFamily =
    tpl.fontStyle === 'serif' ? 'times' : tpl.fontStyle === 'mono' ? 'courier' : 'helvetica';

  const doc = await createDoc('portrait');
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;
  let y = 42;

  // Outer clean card border matching Invoice Detail sheet
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin - 10, 26, contentW + 20, pageH - 52, 10, 10, 'FD');

  if (tpl.layout !== 'compact') {
    doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.roundedRect(margin - 10, 26, contentW + 20, 6, 3, 3, 'F');
  }

  // Top Header Left: Uploaded business logo or accent badge + Business Info
  const badgeSize = 36;
  const textLeft = tpl.showLogo ? margin + badgeSize + 12 : margin;
  if (tpl.showLogo) {
    let drewLogo = false;
    if (businessLogo && businessLogo.startsWith('data:image/')) {
      try {
        const fmt = businessLogo.startsWith('data:image/png')
          ? 'PNG'
          : businessLogo.startsWith('data:image/webp')
          ? 'WEBP'
          : 'JPEG';
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, badgeSize, badgeSize, 8, 8, 'FD');
        doc.addImage(businessLogo, fmt, margin + 2, y + 2, badgeSize - 4, badgeSize - 4);
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
    if (!drewLogo) {
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.roundedRect(margin, y, badgeSize, badgeSize, 8, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(17);
      const logoChar = pdfSafeText(businessName || 'G').charAt(0).toUpperCase() || 'G';
      doc.text(logoChar, margin + badgeSize / 2, y + 24, { align: 'center' });
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(13.5);
  doc.text(pdfSafeText(businessName || 'GanacsiPro'), textLeft, y + 14);

  let leftCursorY = y + 28;
  if (tpl.showBusinessContact) {
    doc.setTextColor(100, 116, 139);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.5);
    const locationParts = [businessAddress, businessCity, businessCountry].filter(Boolean).join(', ');
    const contactParts = [businessPhone, businessEmail].filter(Boolean).join(' · ');
    const metaLine = [locationParts, contactParts].filter(Boolean).join(' · ');
    if (metaLine) {
      doc.text(pdfSafeText(metaLine), textLeft, leftCursorY);
      leftCursorY += 12;
    }
  }
  if (tpl.showTaxId && businessRegNo) {
    doc.setTextColor(100, 116, 139);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.2);
    doc.text(pdfSafeText(`Tax Reg: ${businessRegNo}`), textLeft, leftCursorY);
  }

  // Top Header Right: INVOICE kicker, number, date, headerNote
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(pdfSafeText(tpl.invoiceTitle || 'INVOICE').toUpperCase(), pageW - margin, y + 8, { align: 'right' });

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(sale.number), pageW - margin, y + 24, { align: 'right' });

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`${pdfSafeText(formatDate(sale.date))} · ${pdfSafeText(sale.status.toUpperCase())}`, pageW - margin, y + 37, { align: 'right' });
  if (tpl.headerNote.trim()) {
    doc.setFontSize(8);
    doc.text(pdfSafeText(tpl.headerNote), pageW - margin, y + 48, { align: 'right' });
  }

  y += tpl.headerNote.trim() ? 60 : 54;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  // Bill To & Branch/Staff 2-column section
  if (tpl.showCustomerInfo || tpl.showCashierAndBranch) {
    const midX = tpl.showCustomerInfo ? margin + contentW / 2 + 10 : margin;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    if (tpl.showCustomerInfo) doc.text('BILL TO', margin, y);
    if (tpl.showCashierAndBranch) doc.text('BRANCH & STAFF', midX, y);

    y += 14;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    if (tpl.showCustomerInfo) doc.text(pdfSafeText(sale.customerName), margin, y);
    if (tpl.showCashierAndBranch) doc.text(pdfSafeText(branchName), midX, y);

    y += 13;
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    if (tpl.showCustomerInfo) {
      doc.text(pdfSafeText(sale.customerPhone || 'Walk-in / Registered Account'), margin, y);
    }
    if (tpl.showCashierAndBranch) {
      doc.text(pdfSafeText(`Served by ${sale.employee || 'Staff'}`), midX, y);
    }
    y += 24;
  }

  // Itemized Table matching template settings
  const cols: PdfCol[] = [
    { label: 'Item', widthWeight: 2.9, align: 'left' },
    { label: 'Qty', widthWeight: 0.7, align: 'right' },
    { label: 'Unit', widthWeight: 0.75, align: 'left' },
    { label: 'Price', widthWeight: 1.05, align: 'right' },
    ...(tpl.showDiscountColumn ? [{ label: 'Discount', widthWeight: 0.95, align: 'right' as const }] : []),
    ...(tpl.showTaxRow ? [{ label: 'Tax', widthWeight: 0.8, align: 'right' as const }] : []),
    { label: 'Total', widthWeight: 1.2, align: 'right' },
  ];

  const totalWeight = cols.reduce((a, c) => a + c.widthWeight, 0);
  const colWidths = cols.map((c) => (c.widthWeight / totalWeight) * contentW);

  const renderInvTableHeader = (cy: number) => {
    if (tpl.layout === 'modern') {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, cy, contentW, 19, 'F');
    }
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    let cx = margin;
    cols.forEach((c, idx) => {
      const w = colWidths[idx];
      const lbl = c.label.toUpperCase();
      if (c.align === 'right') doc.text(lbl, cx + w - 4, cy + 13, { align: 'right' });
      else doc.text(lbl, cx + 4, cy + 13);
      cx += w;
    });
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.line(margin, cy + 19, pageW - margin, cy + 19);
    return cy + 21;
  };

  y = renderInvTableHeader(y);

  const rowH = tpl.showSku ? 28 : 23;
  sale.items.forEach((it) => {
    if (y + rowH > pageH - 165) {
      doc.addPage();
      y = 40;
      y = renderInvTableHeader(y);
    }
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);

    const qtyLabel = String(it.qty);
    const unitLabel = pdfSafeText((it.unitShort || 'pc').toLowerCase());
    const itemLabel = tpl.showSku && it.sku ? `${it.name} (${it.sku})` : it.name;
    const vals = [
      pdfSafeText(itemLabel),
      qtyLabel,
      unitLabel,
      formatMoney(it.price),
      ...(tpl.showDiscountColumn ? [formatMoney(it.discount || 0)] : []),
      ...(tpl.showTaxRow ? [formatMoney(0)] : []),
      formatMoney(it.total),
    ];

    let cx = margin;
    cols.forEach((c, idx) => {
      const w = colWidths[idx];
      const text = vals[idx];
      doc.setFont(fontFamily, idx === cols.length - 1 ? 'bold' : 'normal');
      if (c.align === 'right') doc.text(text, cx + w - 4, y + 15, { align: 'right' });
      else {
        const maxChars = Math.max(14, Math.floor((w - 8) / 4.8));
        const clipped = text.length > maxChars ? `${text.slice(0, maxChars - 1)}...` : text;
        doc.text(clipped, cx + 4, y + 15);
      }
      cx += w;
    });

    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);
    y += rowH;
  });

  y += 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  // Totals block aligned right
  const balanceDue = Math.max(0, sale.total - sale.paid);
  const summaryW = 205;
  const sumLeft = pageW - margin - summaryW;
  const sumRight = pageW - margin;

  const drawSummaryRow = (
    label: string,
    val: string,
    opts?: { bold?: boolean; color?: [number, number, number]; size?: number }
  ) => {
    const color = opts?.color || [100, 116, 139];
    doc.setFont(fontFamily, opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.size ?? 9.5);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(label, sumLeft, y);
    if (!opts?.bold && !opts?.color) doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(val), sumRight, y, { align: 'right' });
    y += 16;
  };

  drawSummaryRow('Subtotal', formatMoney(sale.subtotal));
  if (tpl.showDiscountColumn && sale.discount > 0) {
    drawSummaryRow('Discount', `-${formatMoney(sale.discount)}`);
  }
  if (tpl.showTaxRow) {
    drawSummaryRow('Tax', formatMoney(sale.tax));
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(sumLeft, y - 8, sumRight, y - 8);
  y += 2;

  drawSummaryRow('Total', formatMoney(sale.total), {
    bold: true,
    color: tpl.layout === 'compact' ? [15, 23, 42] : accentRgb,
    size: 11.5,
  });
  if (tpl.showPaymentBreakdown) {
    drawSummaryRow('Paid', formatMoney(sale.paid), { bold: true, color: [5, 150, 105], size: 9.8 });
    if (balanceDue > 0.01) {
      drawSummaryRow('Balance due', formatMoney(balanceDue), { bold: true, color: [225, 29, 72], size: 10 });
    }
  }

  // Payments recorded summary
  if (tpl.showPaymentBreakdown && sale.payments.length > 0) {
    y += 8;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('PAYMENT RECORD', margin, y);
    y += 12;
    sale.payments.forEach((p) => {
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${p.method.toUpperCase()} (${pdfSafeText(formatDate(p.date))})`, margin, y);
      doc.setTextColor(5, 150, 105);
      doc.text(pdfSafeText(formatMoney(p.amount)), margin + 180, y, { align: 'right' });
      y += 13;
    });
  }

  // Signature lines if enabled
  if (tpl.showSignatureLine && y < pageH - 110) {
    const sigY = Math.max(y + 24, pageH - 102);
    doc.setDrawColor(148, 163, 184);
    doc.line(margin, sigY, margin + 170, sigY);
    doc.line(pageW - margin - 170, sigY, pageW - margin, sigY);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Authorized Signature', margin, sigY + 12);
    doc.text('Customer Acknowledgment', pageW - margin - 170, sigY + 12);
  }

  // Footer note
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageH - 56, pageW - margin, pageH - 56);
  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    pdfSafeText(receiptFooter || `Thank you for your business · ${businessName}`),
    pageW / 2,
    pageH - 40,
    { align: 'center' }
  );

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - Invoice ${sale.number}`,
    text: `Invoice ${sale.number} for ${sale.customerName} (${formatMoney(sale.total)})`,
  });
}

export async function exportZReportPdf(params: {
  businessName: string;
  branchName: string;
  cashierName: string;
  code: string;
  openedAt: string;
  closedAt: string;
  openingFloat: number;
  salesCount: number;
  totalSales: number;
  totalExpenses: number;
  expectedByMethod: { cash: number; zaad: number; edahab: number; bank: number };
  countedByMethod: { cash: number; zaad: number; edahab: number; bank: number };
  expectedTotal: number;
  countedTotal: number;
  variance: number;
  notes?: string;
  formatMoney: (n: number) => string;
  share?: boolean;
}): Promise<'shared' | 'downloaded'> {
  const doc = await createDoc('portrait');
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 32;

  let y = drawHeaderBand(doc, {
    businessName: params.businessName || 'GanacsiPro',
    businessMeta: `${params.branchName} · End-of-Day Register Closing`,
    reportTitle: `Z-REPORT · ${params.code}`,
    subtitle: `Opened ${(params.openedAt || '').slice(0, 16).replace('T', ' ')} -> Closed ${(params.closedAt || '').slice(0, 16).replace('T', ' ')}`,
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    generatedBy: params.cashierName,
  });

  const varianceSign = params.variance > 0 ? '+' : '';
  y = drawKpiRow(doc, y, [
    { label: 'Expected Total', value: params.formatMoney(params.expectedTotal), hint: `Float ${params.formatMoney(params.openingFloat)}` },
    { label: 'Counted Total', value: params.formatMoney(params.countedTotal), hint: `${params.salesCount} sales` },
    { label: 'Variance (Diff)', value: `${varianceSign}${params.formatMoney(params.variance)}`, hint: Math.abs(params.variance) < 0.01 ? 'Balanced' : params.variance > 0 ? 'Overage' : 'Shortage' },
    { label: 'Day Expenses', value: params.formatMoney(params.totalExpenses), hint: `Gross Sales ${params.formatMoney(params.totalSales)}` },
  ]);

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('PAYMENT METHOD RECONCILIATION', margin, y);
  y += 10;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, pageW - margin * 2, 22, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Method', margin + 10, y + 14);
  doc.text('Expected', margin + 220, y + 14, { align: 'right' });
  doc.text('Counted', margin + 350, y + 14, { align: 'right' });
  doc.text('Variance', pageW - margin - 10, y + 14, { align: 'right' });
  y += 24;

  const methods: Array<{ key: keyof typeof params.expectedByMethod; label: string }> = [
    { key: 'cash', label: 'Cash Drawer (incl. Float)' },
    { key: 'zaad', label: 'ZAAD Mobile Money' },
    { key: 'edahab', label: 'eDahab Mobile Money' },
    { key: 'bank', label: 'Bank & Card' },
  ];

  methods.forEach((m) => {
    const exp = params.expectedByMethod[m.key] || 0;
    const cnt = params.countedByMethod[m.key] || 0;
    const diff = +(cnt - exp).toFixed(2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(m.label, margin + 10, y + 15);
    doc.setFont('helvetica', 'normal');
    doc.text(pdfSafeText(params.formatMoney(exp)), margin + 220, y + 15, { align: 'right' });
    doc.text(pdfSafeText(params.formatMoney(cnt)), margin + 350, y + 15, { align: 'right' });
    if (diff < -0.01) doc.setTextColor(225, 29, 72);
    else if (diff > 0.01) doc.setTextColor(5, 150, 105);
    else doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafeText(`${diff > 0 ? '+' : ''}${params.formatMoney(diff)}`), pageW - margin - 10, y + 15, { align: 'right' });

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 23, pageW - margin, y + 23);
    y += 24;
  });

  if (params.notes) {
    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('CLOSING NOTES', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(params.notes), margin, y, { maxWidth: pageW - margin * 2 });
  }

  return finalizePdfOutput(doc, `z-report-${params.code.toLowerCase()}.pdf`, {
    share: params.share,
    title: `${params.businessName} - Z-Report ${params.code}`,
    text: `End-of-Day Z-Report ${params.code} · Variance ${varianceSign}${params.formatMoney(params.variance)}`,
  });
}

export async function exportQuotationPdf(params: {
  businessName: string;
  businessLogo?: string;
  businessCity?: string;
  businessCountry?: string;
  businessPhone?: string;
  businessEmail?: string;
  businessAddress?: string;
  businessRegNo?: string;
  receiptFooter?: string;
  template?: Partial<DocumentTemplateConfig>;
  quotation: {
    number: string;
    customer: string;
    customerPhone?: string;
    branch: string;
    salesman?: string;
    date: string;
    validUntil: string;
    status: string;
    items?: { name: string; sku?: string; qty: number; unitShort?: string; price: number; discount?: number; total: number }[];
    subtotal?: number;
    discount?: number;
    tax?: number;
    shipping?: number;
    total: number;
    notes?: string;
  };
  formatMoney: (usd: number) => string;
  formatDate: (iso: string) => string;
  filename?: string;
  share?: boolean;
}) {
  const {
    businessName,
    businessLogo,
    businessCity = '',
    businessCountry = '',
    businessPhone = '',
    businessEmail = '',
    businessAddress = '',
    businessRegNo = '',
    receiptFooter,
    template: templateInput,
    quotation,
    formatMoney,
    formatDate,
    filename = `${quotation.number}.pdf`,
    share = false,
  } = params;

  const tpl: DocumentTemplateConfig = {
    ...DEFAULT_DOCUMENT_TEMPLATE,
    ...(templateInput || {}),
  };
  const accentRgb = tpl.layout === 'compact' ? ([15, 23, 42] as [number, number, number]) : hexToRgb(tpl.accentColor);
  const fontFamily =
    tpl.fontStyle === 'serif' ? 'times' : tpl.fontStyle === 'mono' ? 'courier' : 'helvetica';

  const doc = await createDoc('portrait');
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;
  let y = 42;

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin - 10, 26, contentW + 20, pageH - 52, 10, 10, 'FD');

  if (tpl.layout !== 'compact') {
    doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.roundedRect(margin - 10, 26, contentW + 20, 6, 3, 3, 'F');
  }

  const badgeSize = 36;
  const textLeft = tpl.showLogo ? margin + badgeSize + 12 : margin;
  if (tpl.showLogo) {
    let drewLogo = false;
    if (businessLogo && businessLogo.startsWith('data:image/')) {
      try {
        const fmt = businessLogo.startsWith('data:image/png')
          ? 'PNG'
          : businessLogo.startsWith('data:image/webp')
          ? 'WEBP'
          : 'JPEG';
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, badgeSize, badgeSize, 8, 8, 'FD');
        doc.addImage(businessLogo, fmt, margin + 2, y + 2, badgeSize - 4, badgeSize - 4);
        drewLogo = true;
      } catch {
        drewLogo = false;
      }
    }
    if (!drewLogo) {
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.roundedRect(margin, y, badgeSize, badgeSize, 8, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont(fontFamily, 'bold');
      doc.setFontSize(17);
      const logoChar = pdfSafeText(businessName || 'G').charAt(0).toUpperCase() || 'G';
      doc.text(logoChar, margin + badgeSize / 2, y + 24, { align: 'center' });
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(13.5);
  doc.text(pdfSafeText(businessName || 'GanacsiPro'), textLeft, y + 14);

  let leftCursorY = y + 28;
  if (tpl.showBusinessContact) {
    doc.setTextColor(100, 116, 139);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.5);
    const locationParts = [businessAddress, businessCity, businessCountry].filter(Boolean).join(', ');
    const contactParts = [businessPhone, businessEmail].filter(Boolean).join(' · ');
    const metaLine = [locationParts, contactParts].filter(Boolean).join(' · ');
    if (metaLine) {
      doc.text(pdfSafeText(metaLine), textLeft, leftCursorY);
      leftCursorY += 12;
    }
  }
  if (tpl.showTaxId && businessRegNo) {
    doc.setTextColor(100, 116, 139);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.2);
    doc.text(pdfSafeText(`Tax Reg: ${businessRegNo}`), textLeft, leftCursorY);
  }

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text('QUOTATION', pageW - margin, y + 8, { align: 'right' });

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(quotation.number), pageW - margin, y + 24, { align: 'right' });

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`${pdfSafeText(formatDate(quotation.date))} · ${pdfSafeText(quotation.status.toUpperCase())}`, pageW - margin, y + 37, { align: 'right' });
  doc.setFontSize(8);
  doc.text(`Valid Until: ${pdfSafeText(formatDate(quotation.validUntil))}`, pageW - margin, y + 48, { align: 'right' });

  y += 60;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  const midX = margin + contentW / 2 + 10;
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text('QUOTE TO', margin, y);
  doc.text('BRANCH & SALESMAN', midX, y);

  y += 14;
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(quotation.customer), margin, y);
  doc.text(pdfSafeText(quotation.branch), midX, y);

  y += 13;
  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(100, 116, 139);
  doc.text(pdfSafeText(quotation.customerPhone || 'Registered Account'), margin, y);
  doc.text(pdfSafeText(`Prepared by ${quotation.salesman || 'Sales Team'}`), midX, y);
  y += 24;

  const items = quotation.items || [];
  const cols: PdfCol[] = [
    { label: 'Item', widthWeight: 3.0, align: 'left' },
    { label: 'Qty', widthWeight: 0.7, align: 'right' },
    { label: 'Unit', widthWeight: 0.75, align: 'left' },
    { label: 'Price', widthWeight: 1.05, align: 'right' },
    ...(tpl.showDiscountColumn ? [{ label: 'Discount', widthWeight: 0.95, align: 'right' as const }] : []),
    { label: 'Total', widthWeight: 1.2, align: 'right' },
  ];
  const totalWeight = cols.reduce((a, c) => a + c.widthWeight, 0);
  const colWidths = cols.map((c) => (c.widthWeight / totalWeight) * contentW);

  const renderQTableHeader = (cy: number) => {
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, cy, contentW, 19, 'F');
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    let cx = margin;
    cols.forEach((c, idx) => {
      const w = colWidths[idx];
      const lbl = c.label.toUpperCase();
      if (c.align === 'right') doc.text(lbl, cx + w - 4, cy + 13, { align: 'right' });
      else doc.text(lbl, cx + 4, cy + 13);
      cx += w;
    });
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.line(margin, cy + 19, pageW - margin, cy + 19);
    return cy + 21;
  };

  y = renderQTableHeader(y);
  const rowH = tpl.showSku ? 28 : 23;
  items.forEach((it) => {
    if (y + rowH > pageH - 165) {
      doc.addPage();
      y = 40;
      y = renderQTableHeader(y);
    }
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const qtyLabel = String(it.qty);
    const unitLabel = pdfSafeText((it.unitShort || 'pc').toLowerCase());
    const itemLabel = tpl.showSku && it.sku ? `${it.name} (${it.sku})` : it.name;
    const vals = [
      pdfSafeText(itemLabel),
      qtyLabel,
      unitLabel,
      formatMoney(it.price),
      ...(tpl.showDiscountColumn ? [formatMoney(it.discount || 0)] : []),
      formatMoney(it.total),
    ];
    let cx = margin;
    cols.forEach((c, idx) => {
      const w = colWidths[idx];
      const text = vals[idx];
      doc.setFont(fontFamily, idx === cols.length - 1 ? 'bold' : 'normal');
      if (c.align === 'right') doc.text(text, cx + w - 4, y + 15, { align: 'right' });
      else {
        const maxChars = Math.max(14, Math.floor((w - 8) / 4.8));
        const clipped = text.length > maxChars ? `${text.slice(0, maxChars - 1)}...` : text;
        doc.text(clipped, cx + 4, y + 15);
      }
      cx += w;
    });
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);
    y += rowH;
  });

  y += 14;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  const subtotalVal = quotation.subtotal ?? quotation.total;
  const discountVal = quotation.discount ?? 0;
  const taxVal = quotation.tax ?? 0;
  const shippingVal = quotation.shipping ?? 0;

  const summaryW = 205;
  const sumLeft = pageW - margin - summaryW;
  const sumRight = pageW - margin;

  const drawSummaryRow = (
    label: string,
    val: string,
    opts?: { bold?: boolean; color?: [number, number, number]; size?: number }
  ) => {
    const color = opts?.color || [100, 116, 139];
    doc.setFont(fontFamily, opts?.bold ? 'bold' : 'normal');
    doc.setFontSize(opts?.size ?? 9.5);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(label, sumLeft, y);
    if (!opts?.bold && !opts?.color) doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(val), sumRight, y, { align: 'right' });
    y += 16;
  };

  drawSummaryRow('Subtotal', formatMoney(subtotalVal));
  if (discountVal > 0) drawSummaryRow('Order Discount', `-${formatMoney(discountVal)}`);
  if (tpl.showTaxRow || taxVal > 0) drawSummaryRow('Tax', formatMoney(taxVal));
  if (shippingVal > 0) drawSummaryRow('Shipping', formatMoney(shippingVal));

  doc.setDrawColor(226, 232, 240);
  doc.line(sumLeft, y - 8, sumRight, y - 8);
  y += 2;
  drawSummaryRow('Quoted Total', formatMoney(quotation.total), {
    bold: true,
    color: tpl.layout === 'compact' ? [15, 23, 42] : accentRgb,
    size: 11.5,
  });

  if (quotation.notes) {
    y += 10;
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('TERMS & NOTES', margin, y);
    y += 12;
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(quotation.notes), margin, y, { maxWidth: contentW });
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageH - 56, pageW - margin, pageH - 56);
  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    pdfSafeText(receiptFooter || `Valid until ${formatDate(quotation.validUntil)} · ${businessName}`),
    pageW / 2,
    pageH - 40,
    { align: 'center' }
  );

  return finalizePdfOutput(doc, filename, {
    share,
    title: `${businessName} - Quotation ${quotation.number}`,
    text: `Quotation ${quotation.number} for ${quotation.customer} (${formatMoney(quotation.total)})`,
  });
}

export async function exportPurchaseOrderPdf(opts: {
  businessName: string;
  businessAddress?: string;
  businessPhone?: string;
  businessEmail?: string;
  warehouseName: string;
  branchName: string;
  po: {
    number: string;
    reference?: string;
    date: string;
    expectedDeliveryDate?: string;
    supplierName: string;
    supplierCode?: string;
    supplierContact?: string;
    supplierAddress?: string;
    supplierPaymentTerms?: string;
    createdBy?: string;
    receivedBy?: string;
    poStatus?: string;
    receivingStatus?: string;
    paymentStatus?: string;
    subtotal: number;
    discount: number;
    tax: number;
    shipping?: number;
    customsDuty?: number;
    handlingCharges?: number;
    otherExpenses?: number;
    total: number;
    paid: number;
    notes?: string;
    items: Array<{
      name: string;
      sku?: string;
      purchaseUnit?: string;
      unitShort?: string;
      baseUnit?: string;
      conversionFactor?: number;
      unitFactor?: number;
      orderedQty?: number;
      qty: number;
      receivedQty?: number;
      bonusQty?: number;
      cost: number;
      discount?: number;
      tax?: number;
      total?: number;
    }>;
  };
  formatMoney: (n: number) => string;
  formatDate: (iso: string) => string;
  share?: boolean;
}) {
  const { businessName, businessAddress, businessPhone, businessEmail, warehouseName, branchName, po, formatMoney, formatDate, share } = opts;
  const doc = await createDoc('portrait');
  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: [businessAddress, businessPhone, businessEmail].filter(Boolean).join(' · ') || `${branchName} · ${warehouseName}`,
    reportTitle: `PURCHASE ORDER · ${po.number}`,
    subtitle: `Status: ${(po.poStatus || 'ordered').replace(/_/g, ' ').toUpperCase()}`,
    generatedAt: formatDate(po.date),
    generatedBy: po.createdBy || 'Purchasing',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 32;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageW - margin * 2, 66, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('SUPPLIER', margin + 12, y + 16);
  doc.text('DESTINATION & TERMS', pageW / 2 + 8, y + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(pdfSafeText(`${po.supplierName}${po.supplierCode ? ` (${po.supplierCode})` : ''}`), margin + 12, y + 31);
  doc.text(pdfSafeText(`${warehouseName} (${branchName})`), pageW / 2 + 8, y + 31);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(pdfSafeText([po.supplierContact, po.supplierAddress].filter(Boolean).join(' · ') || 'Registered Supplier'), margin + 12, y + 45);
  doc.text(pdfSafeText(`Terms: ${po.supplierPaymentTerms || 'Standard'} · Due/ETA: ${po.expectedDeliveryDate ? formatDate(po.expectedDeliveryDate) : 'Immediate'}`), pageW / 2 + 8, y + 45);
  if (po.reference) {
    doc.text(pdfSafeText(`Supplier Ref: ${po.reference}`), margin + 12, y + 57);
  }
  doc.text(pdfSafeText(`Receiving: ${(po.receivingStatus || 'pending_delivery').replace(/_/g, ' ')} · Payment: ${(po.paymentStatus || 'unpaid').toUpperCase()}`), pageW / 2 + 8, y + 57);

  y += 80;

  const cols: PdfCol[] = [
    { label: '#', widthWeight: 0.4, align: 'center' },
    { label: 'Product / SKU', widthWeight: 3.1 },
    { label: 'Unit (Factor)', widthWeight: 1.4 },
    { label: 'Ord', widthWeight: 0.7, align: 'right' },
    { label: 'Rec', widthWeight: 0.7, align: 'right' },
    { label: 'Bonus', widthWeight: 0.7, align: 'right' },
    { label: 'Buy Price', widthWeight: 1.1, align: 'right' },
    { label: 'Line Total', widthWeight: 1.3, align: 'right' },
  ];

  const rows = po.items.map((it, idx) => {
    const unit = (it.purchaseUnit || it.unitShort || 'pc').toUpperCase();
    const base = (it.baseUnit || 'pc').toUpperCase();
    const factor = it.conversionFactor || it.unitFactor || 1;
    const ord = it.orderedQty ?? it.qty;
    const rec = it.receivedQty ?? 0;
    const bonus = it.bonusQty ?? 0;
    return [
      String(idx + 1),
      it.sku ? `${it.name} [${it.sku}]` : it.name,
      factor > 1 ? `${unit} (${factor} ${base})` : unit,
      String(ord),
      String(rec),
      String(bonus),
      formatMoney(it.cost),
      formatMoney(it.total ?? ord * it.cost),
    ];
  });

  y = drawPaginatedTable(doc, y, cols, rows, `${businessName} · Purchase Order ${po.number}`, undefined, true);
  y += 14;

  const landed = (po.shipping || 0) + (po.customsDuty || 0) + (po.handlingCharges || 0) + (po.otherExpenses || 0);
  const balance = Math.max(0, po.total - po.paid);
  const summaryLines = [
    ['Subtotal', formatMoney(po.subtotal)],
    ...(po.discount > 0 ? [['Total Discount', `-${formatMoney(po.discount)}`]] : []),
    ['Total Tax', formatMoney(po.tax || 0)],
    ...(landed > 0 ? [['Shipping & Landed Costs', formatMoney(landed)]] : []),
    ['Grand Total', formatMoney(po.total)],
    ['Paid Amount', formatMoney(po.paid)],
    ['Balance Payable', formatMoney(balance)],
  ];

  const boxW = 220;
  const boxX = pageW - margin - boxW;
  summaryLines.forEach(([lbl, val], idx) => {
    const isTotal = lbl === 'Grand Total' || lbl === 'Balance Payable';
    doc.setFont('helvetica', isTotal ? 'bold' : 'normal');
    doc.setFontSize(isTotal ? 10 : 8.5);
    doc.setTextColor(isTotal ? 15 : 71, isTotal ? 23 : 85, isTotal ? 42 : 105);
    doc.text(pdfSafeText(lbl), boxX, y);
    doc.text(pdfSafeText(val), pageW - margin, y, { align: 'right' });
    y += idx === summaryLines.length - 1 ? 18 : 14;
  });

  if (po.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('ORDER NOTES', margin, y);
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(po.notes), margin, y, { maxWidth: pageW - margin * 2 });
  }

  stampPageFooters(doc, `${businessName} · ${po.number}`);
  return finalizePdfOutput(doc, `${po.number}.pdf`, {
    share,
    title: `${businessName} - Purchase Order ${po.number}`,
    text: `Purchase Order ${po.number} for ${po.supplierName} (${formatMoney(po.total)})`,
  });
}

export async function exportGrnPdf(opts: {
  businessName: string;
  grn: {
    grnNumber: string;
    poNumber: string;
    supplierName: string;
    warehouseName: string;
    receivedDate: string;
    receivedBy: string;
    inspectionStatus: string;
    stockPosted: boolean;
    notes?: string;
    items: Array<{
      productName: string;
      sku?: string;
      purchaseUnit: string;
      baseUnit: string;
      conversionFactor: number;
      orderedQty: number;
      receivedQty: number;
      bonusQty: number;
      damagedQty: number;
      shortageQty: number;
      postedBaseQty: number;
      batchNumber?: string;
      expiryDate?: string;
    }>;
  };
  formatDate: (iso: string) => string;
  share?: boolean;
}) {
  const { businessName, grn, formatDate, share } = opts;
  const doc = await createDoc('portrait');
  let y = drawHeaderBand(doc, {
    businessName,
    businessMeta: `Goods Received Note · Warehouse: ${grn.warehouseName}`,
    reportTitle: `GOODS RECEIVED NOTE · ${grn.grnNumber}`,
    subtitle: `PO: ${grn.poNumber} · ${grn.stockPosted ? 'STOCK POSTED' : 'PENDING POST'}`,
    generatedAt: formatDate(grn.receivedDate),
    generatedBy: grn.receivedBy,
  });

  y = drawKpiRow(doc, y, [
    { label: 'Supplier', value: grn.supplierName, hint: `PO ${grn.poNumber}` },
    { label: 'Inspection', value: grn.inspectionStatus.replace(/_/g, ' ').toUpperCase(), hint: grn.stockPosted ? 'Posted to stock' : 'Hold' },
    { label: 'Base Units Posted', value: `${grn.items.reduce((s, i) => s + i.postedBaseQty, 0)}`, hint: grn.warehouseName },
  ]);

  const cols: PdfCol[] = [
    { label: 'Product', widthWeight: 2.8 },
    { label: 'Unit', widthWeight: 1.0 },
    { label: 'Ord', widthWeight: 0.7, align: 'right' },
    { label: 'Rec', widthWeight: 0.7, align: 'right' },
    { label: 'Bonus', widthWeight: 0.7, align: 'right' },
    { label: 'Dmg', widthWeight: 0.7, align: 'right' },
    { label: 'Short', widthWeight: 0.7, align: 'right' },
    { label: 'Base Qty', widthWeight: 1.1, align: 'right' },
    { label: 'Batch / Exp', widthWeight: 1.6 },
  ];

  const rows = grn.items.map((it) => [
    it.sku ? `${it.productName} [${it.sku}]` : it.productName,
    `${it.purchaseUnit.toUpperCase()} (x${it.conversionFactor})`,
    String(it.orderedQty),
    String(it.receivedQty),
    String(it.bonusQty),
    String(it.damagedQty),
    String(it.shortageQty),
    `${it.postedBaseQty} ${it.baseUnit}`,
    [it.batchNumber, it.expiryDate].filter(Boolean).join(' / ') || '-',
  ]);

  y = drawPaginatedTable(doc, y, cols, rows, `${businessName} · GRN ${grn.grnNumber}`);
  if (grn.notes) {
    y += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(pdfSafeText(`Notes: ${grn.notes}`), 32, y);
  }
  return finalizePdfOutput(doc, `${grn.grnNumber}.pdf`, {
    share,
    title: `${businessName} - GRN ${grn.grnNumber}`,
  });
}


