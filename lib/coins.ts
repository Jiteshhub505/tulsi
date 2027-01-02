import { CoinWallet, Order } from "@/db/models";

/** Maximum share of product price (after coupon, excluding shipping) payable via coins. */
export const MAX_COIN_REDEEM_PERCENT = 0.05;

const CANCELLED_SHIPROCKET_STATUSES = [
  "CANCELLED",
  "CANCELED",
  "cancelled",
  "canceled",
  "RTO INITIATED",
  "RTO DELIVERED",
  "RTO IN TRANSIT",
  "RTO",
];

/**
 * Returns true if a Shiprocket status means the order was cancelled or returned to origin.
 */
export function isCancelledShiprocketStatus(status?: string | null): boolean {
  if (!status) return false;
  const upper = String(status).trim().toUpperCase();
  return (
    upper === "CANCELLED" ||
    upper === "CANCELED" ||
    upper.startsWith("RTO") ||
    upper.includes("CANCEL")
  );
}

/**
 * Maximum coins redeemable on an order: strictly 5% of the product subtotal (after coupon, before shipping).
 */
export function getMaxRedeemableCoins(productSubtotal: number): number {
  const safeSubtotal = Math.max(0, Number(productSubtotal) || 0);
  return Math.floor(safeSubtotal * MAX_COIN_REDEEM_PERCENT);
}

/**
 * Counts prior active (non-cancelled, non-failed, non-RTO) orders for a 10-digit phone number.
 * Coins are unlocked only from the 2nd active order onwards (count >= 1).
 */
export async function getActivePriorOrdersCount(cleanPhone: string): Promise<number> {
  if (!cleanPhone || cleanPhone.length !== 10) return 0;

  return Order.countDocuments({
    "shippingDetails.phone": new RegExp(cleanPhone + "$"),
    order_status: { $in: ["created", "paid"] },
    "shiprocket.status": { $nin: CANCELLED_SHIPROCKET_STATUSES },
  });
}

/**
 * Reverses bonus coins earned on an order (and refunds coins spent on it) when cancelled or deleted.
 * Idempotent via Order.coinsReverted so duplicate webhooks / repeat cancels never double-deduct.
 */
export async function reverseOrderCoins(
  order: any,
  reason = "Order cancelled",
  options: { skipLock?: boolean } = {}
): Promise<{ reversedEarned: number; refundedUsed: number; skipped?: boolean }> {
  if (!order) {
    return { reversedEarned: 0, refundedUsed: 0, skipped: true };
  }

  const orderId = String(order.order_id || "");
  const cleanPhone = String(order.shippingDetails?.phone || "")
    .replace(/\D/g, "")
    .slice(-10);

  if (!orderId || cleanPhone.length !== 10) {
    return { reversedEarned: 0, refundedUsed: 0, skipped: true };
  }

  if (order.coinsReverted) {
    return { reversedEarned: 0, refundedUsed: 0, skipped: true };
  }

  // Acquire atomic reversal lock on the order document (skipped when already deleted via findOneAndDelete)
  if (!options.skipLock && order._id) {
    const locked = await Order.findOneAndUpdate(
      { _id: order._id, coinsReverted: { $ne: true } },
      { $set: { coinsReverted: true } },
      { new: true }
    );
    if (!locked) {
      return { reversedEarned: 0, refundedUsed: 0, skipped: true };
    }
  }

  const wallet = await CoinWallet.findOne({ phone: cleanPhone });
  if (!wallet) {
    return { reversedEarned: 0, refundedUsed: 0 };
  }

  // Prevent duplicate reversal if wallet history already recorded it (covers legacy orders too)
  const alreadyReversedInHistory = (wallet.history || []).some(
    (h: any) =>
      h.orderId === orderId &&
      (h.type === "order_cancel_reversal" || h.type === "order_cancel_refund")
  );
  if (alreadyReversedInHistory) {
    return { reversedEarned: 0, refundedUsed: 0, skipped: true };
  }

  // Use Order fields first, falling back to wallet history for older orders created before coinsEarned existed
  let earnedToReverse = Math.max(0, Number(order.coinsEarned) || 0);
  if (earnedToReverse === 0) {
    earnedToReverse = (wallet.history || [])
      .filter((h: any) => h.type === "order_earn" && h.orderId === orderId)
      .reduce((sum: number, h: any) => sum + Math.max(0, Number(h.amount) || 0), 0);
  }

  let usedToRefund = Math.max(0, Number(order.coinsUsed) || 0);
  if (usedToRefund === 0) {
    usedToRefund = (wallet.history || [])
      .filter((h: any) => h.type === "order_redeem" && h.orderId === orderId)
      .reduce((sum: number, h: any) => sum + Math.abs(Math.min(0, Number(h.amount) || 0)), 0);
  }

  if (earnedToReverse === 0 && usedToRefund === 0) {
    return { reversedEarned: 0, refundedUsed: 0 };
  }

  // Adjust balance (never below 0), totalEarned, and totalSpent
  let nextBalance = Math.max(0, Number(wallet.balance) || 0);
  nextBalance = Math.max(0, nextBalance - earnedToReverse);
  nextBalance += usedToRefund;

  wallet.balance = nextBalance;
  if (earnedToReverse > 0) {
    wallet.totalEarned = Math.max(0, (Number(wallet.totalEarned) || 0) - earnedToReverse);
    wallet.history.push({
      type: "order_cancel_reversal",
      amount: -earnedToReverse,
      orderId,
      description: `↩️ -${earnedToReverse} Coins deducted (${reason} #${orderId})`,
      date: new Date(),
    });
  }
  if (usedToRefund > 0) {
    wallet.totalSpent = Math.max(0, (Number(wallet.totalSpent) || 0) - usedToRefund);
    wallet.history.push({
      type: "order_cancel_refund",
      amount: usedToRefund,
      orderId,
      description: `🔄 +${usedToRefund} Coins refunded (${reason} #${orderId})`,
      date: new Date(),
    });
  }

  await wallet.save();

  return { reversedEarned: earnedToReverse, refundedUsed: usedToRefund };
}
