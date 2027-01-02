import connectDB from "@/db/mongoose";
import { Cart, CartItem, Product } from "@/db/models";
import { getCartUserId } from "@/lib/cart/getCartUserId";
import { evaluateCartCoupon } from "@/lib/coupons/serverCoupon";
import { getStandardUnitPrice } from "@/lib/coupons/bogo";
import { getActivePriorOrdersCount, getMaxRedeemableCoins } from "@/lib/coins";
import { getPrepaidDiscount } from "@/lib/pricing";
import Razorpay from "razorpay";

export const POST = async (req: Request) => {
  await connectDB();
  const userId = await getCartUserId();

  try {
    const body = await req.json().catch(() => ({}));
    const { couponCode = "", coinsToUse = 0, phone = "" } = body;

    const cart = await Cart.findOne({ userId, status: "active" });
    if (!cart) {
      return Response.json({ success: false, message: "Cart not found" }, { status: 404 });
    }

    const cartItems = await CartItem.find({ cartId: cart.id });
    if (cartItems.length === 0) {
      return Response.json({ success: false, message: "Cart is empty" }, { status: 404 });
    }

    const products = await Product.find({
      _id: { $in: cartItems.map((item) => item.productId) },
    });

    const productsById = new Map(products.map((p) => [p.id, p]));
    const cartItemsWithMeta = cartItems.map((item) => {
      const p: any = productsById.get(item.productId);
      return {
        productId: item.productId,
        name: p?.name,
        title: p?.title,
        price: p?.price ?? 0,
        discountPrice: p?.discountPrice ?? null,
        quantity: item.quantity,
      };
    });

    const subtotal = cartItemsWithMeta.reduce((sum, item) => {
      const basePrice = item.discountPrice ?? item.price;
      const effectiveUnitPrice = getStandardUnitPrice(basePrice, item.quantity);
      return sum + effectiveUnitPrice * item.quantity;
    }, 0);

    const safeCoupon = typeof couponCode === "string" ? couponCode.trim().toUpperCase() : "";
    let discount = 0;
    const cleanPhone = phone ? phone.toString().replace(/\D/g, "").slice(-10) : "";

    if (safeCoupon) {
      const couponResult = await evaluateCartCoupon({
        code: safeCoupon,
        items: cartItemsWithMeta,
        subtotal,
        phone: cleanPhone,
        incrementUsage: false,
      });
      if (!couponResult.valid) {
        return Response.json(
          { status: couponResult.status || 400, message: couponResult.message, success: false },
          { status: couponResult.status || 400 }
        );
      }
      discount = couponResult.discountAmount;
    }
    const subtotalAfterCoupon = subtotal - discount;

    let coinDiscount = 0;
    const requestedCoins = Math.max(0, Math.floor(Number(coinsToUse) || 0));
    if (requestedCoins > 0 && cleanPhone.length === 10) {
      const { CoinWallet } = await import("@/db/models");
      const [wallet, priorOrders] = await Promise.all([
        CoinWallet.findOne({ phone: cleanPhone }),
        getActivePriorOrdersCount(cleanPhone),
      ]);
      const maxAllowed = getMaxRedeemableCoins(subtotalAfterCoupon);
      if (priorOrders >= 1 && wallet && wallet.balance > 0 && maxAllowed > 0) {
        const usable = Math.min(requestedCoins, wallet.balance, maxAllowed);
        coinDiscount = usable;
      }
    }

    const netAfterCoins = Math.max(0, subtotalAfterCoupon - coinDiscount);
    const prepaidDiscount = getPrepaidDiscount(netAfterCoins);
    const amount = Math.max(1, netAfterCoins - prepaidDiscount);

    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return Response.json(
        {
          success: false,
          message: "Razorpay credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are missing in environment variables.",
        },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(amount * 100), // convert to paisa
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
    });

    return Response.json({
      success: true,
      keyId,
      id: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      prepaidDiscount,
    });
  } catch (error: any) {
    console.error("INITIATE_PAYMENT_ERROR", error);
    const isAuthError =
      error?.statusCode === 401 ||
      error?.error?.code === "BAD_REQUEST_ERROR" ||
      error?.error?.description?.toLowerCase().includes("auth");

    const message = isAuthError
      ? "Razorpay authentication failed. Please check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your .env configuration."
      : error?.error?.description || error?.message || "Failed to initiate payment";

    return Response.json({ success: false, message }, { status: isAuthError ? 400 : 500 });
  }
};
