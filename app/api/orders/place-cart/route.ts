import connectDB from "@/db/mongoose";
import { Cart, CartItem, Order, OrderItem, Product } from "@/db/models";
import { getCartUserId } from "@/lib/cart/getCartUserId";
import { evaluateCartCoupon } from "@/lib/coupons/serverCoupon";
import { getEffectiveDeliveredQuantity, getStandardUnitPrice } from "@/lib/coupons/bogo";

export const POST = async (req: Request) => {
  await connectDB();
  const userId = await getCartUserId();

  try {
    const body = await req.json().catch(() => ({}));
    const {
      shippingDetails = {},
      paymentMethod = "razorpay",
      couponCode = "",
      coinsToUse = 0,
    } = body;

    const cart = await Cart.findOne({ userId, status: "active" });

    if (!cart) {
      return Response.json({
        status: 404,
        message: "Active cart not found",
        success: false,
      });
    }

    const cartItems = await CartItem.find({ cartId: cart.id });
    if (cartItems.length === 0) {
      return Response.json({
        status: 404,
        message: "Cart is empty",
        success: false,
      });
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

    // Calculate subtotal (with 10% multi-buy discount for quantity >= 2)
    const subtotal = cartItemsWithMeta.reduce((sum, item) => {
      const basePrice = item.discountPrice ?? item.price;
      const effectiveUnitPrice = getStandardUnitPrice(basePrice, item.quantity);
      return sum + effectiveUnitPrice * item.quantity;
    }, 0);

    // Apply Coupon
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
      if (!couponResult.valid) {
        return Response.json({
          status: couponResult.status || 400,
          message: couponResult.message,
          success: false,
        });
      }
      discount = couponResult.discountAmount;
      isBogoCoupon = Boolean(couponResult.isBogo);
      bogoKeyword = couponResult.applicableProductKeyword;
    }
    const subtotalAfterCoupon = subtotal - discount;

    // Apply Tulsi Coins (only redeemable from 2nd order onwards)
    let coinDiscount = 0;
    let validatedCoinsUsed = 0;
    let wallet: any = null;

    if (cleanPhone) {
      const CoinWallet = (await import("@/db/models")).CoinWallet;
      const [foundWallet, priorOrders] = await Promise.all([
        CoinWallet.findOne({ phone: cleanPhone }),
        Order.countDocuments({
          "shippingDetails.phone": new RegExp(cleanPhone + "$"),
          order_status: { $in: ["created", "paid"] },
        }),
      ]);
      wallet = foundWallet || (await CoinWallet.create({ phone: cleanPhone, balance: 0, totalEarned: 0, totalSpent: 0, history: [] }));
      if (priorOrders >= 1 && coinsToUse > 0 && wallet.balance >= coinsToUse) {
        coinDiscount = Math.min(coinsToUse, Math.floor(subtotalAfterCoupon * 0.5));
        validatedCoinsUsed = coinDiscount;
      }
    }

    const shippingFee = paymentMethod === "cod" ? 50 : 0;
    const amount = Math.max(1, subtotalAfterCoupon - coinDiscount + shippingFee);

    const orderId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const order = await Order.create({
      order_id: orderId,
      user_id: userId,
      amount,
      currency: "INR",
      order_status: paymentMethod === "cod" ? "created" : "paid",
      shippingDetails,
      paymentMethod,
      couponCode: safeCoupon,
      coinsUsed: validatedCoinsUsed,
      coinDiscount: coinDiscount,
    });

    // Update wallet, order items, inventory stock, and cart status in parallel
    const resolvedOrderItems = cartItemsWithMeta.map((item) => ({
      order_id: orderId,
      product_id: item.productId,
      price: priceById.get(item.productId) ?? 0,
      quantity: getEffectiveDeliveredQuantity(item, isBogoCoupon, bogoKeyword),
    }));

    const postOrderTasks: Promise<unknown>[] = [
      OrderItem.insertMany(resolvedOrderItems),
      Cart.updateOne({ _id: cart.id }, { $set: { status: "completed" } }),
    ];

    const stockBulkOps = resolvedOrderItems
      .filter((item) => item.product_id && item.quantity > 0)
      .map((item) => ({
        updateOne: {
          filter: { _id: item.product_id },
          update: { $inc: { inStock: -item.quantity } },
        },
      }));

    if (stockBulkOps.length > 0) {
      postOrderTasks.push(Product.bulkWrite(stockBulkOps));
    }

    if (wallet) {
      if (validatedCoinsUsed > 0) {
        wallet.balance = Math.max(0, wallet.balance - validatedCoinsUsed);
        wallet.totalSpent = (wallet.totalSpent || 0) + validatedCoinsUsed;
        wallet.history.push({
          type: "order_redeem",
          amount: -validatedCoinsUsed,
          orderId,
          description: `🪙 Redeemed on Order #${orderId}`,
          date: new Date(),
        });
      }
      const earnedCoins = Math.floor(Math.random() * 11) + 10;
      if (earnedCoins > 0) {
        wallet.balance += earnedCoins;
        wallet.totalEarned = (wallet.totalEarned || 0) + earnedCoins;
        wallet.history.push({
          type: "order_earn",
          amount: earnedCoins,
          orderId,
          description: `🌿 ${earnedCoins} Bonus Tulsi Coins on Order #${orderId}`,
          date: new Date(),
        });
      }
      postOrderTasks.push(wallet.save());
    }

    await Promise.all(postOrderTasks);

    // Automatically push to Shiprocket in background
    try {
      const { syncOrderToShiprocket } = await import("@/lib/shiprocket");
      syncOrderToShiprocket(order, resolvedOrderItems, products)
        .then(async (shiprocketRes) => {
          if (shiprocketRes && (shiprocketRes.order_id || shiprocketRes.shipment_id)) {
            order.shiprocket = {
              orderId: shiprocketRes.order_id,
              shipmentId: shiprocketRes.shipment_id,
              status: shiprocketRes.status || "NEW",
              statusCode: shiprocketRes.status_code || 1,
              awbCode: shiprocketRes.awb_code || null,
              courierName: shiprocketRes.courier_name || null,
              lastTrackingUpdate: new Date(),
            };
            await order.save();
          }
        })
        .catch((err) => console.error("Shiprocket Auto-Sync Error (Cart/COD):", err?.message || err));
    } catch (shipErr) {
      console.error("Failed to initiate Shiprocket sync:", shipErr);
    }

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
    console.error("PLACE_CART_ORDER_ERROR", error);
    return Response.json({ success: false, message: "Failed to place order" });
  }
};
