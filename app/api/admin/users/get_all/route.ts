import connectDB from "@/db/mongoose";
import { User, Order } from "@/db/models";

export const GET = async () => {
  await connectDB();

  try {
    const [registeredUsers, orders] = await Promise.all([
      User.find({}).lean(),
      Order.find({}).sort({ createdAt: -1 }).lean(),
    ]);

    const seenKeys = new Set<string>();
    const combinedUsers: any[] = [];

    for (const u of registeredUsers as any[]) {
      const uid = String(u._id || u.id || "");
      if (uid) seenKeys.add(uid);
      if (u.email) seenKeys.add(String(u.email).toLowerCase());
      if (u.phone) seenKeys.add(String(u.phone).replace(/\D/g, "").slice(-10));
      combinedUsers.push({
        ...u,
        id: uid,
      });
    }

    // Include guest buyers who placed orders without logging in
    for (const o of orders as any[]) {
      const uid = String(o.user_id || "");
      const phone = String(o.shippingDetails?.phone || "").replace(/\D/g, "").slice(-10);
      const email = String(o.shippingDetails?.email || "").toLowerCase();
      const guestKey = phone || email || uid;

      if (!guestKey || seenKeys.has(guestKey) || (uid && seenKeys.has(uid))) {
        continue;
      }

      seenKeys.add(guestKey);
      if (uid) seenKeys.add(uid);

      combinedUsers.push({
        id: uid || String(o._id),
        name: o.shippingDetails?.fullName || "Guest Customer",
        email: o.shippingDetails?.email || (phone ? `+91 ${phone}` : "Guest Checkout"),
        image: null,
        role: "GUEST BUYER",
        createdAt: o.createdAt,
        emailVerified: o.createdAt,
      });
    }

    return Response.json({
      users: combinedUsers,
      success: true,
      message: "Successfully fetched",
    });
  } catch (error) {
    console.log(error);
    return Response.json({
      error,
      success: false,
      message: "error getting users",
    });
  }
};
