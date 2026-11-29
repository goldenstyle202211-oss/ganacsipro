import { DEFAULT_DOCUMENT_TEMPLATE } from '@/src/data/seed';
import { resolveTargetBranchId } from '@/src/lib/branchFilter';
import {
  AppState,
  BusinessProfile,
  DocumentTemplateConfig,
  DocumentTemplateLayout,
  Sale,
} from '@/src/types/store';

export function resolveDocumentTemplate(
  business?: Partial<BusinessProfile> | null
): DocumentTemplateConfig {
  return {
    ...DEFAULT_DOCUMENT_TEMPLATE,
    ...(business?.documentTemplate || {}),
  };
}

export interface TemplatePresetOption {
  id: DocumentTemplateLayout;
  label: string;
  subtitle: string;
  patch: Partial<DocumentTemplateConfig>;
}

export const DOCUMENT_TEMPLATE_PRESETS: TemplatePresetOption[] = [
  {
    id: 'modern',
    label: 'Modern Accent',
    subtitle: 'Bold top bar & crisp cards',
    patch: {
      layout: 'modern',
      fontStyle: 'sans',
    },
  },
  {
    id: 'classic',
    label: 'Classic Ledger',
    subtitle: 'Structured formal trade rules',
    patch: {
      layout: 'classic',
      fontStyle: 'serif',
    },
  },
  {
    id: 'compact',
    label: 'Compact Mono',
    subtitle: 'High-density clean printout',
    patch: {
      layout: 'compact',
      fontStyle: 'mono',
    },
  },
];

export const ACCENT_COLOR_SWATCHES = [
  { hex: '#FF5A00', name: 'Flame Orange' },
  { hex: '#0F172A', name: 'Ink Slate' },
  { hex: '#1D4ED8', name: 'Cobalt Blue' },
  { hex: '#059669', name: 'Emerald' },
  { hex: '#7C3AED', name: 'Royal Violet' },
  { hex: '#BE123C', name: 'Crimson' },
];

export function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#FF5A00').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  return [255, 90, 0];
}

export function buildPreviewSale(
  state: AppState,
  options?: { invoicePrefix?: string; preferLatest?: boolean }
): Sale {
  const prefix = (options?.invoicePrefix || state.business.invoicePrefix || 'INV').trim() || 'INV';
  const latestSale = state.sales.find((s) => s.status !== 'cancelled' && s.items.length > 0);

  if (options?.preferLatest && latestSale) {
    return {
      ...latestSale,
      number: latestSale.number.includes('-')
        ? `${prefix}-${latestSale.number.split('-').slice(1).join('-')}`
        : latestSale.number,
    };
  }

  const catalogItems = state.products.slice(0, 3);
  const items =
    catalogItems.length > 0
      ? catalogItems.map((p, idx) => {
          const qty = idx === 0 ? 2 : 1;
          const discount = idx === 0 ? Math.min(2, +(p.price * 0.1).toFixed(2)) : 0;
          const total = Math.max(0, +(p.price * qty - discount).toFixed(2));
          return {
            productId: p.id,
            name: p.name,
            sku: p.sku || `SKU-00${idx + 1}`,
            qty,
            unitName: p.unit || 'Piece',
            unitShort: p.unit || 'pc',
            unitFactor: 1,
            baseQty: qty,
            price: p.price,
            cost: p.purchasePrice,
            discount,
            total,
          };
        })
      : [
          {
            productId: 'sample-1',
            name: 'Premium Somali Coffee Beans (1kg)',
            sku: 'COF-101',
            qty: 2,
            unitName: 'Bag',
            unitShort: 'bag',
            unitFactor: 1,
            baseQty: 2,
            price: 18.5,
            cost: 12,
            discount: 2,
            total: 35,
          },
          {
            productId: 'sample-2',
            name: 'Basmati Jasmine Rice (25kg)',
            sku: 'RIC-205',
            qty: 1,
            unitName: 'Sack',
            unitShort: 'sack',
            unitFactor: 1,
            baseQty: 1,
            price: 32,
            cost: 24,
            discount: 0,
            total: 32,
          },
          {
            productId: 'sample-3',
            name: 'Pure Sesame Cooking Oil (5L)',
            sku: 'OIL-308',
            qty: 3,
            unitName: 'Bottle',
            unitShort: 'btl',
            unitFactor: 1,
            baseQty: 3,
            price: 9.5,
            cost: 6.5,
            discount: 0,
            total: 28.5,
          },
        ];

  const subtotal = +items.reduce((s, it) => s + it.price * it.qty, 0).toFixed(2);
  const itemDiscounts = +items.reduce((s, it) => s + (it.discount || 0), 0).toFixed(2);
  const taxableBase = Math.max(0, subtotal - itemDiscounts);
  const taxRate = Number(state.business.taxRate) || 0;
  const tax = taxRate > 0 ? +((taxableBase * taxRate) / 100).toFixed(2) : 0;
  const total = +(taxableBase + tax).toFixed(2);
  const paid = +(total * 0.75).toFixed(2);
  const customer = state.customers[0];

  return {
    id: 'preview-sample-sale',
    number: `${prefix}-2026-0148`,
    date: new Date().toISOString(),
    customerId: customer?.id,
    customerName: customer?.name || 'Amina Hassan Mohamed',
    customerPhone: customer?.phone || '+252 63 442 8810',
    branchId: resolveTargetBranchId(state),
    employee: state.session.name || 'Ahmed Ali',
    items,
    subtotal,
    discount: itemDiscounts,
    tax,
    total,
    paid,
    status: 'partial',
    saleMode: state.prefs.workspaceChannel || 'retail',
    payments: [
      {
        method: 'zaad',
        amount: paid,
        accountId: 'acc-zaad',
        date: new Date().toISOString().slice(0, 10),
      },
    ],
    notes: 'Sample live preview invoice',
  };
}
