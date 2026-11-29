import {
  LandedCostAllocationMethod,
  Purchase,
  PurchaseOrderStatus,
  PurchasePaymentStatus,
  StockReceivingStatus,
} from '@/src/types/store';

export interface ComputedPurchaseLineInput {
  productId: string;
  orderedQty: number;
  receivedQty: number;
  bonusQty: number;
  damagedQty: number;
  conversionFactor: number;
  buyPrice: number;
  catalogCost: number;
  discountMode: 'amount' | 'percent';
  discountValue: number;
  taxMode: 'amount' | 'percent';
  taxValue: number;
}

export interface ComputedPurchaseLineResult {
  orderedQty: number;
  receivedQty: number;
  remainingQty: number;
  bonusQty: number;
  damagedQty: number;
  shortageQty: number;
  conversionFactor: number;
  orderedBaseQty: number;
  receivedBaseQty: number;
  bonusBaseQty: number;
  remainingBaseQty: number;
  effectiveStockBaseQty: number;
  buyPrice: number;
  catalogCost: number;
  unitDiscount: number;
  unitTax: number;
  netUnitCost: number;
  rowGrossTotal: number;
  rowTotalDiscount: number;
  rowTotalTax: number;
  rowTotalCost: number;
  allocatedLandedCost: number;
  finalCostPerBaseUnit: number;
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function round4(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 10000) / 10000;
}

/**
 * Payment status is always computed automatically from paid vs grandTotal.
 */
export function computePurchasePaymentStatus(paid: number, total: number): PurchasePaymentStatus {
  const cleanTotal = Math.max(0, round2(total));
  const cleanPaid = Math.max(0, round2(paid));
  if (cleanTotal <= 0) return cleanPaid > 0 ? 'paid' : 'unpaid';
  if (cleanPaid >= cleanTotal - 0.01) return 'paid';
  if (cleanPaid > 0.009) return 'partial';
  return 'unpaid';
}

/**
 * Maps separated PO + Receiving + Payment statuses to legacy `Purchase['status']`
 * so mobile screens, branch filters, and legacy reports keep working seamlessly.
 */
export function deriveLegacyPurchaseStatus(opts: {
  poStatus: PurchaseOrderStatus;
  receivingStatus: StockReceivingStatus;
  paymentStatus: PurchasePaymentStatus;
}): Purchase['status'] {
  if (opts.receivingStatus === 'stock_posted' || opts.poStatus === 'fully_received' || opts.poStatus === 'closed') {
    return 'received';
  }
  if (opts.poStatus === 'draft') return 'draft';
  if (opts.receivingStatus === 'partially_received' || opts.poStatus === 'partially_received') {
    return 'partial';
  }
  if (opts.paymentStatus === 'partial') return 'partial';
  if (opts.paymentStatus === 'unpaid' && opts.poStatus !== 'ordered' && opts.poStatus !== 'approved') {
    return 'unpaid';
  }
  return 'ordered';
}

export function computePurchaseLineBase(input: ComputedPurchaseLineInput): ComputedPurchaseLineResult {
  const orderedQty = Math.max(0, round4(input.orderedQty));
  const receivedQty = Math.max(0, Math.min(orderedQty > 0 ? orderedQty : Infinity, round4(input.receivedQty)));
  const bonusQty = Math.max(0, round4(input.bonusQty));
  const damagedQty = Math.max(0, Math.min(receivedQty, round4(input.damagedQty)));
  const remainingQty = Math.max(0, round4(orderedQty - receivedQty));
  const shortageQty = remainingQty;
  const factor = Math.max(0.0001, round4(input.conversionFactor || 1));

  const orderedBaseQty = round4(orderedQty * factor);
  const receivedBaseQty = round4(receivedQty * factor);
  const bonusBaseQty = round4(bonusQty * factor);
  const remainingBaseQty = round4(remainingQty * factor);
  // Effective sellable stock if received/bonus is entered, else ordered base qty for planning preview
  const billableQty = orderedQty > 0 ? orderedQty : receivedQty;
  const effectiveStockBaseQty = round4(((receivedQty > 0 || bonusQty > 0 ? Math.max(0, receivedQty - damagedQty) + bonusQty : billableQty)) * factor);

  const buyPrice = Math.max(0, Number(input.buyPrice) || 0);
  const catalogCost = Math.max(0, Number(input.catalogCost) || 0);
  const rawDisc = Math.max(0, Number(input.discountValue) || 0);
  const unitDiscRaw = input.discountMode === 'percent' ? buyPrice * (Math.min(100, rawDisc) / 100) : rawDisc;
  const unitDiscount = Math.min(buyPrice, round2(unitDiscRaw));
  const discountedUnit = Math.max(0, buyPrice - unitDiscount);

  const rawTax = Math.max(0, Number(input.taxValue) || 0);
  const unitTax = input.taxMode === 'percent' ? round2(discountedUnit * (rawTax / 100)) : round2(rawTax);
  const netUnitCost = round2(discountedUnit + unitTax);

  const costBasisQty = orderedQty;
  const rowGrossTotal = round2(buyPrice * costBasisQty);
  const rowTotalDiscount = round2(unitDiscount * costBasisQty);
  const rowTotalTax = round2(unitTax * costBasisQty);
  const rowTotalCost = round2(netUnitCost * costBasisQty);

  const denomBaseUnits = Math.max(1, effectiveStockBaseQty || orderedBaseQty || 1);
  const finalCostPerBaseUnit = round4(rowTotalCost / denomBaseUnits);

  return {
    orderedQty,
    receivedQty,
    remainingQty,
    bonusQty,
    damagedQty,
    shortageQty,
    conversionFactor: factor,
    orderedBaseQty,
    receivedBaseQty,
    bonusBaseQty,
    remainingBaseQty,
    effectiveStockBaseQty,
    buyPrice,
    catalogCost,
    unitDiscount,
    unitTax,
    netUnitCost,
    rowGrossTotal,
    rowTotalDiscount,
    rowTotalTax,
    rowTotalCost,
    allocatedLandedCost: 0,
    finalCostPerBaseUnit,
  };
}

export function allocateLandedCosts<T extends ComputedPurchaseLineResult>(
  lines: T[],
  totalLandedCost: number,
  method: LandedCostAllocationMethod = 'by_value'
): T[] {
  const cleanLanded = Math.max(0, round2(totalLandedCost));
  if (lines.length === 0 || cleanLanded <= 0) {
    return lines.map((line) => {
      const denom = Math.max(1, line.effectiveStockBaseQty || line.orderedBaseQty || 1);
      return {
        ...line,
        allocatedLandedCost: 0,
        finalCostPerBaseUnit: round4(line.rowTotalCost / denom),
      };
    });
  }

  const weights = lines.map((l) => {
    if (method === 'by_quantity') {
      return Math.max(0, l.effectiveStockBaseQty || l.orderedBaseQty || l.orderedQty);
    }
    if (method === 'equal') {
      return 1;
    }
    return Math.max(0, l.rowTotalCost);
  });

  const weightSum = weights.reduce((a, b) => a + b, 0);
  let distributed = 0;

  return lines.map((line, idx) => {
    const isLast = idx === lines.length - 1;
    const share =
      weightSum > 0
        ? isLast
          ? round2(Math.max(0, cleanLanded - distributed))
          : round2((cleanLanded * weights[idx]) / weightSum)
        : isLast
        ? round2(Math.max(0, cleanLanded - distributed))
        : round2(cleanLanded / lines.length);
    if (!isLast) distributed = round2(distributed + share);

    const denom = Math.max(1, line.effectiveStockBaseQty || line.orderedBaseQty || 1);
    const finalCostPerBaseUnit = round4((line.rowTotalCost + share) / denom);
    return {
      ...line,
      allocatedLandedCost: share,
      finalCostPerBaseUnit,
    };
  });
}

export interface PurchaseSummaryInput {
  lines: ComputedPurchaseLineResult[];
  orderDiscountMode: 'amount' | 'percent';
  orderDiscountValue: number;
  orderTaxMode: 'amount' | 'percent';
  orderTaxValue: number;
  shipping: number;
  customsDuty: number;
  handlingCharges: number;
  otherExpenses: number;
  landedCostMethod: LandedCostAllocationMethod;
  amountPaid: number;
}

export interface PurchaseSummaryResult {
  grossSubtotal: number;
  totalItemDiscount: number;
  additionalOrderDiscount: number;
  totalItemTax: number;
  orderTaxAmount: number;
  totalTax: number;
  shippingAmount: number;
  customsDutyAmount: number;
  handlingChargesAmount: number;
  otherExpensesAmount: number;
  totalLandedCost: number;
  grandTotal: number;
  amountPaid: number;
  balancePayable: number;
  paymentStatus: PurchasePaymentStatus;
  orderedBaseUnits: number;
  receivedBaseUnits: number;
  bonusBaseUnits: number;
  remainingBaseUnits: number;
  allocatedLines: ComputedPurchaseLineResult[];
}

export function computePurchaseSummary(input: PurchaseSummaryInput): PurchaseSummaryResult {
  const grossSubtotal = round2(input.lines.reduce((s, r) => s + r.rowGrossTotal, 0));
  const totalItemDiscount = round2(input.lines.reduce((s, r) => s + r.rowTotalDiscount, 0));
  const totalItemTax = round2(input.lines.reduce((s, r) => s + r.rowTotalTax, 0));
  const netAfterItems = Math.max(0, round2(grossSubtotal - totalItemDiscount));

  const rawDisc = Math.max(0, Number(input.orderDiscountValue) || 0);
  const additionalOrderDiscount =
    input.orderDiscountMode === 'percent'
      ? round2(netAfterItems * (Math.min(100, rawDisc) / 100))
      : round2(Math.min(netAfterItems, rawDisc));

  const taxableBase = Math.max(0, round2(netAfterItems - additionalOrderDiscount));
  const rawTax = Math.max(0, Number(input.orderTaxValue) || 0);
  const orderTaxAmount =
    input.orderTaxMode === 'percent' ? round2(taxableBase * (rawTax / 100)) : round2(rawTax);

  const totalTax = round2(totalItemTax + orderTaxAmount);
  const shippingAmount = Math.max(0, round2(input.shipping));
  const customsDutyAmount = Math.max(0, round2(input.customsDuty));
  const handlingChargesAmount = Math.max(0, round2(input.handlingCharges));
  const otherExpensesAmount = Math.max(0, round2(input.otherExpenses));
  const totalLandedCost = round2(
    shippingAmount + customsDutyAmount + handlingChargesAmount + otherExpensesAmount
  );

  const grandTotal = Math.max(
    0,
    round2(netAfterItems - additionalOrderDiscount + totalTax + totalLandedCost)
  );
  const amountPaid = Math.min(grandTotal, Math.max(0, round2(input.amountPaid)));
  const balancePayable = Math.max(0, round2(grandTotal - amountPaid));
  const paymentStatus = computePurchasePaymentStatus(amountPaid, grandTotal);

  const orderedBaseUnits = round2(input.lines.reduce((s, r) => s + r.orderedBaseQty, 0));
  const receivedBaseUnits = round2(input.lines.reduce((s, r) => s + r.receivedBaseQty, 0));
  const bonusBaseUnits = round2(input.lines.reduce((s, r) => s + r.bonusBaseQty, 0));
  const remainingBaseUnits = round2(input.lines.reduce((s, r) => s + r.remainingBaseQty, 0));

  const allocatedLines = allocateLandedCosts(input.lines, totalLandedCost, input.landedCostMethod);

  return {
    grossSubtotal,
    totalItemDiscount,
    additionalOrderDiscount,
    totalItemTax,
    orderTaxAmount,
    totalTax,
    shippingAmount,
    customsDutyAmount,
    handlingChargesAmount,
    otherExpensesAmount,
    totalLandedCost,
    grandTotal,
    amountPaid,
    balancePayable,
    paymentStatus,
    orderedBaseUnits,
    receivedBaseUnits,
    bonusBaseUnits,
    remainingBaseUnits,
    allocatedLines,
  };
}
