import { NextResponse } from "next/server";
import connectDB from "@/db/mongoose";
import { Cart, CartItem, Product } from "@/db/models";
import { getCartUserId } from "@/lib/cart/getCartUserId";
import { evaluateCartCoupon } from "@/lib/coupons/serverCoupon";
import { CartLikeItem, getStandardUnitPrice } from "@/lib/coupons/bogo";

export async function POST(req: Request) {
  await connectDB();
  try {
    const body = await req.json().catch(() => ({}));
    const { code, subtotal = 0, phone = "", items: bodyItems } = body;

    let items: CartLikeItem[] = Array.isArray(bodyItems) ? bodyItems : [];
    let effectiveSubtotal = Number(subtotal) || 0;

    if (items.length === 0) {
      const userId = await getCartUserId();
      const cart = await Cart.findOne({ userId, status: "active" }).lean() as any;
      if (cart) {
        const cartId = cart.id || cart._id;
        const cartItems = await CartItem.find({ cartId }).lean();
        if (cartItems.length > 0) {
          const products = await Product.find({
            _id: { $in: cartItems.map((ci: any) => ci.productId) },
          })
            .select("name title price discountPrice")
            .lean();
          const byId = new Map(products.map((p: any) => [p._id || p.id, p]));
          items = cartItems.map((ci: any) => {
            const p: any = byId.get(ci.productId);
            return {
              productId: ci.productId,
              name: p?.name,
              title: p?.title,
              price: p?.price ?? 0,
              discountPrice: p?.discountPrice ?? null,
              quantity: ci.quantity,
            };
          });
          if (!effectiveSubtotal) {
            effectiveSubtotal = items.reduce((sum, it) => {
              const base = it.discountPrice ?? it.price;
              return sum + getStandardUnitPrice(base, it.quantity) * it.quantity;
            }, 0);
          }
        }
      }
    }

    const result = await evaluateCartCoupon({
      code,
      items,
      subtotal: effectiveSubtotal,
      phone,
      incrementUsage: false,
    });

    if (!result.valid) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      code: result.code,
      discountType: result.discountType,
      discountValue: result.discountValue,
      discountAmount: result.discountAmount,
      isBogo: result.isBogo,
      bogoPrice: result.bogoPrice,
      applicableProductKeyword: result.applicableProductKeyword,
      deliveredPainOilQty: result.deliveredPainOilQty,
      freeQty: result.freeQty,
      message: result.message,
    });
  } catch (error: any) {
    console.error("VALIDATE_COUPON_ERROR", error);
    return NextResponse.json({ success: false, message: "Failed to validate coupon" }, { status: 500 });
  }
}
