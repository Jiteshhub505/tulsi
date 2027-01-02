export const PREPAID_DISCOUNT_PERCENT = 0.05;

/**
 * Calculates the extra 5% discount for prepaid (Razorpay) orders.
 * Applied on the net product amount after coupon & coin discounts (excluding shipping).
 */
export function getPrepaidDiscount(amountAfterDiscounts: number): number {
  const safe = Math.max(0, Number(amountAfterDiscounts) || 0);
  if (safe <= 1) return 0;
  return Math.round(safe * PREPAID_DISCOUNT_PERCENT);
}
