import connectDB from "@/db/mongoose";
import { Cart, CartItem } from "@/db/models";
import { getCartUserId } from "@/lib/cart/getCartUserId";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const [, { productId, quantity }, userId] = await Promise.all([
      connectDB(),
      req.json(),
      getCartUserId(),
    ]);

    const addQty =
      quantity && typeof quantity === "number" && quantity > 0 ? quantity : 1;

    // 1. Atomically get or create active cart
    const existingCart = (await Cart.findOneAndUpdate(
      { userId, status: "active" },
      { $setOnInsert: { userId, status: "active" } },
      { upsert: true, new: true }
    ).lean()) as { _id?: string; id?: string } | null;

    const cartId = existingCart?.id || existingCart?._id;
    if (!cartId) {
      return NextResponse.json(
        { success: false, message: "Could not initialize cart" },
        { status: 500 }
      );
    }

    // 2. Atomically increment or insert cart item
    await CartItem.findOneAndUpdate(
      { cartId, productId },
      { $inc: { quantity: addQty } },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("ADD_TO_CART_ERROR", err);
    return NextResponse.json(
      { message: "Error adding to cart" },
      { status: 500 }
    );
  }
}
