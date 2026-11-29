import { Product, WholesalePriceTier } from '@/src/types/store';

export function convertToBaseUnits(qty: number, conversionRate = 1): number {
  const safeQty = Number.isFinite(qty) ? qty : 0;
  const safeRate = Number.isFinite(conversionRate) && conversionRate > 0 ? conversionRate : 1;
  return +(safeQty * safeRate).toFixed(4);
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

export function resolveWholesaleBasePrice(product: Product, orderedBaseQty: number): number {
  if (product.allowQuantityPricing && Array.isArray(product.wholesaleTiers) && product.wholesaleTiers.length > 0) {
    const matched = resolveWholesaleTierForQty(product.wholesaleTiers, orderedBaseQty);
    if (matched && Number.isFinite(Number(matched.unitPrice)) && Number(matched.unitPrice) > 0) {
      return +Number(matched.unitPrice).toFixed(4);
    }
  }
  const baseWs = Number(product.wholesalePrice) > 0 ? Number(product.wholesalePrice) : Number(product.price) || 0;
  return +baseWs.toFixed(4);
}
