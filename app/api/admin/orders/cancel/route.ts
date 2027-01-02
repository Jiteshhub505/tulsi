import { NextResponse } from "next/server";
import connectDB from "@/db/mongoose";
import { Order, OrderItem, Product } from "@/db/models";
import { cancelShiprocketOrder } from "@/lib/shiprocket";
import { reverseOrderCoins } from "@/lib/coins";

export async function POST(req: Request) {
  await connectDB();

  try {
    const { orderId, remark = "" } = await req.json();

    if (!orderId || typeof orderId !== "string") {
      return NextResponse.json(
        { success: false, message: "orderId is required" },
        { status: 400 }
      );
    }

    const cleanRemark = typeof remark === "string" ? remark.trim().slice(0, 500) : "";

    const order =
      (await Order.findOne({ order_id: orderId })) ||
      (await Order.findOne({ _id: orderId }));

    if (!order) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    if (order.order_status === "cancelled") {
      return NextResponse.json({
        success: true,
        alreadyCancelled: true,
        message: "Order is already cancelled",
        order,
      });
    }

    let shiprocketWarning: string | null = null;
    if (order.shiprocket?.orderId) {
      try {
        await cancelShiprocketOrder([order.shiprocket.orderId]);
        order.shiprocket = {
          ...order.shiprocket,
          status: "CANCELLED",
          lastTrackingUpdate: new Date(),
        };
      } catch (srErr: any) {
        shiprocketWarning =
          srErr?.response?.data?.message ||
          srErr?.message ||
          "Could not cancel on Shiprocket automatically";
      }
    }

    order.order_status = "cancelled";
    order.updatedAt = new Date();
    if (cleanRemark) {
      order.remark = cleanRemark;
    }
    await order.save();

    // Claw back earned bonus coins (and refund any coins redeemed on this order)
    const coinAdjustment = await reverseOrderCoins(order, "Order cancelled");

    // Restore product inventory stock for numeric stock values
    const orderItems = await OrderItem.find({ order_id: order.order_id }).lean();
    for (const item of orderItems as any[]) {
      if (item.product_id && item.quantity > 0) {
        await Product.updateOne(
          { _id: item.product_id, inStock: { $type: "number" } },
          { $inc: { inStock: item.quantity } }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: "Order cancelled successfully",
      coinAdjustment,
      shiprocketWarning,
      order,
    });
  } catch (error: any) {
    console.error("ADMIN_CANCEL_ORDER_ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to cancel order" },
      { status: 500 }
    );
  }
}
