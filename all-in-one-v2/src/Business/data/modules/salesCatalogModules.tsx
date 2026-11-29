import React from 'react';
import { NavigateFunction } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeftRight, Boxes, CheckCircle2, ClipboardCheck, DollarSign,
  FileText, Layers, Package, ReceiptText, RotateCcw, ShoppingCart, Tag, Warehouse,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveBranchWarehouse, resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import {
  bizDate, exportInventoryReportPdf, exportInvoicePdf, exportQuotationPdf, exportSalesReportPdf, inDateRange,
} from '@/src/Business/lib/format';
import { resolveDocumentTemplate } from '@/src/lib/documentTemplate';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { getStockState } from '@/src/lib/format';
import { ModuleConfig } from '@/src/Business/components/portal/ModulePage';
import { BizButton, StatusBadge } from '@/src/Business/components/ui/Primitives';
import { ExcelImportButton } from '@/src/Business/components/ui/ExcelImportButton';
import { importQuotationsFromExcel } from '@/src/Business/lib/excelImport';

export function buildSalesCatalogModule(
  subpath: string,
  biz: ReturnType<typeof useBusiness>,
  navigate: NavigateFunction
): ModuleConfig | null {
  const { app, fm, dateRange, brands, quotations, priceLists, stockCounts, cashSessions } = biz;
  const { scopedState: s, activeBranch } = scopeStateToBranch(app.state);
  const targetBranchId = resolveTargetBranchId(app.state);
  const allWarehouses = app.state.warehouses;
  const targetWh = resolveBranchWarehouse(app.state);
  const brandTheme = resolveBrandTheme(s.business.brandTheme);
  const filteredSales = s.sales.filter((x) => inDateRange(x.date, dateRange));
  const todayIso = new Date().toISOString().slice(0, 10);
  const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

  if (subpath === 'sales/all' || subpath === 'sales/invoices') {
    const isInvoices = subpath === 'sales/invoices';
    const totalRev = filteredSales.filter((x) => x.status !== 'cancelled').reduce((a, b) => a + b.total, 0);
    const collected = filteredSales.filter((x) => x.status !== 'cancelled').reduce((a, b) => a + b.paid, 0);
    const outstanding = Math.max(0, totalRev - collected);
    return {
      kicker: 'SALES',
      title: isInvoices ? 'Invoices' : 'All Sales',
      subtitle: isInvoices ? 'Customer invoices, tax breakdown and settlement status.' : 'All POS and invoice sales recorded across branches.',
      showDateRange: true,
      primaryCtaLabel: 'New sale',
      primaryCtaTo: '/business/sales/new',
      headerExtras: (
        <BizButton
          variant="outline"
          onClick={async () => {
            await exportSalesReportPdf({
              businessName: biz.activeOrg.name,
              businessCity: biz.activeOrg.city,
              businessPhone: s.business.phone,
              generatedBy: biz.activeUser.name,
              sales: filteredSales,
              dateRangeLabel: dateRange === 'all' ? 'All time' : `Last ${dateRange} days`,
              formatMoney: fm,
              formatDate: bizDate,
              filename: isInvoices ? 'invoices-report.pdf' : 'sales-report.pdf',
            });
            toast.success('Sales PDF downloaded');
          }}
        >
          <FileText className="h-4 w-4" /> Export PDF
        </BizButton>
      ),
      onExportPdf: async (rows) => {
        await exportSalesReportPdf({
          businessName: biz.activeOrg.name,
          businessCity: biz.activeOrg.city,
          businessPhone: s.business.phone,
          generatedBy: biz.activeUser.name,
          sales: rows,
          dateRangeLabel: dateRange === 'all' ? 'All time' : `Last ${dateRange} days`,
          formatMoney: fm,
          formatDate: bizDate,
          filename: isInvoices ? 'invoices-report.pdf' : 'sales-report.pdf',
        });
        toast.success('Sales report PDF downloaded');
      },
      kpis: [
        { title: 'Invoices', value: filteredSales.length, subtitle: 'matching range', icon: <ReceiptText className="h-4 w-4" />, tone: 'primary' },
        { title: 'Gross Sales', value: fm(totalRev), subtitle: 'vs prior period', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Collected', value: fm(collected), subtitle: `${totalRev ? Math.round((collected / totalRev) * 100) : 0}% settled`, icon: <CheckCircle2 className="h-4 w-4" />, tone: 'info' },
        { title: 'Outstanding', value: fm(outstanding), subtitle: 'open receivables', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: filteredSales,
      rowKey: (r) => r.id,
      searchText: (r) => `${r.number} ${r.customerName} ${r.employee}`,
      onRowClick: (r) => navigate(`/business/sales/detail/${r.id}`),
      onViewRow: (r) => navigate(`/business/sales/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/sales/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteSale(r.id);
        toast.success(`${r.number} deleted`);
      },
      deleteConfirmLabel: (r) => r.number,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Paid', value: 'paid' },
            { label: 'Partial', value: 'partial' },
            { label: 'Unpaid', value: 'unpaid' },
            { label: 'Cancelled', value: 'cancelled' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'branch',
          label: 'All branches',
          options: s.branches.map((b) => ({ label: b.name, value: b.id })),
          predicate: (r, v) => r.branchId === v,
        },
      ],
      columns: [
        { key: 'number', label: 'Invoice #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
        { key: 'customer', label: 'Customer', sortValue: (r) => r.customerName, render: (r) => r.customerName },
        { key: 'branch', label: 'Branch', render: (r) => s.branches.find((b) => b.id === r.branchId)?.name || 'Main Branch' },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        { key: 'items', label: 'Items', align: 'right', sortValue: (r) => r.items.length, render: (r) => r.items.length },
        { key: 'discount', label: 'Discount', align: 'right', defaultHidden: true, sortValue: (r) => r.discount, render: (r) => fm(r.discount) },
        { key: 'tax', label: 'Tax', align: 'right', defaultHidden: true, sortValue: (r) => r.tax, render: (r) => fm(r.tax) },
        { key: 'total', label: 'Total', align: 'right', sortValue: (r) => r.total, render: (r) => <span className="font-semibold">{fm(r.total)}</span> },
        { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
        { key: 'due', label: 'Balance Due', align: 'right', sortValue: (r) => Math.max(0, r.total - r.paid), render: (r) => <span className={r.total - r.paid > 0.01 ? 'font-semibold text-amber-600' : 'text-muted-foreground'}>{fm(Math.max(0, r.total - r.paid))}</span> },
        { key: 'cashier', label: 'Cashier', defaultHidden: true, render: (r) => r.employee || '—' },
        { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
      ],
      rowActions: (r) => [
        { label: 'View invoice', onClick: () => navigate(`/business/sales/detail/${r.id}`) },
        {
          label: 'Download Invoice PDF',
          onClick: async () => {
            const brName = s.branches.find((b) => b.id === r.branchId)?.name || 'Main Branch';
            await exportInvoicePdf({
              businessName: biz.activeOrg.name,
              businessLogo: s.business.logo,
              businessCity: biz.activeOrg.city,
              businessCountry: s.business.country,
              businessPhone: s.business.phone,
              businessEmail: s.business.email,
              businessAddress: s.business.address,
              businessRegNo: s.business.regNo,
              branchName: brName,
              receiptFooter: s.business.receiptFooter,
              template: resolveDocumentTemplate(s.business),
              sale: r,
              formatMoney: fm,
              formatDate: bizDate,
              filename: `${r.number}.pdf`,
            });
            toast.success(`${r.number}.pdf downloaded`);
          },
        },
        { label: 'Cancel sale', danger: true, onClick: () => { app.cancelSale(r.id); toast.success(`${r.number} cancelled`); } },
      ],
    };
  }

  if (subpath === 'sales/quotations') {
    const accepted = quotations.filter((q) => q.status === 'accepted').length;
    const totalVal = quotations.reduce((a, b) => a + b.total, 0);
    return {
      kicker: 'SALES',
      title: 'Quotations',
      subtitle: 'Pro-forma quotes and wholesale estimates sent to customers.',
      primaryCtaLabel: 'New quotation',
      primaryCtaTo: '/business/sales/quotations/new',
      headerExtras: (
        <ExcelImportButton
          label="Import Excel"
          onImport={async (file) => {
            const res = await importQuotationsFromExcel(file, biz);
            if (res.imported > 0) {
              biz.logAudit('Quotations Imported', 'Sales', `Imported ${res.imported} quotations from ${file.name}`);
            }
            return res;
          }}
        />
      ),
      onRowClick: (r) => navigate(`/business/sales/quotations/detail/${r.id}`),
      onViewRow: (r) => navigate(`/business/sales/quotations/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/sales/quotations/edit/${r.id}`),
      onDeleteRow: (r) => {
        biz.deleteQuotation(r.id);
        toast.success(`${r.number} deleted`);
      },
      deleteConfirmLabel: (r) => r.number,
      searchText: (r) => `${r.number} ${r.customer} ${r.branch} ${r.status} ${r.salesman || ''}`,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Draft', value: 'draft' },
            { label: 'Sent', value: 'sent' },
            { label: 'Accepted', value: 'accepted' },
            { label: 'Expired', value: 'expired' },
          ],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'branch',
          label: 'All branches',
          options: Array.from(new Set(quotations.map((q) => q.branch))).map((b) => ({ label: b, value: b })),
          predicate: (r, v) => r.branch === v,
        },
      ],
      kpis: [
        { title: 'Quotations', value: quotations.length, subtitle: 'total quotes', icon: <FileText className="h-4 w-4" />, tone: 'primary' },
        { title: 'Pipeline Value', value: fm(totalVal), subtitle: 'open estimates', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'Accepted', value: accepted, subtitle: 'converted to order', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Win Rate', value: `${quotations.length ? Math.round((accepted / quotations.length) * 100) : 0}%`, subtitle: 'conversion', icon: <ShoppingCart className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: quotations,
      rowKey: (r) => r.id,
      columns: [
        { key: 'num', label: 'Quote #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
        { key: 'customer', label: 'Customer', sortValue: (r) => r.customer, render: (r) => r.customer },
        { key: 'branch', label: 'Branch', render: (r) => r.branch },
        { key: 'date', label: 'Issued', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        { key: 'valid', label: 'Valid Until', sortValue: (r) => r.validUntil, render: (r) => bizDate(r.validUntil) },
        { key: 'total', label: 'Quoted Total', align: 'right', sortValue: (r) => r.total, render: (r) => <span className="font-semibold">{fm(r.total)}</span> },
        { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
      ],
      rowActions: (r) => [
        { label: 'View quotation', onClick: () => navigate(`/business/sales/quotations/detail/${r.id}`) },
        {
          label: 'Download Quotation PDF',
          onClick: async () => {
            await exportQuotationPdf({
              businessName: biz.activeOrg.name,
              businessLogo: s.business.logo,
              businessCity: biz.activeOrg.city,
              businessCountry: s.business.country,
              businessPhone: s.business.phone,
              businessEmail: s.business.email,
              businessAddress: s.business.address,
              businessRegNo: s.business.regNo,
              receiptFooter: s.business.receiptFooter,
              template: resolveDocumentTemplate(s.business),
              quotation: r,
              formatMoney: fm,
              formatDate: bizDate,
              filename: `${r.number}.pdf`,
            });
            toast.success(`${r.number}.pdf downloaded`);
          },
        },
        { label: 'Mark Accepted', onClick: () => { biz.updateQuotationStatus(r.id, 'accepted'); toast.success(`${r.number} accepted`); } },
        { label: 'Convert to Sale', onClick: () => navigate(`/business/sales/new?fromQuote=${r.id}`) },
      ],
    };
  }

  if (subpath === 'sales/returns') {
    const totalRet = s.saleReturns.reduce((a, b) => a + b.amount, 0);
    return {
      kicker: 'SALES',
      title: 'Sales Returns',
      subtitle: 'Credit notes, refunded items and restocked returns.',
      primaryCtaLabel: 'New return',
      createModalTitle: 'Record Sales Return',
      createFields: [
        { key: 'saleId', label: 'Invoice', type: 'select', options: s.sales.map((x) => ({ label: `${x.number} — ${x.customerName}`, value: x.id })) },
        { key: 'productId', label: 'Product', type: 'select', options: s.products.map((p) => ({ label: p.name, value: p.id })) },
        { key: 'qty', label: 'Quantity', type: 'number', defaultValue: '1', required: true },
        { key: 'reason', label: 'Reason', defaultValue: 'Damaged seal / customer exchange', required: true },
      ],
      onCreateSubmit: (v) => {
        const sale = s.sales.find((x) => x.id === v.saleId) || s.sales[0];
        const prod = s.products.find((p) => p.id === v.productId) || s.products[0];
        if (!sale || !prod) {
          toast.error('Create a sale and product first before logging a return');
          return;
        }
        const qty = Math.max(1, Number(v.qty) || 1);
        app.createSaleReturn({
          saleId: sale.id,
          invoiceNumber: sale.number,
          productId: prod.id,
          productName: prod.name,
          qty,
          amount: +(prod.price * qty).toFixed(2),
          reason: v.reason,
          refundMethod: 'cash',
        });
        toast.success('Return recorded & stock restored');
      },
      editFields: [
        { key: 'qty', label: 'Quantity', type: 'number', required: true },
        { key: 'amount', label: 'Refund Amount ($)', type: 'number', required: true },
        { key: 'refundMethod', label: 'Refund Method', type: 'select', options: [{ label: 'Cash', value: 'cash' }, { label: 'Zaad', value: 'zaad' }, { label: 'eDahab', value: 'edahab' }, { label: 'Credit', value: 'credit' }] },
        { key: 'reason', label: 'Reason', required: true },
      ],
      onEditSubmit: (r, v) => {
        app.updateSaleReturn(r.id, {
          qty: Number(v.qty) || r.qty,
          amount: Number(v.amount) || r.amount,
          refundMethod: v.refundMethod as any,
          reason: v.reason,
        });
        toast.success('Sales return updated');
      },
      onDeleteRow: (r) => {
        app.deleteSaleReturn(r.id);
        toast.success('Sales return deleted');
      },
      deleteConfirmLabel: (r) => `${r.invoiceNumber} (${r.productName})`,
      searchText: (r) => `${r.invoiceNumber} ${r.productName} ${r.reason} ${r.refundMethod}`,
      viewFields: (r) => [
        { label: 'Invoice #', value: r.invoiceNumber },
        { label: 'Product', value: r.productName },
        { label: 'Quantity Restocked', value: r.qty },
        { label: 'Refund Amount', value: fm(r.amount) },
        { label: 'Refund Method', value: r.refundMethod.toUpperCase() },
        { label: 'Return Date', value: bizDate(r.date) },
        { label: 'Reason', value: r.reason || '—' },
      ],
      filters: [
        {
          key: 'method',
          label: 'All refund methods',
          options: [
            { label: 'Cash', value: 'cash' },
            { label: 'Zaad', value: 'zaad' },
            { label: 'eDahab', value: 'edahab' },
            { label: 'Credit', value: 'credit' },
          ],
          predicate: (r, v) => r.refundMethod === v,
        },
      ],
      kpis: [
        { title: 'Returns', value: s.saleReturns.length, subtitle: 'processed', icon: <RotateCcw className="h-4 w-4" />, tone: 'warning' },
        { title: 'Refunded Total', value: fm(totalRet), subtitle: 'credit value', icon: <DollarSign className="h-4 w-4" />, tone: 'danger' },
        { title: 'Units Restocked', value: s.saleReturns.reduce((a, b) => a + b.qty, 0), subtitle: 'back to shelf', icon: <Package className="h-4 w-4" />, tone: 'success' },
        {
          title: 'Return Rate',
          value: `${s.sales.reduce((a, b) => a + b.total, 0) > 0 ? ((totalRet / s.sales.reduce((a, b) => a + b.total, 0)) * 100).toFixed(1) : '0.0'}%`,
          subtitle: 'of gross sales',
          icon: <ReceiptText className="h-4 w-4" />,
          tone: 'info',
        },
      ],
      rows: s.saleReturns,
      rowKey: (r) => r.id,
      columns: [
        { key: 'inv', label: 'Invoice #', sortValue: (r) => r.invoiceNumber, render: (r) => <span className="font-semibold text-primary">{r.invoiceNumber}</span> },
        { key: 'product', label: 'Product', sortValue: (r) => r.productName, render: (r) => r.productName },
        { key: 'qty', label: 'Qty', align: 'right', sortValue: (r) => r.qty, render: (r) => r.qty },
        { key: 'amount', label: 'Refund', align: 'right', sortValue: (r) => r.amount, render: (r) => <span className="font-semibold text-rose-600">{fm(r.amount)}</span> },
        { key: 'method', label: 'Method', render: (r) => <StatusBadge status="info" label={r.refundMethod.toUpperCase()} /> },
        { key: 'reason', label: 'Reason', render: (r) => <span className="text-muted-foreground max-w-[200px] truncate inline-block">{r.reason || '—'}</span> },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
      ],
    };
  }

  if (subpath === 'sales/payments') {
    const payRows = s.sales.flatMap((sale) =>
      sale.payments.map((p, idx) => ({
        id: `${sale.id}-${idx}`,
        saleId: sale.id,
        payIdx: idx,
        invoice: sale.number,
        customer: sale.customerName,
        method: p.method,
        amount: p.amount,
        date: p.date,
      }))
    );
    const totalPay = payRows.reduce((a, b) => a + b.amount, 0);
    return {
      kicker: 'SALES',
      title: 'Sales Payments',
      subtitle: 'Cash, Zaad, eDahab and bank collections across invoices.',
      primaryCtaLabel: 'Record payment',
      createModalTitle: 'Record Invoice Payment',
      createFields: [
        { key: 'saleId', label: 'Invoice', type: 'select', options: s.sales.map((x) => ({ label: `${x.number} — ${x.customerName}`, value: x.id })) },
        { key: 'method', label: 'Payment Method', type: 'select', options: [{ label: 'Zaad', value: 'zaad' }, { label: 'Cash', value: 'cash' }, { label: 'eDahab', value: 'edahab' }, { label: 'Bank', value: 'bank' }] },
        { key: 'amount', label: 'Amount ($)', type: 'number', defaultValue: '50', required: true },
        { key: 'date', label: 'Date', type: 'date', defaultValue: todayIso },
      ],
      onCreateSubmit: (v) => {
        if (!v.saleId) {
          toast.error('Select an invoice to record payment');
          return;
        }
        app.recordSalePayment(v.saleId, { method: (v.method as any) || 'cash', amount: Number(v.amount) || 0, accountId: 'acc-cash', date: v.date || todayIso });
        toast.success('Payment recorded');
      },
      editFields: [
        { key: 'method', label: 'Payment Method', type: 'select', options: [{ label: 'Zaad', value: 'zaad' }, { label: 'Cash', value: 'cash' }, { label: 'eDahab', value: 'edahab' }, { label: 'Bank', value: 'bank' }] },
        { key: 'amount', label: 'Amount ($)', type: 'number', required: true },
        { key: 'date', label: 'Date', type: 'date', required: true },
      ],
      onEditSubmit: (r, v) => {
        const sale = s.sales.find((x) => x.id === r.saleId);
        if (!sale) return;
        const nextPayments = sale.payments.map((p, i) =>
          i === r.payIdx ? { ...p, method: v.method as any, amount: Number(v.amount) || p.amount, date: v.date } : p
        );
        const paid = nextPayments.reduce((a, b) => a + b.amount, 0);
        app.updateSale(sale.id, { payments: nextPayments, paid, status: paid >= sale.total ? 'paid' : paid > 0 ? 'partial' : 'unpaid' });
        toast.success('Payment updated');
      },
      onDeleteRow: (r) => {
        const sale = s.sales.find((x) => x.id === r.saleId);
        if (!sale) return;
        const nextPayments = sale.payments.filter((_, i) => i !== r.payIdx);
        const paid = nextPayments.reduce((a, b) => a + b.amount, 0);
        app.updateSale(sale.id, { payments: nextPayments, paid, status: paid >= sale.total ? 'paid' : paid > 0 ? 'partial' : 'unpaid' });
        toast.success('Payment deleted');
      },
      deleteConfirmLabel: (r) => `${r.invoice} (${fm(r.amount)})`,
      filters: [
        {
          key: 'method',
          label: 'All methods',
          options: [
            { label: 'Zaad', value: 'zaad' },
            { label: 'Cash', value: 'cash' },
            { label: 'eDahab', value: 'edahab' },
            { label: 'Bank', value: 'bank' },
          ],
          predicate: (r, v) => r.method === v,
        },
      ],
      kpis: [
        { title: 'Collections', value: payRows.length, subtitle: 'recorded entries', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Total Collected', value: fm(totalPay), subtitle: 'all channels', icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
        { title: 'Zaad & eDahab', value: fm(payRows.filter((p) => p.method === 'zaad' || p.method === 'edahab').reduce((a, b) => a + b.amount, 0)), subtitle: 'mobile money', icon: <ShoppingCart className="h-4 w-4" />, tone: 'info' },
        { title: 'Cash Collected', value: fm(payRows.filter((p) => p.method === 'cash').reduce((a, b) => a + b.amount, 0)), subtitle: 'drawer receipts', icon: <ReceiptText className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: payRows,
      rowKey: (r) => r.id,
      onRowClick: (r) => navigate(`/business/sales/detail/${r.saleId}`),
      columns: [
        { key: 'inv', label: 'Invoice #', sortValue: (r) => r.invoice, render: (r) => <span className="font-semibold text-primary">{r.invoice}</span> },
        { key: 'customer', label: 'Customer', sortValue: (r) => r.customer, render: (r) => r.customer },
        { key: 'method', label: 'Method', sortValue: (r) => r.method, render: (r) => <StatusBadge status="active" label={r.method.toUpperCase()} /> },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        { key: 'amount', label: 'Amount', align: 'right', sortValue: (r) => r.amount, render: (r) => <span className="font-semibold">{fm(r.amount)}</span> },
      ],
    };
  }

  if (subpath === 'pos/sessions') {
    const openCount = cashSessions.filter((c) => c.status === 'open').length;
    return {
      kicker: 'POINT OF SALE',
      title: 'POS Sessions',
      subtitle: 'Register shifts, opening float, cash sales and closing reconciliation.',
      primaryCtaLabel: 'Open Cash Register',
      createModalTitle: 'Open POS Cash Register',
      createFields: [
        { key: 'branch', label: 'Branch', type: 'select', options: s.branches.map((b) => ({ label: b.name, value: b.name })) },
        { key: 'openingFloat', label: 'Opening Float ($)', type: 'number', defaultValue: '150', required: true },
      ],
      onCreateSubmit: (v) => {
        biz.openCashRegister(Number(v.openingFloat) || 150, v.branch || 'Main Branch');
        toast.success('POS session opened');
      },
      editFields: [
        { key: 'cashier', label: 'Cashier', required: true },
        { key: 'openingFloat', label: 'Opening Float ($)', type: 'number', required: true },
        { key: 'countedCash', label: 'Counted Cash ($)', type: 'number', required: true },
        { key: 'status', label: 'Status', type: 'select', options: [{ label: 'Open', value: 'open' }, { label: 'Closed', value: 'closed' }] },
      ],
      onEditSubmit: (r, v) => {
        biz.updateCashSession(r.id, { cashier: v.cashier, openingFloat: Number(v.openingFloat) || 0, countedCash: Number(v.countedCash) || 0, status: v.status as any });
        toast.success(`${r.code} updated`);
      },
      onDeleteRow: (r) => {
        biz.deleteCashSession(r.id);
        toast.success(`${r.code} deleted`);
      },
      deleteConfirmLabel: (r) => r.code,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [{ label: 'Open', value: 'open' }, { label: 'Closed', value: 'closed' }],
          predicate: (r, v) => r.status === v,
        },
        {
          key: 'branch',
          label: 'All branches',
          options: Array.from(new Set(cashSessions.map((c) => c.branch))).map((b) => ({ label: b, value: b })),
          predicate: (r, v) => r.branch === v,
        },
      ],
      kpis: [
        { title: 'Sessions', value: cashSessions.length, subtitle: 'all drawers', icon: <ShoppingCart className="h-4 w-4" />, tone: 'primary' },
        { title: 'Active Open', value: openCount, subtitle: 'shifts live now', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Cash Sales', value: fm(cashSessions.reduce((a, b) => a + b.cashSales, 0)), subtitle: 'drawer cash', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'Variance', value: fm(cashSessions.reduce((a, b) => a + (b.countedCash - b.expectedCash), 0)), subtitle: 'counted vs expected', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: cashSessions,
      rowKey: (r) => r.id,
      columns: [
        { key: 'code', label: 'Session', sortValue: (r) => r.code, render: (r) => <span className="font-semibold">{r.code}</span> },
        { key: 'branch', label: 'Branch', render: (r) => r.branch },
        { key: 'cashier', label: 'Cashier', render: (r) => r.cashier },
        { key: 'float', label: 'Float', align: 'right', render: (r) => fm(r.openingFloat) },
        { key: 'sales', label: 'Cash Sales', align: 'right', render: (r) => fm(r.cashSales) },
        { key: 'counted', label: 'Counted', align: 'right', render: (r) => fm(r.countedCash) },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  if (subpath === 'products/all') {
    const lowCount = s.products.filter((p) => getStockState(p) === 'low').length;
    const outCount = s.products.filter((p) => getStockState(p) === 'out').length;
    const invVal = s.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
    const productBrands = Array.from(new Set(s.products.map((p) => p.brand).filter(Boolean)));
    return {
      kicker: 'PRODUCTS',
      title: 'All Products',
      subtitle: 'Catalog SKUs, product photos, retail pricing, stock thresholds and category assignments.',
      primaryCtaLabel: 'Add product',
      primaryCtaTo: '/business/products/add',
      kpis: [
        { title: 'Total SKUs', value: s.products.length, subtitle: 'active catalog', icon: <Package className="h-4 w-4" />, tone: 'primary' },
        { title: 'Inventory Cost', value: fm(invVal), subtitle: 'stock valuation', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Low Stock', value: lowCount, subtitle: 'below reorder level', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        { title: 'Out of Stock', value: outCount, subtitle: 'needs immediate PO', icon: <Boxes className="h-4 w-4" />, tone: 'danger' },
      ],
      rows: s.products,
      rowKey: (r) => r.id,
      searchText: (r) =>
        `${r.name} ${r.sku} ${r.brand} ${r.barcode} ${r.wholesaleUnit || ''}`,
      onRowClick: (r) => navigate(`/business/products/detail/${r.id}`),
      onViewRow: (r) => navigate(`/business/products/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/products/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteProduct(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      filters: [
        {
          key: 'cat',
          label: 'All categories',
          options: s.categories.map((c) => ({ label: c.name, value: c.id })),
          predicate: (r, v) => r.categoryId === v,
        },
        {
          key: 'brand',
          label: 'All brands',
          options: productBrands.map((b) => ({ label: b, value: b })),
          predicate: (r, v) => r.brand === v,
        },
        {
          key: 'channel',
          label: 'All channels',
          options: [
            { label: 'Both Channels', value: 'both' },
            { label: 'Retail Only', value: 'retail' },
            { label: 'Wholesale Only', value: 'wholesale' },
          ],
          predicate: (r, v) => (r.sellingType || 'both') === v,
        },
        {
          key: 'stock',
          label: 'All stock states',
          options: [
            { label: 'In stock', value: 'in' },
            { label: 'Low stock', value: 'low' },
            { label: 'Out of stock', value: 'out' },
          ],
          predicate: (r, v) => getStockState(r) === v,
        },
      ],
      columns: [
        {
          key: 'image',
          label: 'Image',
          render: (r) => (
            <div className="h-10 w-10 rounded-lg border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
              {r.image ? (
                <img src={r.image} alt={r.name} className="h-full w-full object-cover" />
              ) : (
                <span className="text-lg">{r.emoji || '📦'}</span>
              )}
            </div>
          ),
        },
        {
          key: 'name',
          label: 'Product',
          sortValue: (r) => r.name,
          render: (r) => (
            <div>
              <div className="font-semibold text-foreground">{r.name}</div>
              <div className="text-[11px] text-muted-foreground">
                {s.categories.find((c) => c.id === r.categoryId)?.name || 'Uncategorized'}
                {r.barcode ? ` · ${r.barcode}` : ''}
              </div>
            </div>
          ),
        },
        { key: 'sku', label: 'SKU', sortValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs text-muted-foreground">{r.sku}</span> },
        { key: 'brand', label: 'Brand', sortValue: (r) => r.brand, render: (r) => r.brand || '—' },
        { key: 'wh', label: 'Warehouse', defaultHidden: true, render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main' },
        { key: 'channel', label: 'Channel', render: (r) => <StatusBadge status="info" label={(r.sellingType || 'both').toUpperCase()} /> },
        { key: 'cost', label: 'Cost', align: 'right', sortValue: (r) => r.purchasePrice, render: (r) => fm(r.purchasePrice) },
        { key: 'price', label: 'Retail', align: 'right', sortValue: (r) => r.price, render: (r) => <span className="font-semibold">{fm(r.price)}</span> },
        { key: 'wsPrice', label: 'Wholesale', align: 'right', sortValue: (r) => r.wholesalePrice, render: (r) => fm(r.wholesalePrice) },
        { key: 'margin', label: 'Margin', align: 'right', defaultHidden: true, sortValue: (r) => (r.price > 0 ? ((r.price - r.purchasePrice) / r.price) * 100 : 0), render: (r) => `${r.price > 0 ? Math.round(((r.price - r.purchasePrice) / r.price) * 100) : 0}%` },
        {
          key: 'stock',
          label: 'Stock',
          align: 'right',
          sortValue: (r) => r.stock,
          render: (r) => (
            <div className="text-right tabular">
              <div className="font-semibold">{r.stock} {r.unit}</div>
              {r.wholesaleUnit && (r.unitsPerPack || 0) > 1 && (
                <div className="text-[11px] text-muted-foreground">
                  {Math.floor(r.stock / (r.unitsPerPack || 1))} {r.wholesaleUnit}
                </div>
              )}
            </div>
          ),
        },
        { key: 'status', label: 'State', render: (r) => <StatusBadge status={getStockState(r)} /> },
      ],
    };
  }

  if (subpath === 'products/categories') {
    return {
      kicker: 'PRODUCTS',
      title: 'Categories',
      subtitle: 'Organize catalog products into store sections and tax groups.',
      primaryCtaLabel: 'New category',
      createModalTitle: 'Add Product Category',
      createFields: [
        { key: 'name', label: 'Category Name', placeholder: 'e.g. Frozen Foods', required: true },
        { key: 'image', label: 'Category Image', type: 'image' },
      ],
      onCreateSubmit: (v) => {
        app.upsertCategory({ name: v.name, emoji: '📦', image: v.image || undefined });
        toast.success('Category added');
      },
      onEditSubmit: (r, v) => {
        app.upsertCategory({ id: r.id, name: v.name, emoji: r.emoji || '📦', image: v.image || undefined });
        toast.success('Category updated');
      },
      onDeleteRow: (r) => { app.deleteCategory(r.id); toast.success(`${r.name} deleted`); },
      deleteConfirmLabel: (r) => r.name,
      viewFields: (r) => {
        const count = s.products.filter((p) => p.categoryId === r.id).length;
        const val = s.products.filter((p) => p.categoryId === r.id).reduce((a, p) => a + p.stock * p.price, 0);
        return [
          {
            label: 'Category Image',
            value: r.image ? (
              <img src={r.image} alt={r.name} className="h-16 w-16 rounded-xl object-cover border border-border" />
            ) : (
              <div className="h-14 w-14 rounded-xl bg-muted border border-border flex items-center justify-center text-lg font-bold text-muted-foreground">
                {r.name.charAt(0).toUpperCase()}
              </div>
            ),
          },
          { label: 'Category Name', value: r.name },
          { label: 'Linked Products', value: count },
          { label: 'Stock Value', value: fm(val) },
        ];
      },
      filters: [
        {
          key: 'usage',
          label: 'All categories',
          options: [
            { label: 'With products', value: 'used' },
            { label: 'Empty', value: 'empty' },
          ],
          predicate: (r, v) => {
            const count = s.products.filter((p) => p.categoryId === r.id).length;
            return v === 'used' ? count > 0 : count === 0;
          },
        },
      ],
      kpis: [
        { title: 'Categories', value: s.categories.length, subtitle: 'active groups', icon: <Tag className="h-4 w-4" />, tone: 'primary' },
        { title: 'Linked Products', value: s.products.length, subtitle: 'catalog items', icon: <Package className="h-4 w-4" />, tone: 'success' },
        { title: 'Largest Category', value: s.categories[0]?.name || '—', subtitle: 'by SKU count', icon: <Layers className="h-4 w-4" />, tone: 'info' },
        { title: 'Empty Categories', value: s.categories.filter((c) => !s.products.some((p) => p.categoryId === c.id)).length, subtitle: 'no items yet', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.categories,
      rowKey: (r) => r.id,
      columns: [
        {
          key: 'name',
          label: 'Category',
          sortValue: (r) => r.name,
          exportValue: (r) => r.name,
          render: (r) => (
            <div className="flex items-center gap-2.5">
              {r.image ? (
                <img src={r.image} alt={r.name} className="h-9 w-9 rounded-lg object-cover border border-border shrink-0" />
              ) : (
                <div className="h-9 w-9 rounded-lg bg-muted border border-border flex items-center justify-center text-xs font-bold text-muted-foreground shrink-0">
                  {r.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="font-semibold">{r.name}</span>
            </div>
          ),
        },
        { key: 'count', label: 'Products', align: 'right', render: (r) => s.products.filter((p) => p.categoryId === r.id).length },
        { key: 'value', label: 'Stock Value', align: 'right', render: (r) => fm(s.products.filter((p) => p.categoryId === r.id).reduce((a, p) => a + p.stock * p.price, 0)) },
        { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
      ],
    };
  }

  if (subpath === 'products/brands') {
    const countries = Array.from(new Set(brands.map((b) => b.country)));
    return {
      kicker: 'PRODUCTS',
      title: 'Brands',
      subtitle: 'Manufacturer and supplier brands linked to products.',
      primaryCtaLabel: 'New brand',
      createModalTitle: 'Add Brand',
      createFields: [
        { key: 'name', label: 'Brand Name', placeholder: 'e.g. Nestle', required: true },
        { key: 'country', label: 'Country', defaultValue: 'Somaliland', required: true },
        { key: 'products', label: 'Products Count', type: 'number', defaultValue: '1' },
        { key: 'status', label: 'Status', type: 'select', defaultValue: 'active', options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }] },
      ],
      onCreateSubmit: (v) => {
        biz.addBrand({ name: v.name, country: v.country, products: Number(v.products) || 1, status: (v.status as any) || 'active' });
        toast.success('Brand created');
      },
      onEditSubmit: (r, v) => {
        biz.updateBrand(r.id, { name: v.name, country: v.country, products: Number(v.products) || 0, status: v.status as any });
        toast.success(`${v.name} updated`);
      },
      onDeleteRow: (r) => {
        biz.deleteBrand(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      kpis: [
        { title: 'Brands', value: brands.length, subtitle: 'registered', icon: <Tag className="h-4 w-4" />, tone: 'primary' },
        { title: 'Active Brands', value: brands.filter((b) => b.status === 'active').length, subtitle: 'in catalog', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Countries', value: countries.length, subtitle: 'origin markets', icon: <Layers className="h-4 w-4" />, tone: 'info' },
        { title: 'Linked Products', value: brands.reduce((a, b) => a + b.products, 0), subtitle: 'total SKUs', icon: <Package className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: brands,
      rowKey: (r) => r.id,
      filters: [
        { key: 'status', label: 'All status', options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }], predicate: (r, v) => r.status === v },
        { key: 'country', label: 'All country', options: countries.map((c) => ({ label: c, value: c })), predicate: (r, v) => r.country === v },
      ],
      columns: [
        { key: 'name', label: 'Brand', sortValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
        { key: 'country', label: 'Country', sortValue: (r) => r.country, render: (r) => r.country },
        { key: 'products', label: 'Products', align: 'right', sortValue: (r) => r.products, render: (r) => r.products },
        { key: 'status', label: 'Status', sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  if (subpath === 'products/variants') {
    const variantRows = s.products.flatMap((p) =>
      (p.variants.length ? p.variants : [{ id: `${p.id}-std`, name: 'Standard Pack', price: p.price, sku: p.sku }]).map((v) => ({
        id: v.id,
        productId: p.id,
        product: p.name,
        variant: v.name,
        sku: v.sku || p.sku,
        price: v.price,
        stock: p.stock,
      }))
    );
    return {
      kicker: 'PRODUCTS',
      title: 'Variants',
      subtitle: 'Sizes, flavors, pack options and variant SKUs.',
      primaryCtaLabel: 'Add variant',
      createModalTitle: 'Add Product Variant',
      createFields: [
        { key: 'productId', label: 'Parent Product', type: 'select', options: s.products.map((p) => ({ label: p.name, value: p.id })) },
        { key: 'variant', label: 'Variant Name', placeholder: 'e.g. 1L Bottle / Pack of 6', required: true },
        { key: 'sku', label: 'Variant SKU', placeholder: 'e.g. SKU-VAR-01', required: true },
        { key: 'price', label: 'Price ($)', type: 'number', defaultValue: '10', required: true },
      ],
      onCreateSubmit: (v) => {
        const prod = s.products.find((p) => p.id === v.productId);
        if (!prod) return;
        app.upsertProduct({
          ...prod,
          variants: [...prod.variants, { id: `var-${Date.now()}`, name: v.variant, price: Number(v.price) || prod.price, sku: v.sku }],
        });
        toast.success('Variant added');
      },
      editFields: [
        { key: 'variant', label: 'Variant Name', required: true },
        { key: 'sku', label: 'SKU', required: true },
        { key: 'price', label: 'Price ($)', type: 'number', required: true },
      ],
      onEditSubmit: (r, v) => {
        const prod = s.products.find((p) => p.id === r.productId);
        if (!prod) return;
        const nextVars = prod.variants.length
          ? prod.variants.map((vr) => (vr.id === r.id ? { ...vr, name: v.variant, sku: v.sku, price: Number(v.price) || vr.price } : vr))
          : [{ id: r.id, name: v.variant, sku: v.sku, price: Number(v.price) || prod.price }];
        app.upsertProduct({ ...prod, variants: nextVars });
        toast.success('Variant updated');
      },
      onDeleteRow: (r) => {
        const prod = s.products.find((p) => p.id === r.productId);
        if (!prod) return;
        app.upsertProduct({ ...prod, variants: prod.variants.filter((vr) => vr.id !== r.id) });
        toast.success('Variant removed');
      },
      deleteConfirmLabel: (r) => `${r.product} (${r.variant})`,
      filters: [
        {
          key: 'product',
          label: 'All products',
          options: s.products.map((p) => ({ label: p.name, value: p.id })),
          predicate: (r, v) => r.productId === v,
        },
        {
          key: 'stock',
          label: 'Stock level',
          options: [{ label: 'Low (<= 5)', value: 'low' }, { label: 'Healthy (> 5)', value: 'ok' }],
          predicate: (r, v) => (v === 'low' ? r.stock <= 5 : r.stock > 5),
        },
      ],
      kpis: [
        { title: 'Total Variants', value: variantRows.length, subtitle: 'across catalog', icon: <Layers className="h-4 w-4" />, tone: 'primary' },
        { title: 'Parent Products', value: s.products.length, subtitle: 'unique items', icon: <Package className="h-4 w-4" />, tone: 'info' },
        { title: 'Avg Variant Price', value: fm(variantRows.reduce((a, b) => a + b.price, 0) / Math.max(1, variantRows.length)), subtitle: 'retail avg', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Low Stock Variants', value: variantRows.filter((v) => v.stock <= 5).length, subtitle: 'needs restock', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: variantRows,
      rowKey: (r) => r.id,
      columns: [
        { key: 'product', label: 'Product', sortValue: (r) => r.product, render: (r) => <span className="font-semibold">{r.product}</span> },
        { key: 'variant', label: 'Variant', sortValue: (r) => r.variant, render: (r) => r.variant },
        { key: 'sku', label: 'SKU', render: (r) => <span className="font-mono text-xs text-muted-foreground">{r.sku}</span> },
        { key: 'price', label: 'Price', align: 'right', sortValue: (r) => r.price, render: (r) => fm(r.price) },
        { key: 'stock', label: 'Stock', align: 'right', render: (r) => r.stock },
      ],
    };
  }

  if (subpath === 'products/units') {
    return {
      kicker: 'PRODUCTS',
      title: 'Units of Measure',
      subtitle: 'Base selling units and wholesale conversion factors.',
      primaryCtaLabel: 'New unit',
      createModalTitle: 'Add Unit',
      createFields: [
        { key: 'name', label: 'Unit Name', placeholder: 'e.g. Piece', required: true },
        { key: 'short', label: 'Abbreviation', placeholder: 'e.g. pc', required: true },
        { key: 'unitCategory', label: 'Category Unit', placeholder: 'e.g. Count', defaultValue: 'Count', required: true },
        { key: 'factor', label: 'Conversion Factor', type: 'number', defaultValue: '1', required: true },
      ],
      onCreateSubmit: (v) => { app.upsertUnit({ name: v.name, short: v.short, unitCategory: v.unitCategory || 'Count', factor: Number(v.factor) || 1 }); toast.success('Unit added'); },
      onEditSubmit: (r, v) => { app.upsertUnit({ id: r.id, name: v.name, short: v.short, unitCategory: v.unitCategory || r.unitCategory || 'Count', factor: Number(v.factor) || 1 }); toast.success('Unit updated'); },
      onDeleteRow: (r) => { app.deleteUnit(r.id); toast.success(`${r.name} deleted`); },
      deleteConfirmLabel: (r) => r.name,
      filters: [
        {
          key: 'type',
          label: 'All unit types',
          options: [{ label: 'Base units (factor = 1)', value: 'base' }, { label: 'Bulk packs (factor > 1)', value: 'bulk' }],
          predicate: (r, v) => (v === 'base' ? r.factor === 1 : r.factor > 1),
        },
      ],
      kpis: [
        { title: 'Units', value: s.units.length, subtitle: 'configured', icon: <Tag className="h-4 w-4" />, tone: 'primary' },
        { title: 'Bulk Units', value: s.units.filter((u) => u.factor > 1).length, subtitle: 'pack conversions', icon: <Boxes className="h-4 w-4" />, tone: 'info' },
        { title: 'Base Units', value: s.units.filter((u) => u.factor === 1).length, subtitle: 'single unit', icon: <Package className="h-4 w-4" />, tone: 'success' },
        { title: 'Products Using', value: s.products.length, subtitle: 'mapped SKUs', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: s.units,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Unit Name', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'short', label: 'Short', render: (r) => <span className="font-mono text-xs">{r.short}</span> },
        { key: 'factor', label: 'Base Factor', align: 'right', sortValue: (r) => r.factor, render: (r) => r.factor },
        { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
      ],
    };
  }

  if (subpath === 'products/price-lists') {
    return {
      kicker: 'PRODUCTS',
      title: 'Price Lists',
      subtitle: 'Tiered wholesale, VIP and retail pricing rules.',
      primaryCtaLabel: 'New price list',
      createModalTitle: 'Create Price List',
      createFields: [
        { key: 'name', label: 'List Name', placeholder: 'e.g. Ramadan Promo', required: true },
        { key: 'channel', label: 'Channel', defaultValue: 'Retail & POS', required: true },
        { key: 'discountPct', label: 'Discount %', type: 'number', defaultValue: '5', required: true },
        { key: 'status', label: 'Status', type: 'select', defaultValue: 'active', options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }] },
      ],
      onCreateSubmit: (v) => {
        biz.addPriceList({ name: v.name, channel: v.channel, discountPct: Number(v.discountPct) || 0, itemsCount: s.products.length, status: (v.status as any) || 'active' });
        toast.success('Price list added');
      },
      onEditSubmit: (r, v) => {
        biz.updatePriceList(r.id, { name: v.name, channel: v.channel, discountPct: Number(v.discountPct) || 0, status: v.status as any });
        toast.success('Price list updated');
      },
      onDeleteRow: (r) => {
        biz.deletePriceList(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      filters: [
        {
          key: 'status',
          label: 'All status',
          options: [{ label: 'Active', value: 'active' }, { label: 'Inactive', value: 'inactive' }],
          predicate: (r, v) => r.status === v,
        },
      ],
      kpis: [
        { title: 'Price Lists', value: priceLists.length, subtitle: 'active tiers', icon: <Tag className="h-4 w-4" />, tone: 'primary' },
        { title: 'Max Discount', value: `${Math.max(0, ...priceLists.map((p) => p.discountPct))}%`, subtitle: 'wholesale tier', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Covered SKUs', value: s.products.length, subtitle: 'catalog coverage', icon: <Package className="h-4 w-4" />, tone: 'info' },
        { title: 'Customer Groups', value: s.customerGroups.length, subtitle: 'linked tiers', icon: <Layers className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: priceLists,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Price List', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'channel', label: 'Channel', render: (r) => r.channel },
        { key: 'disc', label: 'Discount', align: 'right', render: (r) => `${r.discountPct}%` },
        { key: 'items', label: 'SKUs', align: 'right', render: (r) => r.itemsCount },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ],
    };
  }

  // Inventory Modules
  if (subpath.startsWith('inventory/')) {
    const totalUnits = s.products.reduce((a, p) => a + p.stock, 0);
    const totalCostVal = s.products.reduce((a, p) => a + p.stock * p.purchasePrice, 0);
    const totalRetailVal = s.products.reduce((a, p) => a + p.stock * p.price, 0);
    const lowItems = s.products.filter((p) => getStockState(p) === 'low');
    const outItems = s.products.filter((p) => getStockState(p) === 'out');

    if (subpath === 'inventory/overview' || subpath === 'inventory/stock' || subpath === 'inventory/low-stock' || subpath === 'inventory/out-of-stock' || subpath === 'inventory/valuation') {
      const subset = subpath === 'inventory/low-stock' ? lowItems : subpath === 'inventory/out-of-stock' ? outItems : s.products;
      const titles: Record<string, string> = {
        'inventory/overview': 'Inventory Overview',
        'inventory/stock': 'Stock Levels',
        'inventory/low-stock': 'Low Stock Alerts',
        'inventory/out-of-stock': 'Out of Stock',
        'inventory/valuation': 'Stock Valuation',
      };
      return {
        kicker: 'INVENTORY',
        title: titles[subpath],
        subtitle: 'Real-time warehouse quantities, reorder alerts and asset value.',
        primaryCtaLabel: 'Add product',
        primaryCtaTo: '/business/products/add',
        headerExtras: (
          <BizButton
            variant="outline"
            onClick={async () => {
              await exportInventoryReportPdf({
                businessName: biz.activeOrg.name,
                businessCity: biz.activeOrg.city,
                businessPhone: s.business.phone,
                generatedBy: biz.activeUser.name,
                products: subset,
                categories: s.categories,
                warehouses: s.warehouses,
                formatMoney: fm,
                filterSummary: `${titles[subpath]} (${subset.length} SKUs)`,
                filename: `${subpath.replace('/', '-')}-report.pdf`,
              });
              toast.success('Inventory PDF downloaded');
            }}
          >
            <FileText className="h-4 w-4" /> Export PDF
          </BizButton>
        ),
        onExportPdf: async (rows) => {
          await exportInventoryReportPdf({
            businessName: biz.activeOrg.name,
            businessCity: biz.activeOrg.city,
            businessPhone: s.business.phone,
            generatedBy: biz.activeUser.name,
            products: rows,
            categories: s.categories,
            warehouses: s.warehouses,
            formatMoney: fm,
            filterSummary: `${titles[subpath]} (${rows.length} SKUs)`,
            filename: `${subpath.replace('/', '-')}-report.pdf`,
          });
          toast.success('Inventory PDF downloaded');
        },
        onViewRow: (r) => navigate(`/business/products/detail/${r.id}`),
        onEditRow: (r) => navigate(`/business/products/edit/${r.id}`),
        onDeleteRow: (r) => { app.deleteProduct(r.id); toast.success(`${r.name} deleted`); },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.sku} ${r.brand} ${r.barcode} ${r.wholesaleUnit || ''}`,
        filters: [
          {
            key: 'cat',
            label: 'All categories',
            options: s.categories.map((c) => ({ label: c.name, value: c.id })),
            predicate: (r, v) => r.categoryId === v,
          },
          {
            key: 'brand',
            label: 'All brands',
            options: Array.from(new Set(s.products.map((p) => p.brand).filter(Boolean))).map((b) => ({ label: b, value: b })),
            predicate: (r, v) => r.brand === v,
          },
          {
            key: 'warehouse',
            label: 'All warehouses',
            options: s.warehouses.map((w) => ({ label: w.name, value: w.id })),
            predicate: (r, v) => r.warehouseId === v,
          },
          {
            key: 'state',
            label: 'All stock states',
            options: [{ label: 'In stock', value: 'in' }, { label: 'Low stock', value: 'low' }, { label: 'Out of stock', value: 'out' }],
            predicate: (r, v) => getStockState(r) === v,
          },
        ],
        kpis: [
          { title: 'Total Units', value: totalUnits.toLocaleString(), subtitle: `across ${s.products.length} SKUs`, icon: <Boxes className="h-4 w-4" />, tone: 'primary' },
          { title: 'Cost Valuation', value: fm(totalCostVal), subtitle: 'landed cost', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Retail Valuation', value: fm(totalRetailVal), subtitle: `margin ${fm(totalRetailVal - totalCostVal)}`, icon: <Tag className="h-4 w-4" />, tone: 'info' },
          { title: 'Reorder Needed', value: lowItems.length + outItems.length, subtitle: `${outItems.length} out of stock`, icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        charts: subpath === 'inventory/overview' || subpath === 'inventory/valuation' ? [
          {
            title: 'Inventory Valuation by Category',
            subtitle: 'Cost vs retail potential',
            render: () => {
              const catData = s.categories.slice(0, 6).map((c) => {
                const prods = s.products.filter((p) => p.categoryId === c.id);
                return {
                  name: c.name.split(' ')[0],
                  Cost: +prods.reduce((a, p) => a + p.stock * p.purchasePrice, 0).toFixed(0),
                  Retail: +prods.reduce((a, p) => a + p.stock * p.price, 0).toFixed(0),
                };
              });
              return (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={catData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                    <Bar dataKey="Cost" fill={brandTheme.primaryColor} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Retail" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              );
            },
          },
          {
            title: 'Stock Health Breakdown',
            subtitle: 'SKU availability trend',
            render: () => {
              const healthData = [
                { stage: 'Healthy', count: s.products.length - lowItems.length - outItems.length },
                { stage: 'Low Stock', count: lowItems.length },
                { stage: 'Out of Stock', count: outItems.length },
              ];
              return (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={healthData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" stroke={brandTheme.primaryColor} fill={brandTheme.primaryColor} fillOpacity={0.2} />
                  </AreaChart>
                </ResponsiveContainer>
              );
            },
          },
        ] : undefined,
        rows: subset,
        rowKey: (r) => r.id,
        onRowClick: (r) => navigate(`/business/products/detail/${r.id}`),
        columns: [
          {
            key: 'name',
            label: 'Product',
            sortValue: (r) => r.name,
            exportValue: (r) => r.name,
            render: (r) => (
              <div>
                <div className="font-semibold text-foreground">{r.name}</div>
                <div className="text-[11px] text-muted-foreground">{r.brand || 'Unbranded'}</div>
              </div>
            ),
          },
          { key: 'sku', label: 'SKU', sortValue: (r) => r.sku, render: (r) => <span className="font-mono text-xs text-muted-foreground">{r.sku}</span> },
          { key: 'cat', label: 'Category', render: (r) => s.categories.find((c) => c.id === r.categoryId)?.name || '—' },
          { key: 'wh', label: 'Warehouse', render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main' },
          {
            key: 'stock',
            label: 'On Hand',
            align: 'right',
            sortValue: (r) => r.stock,
            exportValue: (r) => `${r.stock} ${r.unit}`,
            render: (r) => (
              <div className="text-right tabular">
                <div className="font-semibold">{r.stock} {r.unit}</div>
                {r.wholesaleUnit && (r.unitsPerPack || 0) > 1 && (
                  <div className="text-[11px] text-muted-foreground">
                    {Math.floor(r.stock / (r.unitsPerPack || 1))} {r.wholesaleUnit}
                  </div>
                )}
              </div>
            ),
          },
          { key: 'reorder', label: 'Reorder Lvl', align: 'right', sortValue: (r) => r.reorderLevel, render: (r) => r.reorderLevel },
          { key: 'costPrice', label: 'Unit Cost', align: 'right', defaultHidden: true, sortValue: (r) => r.purchasePrice, render: (r) => fm(r.purchasePrice) },
          { key: 'retPrice', label: 'Retail Price', align: 'right', defaultHidden: true, sortValue: (r) => r.price, render: (r) => fm(r.price) },
          { key: 'val', label: 'Cost Value', align: 'right', sortValue: (r) => r.stock * r.purchasePrice, render: (r) => fm(r.stock * r.purchasePrice) },
          { key: 'retVal', label: 'Retail Value', align: 'right', sortValue: (r) => r.stock * r.price, render: (r) => <span className="font-semibold text-emerald-600">{fm(r.stock * r.price)}</span> },
          { key: 'state', label: 'Status', render: (r) => <StatusBadge status={getStockState(r)} /> },
        ],
      };
    }

    if (subpath === 'inventory/movements') {
      return {
        kicker: 'INVENTORY',
        title: 'Stock Movements',
        subtitle: 'Complete audit trail of stock inflows, sales and transfers.',
        primaryCtaLabel: 'Log movement',
        createModalTitle: 'Log Stock Movement',
        createFields: [
          { key: 'productId', label: 'Product', type: 'select', options: s.products.map((p) => ({ label: p.name, value: p.id })) },
          { key: 'type', label: 'Type', type: 'select', options: [{ label: 'Opening Stock', value: 'opening' }, { label: 'Purchase', value: 'purchase' }, { label: 'Sale', value: 'sale' }, { label: 'Adjustment', value: 'count' }, { label: 'Transfer', value: 'transfer' }] },
          { key: 'qty', label: 'Quantity Delta', type: 'number', defaultValue: '10', required: true },
          { key: 'warehouse', label: 'Warehouse', type: 'select', options: s.warehouses.map((w) => ({ label: w.name, value: w.name })) },
          { key: 'reference', label: 'Reference', defaultValue: 'MOV-MANUAL', required: true },
        ],
        onCreateSubmit: (v) => {
          const prod = s.products.find((p) => p.id === v.productId) || s.products[0];
          if (!prod) {
            toast.error('Add a product first before logging a movement');
            return;
          }
          app.addStockMovement({
            productId: prod.id,
            productName: prod.name,
            type: (v.type as any) || 'count',
            qty: Number(v.qty) || 0,
            warehouse: v.warehouse || targetWh?.name || 'Main Warehouse',
            date: todayIso,
            reference: v.reference,
            user: biz.activeUser.name,
          });
          toast.success('Movement logged');
        },
        editFields: [
          { key: 'reference', label: 'Reference', required: true },
          { key: 'warehouse', label: 'Warehouse', type: 'select', options: s.warehouses.map((w) => ({ label: w.name, value: w.name })) },
        ],
        onEditSubmit: (r, v) => {
          app.deleteStockMovement(r.id);
          app.addStockMovement({ productId: r.productId, productName: r.productName, type: r.type, qty: r.qty, warehouse: v.warehouse, date: r.date, reference: v.reference, user: r.user || biz.activeUser.name });
          toast.success('Movement updated');
        },
        onDeleteRow: (r) => { app.deleteStockMovement(r.id); toast.success('Movement removed'); },
        deleteConfirmLabel: (r) => r.reference,
        searchText: (r) => `${r.reference} ${r.productName} ${r.warehouse} ${r.type} ${r.user || ''}`,
        viewFields: (r) => [
          { label: 'Reference', value: r.reference },
          { label: 'Product', value: r.productName },
          { label: 'Movement Type', value: r.type.toUpperCase() },
          { label: 'Quantity Delta', value: r.qty > 0 ? `+${r.qty}` : r.qty },
          { label: 'Warehouse', value: r.warehouse },
          { label: 'Staff / Actor', value: r.user || 'System' },
          { label: 'Date', value: bizDate(r.date) },
        ],
        filters: [
          {
            key: 'type',
            label: 'All types',
            options: [{ label: 'Opening Stock', value: 'opening' }, { label: 'Sale', value: 'sale' }, { label: 'Purchase', value: 'purchase' }, { label: 'Adjustment', value: 'count' }, { label: 'Transfer', value: 'transfer' }],
            predicate: (r, v) => r.type === v,
          },
          {
            key: 'wh',
            label: 'All warehouses',
            options: Array.from(new Set(s.stockMovements.map((m) => m.warehouse))).map((w) => ({ label: w, value: w })),
            predicate: (r, v) => r.warehouse === v,
          },
        ],
        kpis: [
          { title: 'Movements', value: s.stockMovements.length, subtitle: 'logged events', icon: <ArrowLeftRight className="h-4 w-4" />, tone: 'primary' },
          { title: 'Inbound', value: s.stockMovements.filter((m) => m.qty > 0).length, subtitle: 'purchases & counts', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Outbound', value: s.stockMovements.filter((m) => m.qty < 0).length, subtitle: 'sales & shrinkage', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Warehouses', value: s.warehouses.length, subtitle: 'active locations', icon: <Warehouse className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.stockMovements,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Reference', sortValue: (r) => r.reference, render: (r) => <span className="font-semibold text-primary">{r.reference}</span> },
          { key: 'prod', label: 'Product', sortValue: (r) => r.productName, render: (r) => r.productName },
          { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.qty >= 0 ? 'received' : 'pending'} label={r.type.toUpperCase()} /> },
          { key: 'qty', label: 'Qty Delta', align: 'right', sortValue: (r) => r.qty, render: (r) => <span className={r.qty >= 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>{r.qty > 0 ? `+${r.qty}` : r.qty}</span> },
          { key: 'wh', label: 'Warehouse', render: (r) => r.warehouse },
          { key: 'user', label: 'Recorded By', render: (r) => r.user || 'System' },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        ],
      };
    }

    if (subpath === 'inventory/adjustments') {
      return {
        kicker: 'INVENTORY',
        title: 'Stock Adjustments',
        subtitle: 'Damage write-offs, count corrections and audit adjustments.',
        primaryCtaLabel: 'New adjustment',
        createModalTitle: 'Record Stock Adjustment',
        createFields: [
          { key: 'productId', label: 'Product', type: 'select', options: s.products.map((p) => ({ label: `${p.name} (${p.stock})`, value: p.id })) },
          { key: 'type', label: 'Adjustment Type', type: 'select', options: [{ label: 'Cycle Count', value: 'count' }, { label: 'Damage / Loss', value: 'damage' }, { label: 'Correction', value: 'correction' }] },
          { key: 'qty', label: 'Quantity Delta (use negative to deduct)', type: 'number', defaultValue: '-1', required: true },
          { key: 'reason', label: 'Reason', defaultValue: 'Physical shelf count adjustment', required: true },
        ],
        onCreateSubmit: (v) => {
          app.adjustStock({ productId: v.productId, type: (v.type as any) || 'count', qty: Number(v.qty) || 0, reason: v.reason });
          toast.success('Stock adjusted');
        },
        editFields: [
          { key: 'type', label: 'Adjustment Type', type: 'select', options: [{ label: 'Cycle Count', value: 'count' }, { label: 'Damage / Loss', value: 'damage' }, { label: 'Correction', value: 'correction' }] },
          { key: 'qty', label: 'Quantity Delta', type: 'number', required: true },
          { key: 'reason', label: 'Reason', required: true },
        ],
        onEditSubmit: (r, v) => {
          app.updateStockAdjustment(r.id, { type: v.type as any, qty: Number(v.qty) || r.qty, reason: v.reason });
          toast.success('Adjustment updated');
        },
        onDeleteRow: (r) => { app.deleteStockAdjustment(r.id); toast.success(`${r.reference} deleted`); },
        deleteConfirmLabel: (r) => r.reference,
        filters: [
          {
            key: 'type',
            label: 'All types',
            options: [{ label: 'Cycle Count', value: 'count' }, { label: 'Damage', value: 'damage' }, { label: 'Correction', value: 'correction' }],
            predicate: (r, v) => r.type === v,
          },
        ],
        kpis: [
          { title: 'Adjustments', value: s.stockAdjustments.length, subtitle: 'recorded', icon: <ClipboardCheck className="h-4 w-4" />, tone: 'primary' },
          { title: 'Damage Write-offs', value: s.stockAdjustments.filter((a) => a.type === 'damage').length, subtitle: 'breakage/spoilage', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' },
          { title: 'Count Corrections', value: s.stockAdjustments.filter((a) => a.type !== 'damage').length, subtitle: 'reconciled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Net Unit Impact', value: s.stockAdjustments.reduce((a, b) => a + b.qty, 0), subtitle: 'units', icon: <Boxes className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.stockAdjustments,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Reference', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type === 'damage' ? 'overdue' : 'approved'} label={r.type.toUpperCase()} /> },
          { key: 'qty', label: 'Delta', align: 'right', render: (r) => r.qty },
          { key: 'reason', label: 'Reason', render: (r) => r.reason },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
        ],
      };
    }

    if (subpath === 'inventory/transfers') {
      return {
        kicker: 'INVENTORY',
        title: 'Stock Transfers',
        subtitle: 'Inter-warehouse and branch inventory dispatches.',
        primaryCtaLabel: 'New transfer',
        createModalTitle: 'Transfer Stock Between Warehouses',
        createFields: [
          { key: 'fromWarehouseId', label: 'From Warehouse', type: 'select', options: allWarehouses.map((w) => ({ label: w.name, value: w.id })), defaultValue: targetWh?.id || allWarehouses[0]?.id },
          { key: 'toWarehouseId', label: 'To Warehouse', type: 'select', options: allWarehouses.map((w) => ({ label: w.name, value: w.id })), defaultValue: allWarehouses.find((w) => w.id !== targetWh?.id)?.id || allWarehouses[0]?.id },
          { key: 'productId', label: 'Product', type: 'select', options: s.products.map((p) => ({ label: p.name, value: p.id })) },
          { key: 'qty', label: 'Quantity', type: 'number', defaultValue: '10', required: true },
        ],
        onCreateSubmit: (v) => {
          app.transferStock({ fromWarehouseId: v.fromWarehouseId, toWarehouseId: v.toWarehouseId, productId: v.productId, qty: Number(v.qty) || 1 });
          toast.success('Transfer logged');
        },
        editFields: [
          { key: 'qty', label: 'Quantity', type: 'number', required: true },
          { key: 'status', label: 'Status', type: 'select', options: [{ label: 'Completed', value: 'completed' }, { label: 'In Transit', value: 'in_transit' }, { label: 'Pending', value: 'pending' }] },
        ],
        onEditSubmit: (r, v) => {
          app.updateStockTransfer(r.id, { qty: Number(v.qty) || r.qty, status: v.status as any });
          toast.success('Transfer updated');
        },
        onDeleteRow: (r) => { app.deleteStockTransfer(r.id); toast.success(`${r.reference} deleted`); },
        deleteConfirmLabel: (r) => r.reference,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [{ label: 'Completed', value: 'completed' }, { label: 'In Transit', value: 'in_transit' }, { label: 'Pending', value: 'pending' }],
            predicate: (r, v) => r.status === v,
          },
        ],
        kpis: [
          { title: 'Transfers', value: s.stockTransfers.length, subtitle: 'all dispatches', icon: <ArrowLeftRight className="h-4 w-4" />, tone: 'primary' },
          { title: 'Completed', value: s.stockTransfers.filter((t) => t.status === 'completed').length, subtitle: 'received', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'In Transit', value: s.stockTransfers.filter((t) => t.status === 'in_transit').length, subtitle: 'pending arrival', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Units Moved', value: s.stockTransfers.reduce((a, b) => a + b.qty, 0), subtitle: 'total units', icon: <Boxes className="h-4 w-4" />, tone: 'info' },
        ],
        rows: s.stockTransfers,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'from', label: 'From', render: (r) => allWarehouses.find((w) => w.id === r.fromWarehouseId)?.name || r.fromWarehouseId },
          { key: 'to', label: 'To', render: (r) => allWarehouses.find((w) => w.id === r.toWarehouseId)?.name || r.toWarehouseId },
          { key: 'qty', label: 'Qty', align: 'right', render: (r) => r.qty },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'inventory/warehouses') {
      return {
        kicker: 'INVENTORY',
        title: 'Warehouses',
        subtitle: 'Storage depots, cold rooms and branch storerooms.',
        primaryCtaLabel: 'Add warehouse',
        createModalTitle: 'Add Warehouse',
        createFields: [
          { key: 'name', label: 'Warehouse Name', placeholder: 'e.g. Berbera Port Depot', required: true },
          { key: 'location', label: 'Location', required: true },
          { key: 'manager', label: 'Manager', required: true },
          { key: 'phone', label: 'Phone', placeholder: '+252...' },
        ],
        onCreateSubmit: (v) => { app.upsertWarehouse({ name: v.name, location: v.location, manager: v.manager, phone: v.phone, branchId: targetBranchId }); toast.success('Warehouse added'); },
        onEditSubmit: (r, v) => { app.upsertWarehouse({ id: r.id, name: v.name, location: v.location, manager: v.manager, phone: v.phone, branchId: r.branchId }); toast.success('Warehouse updated'); },
        onDeleteRow: (r) => { app.deleteWarehouse(r.id); toast.success(`${r.name} deleted`); },
        deleteConfirmLabel: (r) => r.name,
        filters: [
          {
            key: 'loc',
            label: 'All locations',
            options: Array.from(new Set(s.warehouses.map((w) => w.location))).map((l) => ({ label: l, value: l })),
            predicate: (r, v) => r.location === v,
          },
        ],
        kpis: [
          { title: 'Warehouses', value: s.warehouses.length, subtitle: 'storage locations', icon: <Warehouse className="h-4 w-4" />, tone: 'primary' },
          { title: 'Branches Covered', value: s.branches.length, subtitle: 'active network', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Stored SKUs', value: s.products.length, subtitle: 'tracked items', icon: <Package className="h-4 w-4" />, tone: 'info' },
          { title: 'Total Cost Value', value: fm(totalCostVal), subtitle: 'stored stock', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.warehouses,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Warehouse', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'loc', label: 'Location', render: (r) => r.location },
          { key: 'mgr', label: 'Manager', render: (r) => r.manager },
          { key: 'phone', label: 'Phone', render: (r) => r.phone },
          { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
        ],
      };
    }

    if (subpath === 'inventory/stock-counts') {
      return {
        kicker: 'INVENTORY',
        title: 'Stock Counts',
        subtitle: 'Scheduled physical inventory counts and discrepancy reconciliations.',
        primaryCtaLabel: 'Start stock count',
        createModalTitle: 'Start Stock Count',
        createFields: [
          { key: 'warehouse', label: 'Warehouse', type: 'select', options: s.warehouses.map((w) => ({ label: w.name, value: w.name })) },
          { key: 'countedItems', label: 'Items Counted', type: 'number', defaultValue: String(s.products.length) },
          { key: 'variance', label: 'Variance Units', type: 'number', defaultValue: '0' },
          { key: 'status', label: 'Status', type: 'select', defaultValue: 'completed', options: [{ label: 'Completed', value: 'completed' }, { label: 'In Progress', value: 'in_progress' }, { label: 'Draft', value: 'draft' }] },
        ],
        onCreateSubmit: (v) => {
          biz.addStockCount({ reference: `CNT-${todayIso}`, warehouse: v.warehouse, date: todayIso, countedItems: Number(v.countedItems) || 10, variance: Number(v.variance) || 0, status: (v.status as any) || 'completed' });
          toast.success('Stock count saved');
        },
        onEditSubmit: (r, v) => {
          biz.updateStockCount(r.id, { warehouse: v.warehouse, countedItems: Number(v.countedItems) || 0, variance: Number(v.variance) || 0, status: v.status as any });
          toast.success('Stock count updated');
        },
        onDeleteRow: (r) => { biz.deleteStockCount(r.id); toast.success(`${r.reference} deleted`); },
        deleteConfirmLabel: (r) => r.reference,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [{ label: 'Completed', value: 'completed' }, { label: 'In Progress', value: 'in_progress' }, { label: 'Draft', value: 'draft' }],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'wh',
            label: 'All warehouses',
            options: Array.from(new Set(stockCounts.map((c) => c.warehouse))).map((w) => ({ label: w, value: w })),
            predicate: (r, v) => r.warehouse === v,
          },
        ],
        kpis: [
          { title: 'Count Sessions', value: stockCounts.length, subtitle: 'completed & active', icon: <ClipboardCheck className="h-4 w-4" />, tone: 'primary' },
          { title: 'Completed', value: stockCounts.filter((c) => c.status === 'completed').length, subtitle: 'signed off', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Net Variance', value: stockCounts.reduce((a, b) => a + b.variance, 0), subtitle: 'units difference', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Items Audited', value: stockCounts.reduce((a, b) => a + b.countedItems, 0), subtitle: 'total lines', icon: <Boxes className="h-4 w-4" />, tone: 'info' },
        ],
        rows: stockCounts,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Reference', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'wh', label: 'Warehouse', render: (r) => r.warehouse },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'items', label: 'Counted', align: 'right', render: (r) => r.countedItems },
          { key: 'var', label: 'Variance', align: 'right', render: (r) => r.variance },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'inventory/batches' || subpath === 'inventory/expiry') {
      const isExpiry = subpath === 'inventory/expiry';
      return {
        kicker: 'INVENTORY',
        title: isExpiry ? 'Expiry Tracking' : 'Lot & Batch Tracking',
        subtitle: isExpiry ? 'Monitor perishable items nearing expiration dates.' : 'Supplier lot numbers, shelf-life dates and batch quantities.',
        primaryCtaLabel: 'Add batch',
        createModalTitle: 'Add Lot / Batch',
        createFields: [
          { key: 'productId', label: 'Product', type: 'select', options: s.products.map((p) => ({ label: p.name, value: p.id })) },
          { key: 'batchNo', label: 'Batch #', defaultValue: `LOT-${Math.floor(1000 + Math.random() * 8999)}`, required: true },
          { key: 'supplier', label: 'Supplier', defaultValue: s.suppliers[0]?.company || 'Supplier', required: true },
          { key: 'qty', label: 'Qty', type: 'number', defaultValue: '50', required: true },
          { key: 'expiry', label: 'Expiry Date', type: 'date', defaultValue: addDaysIso(180), required: true },
        ],
        onCreateSubmit: (v) => {
          const prod = s.products.find((p) => p.id === v.productId) || s.products[0];
          if (!prod) {
            toast.error('Add a product first before registering a batch');
            return;
          }
          app.upsertBatch({ productId: prod.id, productName: prod.name, batchNo: v.batchNo, supplier: v.supplier, qty: Number(v.qty) || 0, expiry: v.expiry });
          toast.success('Batch added');
        },
        onEditSubmit: (r, v) => {
          const prod = s.products.find((p) => p.id === v.productId) || s.products[0];
          app.upsertBatch({ id: r.id, productId: prod?.id || r.productId, productName: prod?.name || r.productName, batchNo: v.batchNo, supplier: v.supplier, qty: Number(v.qty) || 0, expiry: v.expiry });
          toast.success('Batch updated');
        },
        onDeleteRow: (r) => { app.deleteBatch(r.id); toast.success(`${r.batchNo} deleted`); },
        deleteConfirmLabel: (r) => r.batchNo,
        filters: [
          {
            key: 'health',
            label: 'All expiry states',
            options: [{ label: 'Expiring Soon', value: 'expiring' }, { label: 'Healthy Lots', value: 'healthy' }],
            predicate: (r, v) => (v === 'expiring' ? r.expiry <= addDaysIso(45) : r.expiry > addDaysIso(45)),
          },
        ],
        kpis: [
          { title: 'Tracked Batches', value: s.batches.length, subtitle: 'active lots', icon: <Layers className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Units', value: s.batches.reduce((a, b) => a + b.qty, 0), subtitle: 'across batches', icon: <Boxes className="h-4 w-4" />, tone: 'info' },
          { title: 'Expiring Soon', value: s.batches.filter((b) => b.expiry <= addDaysIso(45)).length, subtitle: 'next 45 days', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Healthy Lots', value: s.batches.filter((b) => b.expiry > addDaysIso(45)).length, subtitle: 'long shelf-life', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        ],
        rows: s.batches,
        rowKey: (r) => r.id,
        columns: [
          { key: 'batch', label: 'Batch #', render: (r) => <span className="font-mono text-xs font-semibold">{r.batchNo}</span> },
          { key: 'prod', label: 'Product', render: (r) => r.productName },
          { key: 'sup', label: 'Supplier', render: (r) => r.supplier },
          { key: 'qty', label: 'Qty', align: 'right', render: (r) => r.qty },
          { key: 'exp', label: 'Expiry Date', sortValue: (r) => r.expiry, render: (r) => bizDate(r.expiry) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.expiry <= addDaysIso(30) ? 'expiring' : 'active'} /> },
        ],
      };
    }
  }

  return null;
}
