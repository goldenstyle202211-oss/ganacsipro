import { Product, WholesalePriceTier } from '@/src/types/store';

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function convertToBaseUnits(qty: number, conversionRate = 1): number {
  const safeQty = Number.isFinite(qty) ? qty : 0;
  const safeRate = Number.isFinite(conversionRate) && conversionRate > 0 ? conversionRate : 1;
  return +(safeQty * safeRate).toFixed(4);
}

export function computeCostPerBaseUnit(purchaseUnitCost: number, purchaseConversionRate = 1): number {
  const safeCost = Math.max(0, Number(purchaseUnitCost) || 0);
  const safeRate = Number.isFinite(purchaseConversionRate) && purchaseConversionRate > 0 ? purchaseConversionRate : 1;
  return +(safeCost / safeRate).toFixed(4);
}

export function computeRetailMargin(
  retailSellingPrice: number,
  costPerBaseUnit: number,
  retailConversionRate = 1
): {
  unitCost: number;
  profit: number;
  marginPct: number;
  markupPct: number;
} {
  const rate = Math.max(0.0001, Number(retailConversionRate) || 1);
  const unitCost = +(Math.max(0, Number(costPerBaseUnit) || 0) * rate).toFixed(4);
  const price = Math.max(0, Number(retailSellingPrice) || 0);
  const profit = +(price - unitCost).toFixed(2);
  const marginPct = price > 0 ? +(((price - unitCost) / price) * 100).toFixed(1) : 0;
  const markupPct = unitCost > 0 ? +(((price - unitCost) / unitCost) * 100).toFixed(1) : 0;
  return { unitCost, profit, marginPct, markupPct };
}

export function computeTaxBreakdown(
  amount: number,
  taxRate: number,
  taxType: 'exclusive' | 'inclusive' | 'none' = 'exclusive',
  applyTax = true
): {
  subtotal: number;
  taxAmount: number;
  total: number;
} {
  const cleanAmount = Math.max(0, Number(amount) || 0);
  const cleanRate = Math.max(0, Number(taxRate) || 0);
  if (!applyTax || taxType === 'none' || cleanRate <= 0) {
    const val = round2(cleanAmount);
    return { subtotal: val, taxAmount: 0, total: val };
  }
  if (taxType === 'inclusive') {
    const taxAmount = round2((cleanAmount * cleanRate) / (100 + cleanRate));
    const subtotal = round2(cleanAmount - taxAmount);
    return { subtotal, taxAmount, total: round2(cleanAmount) };
  }
  const taxAmount = round2((cleanAmount * cleanRate) / 100);
  const total = round2(cleanAmount + taxAmount);
  return { subtotal: round2(cleanAmount), taxAmount, total };
}

export function findWholesaleTierValidationError(tiers: WholesalePriceTier[] | undefined): string | null {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  for (let i = 0; i < sorted.length; i += 1) {
    const cur = sorted[i];
    if (cur.minQty < 1) {
      return `Tier #${i + 1}: Minimum Qty must be at least 1.`;
    }
    if (cur.maxQty !== null && cur.maxQty !== undefined && cur.maxQty < cur.minQty) {
      return `Tier (${cur.minQty}–${cur.maxQty}): Maximum Qty must be greater than or equal to Minimum Qty.`;
    }
    if (i > 0) {
      const prev = sorted[i - 1];
      if (prev.maxQty === null || prev.maxQty === undefined) {
        return `Tier (${prev.minQty}+) is Unlimited and overlaps with Tier (${cur.minQty}+).`;
      }
      if (cur.minQty <= prev.maxQty) {
        return `Tier (${cur.minQty}–${cur.maxQty ?? '∞'}) overlaps with Tier (${prev.minQty}–${prev.maxQty}).`;
      }
    }
  }
  return null;
}

export function resolveWholesaleTierForQty(
  tiers: WholesalePriceTier[] | undefined,
  orderedBaseQty: number
): WholesalePriceTier | undefined {
  if (!Array.isArray(tiers) || tiers.length === 0) return undefined;
  const q = Math.max(0, Number(orderedBaseQty) || 0);
  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  return (
    sorted.find((t) => q >= t.minQty && (t.maxQty === null || t.maxQty === undefined || q <= t.maxQty)) ||
    sorted.filter((t) => q >= t.minQty).pop()
  );
}

export function resolveWholesaleTierWithInfo(
  product: Product,
  orderedBaseQty: number
): { unitPrice: number; tier?: WholesalePriceTier } {
  if (product.allowQuantityPricing && Array.isArray(product.wholesaleTiers) && product.wholesaleTiers.length > 0) {
    const matched = resolveWholesaleTierForQty(product.wholesaleTiers, orderedBaseQty);
    if (matched && Number.isFinite(Number(matched.unitPrice)) && Number(matched.unitPrice) > 0) {
      return { unitPrice: +Number(matched.unitPrice).toFixed(4), tier: matched };
    }
  }
  const baseWs = Number(product.wholesalePrice) > 0 ? Number(product.wholesalePrice) : Number(product.price) || 0;
  return { unitPrice: +baseWs.toFixed(4) };
}

export function resolveWholesaleBasePrice(product: Product, orderedBaseQty: number): number {
  return resolveWholesaleTierWithInfo(product, orderedBaseQty).unitPrice;
}
