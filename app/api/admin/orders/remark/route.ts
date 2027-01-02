import { NextResponse } from "next/server";
import connectDB from "@/db/mongoose";
import { Order } from "@/db/models";

export async function PATCH(req: Request) {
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

    const updatedOrder =
      (await Order.findOneAndUpdate(
        { order_id: orderId },
        { $set: { remark: cleanRemark, updatedAt: new Date() } },
        { new: true }
      )) ||
      (await Order.findOneAndUpdate(
        { _id: orderId },
        { $set: { remark: cleanRemark, updatedAt: new Date() } },
        { new: true }
      ));

    if (!updatedOrder) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: cleanRemark ? "Remark saved" : "Remark cleared",
      remark: updatedOrder.remark || "",
      order: updatedOrder,
    });
  } catch (error: any) {
    console.error("ADMIN_ORDER_REMARK_ERROR:", error);
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to save remark" },
      { status: 500 }
    );
  }
}
