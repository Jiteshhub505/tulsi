import { Coupon, Order } from "@/db/models";
import {
  BUILTIN_BOGO_CODE,
  DEFAULT_BOGO_PRICE,
  CartLikeItem,
  calculateBogoCartAdjustment,
} from "./bogo";

export interface EvaluateCouponParams {
  code: string;
  items: CartLikeItem[];
  subtotal: number;
  phone?: string;
  incrementUsage?: boolean;
}

export interface EvaluateCouponResult {
  valid: boolean;
  status?: number;
  message: string;
  code?: string;
  discountType?: "percentage" | "flat" | "bogo";
  discountValue?: number;
  discountAmount: number;
  isBogo?: boolean;
  bogoPrice?: number;
  applicableProductKeyword?: string;
  deliveredPainOilQty?: number;
  freeQty?: number;
}

export async function evaluateCartCoupon({
  code,
  items,
  subtotal,
  phone = "",
  incrementUsage = false,
}: EvaluateCouponParams): Promise<EvaluateCouponResult> {
  const cleanCode = (code || "").toString().trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, status: 400, message: "Please enter a coupon code", discountAmount: 0 };
  }

  const cleanPhone = phone ? phone.toString().replace(/\D/g, "").slice(-10) : "";

  if (cleanPhone) {
    const existingOrder = await Order.findOne({
      couponCode: cleanCode,
      "shippingDetails.phone": new RegExp(cleanPhone + "$"),
      order_status: { $in: ["created", "paid"] },
    });
    if (existingOrder) {
      return {
        valid: false,
        status: 400,
        message: `Coupon '${cleanCode}' has already been used on mobile number +91 ${cleanPhone}. Each coupon is valid only once per phone number.`,
        discountAmount: 0,
      };
    }
  }

  // Built-in fallback: KRISH10 (10% OFF)
  if (cleanCode === "KRISH10") {
    const discountAmount = Math.round(Number(subtotal) * 0.1);
    return {
      valid: true,
      code: "KRISH10",
      discountType: "percentage",
      discountValue: 10,
      discountAmount,
      message: "Coupon 'KRISH10' applied (10% OFF)!",
    };
  }

  // Check DB coupon first (so admin can override/disable/customize PAINBOGO if desired)
  const coupon = await Coupon.findOne({ code: cleanCode });

  // Built-in fallback: PAINBOGO (Buy 1 Get 1 Free on Pain Oil @ ₹899 for 2 bottles)
  if (!coupon && cleanCode === BUILTIN_BOGO_CODE) {
    const bogo = calculateBogoCartAdjustment(items, DEFAULT_BOGO_PRICE, "pain");
    if (!bogo.hasEligibleItem) {
      return {
        valid: false,
        status: 400,
        message: `Coupon '${BUILTIN_BOGO_CODE}' is only valid on Ayur Shakti Pain Oil! Please add Pain Oil to your cart.`,
        discountAmount: 0,
      };
    }
    return {
      valid: true,
      code: BUILTIN_BOGO_CODE,
      discountType: "bogo",
      discountValue: DEFAULT_BOGO_PRICE,
      discountAmount: bogo.discountAmount,
      isBogo: true,
      bogoPrice: DEFAULT_BOGO_PRICE,
      applicableProductKeyword: "pain",
      deliveredPainOilQty: bogo.deliveredPainOilQty,
      freeQty: bogo.freeQty,
      message: `Buy 1 Get 1 Free applied! You get ${bogo.deliveredPainOilQty} Pain Oil bottles for ₹${DEFAULT_BOGO_PRICE}!`,
    };
  }

  if (!coupon) {
    return {
      valid: false,
      status: 400,
      message: `Coupon code '${cleanCode}' is invalid`,
      discountAmount: 0,
    };
  }

  if (!coupon.isActive) {
    return {
      valid: false,
      status: 400,
      message: `Coupon '${cleanCode}' is currently disabled`,
      discountAmount: 0,
    };
  }

  if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
    return {
      valid: false,
      status: 400,
      message: `Coupon '${cleanCode}' has expired`,
      discountAmount: 0,
    };
  }

  if (cleanPhone && coupon.usedPhones && coupon.usedPhones.includes(cleanPhone)) {
    return {
      valid: false,
      status: 400,
      message: `Coupon '${cleanCode}' has already been used on mobile number +91 ${cleanPhone}. Each coupon is valid only once per phone number.`,
      discountAmount: 0,
    };
  }

  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    return {
      valid: false,
      status: 400,
      message: `Coupon '${cleanCode}' usage limit has been reached`,
      discountAmount: 0,
    };
  }

  if (coupon.minOrderAmount && Number(subtotal) < coupon.minOrderAmount) {
    return {
      valid: false,
      status: 400,
      message: `Minimum order amount of ₹${coupon.minOrderAmount} required for coupon '${cleanCode}'`,
      discountAmount: 0,
    };
  }

  let discountAmount = 0;
  let isBogo = false;
  let bogoPrice: number | undefined;
  let applicableProductKeyword: string | undefined;
  let deliveredPainOilQty: number | undefined;
  let freeQty: number | undefined;
  let message = "";

  if (coupon.discountType === "bogo") {
    isBogo = true;
    bogoPrice = coupon.bogoPrice || coupon.discountValue || DEFAULT_BOGO_PRICE;
    applicableProductKeyword = coupon.applicableProductKeyword || "pain";

    const bogo = calculateBogoCartAdjustment(items, bogoPrice, applicableProductKeyword);
    if (!bogo.hasEligibleItem) {
      return {
        valid: false,
        status: 400,
        message: `Coupon '${coupon.code}' is only valid on Pain Oil! Please add Pain Oil to your cart.`,
        discountAmount: 0,
      };
    }
    discountAmount = bogo.discountAmount;
    deliveredPainOilQty = bogo.deliveredPainOilQty;
    freeQty = bogo.freeQty;
    message = `Buy 1 Get 1 Free applied! You get ${bogo.deliveredPainOilQty} Pain Oil bottles for ₹${bogoPrice}!`;
  } else if (coupon.discountType === "percentage") {
    let calculated = (Number(subtotal) * coupon.discountValue) / 100;
    if (coupon.maxDiscount && calculated > coupon.maxDiscount) {
      calculated = coupon.maxDiscount;
    }
    discountAmount = Math.round(calculated);
    message = `Coupon '${coupon.code}' applied successfully (-₹${discountAmount})!`;
  } else {
    discountAmount = Math.min(Number(subtotal), coupon.discountValue);
    message = `Coupon '${coupon.code}' applied successfully (-₹${discountAmount})!`;
  }

  if (incrementUsage) {
    await Coupon.findByIdAndUpdate(coupon._id, {
      $inc: { usedCount: 1 },
      ...(cleanPhone ? { $addToSet: { usedPhones: cleanPhone } } : {}),
    });
  }

  return {
    valid: true,
    code: coupon.code,
    discountType: coupon.discountType,
    discountValue: coupon.discountValue,
    discountAmount,
    isBogo,
    bogoPrice,
    applicableProductKeyword,
    deliveredPainOilQty,
    freeQty,
    message,
  };
}
