export const BUILTIN_BOGO_CODE = "BOGO";
export const DEFAULT_BOGO_PRICE = 899;

export interface CartLikeItem {
  productId?: string | number;
  name?: string;
  title?: string;
  price: number;
  discountPrice?: number | null;
  quantity: number;
}

/**
 * Checks whether a product is the Pain Oil eligible for the BOGO offer.
 */
export function isPainOilProduct(
  product?: { name?: string | null; title?: string | null } | null,
  keyword?: string | null
): boolean {
  if (!product) return false;
  const text = `${product.name || ""} ${product.title || ""}`.toLowerCase();
  if (keyword && keyword.trim()) {
    return text.includes(keyword.trim().toLowerCase());
  }
  return text.includes("pain") || text.includes("ayur shakti") || text.includes("pain oil");
}

/**
 * Standard unit price before coupon (10% multi-buy discount when qty >= 2).
 */
export function getStandardUnitPrice(basePrice: number, quantity: number): number {
  return quantity >= 2 ? Math.round(basePrice * 0.9) : basePrice;
}

export interface BogoCalculationResult {
  hasEligibleItem: boolean;
  /** Net change to subtotal: positive = savings, negative = surcharge (e.g. -200 when 1x ₹699 becomes 2x for ₹899) */
  discountAmount: number;
  /** Final subtotal after BOGO pricing */
  adjustedSubtotal: number;
  /** Total Pain Oil bottles the customer receives (e.g. 2 when qty=1) */
  deliveredPainOilQty: number;
  /** Free bottles added */
  freeQty: number;
  bogoPrice: number;
}

/**
 * Computes BOGO pricing for Pain Oil items in the cart.
 * - Qty 1 (₹699) -> Customer pays ₹899 and receives 2 bottles (+1 FREE).
 * - Qty 2 (₹1,258) -> Customer pays ₹899 and receives 2 bottles.
 * - Qty N >= 2 -> Each pair of 2 costs bogoPrice (₹899); any odd remainder uses basePrice.
 */
export function calculateBogoCartAdjustment(
  items: CartLikeItem[],
  bogoPrice: number = DEFAULT_BOGO_PRICE,
  keyword?: string | null
): BogoCalculationResult {
  let standardSubtotal = 0;
  let adjustedSubtotal = 0;
  let hasEligibleItem = false;
  let deliveredPainOilQty = 0;
  let freeQty = 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty === 0) continue;

    const basePrice = item.discountPrice ?? item.price;
    const standardLine = getStandardUnitPrice(basePrice, qty) * qty;
    standardSubtotal += standardLine;

    if (isPainOilProduct(item, keyword)) {
      hasEligibleItem = true;
      if (qty === 1) {
        adjustedSubtotal += bogoPrice;
        deliveredPainOilQty += 2;
        freeQty += 1;
      } else {
        const pairs = Math.floor(qty / 2);
        const remainder = qty % 2;
        adjustedSubtotal += pairs * bogoPrice + remainder * basePrice;
        deliveredPainOilQty += qty;
      }
    } else {
      adjustedSubtotal += standardLine;
    }
  }

  return {
    hasEligibleItem,
    discountAmount: standardSubtotal - adjustedSubtotal,
    adjustedSubtotal,
    deliveredPainOilQty,
    freeQty,
    bogoPrice,
  };
}

/**
 * Returns the effective delivered quantity for a specific cart item when BOGO is active.
 */
export function getEffectiveDeliveredQuantity(
  item: CartLikeItem,
  isBogoActive: boolean,
  keyword?: string | null
): number {
  if (isBogoActive && item.quantity === 1 && isPainOilProduct(item, keyword)) {
    return 2;
  }
  return item.quantity;
}
