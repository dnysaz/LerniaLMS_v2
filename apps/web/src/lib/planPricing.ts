export type PlanPricingInput = {
  pricePerStudent: number;
  maxStudents: number;
  taxPercentage?: number | null;
  discountPercentage?: number | null;
};

export type PlanBreakdown = {
  /** Students covered by the plan (minimum 1). */
  students: number;
  /** Billing period in months (minimum 1). */
  months: number;
  /** Base price per student per month, before tax and discount. */
  unitPrice: number;
  /** unitPrice × students × months, before tax and discount. */
  subtotal: number;
  /** Discount amount, calculated from the subtotal. */
  discount: number;
  afterDiscount: number;
  /** Tax amount, calculated from the discounted subtotal. */
  tax: number;
  /** Final amount charged by Midtrans: afterDiscount + tax. */
  total: number;
  /** Final amount per student per month, useful for display. */
  finalUnitPrice: number;
};

/**
 * Single source of truth for plan pricing on the web app.
 *
 * Keep this in sync with PaymentsService.createSnapToken/confirmPayment:
 * discount is applied to the subtotal first, then tax is applied to the
 * discounted subtotal. Tax/discount must never be applied twice.
 */
export function planBreakdown(
  plan: PlanPricingInput,
  monthsInput: number,
): PlanBreakdown {
  const months = Math.max(1, Math.round(Number(monthsInput) || 1));
  const students = Math.max(1, Math.round(plan.maxStudents || 1));
  const unitPrice = Math.max(0, Number(plan.pricePerStudent) || 0);
  const units = students * months;

  const subtotal = Math.round(unitPrice * units);
  const discount = Math.round(
    (subtotal * (Number(plan.discountPercentage) || 0)) / 100,
  );
  const afterDiscount = subtotal - discount;
  const tax = Math.round(
    (afterDiscount * (Number(plan.taxPercentage) || 0)) / 100,
  );
  const total = afterDiscount + tax;

  return {
    students,
    months,
    unitPrice,
    subtotal,
    discount,
    afterDiscount,
    tax,
    total,
    finalUnitPrice: units > 0 ? Math.round(total / units) : 0,
  };
}
