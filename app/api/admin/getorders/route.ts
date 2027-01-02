import connectDB from "@/db/mongoose";
import { Order } from "@/db/models";

export const GET = async (req: Request) => {
  await connectDB();

  const { searchParams } = new URL(req.url);
  const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 1000);
  const page = Math.max(Number(searchParams.get("page")) || 1, 1);
  const status = (searchParams.get("statusFilter") || "ALL").trim();
  const sort = searchParams.get("sort");
  const offset = (page - 1) * limit;

  const cancelledSrRegex = /^(cancelled|canceled)$/i;
  const isCancelledQuery = {
    $or: [
      { order_status: { $in: ["cancelled", "CANCELLED", "CANCELED", "Cancelled"] } },
      { "shiprocket.status": { $regex: cancelledSrRegex } },
    ],
  };
  const notCancelledQuery = {
    order_status: { $nin: ["cancelled", "CANCELLED", "CANCELED", "Cancelled", "failed", "FAILED", "Failed"] },
    "shiprocket.status": { $not: { $regex: cancelledSrRegex } },
  };
  const isSyncedQuery = {
    $or: [
      { "shiprocket.orderId": { $ne: null } },
      { "shiprocket.shipmentId": { $ne: null } },
      { "shiprocket.awbCode": { $nin: [null, ""] } },
    ],
  };
  const notSyncedQuery = {
    $and: [
      {
        $or: [
          { "shiprocket.orderId": null },
          { "shiprocket.orderId": { $exists: false } },
        ],
      },
      {
        $or: [
          { "shiprocket.shipmentId": null },
          { "shiprocket.shipmentId": { $exists: false } },
        ],
      },
      {
        $or: [
          { "shiprocket.awbCode": null },
          { "shiprocket.awbCode": "" },
          { "shiprocket.awbCode": { $exists: false } },
        ],
      },
    ],
  };

  try {
    let filter: Record<string, any> = {};

    switch (status) {
      case "not_pushed":
        filter = { $and: [notCancelledQuery, notSyncedQuery] };
        break;
      case "shipped":
        filter = { $and: [notCancelledQuery, isSyncedQuery] };
        break;
      case "cancelled":
        filter = isCancelledQuery;
        break;
      case "paid":
        filter = {
          order_status: { $in: ["paid", "PAID", "Paid"] },
          "shiprocket.status": { $not: { $regex: cancelledSrRegex } },
        };
        break;
      case "created":
        filter = {
          order_status: { $in: ["created", "CREATED", "Created", "pending", "PENDING"] },
          "shiprocket.status": { $not: { $regex: cancelledSrRegex } },
        };
        break;
      case "failed":
        filter = { order_status: { $in: ["failed", "FAILED", "Failed"] } };
        break;
      case "ALL":
      default:
        filter = {};
        break;
    }

    const dir: 1 | -1 = sort === "asc" ? 1 : -1;
    const sortOption: Record<string, 1 | -1> = { createdAt: dir, _id: dir };

    const recentOrders = await Order.find(filter).sort(sortOption).skip(offset).limit(limit).lean();
    const count = await Order.countDocuments(filter);
    const totalPages = Math.ceil(count / limit);

    return Response.json({
      success: true,
      recentOrders,
      meta: { page, limit, totalRecords: count, totalPages },
    });
  } catch (error) {
    console.error(error);
    return Response.json({ success: false, message: "Error fetching orders" }, { status: 500 });
  }
};
