import connectDB from "@/db/mongoose";
import { Order, OrderItem, Cart, CartItem, Product } from "@/db/models";
import { getCartUserId } from "@/lib/cart/getCartUserId";
import { evaluateCartCoupon } from "@/lib/coupons/serverCoupon";
import { getEffectiveDeliveredQuantity, getStandardUnitPrice } from "@/lib/coupons/bogo";
import { getActivePriorOrdersCount, getMaxRedeemableCoins } from "@/lib/coins";
import { getPrepaidDiscount } from "@/lib/pricing";
import crypto from "crypto";

export const POST = async (req: Request) => {
  await connectDB();
  const userId = await getCartUserId();

  try {
    const body = await req.json().catch(() => ({}));
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      shippingDetails,
      paymentMethod = "razorpay",
      couponCode = "",
      coinsToUse = 0,
    } = body;

    // Verify signature
    const generated_signature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(razorpay_order_id + "|" + razorpay_payment_id)
      .digest("hex");

    if (generated_signature !== razorpay_signature) {
      return Response.json({ success: false, message: "Payment verification failed: invalid signature" }, { status: 400 });
    }

    const cart = await Cart.findOne({ userId, status: "active" });
    if (!cart) {
      return Response.json({ success: false, message: "Cart not found" }, { status: 404 });
    }

    const cartItems = await CartItem.find({ cartId: cart.id });
    if (cartItems.length === 0) {
      return Response.json({ success: false, message: "Cart is empty" }, { status: 400 });
    }

    const products = await Product.find({
      _id: { $in: cartItems.map((item) => item.productId) },
    });
    const priceById = new Map(
      products.map((p) => [p.id, p.discountPrice ?? p.price]),
    );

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
    let isBogoCoupon = false;
    let bogoKeyword: string | undefined;
    const phone = shippingDetails?.phone || "";
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);

    if (safeCoupon) {
      const couponResult = await evaluateCartCoupon({
        code: safeCoupon,
        items: cartItemsWithMeta,
        subtotal,
        phone: cleanPhone,
        incrementUsage: true,
      });
      if (couponResult.valid) {
        discount = couponResult.discountAmount;
        isBogoCoupon = Boolean(couponResult.isBogo);
        bogoKeyword = couponResult.applicableProductKeyword;
      }
    }
    const subtotalAfterCoupon = subtotal - discount;

    // Apply Tulsi Coins (only from 2nd non-cancelled order onwards, capped at 5% of product price)
    let coinDiscount = 0;
    let validatedCoinsUsed = 0;
    const requestedCoins = Math.max(0, Math.floor(Number(coinsToUse) || 0));

    if (requestedCoins > 0 && cleanPhone.length === 10) {
      const CoinWallet = (await import("@/db/models")).CoinWallet;
      const [wallet, priorOrders] = await Promise.all([
        CoinWallet.findOne({ phone: cleanPhone }),
        getActivePriorOrdersCount(cleanPhone),
      ]);
      const maxAllowed = getMaxRedeemableCoins(subtotalAfterCoupon);
      if (priorOrders >= 1 && wallet && wallet.balance > 0 && maxAllowed > 0) {
        const usable = Math.min(requestedCoins, wallet.balance, maxAllowed);
        if (usable > 0) {
          coinDiscount = usable;
          validatedCoinsUsed = usable;
        }
      }
    }

    const orderId = `rzp_${razorpay_order_id.replace("order_", "")}`;

    // Atomically deduct redeemed coins before creating order to prevent double-spend
    if (cleanPhone.length === 10 && validatedCoinsUsed > 0) {
      const CoinWallet = (await import("@/db/models")).CoinWallet;
      const deducted = await CoinWallet.findOneAndUpdate(
        { phone: cleanPhone, balance: { $gte: validatedCoinsUsed } },
        {
          $inc: { balance: -validatedCoinsUsed, totalSpent: validatedCoinsUsed },
          $push: {
            history: {
              type: "order_redeem",
              amount: -validatedCoinsUsed,
              orderId,
              description: `🪙 Redeemed on Order #${orderId}`,
              date: new Date(),
            },
          },
        },
        { new: true }
      );
      if (!deducted) {
        validatedCoinsUsed = 0;
        coinDiscount = 0;
      }
    }

    const netAfterCoins = Math.max(0, subtotalAfterCoupon - coinDiscount);
    const prepaidDiscount = getPrepaidDiscount(netAfterCoins);
    const amount = Math.max(1, netAfterCoins - prepaidDiscount);
    const earnedCoins = cleanPhone.length === 10 ? Math.floor(Math.random() * 11) + 10 : 0;

    const order = await Order.create({
      order_id: orderId,
      user_id: userId,
      amount,
      currency: "INR",
      order_status: "paid",
      shippingDetails,
      paymentMethod,
      couponCode: safeCoupon,
      coinsUsed: validatedCoinsUsed,
      coinDiscount: coinDiscount,
      coinsEarned: earnedCoins,
      coinsReverted: false,
      prepaidDiscount,
    });

    // Award bonus coins atomically (create wallet for guest phone if not yet registered)
    if (cleanPhone.length === 10 && earnedCoins > 0) {
      const CoinWallet = (await import("@/db/models")).CoinWallet;
      await CoinWallet.findOneAndUpdate(
        { phone: cleanPhone },
        {
          $inc: { balance: earnedCoins, totalEarned: earnedCoins },
          $push: {
            history: {
              type: "order_earn",
              amount: earnedCoins,
              orderId,
              description: `🌿 ${earnedCoins} Bonus Tulsi Coins on Order #${orderId}`,
              date: new Date(),
            },
          },
          $setOnInsert: { phone: cleanPhone, isPhoneVerified: false, totalSpent: 0 },
        },
        { upsert: true, new: true }
      );
    }

    const resolvedOrderItems = cartItemsWithMeta.map((item) => ({
      order_id: orderId,
      product_id: item.productId,
      price: priceById.get(item.productId) ?? 0,
      quantity: getEffectiveDeliveredQuantity(item, isBogoCoupon, bogoKeyword),
    }));

    await OrderItem.insertMany(resolvedOrderItems);

    // Automatically decrement product inventory stock only for numeric stock values
    for (const item of resolvedOrderItems) {
      if (item.product_id && item.quantity > 0) {
        await Product.updateOne(
          { _id: item.product_id, inStock: { $type: "number" } },
          { $inc: { inStock: -item.quantity } }
        );
      }
    }

    cart.status = "completed";
    await cart.save();

    // Fire server-side Meta CAPI Purchase event (deduplicates with browser via purchase_${orderId})
    try {
      const { sendMetaCapiEvent } = await import("@/lib/meta-capi");
      const nameParts = (shippingDetails?.fullName || "").trim().split(" ");
      sendMetaCapiEvent({
        eventName: "Purchase",
        eventId: `purchase_${orderId}`,
        customData: {
          value: amount,
          currency: "INR",
          content_ids: resolvedOrderItems.map((i) => String(i.product_id)),
          content_type: "product",
          order_id: orderId,
          num_items: resolvedOrderItems.reduce((sum, i) => sum + (i.quantity || 1), 0),
          contents: resolvedOrderItems.map((i) => ({
            id: String(i.product_id),
            quantity: i.quantity || 1,
            item_price: i.price || 0,
          })),
        },
        userData: {
          email: shippingDetails?.email,
          phone: shippingDetails?.phone,
          firstName: nameParts[0],
          lastName: nameParts.slice(1).join(" "),
          city: shippingDetails?.city,
          state: shippingDetails?.state,
          zip: shippingDetails?.pinCode,
          country: "in",
          externalId: userId,
        },
      }).catch(() => {});
    } catch {
      // Non-blocking
    }

    return Response.json({
      order,
      success: true,
      message: "Order placed successfully",
    });
  } catch (error) {
    console.error("VERIFY_PAYMENT_ERROR", error);
    return Response.json({ success: false, message: "Failed to place order" }, { status: 500 });
  }
};
