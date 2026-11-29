import React from 'react';
import { NavigateFunction } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeftRight, Award, CheckCircle2, CreditCard, DollarSign,
  Landmark, Receipt, ShoppingBag, Truck, Users, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { resolveTargetBranchId, scopeStateToBranch } from '@/src/lib/branchFilter';
import { bizDate, getAgeingBucket, inDateRange } from '@/src/Business/lib/format';
import { resolveBrandTheme } from '@/src/lib/brandTheme';
import { ModuleConfig } from '@/src/Business/components/portal/ModulePage';
import { StatusBadge } from '@/src/Business/components/ui/Primitives';
import { ExcelImportButton } from '@/src/Business/components/ui/ExcelImportButton';
import { importPurchasesFromExcel } from '@/src/Business/lib/excelImport';
import { Purchase, PurchaseLineItem } from '@/src/types/store';

export function buildTradeFinanceModule(
  subpath: string,
  biz: ReturnType<typeof useBusiness>,
  navigate: NavigateFunction
): ModuleConfig | null {
  const {
    app, fm, dateRange, financialPeriods, expenseApprovals,
    purchaseReturns, supplierGroups,
  } = biz;
  const { scopedState: s } = scopeStateToBranch(app.state);
  const targetBranchId = resolveTargetBranchId(app.state);
  const accountOptions = s.accounts.length > 0 ? s.accounts : app.state.accounts;
  const allAccounts = app.state.accounts;
  const brandTheme = resolveBrandTheme(s.business.brandTheme);
  const filteredPurchases = s.purchases.filter((p) => inDateRange(p.date, dateRange));
  const filteredExpenses = s.expenses.filter((e) => inDateRange(e.date, dateRange));
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const currentYear = now.getFullYear();
  const quarterStartIso = `${currentYear}-${String(Math.floor(now.getMonth() / 3) * 3 + 1).padStart(2, '0')}-01`;
  const quarterEndDate = new Date(currentYear, Math.floor(now.getMonth() / 3) * 3 + 3, 0);
  const quarterEndIso = quarterEndDate.toISOString().slice(0, 10);

  // Purchases
  if (subpath.startsWith('purchases/')) {
    const getPoStatus = (p: typeof filteredPurchases[number]) =>
      p.poStatus ||
      (p.status === 'received' ? 'fully_received' : p.status === 'partial' ? 'partially_received' : p.status === 'draft' ? 'draft' : 'ordered');
    const getRecStatus = (p: typeof filteredPurchases[number]) =>
      p.receivingStatus ||
      (p.stockPosted || p.status === 'received' ? 'stock_posted' : p.status === 'partial' ? 'partially_received' : 'pending_delivery');
    const getPayStatus = (p: typeof filteredPurchases[number]) =>
      p.paymentStatus || (p.paid >= p.total - 0.01 && p.total > 0 ? 'paid' : p.paid > 0.01 ? 'partial' : 'unpaid');

    const subset =
      subpath === 'purchases/orders'
        ? filteredPurchases.filter((p) =>
            ['draft', 'pending_approval', 'approved', 'ordered', 'partially_received'].includes(getPoStatus(p))
          )
        : subpath === 'purchases/receiving'
        ? filteredPurchases.filter((p) => getRecStatus(p) !== 'stock_posted' && getPoStatus(p) !== 'cancelled')
        : filteredPurchases;

    const totalSpend = subset.reduce((a, b) => a + b.total, 0);
    const totalPaid = subset.reduce((a, b) => a + b.paid, 0);
    const owed = Math.max(0, totalSpend - totalPaid);

    if (subpath === 'purchases/returns') {
      return {
        kicker: 'PURCHASES',
        title: 'Purchase Returns',
        subtitle: 'Damaged or short-shipped supplier stock returns with automatic warehouse & AP adjustments.',
        primaryCtaLabel: 'New return',
        createModalTitle: 'Log Purchase Return',
        createFields: [
          {
            key: 'purchaseId',
            label: 'Linked Purchase Order (Optional)',
            type: 'select',
            options: [
              { label: 'No linked PO', value: '' },
              ...s.purchases.map((p) => ({ label: `${p.number} · ${p.supplierName}`, value: p.id })),
            ],
          },
          {
            key: 'supplier',
            label: 'Supplier',
            type: 'select',
            options: s.suppliers.map((sup) => ({ label: sup.company || sup.name, value: sup.company || sup.name })),
          },
          {
            key: 'product',
            label: 'Product',
            type: 'select',
            options: s.products.map((p) => ({ label: `${p.name} (${p.sku})`, value: p.name })),
          },
          {
            key: 'warehouseId',
            label: 'Return Warehouse',
            type: 'select',
            defaultValue: s.warehouses[0]?.id || '',
            options: s.warehouses.map((w) => ({ label: w.name, value: w.id })),
          },
          { key: 'qty', label: 'Quantity (Purchase/Base Unit)', type: 'number', defaultValue: '1', required: true },
          { key: 'amount', label: 'Credit / Refund Amount ($)', type: 'number', defaultValue: '25', required: true },
          {
            key: 'refundMethod',
            label: 'Settlement Method',
            type: 'select',
            defaultValue: 'credit',
            options: [
              { label: 'Supplier Payable Credit', value: 'credit' },
              { label: 'Cash Refund', value: 'cash' },
              { label: 'Bank Refund', value: 'bank' },
              { label: 'Zaad Refund', value: 'zaad' },
              { label: 'eDahab Refund', value: 'edahab' },
            ],
          },
          {
            key: 'accountId',
            label: 'Refund Account (if Cash/Bank)',
            type: 'select',
            defaultValue: accountOptions[0]?.id || 'acc-cash',
            options: accountOptions.map((a) => ({ label: a.name, value: a.id })),
          },
          { key: 'date', label: 'Return Date', type: 'date', defaultValue: todayIso, required: true },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            defaultValue: 'completed',
            options: [
              { label: 'Completed (Post Stock & AP)', value: 'completed' },
              { label: 'Pending', value: 'pending' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
          },
          { key: 'notes', label: 'Return Reason / Notes', type: 'textarea' },
        ],
        onCreateSubmit: (v) => {
          const linkedPo = v.purchaseId ? s.purchases.find((p) => p.id === v.purchaseId) : undefined;
          const sup =
            (linkedPo ? s.suppliers.find((x) => x.id === linkedPo.supplierId) : undefined) ||
            s.suppliers.find((x) => (x.company || x.name) === v.supplier);
          const prod = s.products.find((p) => p.name === v.product);
          const linkedItem = linkedPo?.items.find((it) => it.productId === prod?.id);
          const factor = linkedItem?.conversionFactor || linkedItem?.unitFactor || prod?.purchaseConversionRate || 1;
          const unitShort = linkedItem?.purchaseUnit || linkedItem?.unitShort || prod?.purchaseUnit || prod?.unit || 'pc';
          const qty = Math.max(1, Number(v.qty) || 1);
          biz.addPurchaseReturn({
            number: `PR-${105 + purchaseReturns.length}`,
            purchaseId: linkedPo?.id,
            supplierId: sup?.id || linkedPo?.supplierId,
            supplier: sup?.company || sup?.name || v.supplier || linkedPo?.supplierName || 'Supplier',
            productId: prod?.id,
            product: prod?.name || v.product || 'Item',
            warehouseId: v.warehouseId || linkedPo?.warehouseId || s.warehouses[0]?.id,
            qty,
            unitShort,
            unitFactor: factor,
            baseQty: qty * factor,
            amount: Math.max(0, Number(v.amount) || 0),
            date: v.date || todayIso,
            refundMethod: (v.refundMethod as any) || 'credit',
            accountId: v.refundMethod && v.refundMethod !== 'credit' ? v.accountId : undefined,
            notes: v.notes,
            status: (v.status as 'completed' | 'pending' | 'cancelled') || 'completed',
          });
          toast.success('Purchase return recorded');
        },
        editModalTitle: 'Edit Purchase Return',
        onEditSubmit: (r, v) => {
          biz.updatePurchaseReturn(r.id, {
            supplier: v.supplier,
            product: v.product,
            qty: Number(v.qty) || 1,
            amount: Number(v.amount) || 0,
            date: v.date,
            status: v.status as 'completed' | 'pending' | 'cancelled',
          });
          toast.success(`${r.number} updated`);
        },
        onDeleteRow: (r) => {
          biz.deletePurchaseReturn(r.id);
          toast.success(`${r.number} deleted`);
        },
        deleteConfirmLabel: (r) => r.number,
        searchText: (r) => `${r.number} ${r.supplier} ${r.product} ${r.notes || ''}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Completed', value: 'completed' },
              { label: 'Pending', value: 'pending' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
            predicate: (r, v) => r.status === v,
          },
          {
            key: 'supplier',
            label: 'All suppliers',
            options: Array.from(new Set(purchaseReturns.map((x) => x.supplier))).map((sup) => ({ label: sup, value: sup })),
            predicate: (r, v) => r.supplier === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Return #', value: r.number },
          { label: 'Supplier', value: r.supplier },
          { label: 'Product', value: r.product },
          { label: 'Qty Returned', value: `${r.qty} ${r.unitShort || 'pc'}${r.baseQty && r.baseQty !== r.qty ? ` (${r.baseQty} base)` : ''}` },
          { label: 'Settlement', value: (r.refundMethod || 'credit').toUpperCase() },
          { label: 'Credit Amount', value: fm(r.amount) },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Returns', value: purchaseReturns.length, subtitle: 'logged notes', icon: <ShoppingBag className="h-4 w-4" />, tone: 'warning' },
          { title: 'Credit Amount', value: fm(purchaseReturns.reduce((a, b) => a + b.amount, 0)), subtitle: 'recoverable', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
          { title: 'Units Returned', value: purchaseReturns.reduce((a, b) => a + (b.baseQty || b.qty), 0), subtitle: 'base units sent back', icon: <Truck className="h-4 w-4" />, tone: 'info' },
          {
            title: 'Pending Credit',
            value: fm(purchaseReturns.filter((r) => r.status === 'pending').reduce((a, b) => a + b.amount, 0)),
            subtitle: 'awaiting supplier',
            icon: <AlertTriangle className="h-4 w-4" />,
            tone: 'danger',
          },
        ],
        rows: purchaseReturns,
        rowKey: (r) => r.id,
        columns: [
          { key: 'num', label: 'Return #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold">{r.number}</span> },
          { key: 'sup', label: 'Supplier', sortValue: (r) => r.supplier, render: (r) => r.supplier },
          { key: 'prod', label: 'Product', render: (r) => r.product },
          { key: 'qty', label: 'Qty', align: 'right', render: (r) => `${r.qty} ${r.unitShort || 'pc'}` },
          { key: 'amt', label: 'Amount', align: 'right', sortValue: (r) => r.amount, render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
      };
    }

    if (subpath === 'purchases/payments') {
      const paidPOs = filteredPurchases.filter((p) => p.paid > 0);
      const unpaidPOs = s.purchases.filter((p) => p.total - p.paid > 0.01 && getPoStatus(p) !== 'cancelled');
      return {
        kicker: 'PURCHASES',
        title: 'Supplier Payments',
        subtitle: 'Multi-payment disbursements applied to supplier bills with automatic payment status & ledger sync.',
        primaryCtaLabel: 'Record payment',
        createModalTitle: 'Record Supplier Payment',
        createFields: [
          {
            key: 'purchaseId',
            label: 'Purchase Bill / PO',
            type: 'select',
            options: (unpaidPOs.length ? unpaidPOs : s.purchases).map((p) => ({
              label: `${p.number} · ${p.supplierName} (Due: ${fm(Math.max(0, p.total - p.paid))})`,
              value: p.id,
            })),
          },
          { key: 'amount', label: 'Payment Amount ($)', type: 'number', defaultValue: '100', required: true },
          {
            key: 'method',
            label: 'Payment Method',
            type: 'select',
            defaultValue: 'bank',
            options: [
              { label: 'Bank Transfer', value: 'bank' },
              { label: 'Cash', value: 'cash' },
              { label: 'Mobile Money — Zaad', value: 'zaad' },
              { label: 'Mobile Money — eDahab', value: 'edahab' },
              { label: 'Card', value: 'card' },
            ],
          },
          {
            key: 'accountId',
            label: 'Payment Account',
            type: 'select',
            defaultValue: accountOptions[0]?.id || 'acc-bank',
            options: accountOptions.map((a) => ({ label: `${a.name} (${a.type.toUpperCase()})`, value: a.id })),
          },
          { key: 'date', label: 'Payment Date', type: 'date', defaultValue: todayIso, required: true },
          { key: 'reference', label: 'Transaction Reference', type: 'text', placeholder: 'TXN / Receipt #' },
        ],
        onCreateSubmit: (v) => {
          const po = s.purchases.find((p) => p.id === v.purchaseId);
          if (!po) {
            toast.error('Select a purchase order');
            return;
          }
          const amt = Math.min(Math.max(0, po.total - po.paid), Math.max(0.01, Number(v.amount) || 0));
          if (amt <= 0) {
            toast.error('This purchase order is already paid in full');
            return;
          }
          const method = (v.method as any) || 'bank';
          const fallbackAcc = method === 'zaad' ? 'acc-zaad' : method === 'edahab' ? 'acc-edahab' : method === 'bank' ? 'acc-bank' : 'acc-cash';
          app.recordPurchasePayment(po.id, {
            amount: amt,
            method,
            accountId: v.accountId || fallbackAcc,
            date: v.date || todayIso,
            reference: v.reference || undefined,
            recordedBy: biz.activeUser?.name,
          });
          toast.success(`Payment of ${fm(amt)} applied to ${po.number}`);
        },
        editModalTitle: 'Update Payment Notes',
        editFields: [
          { key: 'notes', label: 'Notes', type: 'textarea' },
        ],
        onEditSubmit: (r, v) => {
          app.updatePurchase(r.id, { notes: v.notes });
          toast.success(`${r.number} notes updated`);
        },
        searchText: (r) => `${r.number} ${r.supplierName} ${r.paymentReference || ''}`,
        filters: [
          {
            key: 'paymentStatus',
            label: 'All payment status',
            options: [
              { label: 'Paid in Full', value: 'paid' },
              { label: 'Partially Paid', value: 'partial' },
              { label: 'Unpaid', value: 'unpaid' },
            ],
            predicate: (r, v) => getPayStatus(r) === v,
          },
          {
            key: 'supplier',
            label: 'All suppliers',
            options: s.suppliers.map((sup) => ({ label: sup.company || sup.name, value: sup.id })),
            predicate: (r, v) => r.supplierId === v,
          },
        ],
        onRowClick: (r) => navigate(`/business/purchases/detail/${r.id}`),
        onViewRow: (r) => navigate(`/business/purchases/detail/${r.id}`),
        viewFields: (r) => [
          { label: 'PO #', value: r.number },
          { label: 'Supplier', value: r.supplierName },
          { label: 'Warehouse', value: s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main Warehouse' },
          { label: 'Method', value: (r.paymentMethod || 'cash').toUpperCase() },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Bill Total', value: fm(r.total) },
          { label: 'Paid', value: fm(r.paid) },
          { label: 'Balance Due', value: fm(Math.max(0, r.total - r.paid)) },
          { label: 'Payment Status', value: <StatusBadge status={getPayStatus(r)} /> },
        ],
        kpis: [
          { title: 'Payments', value: paidPOs.length, subtitle: 'settled or partial bills', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Paid', value: fm(paidPOs.reduce((a, b) => a + b.paid, 0)), subtitle: 'outgoing cash', icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
          { title: 'Remaining Due', value: fm(owed), subtitle: 'open payables', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Suppliers Paid', value: new Set(paidPOs.map((p) => p.supplierId)).size, subtitle: 'active vendors', icon: <Truck className="h-4 w-4" />, tone: 'info' },
        ],
        rows: paidPOs,
        rowKey: (r) => r.id,
        columns: [
          { key: 'num', label: 'PO #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
          { key: 'sup', label: 'Supplier', sortValue: (r) => r.supplierName, render: (r) => r.supplierName },
          { key: 'wh', label: 'Warehouse', render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main' },
          { key: 'method', label: 'Method', render: (r) => (r.paymentMethod || 'cash').toUpperCase() },
          { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
          { key: 'total', label: 'Bill Total', align: 'right', sortValue: (r) => r.total, render: (r) => fm(r.total) },
          { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => <span className="font-semibold text-emerald-600">{fm(r.paid)}</span> },
          { key: 'due', label: 'Balance Due', align: 'right', sortValue: (r) => Math.max(0, r.total - r.paid), render: (r) => fm(Math.max(0, r.total - r.paid)) },
          { key: 'status', label: 'Payment Status', render: (r) => <StatusBadge status={getPayStatus(r)} /> },
        ],
      };
    }

    const titles: Record<string, string> = {
      'purchases/all': 'All Purchases',
      'purchases/orders': 'Purchase Orders',
      'purchases/receiving': 'Goods Receiving',
    };

    return {
      kicker: 'PURCHASES',
      title: titles[subpath] || 'Purchases',
      subtitle: 'Supplier bills, open purchase orders, and inspected warehouse receiving.',
      showDateRange: true,
      primaryCtaLabel: 'New purchase',
      primaryCtaTo: '/business/purchases/new',
      headerExtras: (
        <ExcelImportButton
          label="Import Excel"
          onImport={async (file) => {
            const res = await importPurchasesFromExcel(file, app);
            if (res.imported > 0) {
              biz.logAudit('Purchases Imported', 'Purchases', `Imported ${res.imported} purchases from ${file.name}`);
            }
            return res;
          }}
        />
      ),
      onRowClick: (r) => navigate(`/business/purchases/detail/${r.id}`),
      onViewRow: (r) => navigate(`/business/purchases/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/purchases/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deletePurchase(r.id);
        toast.success(`${r.number} deleted`);
      },
      deleteConfirmLabel: (r) => r.number,
      searchText: (r) => `${r.number} ${r.reference || ''} ${r.purchaseReference || ''} ${r.supplierName} ${r.createdBy || r.purchaser || ''} ${r.notes || ''}`,
      filters: [
        {
          key: 'poStatus',
          label: 'All PO status',
          options: [
            { label: 'Draft', value: 'draft' },
            { label: 'Pending Approval', value: 'pending_approval' },
            { label: 'Approved', value: 'approved' },
            { label: 'Ordered', value: 'ordered' },
            { label: 'Partially Received', value: 'partially_received' },
            { label: 'Fully Received', value: 'fully_received' },
            { label: 'Closed', value: 'closed' },
            { label: 'Cancelled', value: 'cancelled' },
          ],
          predicate: (r, v) => getPoStatus(r) === v,
        },
        {
          key: 'paymentStatus',
          label: 'All payment',
          options: [
            { label: 'Unpaid', value: 'unpaid' },
            { label: 'Partially Paid', value: 'partial' },
            { label: 'Paid in Full', value: 'paid' },
          ],
          predicate: (r, v) => getPayStatus(r) === v,
        },
        {
          key: 'supplier',
          label: 'All suppliers',
          options: s.suppliers.map((sup) => ({ label: sup.company || sup.name, value: sup.id })),
          predicate: (r, v) => r.supplierId === v,
        },
        {
          key: 'warehouse',
          label: 'All warehouses',
          options: s.warehouses.map((w) => ({ label: w.name, value: w.id })),
          predicate: (r, v) => r.warehouseId === v,
        },
      ],
      kpis: [
        { title: 'Bills & POs', value: subset.length, subtitle: 'matching view', icon: <ShoppingBag className="h-4 w-4" />, tone: 'primary' },
        { title: 'Total Spend', value: fm(totalSpend), subtitle: 'bill value', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'Paid', value: fm(totalPaid), subtitle: 'settled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Balance Due', value: fm(owed), subtitle: 'unpaid', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: subset,
      rowKey: (r) => r.id,
      columns: [
        { key: 'num', label: 'PO #', sortValue: (r) => r.number, render: (r) => <span className="font-semibold text-primary">{r.number}</span> },
        { key: 'ref', label: 'Bill Ref', defaultHidden: true, render: (r) => r.reference || '—' },
        { key: 'sup', label: 'Supplier', sortValue: (r) => r.supplierName, render: (r) => r.supplierName },
        { key: 'wh', label: 'Warehouse', render: (r) => s.warehouses.find((w) => w.id === r.warehouseId)?.name || 'Main Warehouse' },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        {
          key: 'baseUnits',
          label: 'Rec / Ord Base',
          align: 'right',
          render: (r: Purchase) => {
            const ord = r.items.reduce((acc: number, it: PurchaseLineItem) => acc + (it.baseQty ?? (it.orderedQty ?? it.qty) * (it.conversionFactor || it.unitFactor || 1)), 0);
            const rec = r.items.reduce((acc: number, it: PurchaseLineItem) => acc + (it.receivedBaseQty ?? (r.stockPosted || r.status === 'received' ? (it.orderedQty ?? it.qty) : 0) * (it.conversionFactor || it.unitFactor || 1)), 0);
            return <span className="tabular text-xs">{rec} / {ord}</span>;
          },
        },
        { key: 'total', label: 'Total', align: 'right', sortValue: (r) => r.total, render: (r) => <span className="font-semibold">{fm(r.total)}</span> },
        { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
        { key: 'due', label: 'Balance Due', align: 'right', sortValue: (r) => Math.max(0, r.total - r.paid), render: (r) => <span className={r.total - r.paid > 0.01 ? 'font-semibold text-amber-600' : 'text-muted-foreground'}>{fm(Math.max(0, r.total - r.paid))}</span> },
        { key: 'poStatus', label: 'PO Status', sortValue: (r) => getPoStatus(r), render: (r) => <StatusBadge status={getPoStatus(r)} /> },
        { key: 'recStatus', label: 'Receiving', sortValue: (r) => getRecStatus(r), render: (r) => <StatusBadge status={getRecStatus(r)} /> },
        { key: 'payStatus', label: 'Payment', sortValue: (r) => getPayStatus(r), render: (r) => <StatusBadge status={getPayStatus(r)} /> },
      ],
      rowActions: (r) => [
        { label: 'View / Receive / Pay PO', onClick: () => navigate(`/business/purchases/detail/${r.id}`) },
      ],
    };
  }

  // Suppliers
  if (subpath.startsWith('suppliers/')) {
    if (subpath === 'suppliers/groups') {
      return {
        kicker: 'SUPPLIERS',
        title: 'Supplier Groups',
        subtitle: 'Vendor tiers, payment terms and negotiated wholesale rebates.',
        primaryCtaLabel: 'New group',
        createModalTitle: 'Add Supplier Group',
        createFields: [
          { key: 'name', label: 'Group Name', placeholder: 'e.g. Regional Packaging Vendors', required: true },
          { key: 'count', label: 'Supplier Count', type: 'number', defaultValue: '2' },
          {
            key: 'terms',
            label: 'Payment Terms',
            type: 'select',
            options: [
              { label: 'Net 30', value: 'Net 30' },
              { label: 'Net 15', value: 'Net 15' },
              { label: 'Cash on Delivery', value: 'Cash on Delivery' },
            ],
          },
          { key: 'discount', label: 'Rebate (%)', defaultValue: '3%' },
        ],
        onCreateSubmit: (v) => {
          biz.addSupplierGroup({
            name: v.name,
            count: Number(v.count) || 1,
            terms: v.terms || 'Net 30',
            discount: v.discount || '0%',
          });
          toast.success('Supplier group created');
        },
        editModalTitle: 'Edit Supplier Group',
        onEditSubmit: (r, v) => {
          biz.updateSupplierGroup(r.id, {
            name: v.name,
            count: Number(v.count) || 0,
            terms: v.terms,
            discount: v.discount,
          });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteSupplierGroup(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.terms}`,
        filters: [
          {
            key: 'terms',
            label: 'All terms',
            options: Array.from(new Set(supplierGroups.map((g) => g.terms))).map((t) => ({ label: t, value: t })),
            predicate: (r, v) => r.terms === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Group Name', value: r.name },
          { label: 'Suppliers Count', value: r.count },
          { label: 'Payment Terms', value: r.terms },
          { label: 'Negotiated Rebate', value: r.discount },
        ],
        kpis: [
          { title: 'Vendor Groups', value: supplierGroups.length, subtitle: 'active tiers', icon: <Truck className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Suppliers', value: s.suppliers.length, subtitle: 'registered', icon: <Users className="h-4 w-4" />, tone: 'info' },
          { title: 'Credit Suppliers', value: s.suppliers.filter((x) => x.openingBalance > 0).length, subtitle: 'with balance', icon: <Wallet className="h-4 w-4" />, tone: 'warning' },
          { title: 'Active POs', value: s.purchases.length, subtitle: 'bills', icon: <ShoppingBag className="h-4 w-4" />, tone: 'success' },
        ],
        rows: supplierGroups,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Group Name', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'count', label: 'Suppliers', align: 'right', render: (r) => r.count },
          { key: 'terms', label: 'Terms', render: (r) => r.terms },
          { key: 'disc', label: 'Rebate', align: 'right', render: (r) => r.discount },
        ],
      };
    }

    const supRows = s.suppliers.map((sup) => {
      const bills = s.purchases.filter((p) => p.supplierId === sup.id);
      const spend = bills.reduce((a, b) => a + b.total, 0);
      const paid = bills.reduce((a, b) => a + b.paid, 0);
      return { ...sup, billsCount: bills.length, spend, paid, balance: Math.max(0, spend - paid + sup.openingBalance) };
    });

    return {
      kicker: 'SUPPLIERS',
      title: subpath === 'suppliers/statements' ? 'Supplier Statements' : 'All Suppliers',
      subtitle: 'Vendor accounts, purchase volume and payable statements.',
      primaryCtaLabel: 'Add supplier',
      primaryCtaTo: '/business/suppliers/add',
      onViewRow: (r) => navigate(`/business/suppliers/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/suppliers/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteSupplier(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.company} ${r.phone}`,
      filters: [
        {
          key: 'balance',
          label: 'All balances',
          options: [
            { label: 'With Balance Due', value: 'due' },
            { label: 'Settled ($0 Due)', value: 'settled' },
          ],
          predicate: (r, v) => (v === 'due' ? r.balance > 0 : r.balance <= 0),
        },
      ],
      kpis: [
        { title: 'Suppliers', value: supRows.length, subtitle: 'verified vendors', icon: <Truck className="h-4 w-4" />, tone: 'primary' },
        { title: 'Total Spend', value: fm(supRows.reduce((a, b) => a + b.spend, 0)), subtitle: 'cumulative', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        { title: 'Paid to Date', value: fm(supRows.reduce((a, b) => a + b.paid, 0)), subtitle: 'settled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Payable Balance', value: fm(supRows.reduce((a, b) => a + b.balance, 0)), subtitle: 'owed', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: supRows,
      rowKey: (r) => r.id,
      onRowClick: (r) => navigate(`/business/suppliers/detail/${r.id}`),
      columns: [
        { key: 'name', label: 'Supplier', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
        { key: 'company', label: 'Company', sortValue: (r) => r.company, render: (r) => r.company },
        { key: 'phone', label: 'Phone', render: (r) => r.phone },
        { key: 'email', label: 'Email', defaultHidden: true, render: (r) => r.email || '—' },
        { key: 'address', label: 'Address', render: (r) => r.address || '—' },
        { key: 'bills', label: 'Bills', align: 'right', sortValue: (r) => r.billsCount, render: (r) => r.billsCount },
        { key: 'spend', label: 'Spend', align: 'right', sortValue: (r) => r.spend, render: (r) => fm(r.spend) },
        { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
        { key: 'bal', label: 'Balance Due', align: 'right', sortValue: (r) => r.balance, render: (r) => <span className={r.balance > 0.01 ? 'font-semibold text-amber-600' : 'text-emerald-600'}>{fm(r.balance)}</span> },
      ],
    };
  }

  // Customers
  if (subpath.startsWith('customers/')) {
    if (subpath === 'customers/groups') {
      return {
        kicker: 'CUSTOMERS',
        title: 'Customer Groups',
        subtitle: 'Discount tiers and wholesale segmentation rules.',
        primaryCtaLabel: 'New group',
        createModalTitle: 'Add Customer Group',
        createFields: [
          { key: 'name', label: 'Group Name', placeholder: 'e.g. Restaurants & Cafes', required: true },
          { key: 'discount', label: 'Default Discount (%)', type: 'number', defaultValue: '5' },
        ],
        onCreateSubmit: (v) => { app.upsertCustomerGroup({ name: v.name, discount: Number(v.discount) || 0, color: brandTheme.primaryColor }); toast.success('Customer group created'); },
        editModalTitle: 'Edit Customer Group',
        onEditSubmit: (r, v) => {
          app.upsertCustomerGroup({ id: r.id, name: v.name, discount: Number(v.discount) || 0, color: r.color || brandTheme.primaryColor });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          app.deleteCustomerGroup(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => r.name,
        filters: [
          {
            key: 'discount',
            label: 'All discount tiers',
            options: [
              { label: 'With Discount (>0%)', value: 'discounted' },
              { label: 'Standard (0%)', value: 'standard' },
            ],
            predicate: (r, v) => (v === 'discounted' ? r.discount > 0 : r.discount === 0),
          },
        ],
        viewFields: (r) => [
          { label: 'Group Name', value: r.name },
          { label: 'Discount Rate', value: `${r.discount}%` },
          { label: 'Assigned Customers', value: s.customers.filter((c) => c.groupId === r.id).length },
        ],
        kpis: [
          { title: 'Groups', value: s.customerGroups.length, subtitle: 'active tiers', icon: <Users className="h-4 w-4" />, tone: 'primary' },
          { title: 'Customers', value: s.customers.length, subtitle: 'enrolled', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Max Tier Discount', value: `${Math.max(0, ...s.customerGroups.map((g) => g.discount))}%`, subtitle: 'top tier', icon: <Award className="h-4 w-4" />, tone: 'info' },
          { title: 'Loyalty Points', value: s.customers.reduce((a, c) => a + c.loyaltyPoints, 0).toLocaleString(), subtitle: 'outstanding pts', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: s.customerGroups,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Group Name', sortValue: (r) => r.name, render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'disc', label: 'Discount %', align: 'right', render: (r) => `${r.discount}%` },
          { key: 'members', label: 'Members', align: 'right', render: (r) => s.customers.filter((c) => c.groupId === r.id).length },
          { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
        ],
      };
    }

    const custRows = s.customers.map((c) => {
      const custSales = s.sales.filter((x) => x.customerId === c.id && x.status !== 'cancelled');
      const totalSpent = custSales.reduce((a, b) => a + b.total, 0);
      const due = custSales.reduce((a, b) => a + Math.max(0, b.total - b.paid), 0) + c.openingBalance;
      return { ...c, orders: custSales.length, totalSpent, due };
    });

    return {
      kicker: 'CUSTOMERS',
      title:
        subpath === 'customers/loyalty'
          ? 'Customer Loyalty'
          : subpath === 'customers/statements'
          ? 'Customer Statements'
          : 'All Customers',
      subtitle: 'Customer directory, loyalty points, credit limits and running balances.',
      primaryCtaLabel: 'Add customer',
      primaryCtaTo: '/business/customers/add',
      onViewRow: (r) => navigate(`/business/customers/detail/${r.id}`),
      onEditRow: (r) => navigate(`/business/customers/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteCustomer(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.phone} ${r.email}`,
      filters: [
        {
          key: 'groupId',
          label: 'All groups',
          options: s.customerGroups.map((g) => ({ label: g.name, value: g.id })),
          predicate: (r, v) => r.groupId === v,
        },
        {
          key: 'balance',
          label: 'All balances',
          options: [
            { label: 'With Balance Due', value: 'due' },
            { label: 'Clear ($0 Due)', value: 'clear' },
          ],
          predicate: (r, v) => (v === 'due' ? r.due > 0 : r.due <= 0),
        },
      ],
      kpis: [
        { title: 'Customers', value: custRows.length, subtitle: 'active profiles', icon: <Users className="h-4 w-4" />, tone: 'primary' },
        { title: 'Total Spend', value: fm(custRows.reduce((a, b) => a + b.totalSpent, 0)), subtitle: 'lifetime sales', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Open Balances', value: fm(custRows.reduce((a, b) => a + b.due, 0)), subtitle: 'receivables', icon: <Wallet className="h-4 w-4" />, tone: 'warning' },
        { title: 'Loyalty Points', value: custRows.reduce((a, b) => a + b.loyaltyPoints, 0).toLocaleString(), subtitle: 'earned pts', icon: <Award className="h-4 w-4" />, tone: 'info' },
      ],
      rows: custRows,
      rowKey: (r) => r.id,
      onRowClick: (r) => navigate(`/business/customers/detail/${r.id}`),
      columns: [
        { key: 'name', label: 'Customer', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-primary">{r.name}</span> },
        { key: 'phone', label: 'Phone', render: (r) => r.phone },
        { key: 'group', label: 'Group', render: (r) => s.customerGroups.find((g) => g.id === r.groupId)?.name || 'Standard' },
        { key: 'email', label: 'Email', defaultHidden: true, render: (r) => r.email || '—' },
        { key: 'address', label: 'Address', defaultHidden: true, render: (r) => r.address || '—' },
        { key: 'orders', label: 'Invoices', align: 'right', sortValue: (r) => r.orders, render: (r) => r.orders },
        { key: 'spent', label: 'Total Spent', align: 'right', sortValue: (r) => r.totalSpent, render: (r) => fm(r.totalSpent) },
        { key: 'creditLimit', label: 'Credit Limit', align: 'right', sortValue: (r) => r.creditLimit, render: (r) => fm(r.creditLimit) },
        { key: 'pts', label: 'Points', align: 'right', sortValue: (r) => r.loyaltyPoints, render: (r) => r.loyaltyPoints },
        { key: 'due', label: 'Balance Due', align: 'right', sortValue: (r) => r.due, render: (r) => <span className={r.due > 0.01 ? 'font-semibold text-amber-600' : 'text-emerald-600'}>{fm(r.due)}</span> },
      ],
    };
  }

  // Debts
  if (subpath.startsWith('debts/')) {
    const rec = s.debts.filter((d) => d.type === 'receivable');
    const pay = s.debts.filter((d) => d.type === 'payable');
    const openOnly = (list: typeof s.debts) => list.filter((d) => d.original - d.paid > 0);
    const overdueList = s.debts.filter((d) => d.original - d.paid > 0 && d.dueDate < todayIso);

    if (subpath === 'debts/payments') {
      const debtPays = s.debts.flatMap((d) =>
        (d.payments || []).map((p) => ({
          ...p,
          debtId: d.id,
          partyName: d.partyName,
          reference: d.reference,
          debtType: d.type,
        }))
      );
      return {
        kicker: 'DEBTS',
        title: 'Debt Payments',
        subtitle: 'Collections from customers and settlements paid to suppliers.',
        primaryCtaLabel: 'Record payment',
        createModalTitle: 'Record Debt Payment',
        createFields: [
          {
            key: 'debtId',
            label: 'Debt Account',
            type: 'select',
            options: openOnly(s.debts).map((d) => ({
              label: `${d.partyName} (${d.reference} — ${fm(d.original - d.paid)})`,
              value: d.id,
            })),
          },
          { key: 'amount', label: 'Payment Amount ($)', type: 'number', defaultValue: '50', required: true },
          {
            key: 'method',
            label: 'Method',
            type: 'select',
            options: [
              { label: 'Cash', value: 'cash' },
              { label: 'Zaad', value: 'zaad' },
              { label: 'eDahab', value: 'edahab' },
              { label: 'Bank', value: 'bank' },
            ],
          },
          { key: 'date', label: 'Date', type: 'date', defaultValue: todayIso },
        ],
        onCreateSubmit: (v) => {
          if (!v.debtId) { toast.error('No open debt selected'); return; }
          app.recordDebtPayment({
            debtId: v.debtId,
            amount: Number(v.amount) || 0,
            accountId: 'acc-cash',
            method: (v.method as any) || 'cash',
            date: v.date || todayIso,
            note: 'Portal debt settlement',
          });
          toast.success('Debt payment recorded');
        },
        editModalTitle: 'Edit Debt Payment',
        editFields: [
          { key: 'amount', label: 'Amount ($)', type: 'number', required: true },
          {
            key: 'method',
            label: 'Method',
            type: 'select',
            options: [
              { label: 'Cash', value: 'cash' },
              { label: 'Zaad', value: 'zaad' },
              { label: 'eDahab', value: 'edahab' },
              { label: 'Bank', value: 'bank' },
            ],
          },
          { key: 'date', label: 'Date', type: 'date', required: true },
          { key: 'note', label: 'Note' },
        ],
        onEditSubmit: (r, v) => {
          const parent = s.debts.find((d) => d.id === r.debtId);
          if (!parent) return;
          const nextPayments = (parent.payments || []).map((p) =>
            p.id === r.id ? { ...p, amount: Number(v.amount) || 0, method: v.method as any, date: v.date, note: v.note } : p
          );
          const nextPaid = Math.min(parent.original, nextPayments.reduce((sum, p) => sum + p.amount, 0));
          app.upsertDebt({ ...parent, paid: nextPaid, payments: nextPayments });
          toast.success('Debt payment updated');
        },
        onDeleteRow: (r) => {
          const parent = s.debts.find((d) => d.id === r.debtId);
          if (!parent) return;
          const nextPayments = (parent.payments || []).filter((p) => p.id !== r.id);
          const nextPaid = Math.max(0, parent.paid - r.amount);
          app.upsertDebt({ ...parent, paid: nextPaid, payments: nextPayments });
          toast.success('Debt payment deleted');
        },
        deleteConfirmLabel: (r) => `${r.reference} payment`,
        searchText: (r) => `${r.reference} ${r.partyName} ${r.method}`,
        filters: [
          {
            key: 'debtType',
            label: 'All directions',
            options: [
              { label: 'Collections (Receivable)', value: 'receivable' },
              { label: 'Payouts (Payable)', value: 'payable' },
            ],
            predicate: (r, v) => r.debtType === v,
          },
          {
            key: 'method',
            label: 'All methods',
            options: [
              { label: 'Cash', value: 'cash' },
              { label: 'Zaad', value: 'zaad' },
              { label: 'eDahab', value: 'edahab' },
              { label: 'Bank', value: 'bank' },
            ],
            predicate: (r, v) => r.method === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Reference', value: r.reference },
          { label: 'Party', value: r.partyName },
          { label: 'Direction', value: r.debtType === 'receivable' ? 'Collection' : 'Payout' },
          { label: 'Method', value: r.method.toUpperCase() },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Amount', value: fm(r.amount) },
          { label: 'Note', value: r.note || '—' },
        ],
        kpis: [
          { title: 'Payments', value: debtPays.length, subtitle: 'logged settlements', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Amount Settled', value: fm(debtPays.reduce((a, b) => a + b.amount, 0)), subtitle: 'cumulative', icon: <DollarSign className="h-4 w-4" />, tone: 'primary' },
          { title: 'Receivables Left', value: fm(rec.reduce((a, b) => a + Math.max(0, b.original - b.paid), 0)), subtitle: 'owed to us', icon: <Wallet className="h-4 w-4" />, tone: 'info' },
          { title: 'Payables Left', value: fm(pay.reduce((a, b) => a + Math.max(0, b.original - b.paid), 0)), subtitle: 'owed by us', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: debtPays,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Reference', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'party', label: 'Party', render: (r) => r.partyName },
          { key: 'type', label: 'Direction', render: (r) => <StatusBadge status={r.debtType === 'receivable' ? 'paid' : 'partial'} label={r.debtType === 'receivable' ? 'Collection' : 'Payout'} /> },
          { key: 'method', label: 'Method', render: (r) => r.method.toUpperCase() },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'amt', label: 'Amount', align: 'right', render: (r) => fm(r.amount) },
        ],
      };
    }

    const subset =
      subpath === 'debts/receivables'
        ? rec
        : subpath === 'debts/payables'
        ? pay
        : subpath === 'debts/overdue'
        ? overdueList
        : s.debts;

    const titles: Record<string, string> = {
      'debts/overview': 'Debts Overview',
      'debts/receivables': 'Receivables',
      'debts/payables': 'Payables',
      'debts/ledger': 'Debt Ledger & Ageing',
      'debts/overdue': 'Overdue Balances',
    };

    const recOpen = openOnly(rec).reduce((a, b) => a + (b.original - b.paid), 0);
    const payOpen = openOnly(pay).reduce((a, b) => a + (b.original - b.paid), 0);

    return {
      kicker: 'DEBTS',
      title: titles[subpath] || 'Debts',
      subtitle: 'Track customer credit, supplier balances, ageing buckets and collections.',
      primaryCtaLabel: 'Add debt entry',
      createModalTitle: 'Add Debt Record',
      createFields: [
        {
          key: 'type',
          label: 'Type',
          type: 'select',
          defaultValue: subpath === 'debts/payables' ? 'payable' : 'receivable',
          options: [
            { label: 'Receivable (Customer)', value: 'receivable' },
            { label: 'Payable (Supplier)', value: 'payable' },
          ],
        },
        { key: 'partyName', label: 'Customer / Supplier Name', required: true },
        { key: 'reference', label: 'Reference #', defaultValue: `DBT-${Math.floor(300 + Math.random() * 600)}`, required: true },
        { key: 'original', label: 'Original Amount ($)', type: 'number', defaultValue: '150', required: true },
        { key: 'paid', label: 'Paid Amount ($)', type: 'number', defaultValue: '0' },
        { key: 'dueDate', label: 'Due Date', type: 'date', defaultValue: addDaysIso(14), required: true },
        { key: 'notes', label: 'Notes', type: 'textarea' },
      ],
      onCreateSubmit: (v) => {
        app.upsertDebt({
          type: (v.type as 'receivable' | 'payable') || 'receivable',
          partyId: 'manual',
          partyName: v.partyName,
          reference: v.reference,
          original: Number(v.original) || 0,
          paid: Number(v.paid) || 0,
          dueDate: v.dueDate || addDaysIso(14),
          branchId: targetBranchId,
          notes: v.notes || '',
          payments: [],
        });
        toast.success('Debt entry created');
      },
      editModalTitle: 'Edit Debt Record',
      editFields: [
        { key: 'partyName', label: 'Party Name', required: true },
        { key: 'reference', label: 'Reference #', required: true },
        { key: 'original', label: 'Original Amount ($)', type: 'number', required: true },
        { key: 'paid', label: 'Paid Amount ($)', type: 'number', required: true },
        { key: 'dueDate', label: 'Due Date', type: 'date', required: true },
        { key: 'notes', label: 'Notes', type: 'textarea' },
      ],
      onEditSubmit: (r, v) => {
        app.upsertDebt({
          ...r,
          partyName: v.partyName,
          reference: v.reference,
          original: Number(v.original) || 0,
          paid: Math.min(Number(v.original) || 0, Number(v.paid) || 0),
          dueDate: v.dueDate,
          notes: v.notes || '',
        });
        toast.success(`${v.reference} updated`);
      },
      onDeleteRow: (r) => {
        app.deleteDebt(r.id);
        toast.success(`${r.reference} deleted`);
      },
      deleteConfirmLabel: (r) => `${r.partyName} (${r.reference})`,
      searchText: (r) => `${r.reference} ${r.partyName} ${r.type}`,
      filters: [
        {
          key: 'type',
          label: 'All types',
          options: [
            { label: 'Receivable', value: 'receivable' },
            { label: 'Payable', value: 'payable' },
          ],
          predicate: (r, v) => r.type === v,
        },
        {
          key: 'status',
          label: 'All status',
          options: [
            { label: 'Paid', value: 'paid' },
            { label: 'Partial / Open', value: 'partial' },
            { label: 'Overdue', value: 'overdue' },
          ],
          predicate: (r, v) => {
            const st = r.original - r.paid <= 0 ? 'paid' : r.dueDate < todayIso ? 'overdue' : 'partial';
            return st === v;
          },
        },
      ],
      viewFields: (r) => [
        { label: 'Reference', value: r.reference },
        { label: 'Party', value: r.partyName },
        { label: 'Type', value: r.type === 'receivable' ? 'Receivable' : 'Payable' },
        { label: 'Original Amount', value: fm(r.original) },
        { label: 'Paid Amount', value: fm(r.paid) },
        { label: 'Balance Open', value: fm(Math.max(0, r.original - r.paid)) },
        { label: 'Due Date', value: bizDate(r.dueDate) },
        { label: 'Notes', value: r.notes || '—' },
      ],
      kpis: [
        { title: 'Receivables Open', value: fm(recOpen), subtitle: `${openOnly(rec).length} accounts`, icon: <Wallet className="h-4 w-4" />, tone: 'primary' },
        { title: 'Payables Open', value: fm(payOpen), subtitle: `${openOnly(pay).length} suppliers`, icon: <Truck className="h-4 w-4" />, tone: 'warning' },
        { title: 'Net Position', value: fm(recOpen - payOpen), subtitle: 'receivable - payable', icon: <DollarSign className="h-4 w-4" />, tone: 'success' },
        { title: 'Overdue Items', value: overdueList.length, subtitle: 'past due date', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' },
      ],
      rows: subset,
      rowKey: (r) => r.id,
      columns: [
        { key: 'ref', label: 'Reference', sortValue: (r) => r.reference, render: (r) => <span className="font-semibold text-primary">{r.reference}</span> },
        { key: 'party', label: 'Party', sortValue: (r) => r.partyName, render: (r) => r.partyName },
        { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type === 'receivable' ? 'info' : 'warning'} label={r.type === 'receivable' ? 'Receivable' : 'Payable'} /> },
        { key: 'due', label: 'Due Date', sortValue: (r) => r.dueDate, render: (r) => bizDate(r.dueDate) },
        { key: 'age', label: 'Ageing', render: (r) => getAgeingBucket(r.dueDate) },
        { key: 'orig', label: 'Original', align: 'right', sortValue: (r) => r.original, render: (r) => fm(r.original) },
        { key: 'paid', label: 'Paid', align: 'right', sortValue: (r) => r.paid, render: (r) => fm(r.paid) },
        { key: 'bal', label: 'Balance Due', align: 'right', sortValue: (r) => r.original - r.paid, render: (r) => <span className="font-semibold">{fm(Math.max(0, r.original - r.paid))}</span> },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.original - r.paid <= 0 ? 'paid' : r.dueDate < todayIso ? 'overdue' : 'partial'} /> },
      ],
      rowActions: (r) =>
        r.original - r.paid > 0
          ? [
              {
                label: 'Settle Full Balance',
                onClick: () => {
                  app.recordDebtPayment({
                    debtId: r.id,
                    amount: r.original - r.paid,
                    accountId: 'acc-cash',
                    method: 'cash',
                    date: todayIso,
                    note: 'Full settlement',
                  });
                  toast.success(`${r.reference} settled`);
                },
              },
            ]
          : [],
    };
  }

  // Finance (list-based tabs)
  if (subpath === 'finance/overview' || subpath === 'finance/accounts' || subpath === 'finance/transactions' || subpath === 'finance/transfers' || subpath === 'finance/financial-periods') {
    const totalBal = s.accounts.reduce((a, b) => a + b.openingBalance, 0);
    if (subpath === 'finance/financial-periods') {
      return {
        kicker: 'FINANCE',
        title: 'Financial Periods',
        subtitle: 'Fiscal quarters, period lock status and closed earnings.',
        primaryCtaLabel: 'New period',
        createModalTitle: 'Add Financial Period',
        createFields: [
          { key: 'name', label: 'Period Name', placeholder: `e.g. FY ${currentYear} · Q${Math.floor(now.getMonth() / 3) + 1}`, required: true },
          { key: 'startDate', label: 'Start Date', type: 'date', defaultValue: quarterStartIso, required: true },
          { key: 'endDate', label: 'End Date', type: 'date', defaultValue: quarterEndIso, required: true },
          { key: 'netResult', label: 'Net Result ($)', type: 'number', defaultValue: '0' },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            defaultValue: 'open',
            options: [
              { label: 'Open', value: 'open' },
              { label: 'Closed', value: 'closed' },
            ],
          },
        ],
        onCreateSubmit: (v) => {
          biz.addFinancialPeriod({
            name: v.name,
            startDate: v.startDate,
            endDate: v.endDate,
            netResult: Number(v.netResult) || 0,
            status: (v.status as 'open' | 'closed') || 'open',
          });
          toast.success('Financial period added');
        },
        editModalTitle: 'Edit Financial Period',
        onEditSubmit: (r, v) => {
          biz.updateFinancialPeriod(r.id, {
            name: v.name,
            startDate: v.startDate,
            endDate: v.endDate,
            netResult: Number(v.netResult) || 0,
            status: v.status as 'open' | 'closed',
          });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteFinancialPeriod(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => `${r.name} ${r.status}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Open', value: 'open' },
              { label: 'Closed', value: 'closed' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Period', value: r.name },
          { label: 'Start Date', value: bizDate(r.startDate) },
          { label: 'End Date', value: bizDate(r.endDate) },
          { label: 'Net Result', value: fm(r.netResult) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Periods', value: financialPeriods.length, subtitle: `FY ${currentYear}`, icon: <Landmark className="h-4 w-4" />, tone: 'primary' },
          { title: 'Open Periods', value: financialPeriods.filter((p) => p.status === 'open').length, subtitle: 'accepting entries', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Closed Periods', value: financialPeriods.filter((p) => p.status === 'closed').length, subtitle: 'locked', icon: <AlertTriangle className="h-4 w-4" />, tone: 'info' },
          { title: 'Total Net Result', value: fm(financialPeriods.reduce((a, b) => a + b.netResult, 0)), subtitle: 'YTD profit', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
        ],
        rows: financialPeriods,
        rowKey: (r) => r.id,
        columns: [
          { key: 'name', label: 'Period', render: (r) => <span className="font-semibold">{r.name}</span> },
          { key: 'start', label: 'Start', render: (r) => bizDate(r.startDate) },
          { key: 'end', label: 'End', render: (r) => bizDate(r.endDate) },
          { key: 'net', label: 'Net Result', align: 'right', render: (r) => fm(r.netResult) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
        rowActions: (r) => [{ label: r.status === 'open' ? 'Close period' : 'Reopen period', onClick: () => { biz.togglePeriodStatus(r.id); toast.success(`${r.name} updated`); } }],
      };
    }

    if (subpath === 'finance/transactions' || subpath === 'finance/transfers') {
      const txList = subpath === 'finance/transfers' ? s.transactions.filter((t) => t.type === 'transfer') : s.transactions;
      return {
        kicker: 'FINANCE',
        title: subpath === 'finance/transfers' ? 'Account Transfers' : 'Transactions',
        subtitle: 'Real-time cashbook inflows, outflows and wallet transfers.',
        primaryCtaLabel: 'Transfer funds',
        createModalTitle: 'Transfer Between Accounts',
        createFields: [
          { key: 'from', label: 'From Account', type: 'select', options: accountOptions.map((a) => ({ label: a.name, value: a.id })) },
          { key: 'to', label: 'To Account', type: 'select', options: allAccounts.map((a) => ({ label: a.name, value: a.id })), defaultValue: allAccounts[1]?.id || allAccounts[0]?.id },
          { key: 'amount', label: 'Amount ($)', type: 'number', defaultValue: '250', required: true },
          { key: 'note', label: 'Memo', defaultValue: 'Cash deposit to bank' },
        ],
        onCreateSubmit: (v) => {
          app.transferFunds({ fromAccountId: v.from, toAccountId: v.to, amount: Number(v.amount) || 0, note: v.note });
          toast.success('Transfer completed');
        },
        editModalTitle: 'Edit Transaction',
        editFields: [
          { key: 'description', label: 'Description', required: true },
          { key: 'accountId', label: 'Account', type: 'select', options: allAccounts.map((a) => ({ label: a.name, value: a.id })) },
          {
            key: 'type',
            label: 'Type',
            type: 'select',
            options: [
              { label: 'Income', value: 'income' },
              { label: 'Expense', value: 'expense' },
              { label: 'Transfer', value: 'transfer' },
            ],
          },
          { key: 'amount', label: 'Amount ($)', type: 'number', required: true },
          { key: 'category', label: 'Category' },
        ],
        onEditSubmit: (r, v) => {
          app.updateTransaction(r.id, {
            description: v.description,
            accountId: v.accountId,
            type: v.type as 'income' | 'expense' | 'transfer',
            amount: Number(v.amount) || 0,
            category: v.category,
          });
          toast.success(`${r.reference} updated`);
        },
        onDeleteRow: (r) => {
          app.deleteTransaction(r.id);
          toast.success(`${r.reference} deleted`);
        },
        deleteConfirmLabel: (r) => r.reference,
        searchText: (r) => `${r.reference} ${r.description} ${r.category}`,
        filters: [
          {
            key: 'type',
            label: 'All types',
            options: [
              { label: 'Income', value: 'income' },
              { label: 'Expense', value: 'expense' },
              { label: 'Transfer', value: 'transfer' },
            ],
            predicate: (r, v) => r.type === v,
          },
          {
            key: 'accountId',
            label: 'All accounts',
            options: s.accounts.map((a) => ({ label: a.name, value: a.id })),
            predicate: (r, v) => r.accountId === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Reference', value: r.reference },
          { label: 'Description', value: r.description },
          { label: 'Account', value: s.accounts.find((a) => a.id === r.accountId)?.name || r.accountId },
          { label: 'Type', value: r.type.toUpperCase() },
          { label: 'Category', value: r.category },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Amount', value: fm(r.amount) },
        ],
        kpis: [
          { title: 'Transactions', value: txList.length, subtitle: 'ledger entries', icon: <ArrowLeftRight className="h-4 w-4" />, tone: 'primary' },
          { title: 'Total Inflows', value: fm(txList.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0)), subtitle: 'credits', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Total Outflows', value: fm(txList.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0)), subtitle: 'debits', icon: <AlertTriangle className="h-4 w-4" />, tone: 'danger' },
          { title: 'Liquid Treasury', value: fm(totalBal), subtitle: 'all accounts', icon: <Landmark className="h-4 w-4" />, tone: 'info' },
        ],
        rows: txList,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'desc', label: 'Description', render: (r) => r.description },
          { key: 'acc', label: 'Account', render: (r) => allAccounts.find((a) => a.id === r.accountId)?.name || r.accountId },
          { key: 'type', label: 'Type', render: (r) => <StatusBadge status={r.type === 'income' ? 'paid' : r.type === 'transfer' ? 'info' : 'overdue'} label={r.type.toUpperCase()} /> },
          { key: 'date', label: 'Date', render: (r) => bizDate(r.date) },
          { key: 'amt', label: 'Amount', align: 'right', render: (r) => fm(r.amount) },
        ],
      };
    }

    return {
      kicker: 'FINANCE',
      title: subpath === 'finance/accounts' ? 'Treasury & Accounts' : 'Finance Overview',
      subtitle: 'Cash drawers, Zaad, eDahab mobile wallets and commercial bank balances.',
      primaryCtaLabel: 'Add account',
      createModalTitle: 'Add Treasury Account',
      createFields: [
        { key: 'name', label: 'Account Name', placeholder: 'e.g. Dahabshiil USD Corporate', required: true },
        { key: 'type', label: 'Account Type', type: 'select', options: [{ label: 'Bank', value: 'bank' }, { label: 'Cash', value: 'cash' }, { label: 'Zaad', value: 'zaad' }, { label: 'eDahab', value: 'edahab' }] },
        { key: 'openingBalance', label: 'Opening Balance ($)', type: 'number', defaultValue: '1000' },
      ],
      onCreateSubmit: (v) => { app.upsertAccount({ name: v.name, type: (v.type as any) || 'bank', currency: 'USD', openingBalance: Number(v.openingBalance) || 0, branchId: targetBranchId }); toast.success('Account added'); },
      editModalTitle: 'Edit Account',
      onEditSubmit: (r, v) => {
        app.upsertAccount({
          id: r.id,
          name: v.name,
          type: (v.type as any) || r.type,
          currency: r.currency || 'USD',
          openingBalance: Number(v.openingBalance) || 0,
          branchId: r.branchId || targetBranchId,
        });
        toast.success(`${v.name} updated`);
      },
      onDeleteRow: (r) => {
        app.deleteAccount(r.id);
        toast.success(`${r.name} deleted`);
      },
      deleteConfirmLabel: (r) => r.name,
      searchText: (r) => `${r.name} ${r.type} ${r.currency}`,
      filters: [
        {
          key: 'type',
          label: 'All channels',
          options: [
            { label: 'Cash', value: 'cash' },
            { label: 'Bank', value: 'bank' },
            { label: 'Zaad', value: 'zaad' },
            { label: 'eDahab', value: 'edahab' },
          ],
          predicate: (r, v) => r.type === v,
        },
        {
          key: 'currency',
          label: 'All currencies',
          options: Array.from(new Set(s.accounts.map((a) => a.currency))).map((c) => ({ label: c, value: c })),
          predicate: (r, v) => r.currency === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Account Name', value: r.name },
        { label: 'Channel', value: r.type.toUpperCase() },
        { label: 'Currency', value: r.currency },
        { label: 'Balance', value: fm(r.openingBalance) },
        { label: 'Branch', value: s.branches.find((b) => b.id === r.branchId)?.name || r.branchId },
      ],
      kpis: [
        { title: 'Liquid Cash & Wallets', value: fm(totalBal), subtitle: `${s.accounts.length} active accounts`, icon: <Landmark className="h-4 w-4" />, tone: 'primary' },
        { title: 'Zaad & eDahab', value: fm(s.accounts.filter((a) => a.type === 'zaad' || a.type === 'edahab').reduce((a, b) => a + b.openingBalance, 0)), subtitle: 'mobile wallets', icon: <CreditCard className="h-4 w-4" />, tone: 'info' },
        { title: 'Bank Accounts', value: fm(s.accounts.filter((a) => a.type === 'bank').reduce((a, b) => a + b.openingBalance, 0)), subtitle: 'bank balances', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
        { title: 'Drawer Cash', value: fm(s.accounts.filter((a) => a.type === 'cash').reduce((a, b) => a + b.openingBalance, 0)), subtitle: 'petty & POS cash', icon: <DollarSign className="h-4 w-4" />, tone: 'warning' },
      ],
      charts: subpath === 'finance/overview' ? [
        {
          title: 'Account Liquidity Mix',
          subtitle: 'Balances by payment channel',
          render: () => {
            const colors = [brandTheme.primaryColor, brandTheme.secondaryColor, '#10B981', '#F59E0B'];
            const data = s.accounts.map((a) => ({ name: a.name, value: Math.max(0, a.openingBalance) }));
            return (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                    {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            );
          },
        },
        {
          title: 'Inflows vs Outflows',
          subtitle: 'Recent treasury activity',
          render: () => {
            const chartData = [
              { label: 'Sales Inflow', Amount: s.sales.reduce((a, b) => a + b.paid, 0) },
              { label: 'Purchases Paid', Amount: s.purchases.reduce((a, b) => a + b.paid, 0) },
              { label: 'Operating Exp', Amount: s.expenses.reduce((a, b) => a + b.amount, 0) },
            ];
            return (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: unknown) => fm(Number(v))} />
                  <Bar dataKey="Amount" fill={brandTheme.primaryColor} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            );
          },
        },
      ] : undefined,
      rows: s.accounts,
      rowKey: (r) => r.id,
      columns: [
        { key: 'name', label: 'Account', render: (r) => <span className="font-semibold">{r.name}</span> },
        { key: 'type', label: 'Channel', render: (r) => <StatusBadge status="active" label={r.type.toUpperCase()} /> },
        { key: 'cur', label: 'Currency', render: (r) => r.currency },
        { key: 'bal', label: 'Balance', align: 'right', sortValue: (r) => r.openingBalance, render: (r) => <span className="font-semibold">{fm(r.openingBalance)}</span> },
      ],
    };
  }

  // Expenses
  if (subpath.startsWith('expenses/')) {
    if (subpath === 'expenses/categories') {
      return {
        kicker: 'EXPENSES',
        title: 'Expense Categories',
        subtitle: 'Monthly spending budgets by operating expense category.',
        primaryCtaLabel: 'New category',
        createModalTitle: 'Add Expense Category',
        createFields: [
          { key: 'name', label: 'Category Name', placeholder: 'e.g. Fuel & Generator', required: true },
          { key: 'budget', label: 'Monthly Budget ($)', type: 'number', defaultValue: '200' },
          { key: 'image', label: 'Category Image', type: 'image' },
        ],
        onCreateSubmit: (v) => {
          app.addExpenseCategory({ name: v.name, icon: '🧾', image: v.image || undefined, budget: Number(v.budget) || 0 });
          toast.success('Expense category added');
        },
        editModalTitle: 'Edit Expense Category',
        onEditSubmit: (r, v) => {
          app.upsertExpenseCategory({ id: r.id, name: v.name, icon: r.icon || '🧾', image: v.image || undefined, budget: Number(v.budget) || 0 });
          toast.success(`${v.name} updated`);
        },
        onDeleteRow: (r) => {
          app.deleteExpenseCategory(r.id);
          toast.success(`${r.name} deleted`);
        },
        deleteConfirmLabel: (r) => r.name,
        searchText: (r) => r.name,
        filters: [
          {
            key: 'budgetState',
            label: 'All budgets',
            options: [
              { label: 'Over Budget', value: 'over' },
              { label: 'Within Budget', value: 'within' },
            ],
            predicate: (r, v) => {
              const spent = s.expenses.filter((e) => e.categoryId === r.id).reduce((a, b) => a + b.amount, 0);
              return v === 'over' ? spent > r.budget : spent <= r.budget;
            },
          },
        ],
        viewFields: (r) => {
          const spent = s.expenses.filter((e) => e.categoryId === r.id).reduce((a, b) => a + b.amount, 0);
          return [
            {
              label: 'Category Image',
              value: r.image ? (
                <img src={r.image} alt={r.name} className="h-14 w-14 rounded-xl object-cover border border-border" />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-muted border border-border flex items-center justify-center text-base font-bold text-muted-foreground">
                  {r.name.charAt(0).toUpperCase()}
                </div>
              ),
            },
            { label: 'Category', value: r.name },
            { label: 'Monthly Budget', value: fm(r.budget) },
            { label: 'Actual Spend', value: fm(spent) },
            { label: 'Remaining', value: fm(r.budget - spent) },
          ];
        },
        kpis: [
          { title: 'Categories', value: s.expenseCategories.length, subtitle: 'budget lines', icon: <Receipt className="h-4 w-4" />, tone: 'primary' },
          { title: 'Monthly Budget', value: fm(s.expenseCategories.reduce((a, b) => a + b.budget, 0)), subtitle: 'target cap', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
          { title: 'Actual Spend', value: fm(s.expenses.reduce((a, b) => a + b.amount, 0)), subtitle: 'recorded', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'warning' },
          { title: 'Variance', value: fm(s.expenseCategories.reduce((a, b) => a + b.budget, 0) - s.expenses.reduce((a, b) => a + b.amount, 0)), subtitle: 'remaining', icon: <Wallet className="h-4 w-4" />, tone: 'success' },
        ],
        rows: s.expenseCategories,
        rowKey: (r) => r.id,
        columns: [
          {
            key: 'name',
            label: 'Category',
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
          { key: 'budget', label: 'Budget', align: 'right', render: (r) => fm(r.budget) },
          { key: 'spent', label: 'Actual', align: 'right', render: (r) => fm(s.expenses.filter((e) => e.categoryId === r.id).reduce((a, b) => a + b.amount, 0)) },
          { key: 'status', label: 'Status', render: () => <StatusBadge status="active" /> },
        ],
      };
    }

    if (subpath === 'expenses/approvals') {
      return {
        kicker: 'EXPENSES',
        title: 'Expense Approvals',
        subtitle: 'Review and approve branch manager spend requests.',
        primaryCtaLabel: 'New request',
        createModalTitle: 'Submit Expense Approval Request',
        createFields: [
          { key: 'payee', label: 'Payee', placeholder: 'e.g. Somaliland Power Co.', required: true },
          { key: 'category', label: 'Category', defaultValue: s.expenseCategories[0]?.name || 'Utilities' },
          { key: 'amount', label: 'Amount ($)', type: 'number', defaultValue: '100', required: true },
          { key: 'requestedBy', label: 'Requested By', defaultValue: biz.activeUser.name },
          {
            key: 'status',
            label: 'Status',
            type: 'select',
            defaultValue: 'pending',
            options: [
              { label: 'Pending', value: 'pending' },
              { label: 'Approved', value: 'approved' },
              { label: 'Rejected', value: 'rejected' },
            ],
          },
        ],
        onCreateSubmit: (v) => {
          biz.addExpenseApproval({
            reference: `EXP-REQ-${20 + expenseApprovals.length}`,
            payee: v.payee,
            category: v.category,
            amount: Number(v.amount) || 0,
            date: todayIso,
            requestedBy: v.requestedBy,
            status: (v.status as 'pending' | 'approved' | 'rejected') || 'pending',
          });
          toast.success('Expense approval request submitted');
        },
        editModalTitle: 'Edit Approval Request',
        onEditSubmit: (r, v) => {
          biz.updateExpenseApprovalRecord(r.id, {
            payee: v.payee,
            category: v.category,
            amount: Number(v.amount) || 0,
            requestedBy: v.requestedBy,
            status: v.status as 'pending' | 'approved' | 'rejected',
          });
          toast.success(`${r.reference} updated`);
        },
        onDeleteRow: (r) => {
          biz.deleteExpenseApproval(r.id);
          toast.success(`${r.reference} deleted`);
        },
        deleteConfirmLabel: (r) => r.reference,
        searchText: (r) => `${r.reference} ${r.payee} ${r.category} ${r.requestedBy}`,
        filters: [
          {
            key: 'status',
            label: 'All status',
            options: [
              { label: 'Pending', value: 'pending' },
              { label: 'Approved', value: 'approved' },
              { label: 'Rejected', value: 'rejected' },
            ],
            predicate: (r, v) => r.status === v,
          },
        ],
        viewFields: (r) => [
          { label: 'Reference', value: r.reference },
          { label: 'Payee', value: r.payee },
          { label: 'Category', value: r.category },
          { label: 'Requested By', value: r.requestedBy },
          { label: 'Date', value: bizDate(r.date) },
          { label: 'Amount', value: fm(r.amount) },
          { label: 'Status', value: <StatusBadge status={r.status} /> },
        ],
        kpis: [
          { title: 'Requests', value: expenseApprovals.length, subtitle: 'submitted', icon: <Receipt className="h-4 w-4" />, tone: 'primary' },
          { title: 'Pending', value: expenseApprovals.filter((e) => e.status === 'pending').length, subtitle: 'awaiting sign-off', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
          { title: 'Approved', value: expenseApprovals.filter((e) => e.status === 'approved').length, subtitle: 'authorized', icon: <CheckCircle2 className="h-4 w-4" />, tone: 'success' },
          { title: 'Pending Amount', value: fm(expenseApprovals.filter((e) => e.status === 'pending').reduce((a, b) => a + b.amount, 0)), subtitle: 'to disburse', icon: <DollarSign className="h-4 w-4" />, tone: 'info' },
        ],
        rows: expenseApprovals,
        rowKey: (r) => r.id,
        columns: [
          { key: 'ref', label: 'Ref', render: (r) => <span className="font-semibold">{r.reference}</span> },
          { key: 'payee', label: 'Payee', render: (r) => r.payee },
          { key: 'cat', label: 'Category', render: (r) => r.category },
          { key: 'by', label: 'Requested By', render: (r) => r.requestedBy },
          { key: 'amt', label: 'Amount', align: 'right', render: (r) => fm(r.amount) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ],
        rowActions: (r) => [
          { label: 'Approve', onClick: () => { biz.updateExpenseApproval(r.id, 'approved'); toast.success(`${r.reference} approved`); } },
          { label: 'Reject', danger: true, onClick: () => { biz.updateExpenseApproval(r.id, 'rejected'); toast.error(`${r.reference} rejected`); } },
        ],
      };
    }

    const totalExp = filteredExpenses.reduce((a, b) => a + b.amount, 0);
    return {
      kicker: 'EXPENSES',
      title: 'All Expenses',
      subtitle: 'Operating costs, rent, utilities, payroll disbursements and petty cash.',
      showDateRange: true,
      primaryCtaLabel: 'Add expense',
      primaryCtaTo: '/business/expenses/add',
      onEditRow: (r) => navigate(`/business/expenses/edit/${r.id}`),
      onDeleteRow: (r) => {
        app.deleteExpense(r.id);
        toast.success('Expense removed');
      },
      deleteConfirmLabel: (r) => `${r.payee} (${fm(r.amount)})`,
      searchText: (r) => `${r.payee} ${r.note}`,
      filters: [
        {
          key: 'categoryId',
          label: 'All categories',
          options: s.expenseCategories.map((c) => ({ label: c.name, value: c.id })),
          predicate: (r, v) => r.categoryId === v,
        },
        {
          key: 'accountId',
          label: 'All accounts',
          options: s.accounts.map((a) => ({ label: a.name, value: a.id })),
          predicate: (r, v) => r.accountId === v,
        },
      ],
      viewFields: (r) => [
        { label: 'Payee', value: r.payee },
        { label: 'Category', value: s.expenseCategories.find((c) => c.id === r.categoryId)?.name || r.categoryId },
        { label: 'Paid From', value: allAccounts.find((a) => a.id === r.accountId)?.name || r.accountId },
        { label: 'Date', value: bizDate(r.date) },
        { label: 'Amount', value: fm(r.amount) },
        { label: 'Note', value: r.note || '—' },
      ],
      kpis: [
        { title: 'Entries', value: filteredExpenses.length, subtitle: 'expense vouchers', icon: <Receipt className="h-4 w-4" />, tone: 'primary' },
        { title: 'Total Spend', value: fm(totalExp), subtitle: 'in range', icon: <DollarSign className="h-4 w-4" />, tone: 'danger' },
        { title: 'Categories Used', value: new Set(filteredExpenses.map((e) => e.categoryId)).size, subtitle: 'cost centers', icon: <Landmark className="h-4 w-4" />, tone: 'info' },
        { title: 'Largest Expense', value: fm(Math.max(0, ...filteredExpenses.map((e) => e.amount))), subtitle: 'single voucher', icon: <AlertTriangle className="h-4 w-4" />, tone: 'warning' },
      ],
      rows: filteredExpenses,
      rowKey: (r) => r.id,
      columns: [
        { key: 'payee', label: 'Payee / Vendor', sortValue: (r) => r.payee, render: (r) => <span className="font-semibold">{r.payee}</span> },
        { key: 'cat', label: 'Category', render: (r) => s.expenseCategories.find((c) => c.id === r.categoryId)?.name || r.categoryId },
        { key: 'acc', label: 'Paid From', render: (r) => allAccounts.find((a) => a.id === r.accountId)?.name || r.accountId },
        { key: 'receipt', label: 'Receipt Ref', defaultHidden: true, render: (r) => r.receipt || '—' },
        { key: 'note', label: 'Notes', render: (r) => <span className="text-muted-foreground max-w-[180px] truncate inline-block">{r.note || '—'}</span> },
        { key: 'date', label: 'Date', sortValue: (r) => r.date, render: (r) => bizDate(r.date) },
        { key: 'amt', label: 'Amount', align: 'right', sortValue: (r) => r.amount, render: (r) => <span className="font-semibold text-rose-600">{fm(r.amount)}</span> },
      ],
    };
  }

  return null;
}
