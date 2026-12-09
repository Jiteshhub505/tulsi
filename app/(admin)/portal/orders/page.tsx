"use client";

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import axios from "axios";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, Truck, Loader2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import { Order } from "../page";
import { useAdminBasePath } from "@/lib/admin-path";

const LIMIT = 10;

const Page = () => {
  const adminBase = useAdminBasePath();
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const statusStyles: Record<string, string> = {
    paid: "bg-green-100 text-green-700 border-green-200",
    created: "bg-blue-105 text-blue-700 border-blue-200",
    cancelled: "bg-red-100 text-red-700 border-red-200",
    failed: "bg-yellow-100 text-yellow-700 border-yellow-200",
  };

  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    orderId: string;
    customerName: string;
    step: 1 | 2;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handlePushToShiprocket = async (orderId: string) => {
    if (syncingOrderId) return;
    setSyncingOrderId(orderId);
    try {
      const res = await axios.post("/api/admin/shiprocket/create-order", { orderId });
      if (res.data?.success) {
        toast.success("Order pushed to Shiprocket!");
        setOrders((prev) =>
          prev.map((o) =>
            o.order_id === orderId
              ? {
                  ...o,
                  shiprocket: res.data.shiprocket || {
                    orderId: res.data.order_id,
                    shipmentId: res.data.shipment_id,
                    status: "NEW",
                  },
                }
              : o
          )
        );
      } else {
        toast.error(res.data?.message || "Failed to push to Shiprocket");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Error pushing to Shiprocket");
    } finally {
      setSyncingOrderId(null);
    }
  };

  const confirmDeleteOrder = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await axios.delete(`/api/admin/orders/delete?orderId=${deleteTarget.orderId}`);
      if (res.data.success) {
        setOrders((prev) => prev.filter((o) => o.order_id !== deleteTarget.orderId));
        toast.success("Order deleted permanently");
        setDeleteTarget(null);
      } else {
        toast.error(res.data?.message || "Failed to delete order");
      }
    } catch {
      toast.error("Failed to delete order");
    } finally {
      setDeleting(false);
    }
  };

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "paid" | "created" | "failed" | "cancelled"
  >("ALL");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true);
        const res = await axios.get(
          `/api/admin/getorders?page=${page}&limit=${LIMIT}&statusFilter=${statusFilter}&sort=${sortOrder}`,
        );

        if (res.data.success) {
          setOrders(res.data.recentOrders);
          setTotalPages(res.data.meta.totalPages);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [page, statusFilter, sortOrder]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Orders</h2>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="border rounded-md px-3 py-1 text-sm font-semibold cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="created">Order Placed</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as "asc" | "desc");
              setPage(1);
            }}
            className="border rounded-md px-3 py-1 text-sm font-semibold"
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading && (
            <div className="space-y-3 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          )}

          {!loading && orders?.length === 0 && (
            <p className="text-sm text-muted-foreground font-semibold p-6">No orders found</p>
          )}

          {!loading && orders && orders.length > 0 && (
            <div className="overflow-x-auto">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment Status</TableHead>
                  <TableHead>Fulfillment</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const sr = order.shiprocket;
                  const isSynced = Boolean(sr?.orderId || sr?.shipmentId);
                  const hasAwb = Boolean(sr?.awbCode);
                  const customerName = order.shippingDetails?.fullName || "Customer";
                  const rawTimestamp =
                    order.createdAt ||
                    (order.order_id?.startsWith("local_")
                      ? Number(order.order_id.split("_")[1])
                      : null);
                  const orderDate = rawTimestamp ? new Date(rawTimestamp) : null;
                  const isValidDate =
                    orderDate !== null && !Number.isNaN(orderDate.getTime());

                  return (
                    <TableRow key={order._id || order.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell>
                        <div className="font-semibold text-stone-900">
                          {customerName}
                        </div>
                        {order.shippingDetails?.email && (
                          <div className="text-xs text-stone-500 font-normal">
                            {order.shippingDetails.email}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {isValidDate ? (
                          <div className="space-y-0.5">
                            <div className="text-xs font-semibold text-stone-800">
                              {orderDate.toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </div>
                            <div className="text-[11px] text-stone-400">
                              {orderDate.toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              })}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-bold text-emerald-800">
                        ₹{Number(order.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-3 py-1 text-xs font-bold rounded-full border uppercase tracking-wider ${
                            statusStyles[order.order_status] ?? "bg-stone-100 text-stone-605 border-stone-200"
                          }`}
                        >
                          {order.order_status === "created" ? "Order Placed" : order.order_status}
                        </span>
                      </TableCell>
                      <TableCell>
                        {sr?.status ? (
                          <div className="space-y-0.5">
                            <span
                              className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border uppercase tracking-wider ${
                                sr.status === "DELIVERED"
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                  : hasAwb
                                  ? "bg-blue-100 text-blue-800 border-blue-200"
                                  : "bg-amber-100 text-amber-800 border-amber-200"
                              }`}
                            >
                              {sr.status}
                            </span>
                            {sr.courierName && (
                              <p className="text-[11px] text-stone-500 font-medium">
                                {sr.courierName}
                              </p>
                            )}
                          </div>
                        ) : isSynced ? (
                          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-stone-100 text-stone-600 border border-stone-200">
                            Synced
                          </span>
                        ) : (
                          <span className="text-xs text-stone-400 font-medium">
                            Not Synced
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!isSynced && (
                            <button
                              type="button"
                              disabled={syncingOrderId === order.order_id}
                              onClick={() => handlePushToShiprocket(order.order_id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              {syncingOrderId === order.order_id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Truck className="size-3.5" />
                              )}
                              <span>
                                {syncingOrderId === order.order_id
                                  ? "Pushing..."
                                  : "Push to Shiprocket"}
                              </span>
                            </button>
                          )}
                          <Link href={`${adminBase}/orders/userspecific?userId=${order.user_id}&orderId=${order.order_id}`}>
                            <button className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 transition cursor-pointer whitespace-nowrap">
                              Show More
                            </button>
                          </Link>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDeleteTarget({
                                orderId: order.order_id,
                                customerName,
                                step: 1,
                              });
                            }}
                            className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition cursor-pointer"
                            title="Delete Order"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2-Step Order Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  {deleteTarget.step === 1
                    ? "Delete this order?"
                    : "Final Confirmation — Permanent Delete"}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                  {deleteTarget.step === 1
                    ? `Are you sure you want to delete the order placed by ${deleteTarget.customerName}?`
                    : `This will permanently remove order #${deleteTarget.orderId} from the database and cannot be undone. Are you 100% sure?`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                Cancel
              </button>
              {deleteTarget.step === 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget((prev) => (prev ? { ...prev, step: 2 } : null))
                  }
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                >
                  Yes, Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDeleteOrder}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-60"
                >
                  {deleting ? "Deleting..." : "Confirm Permanent Delete"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                onClick={() => page > 1 && setPage(page - 1)}
                className={page === 1 ? "pointer-events-none opacity-50" : ""}
              />
            </PaginationItem>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .slice(Math.max(0, page - 2), page + 1)
              .map((p) => (
                <PaginationItem key={p}>
                  <PaginationLink isActive={p === page} onClick={() => setPage(p)}>
                    {p}
                  </PaginationLink>
                </PaginationItem>
              ))}

            <PaginationItem>
              <PaginationNext
                onClick={() => page < totalPages && setPage(page + 1)}
                className={page === totalPages ? "pointer-events-none opacity-50" : ""}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
};

export default Page;
