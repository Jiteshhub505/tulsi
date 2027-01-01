"use client";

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
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Trash2,
  Truck,
  Loader2,
  AlertTriangle,
  CalendarDays,
  ShoppingBag,
  IndianRupee,
  TrendingUp,
  Package,
} from "lucide-react";
import toast from "react-hot-toast";
import { Order } from "../page";
import { useAdminBasePath } from "@/lib/admin-path";

const LIMIT = 20;
const STATS_BATCH_LIMIT = 500;
const MAX_STATS_PAGES = 10;

type OrderItemDetail = {
  product_id?: string;
  quantity: number;
  price?: number;
  name: string;
  image?: string;
};

type OrderSummaryStats = {
  todayOrders: number;
  totalOrders: number;
  todayRevenue: number;
  todayPaidRevenue: number;
  totalRevenue: number;
  totalPaidRevenue: number;
  todayCancelledOrFailed: number;
  totalRevenueIsPaidOnly: boolean;
};

const getOrderDate = (order: Order): Date | null => {
  const rawTimestamp =
    order.createdAt ||
    (order.order_id?.startsWith("local_")
      ? Number(order.order_id.split("_")[1])
      : null);
  if (!rawTimestamp) return null;
  const d = new Date(rawTimestamp);
  return Number.isNaN(d.getTime()) ? null : d;
};

const isSameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const isCancelledOrFailedOrder = (order: Order) => {
  const status = (order.order_status || "").toLowerCase();
  const srStatus = (order.shiprocket?.status || "").toLowerCase();
  return (
    status === "cancelled" ||
    status === "canceled" ||
    status === "failed" ||
    srStatus === "cancelled" ||
    srStatus === "canceled"
  );
};

const isPaidOrder = (order: Order) => {
  const status = (order.order_status || "").toLowerCase();
  return status === "paid" || status === "completed" || status === "delivered";
};

const formatCurrency = (value: number) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const Page = () => {
  const adminBase = useAdminBasePath();
  const [page, setPage] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const fetchRequestIdRef = useRef(0);

  const [summary, setSummary] = useState<OrderSummaryStats | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [orderItemsMap, setOrderItemsMap] = useState<
    Record<string, OrderItemDetail[] | "loading">
  >({});
  const requestedOrderIdsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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

  const fetchSummaryStats = useCallback(async () => {
    try {
      setSummaryLoading(true);
      const [statsRes, firstBatchRes] = await Promise.all([
        axios.get("/api/admin/stats"),
        axios.get(
          `/api/admin/getorders?page=1&limit=${STATS_BATCH_LIMIT}&statusFilter=ALL&sort=desc`
        ),
      ]);

      const statsData = statsRes.data?.success ? statsRes.data.stats : null;
      let allFetchedOrders: Order[] = firstBatchRes.data?.success
        ? firstBatchRes.data.recentOrders || []
        : [];
      const metaTotalPages = firstBatchRes.data?.meta?.totalPages || 1;
      const metaTotalRecords = firstBatchRes.data?.meta?.totalRecords || allFetchedOrders.length;

      const pagesToFetch = Math.min(metaTotalPages, MAX_STATS_PAGES);
      if (pagesToFetch > 1) {
        const remainingPromises = [];
        for (let p = 2; p <= pagesToFetch; p++) {
          remainingPromises.push(
            axios.get(
              `/api/admin/getorders?page=${p}&limit=${STATS_BATCH_LIMIT}&statusFilter=ALL&sort=desc`
            )
          );
        }
        const remainingResults = await Promise.allSettled(remainingPromises);
        for (const result of remainingResults) {
          if (result.status === "fulfilled" && result.value.data?.success) {
            allFetchedOrders = allFetchedOrders.concat(
              result.value.data.recentOrders || []
            );
          }
        }
      }

      const now = new Date();
      let todayOrders = 0;
      let todayRevenue = 0;
      let todayPaidRevenue = 0;
      let todayCancelledOrFailed = 0;
      let totalActiveRevenue = 0;

      for (const order of allFetchedOrders) {
        const amount = Number(order.amount) || 0;
        const excluded = isCancelledOrFailedOrder(order);
        const paid = isPaidOrder(order);

        if (!excluded) {
          totalActiveRevenue += amount;
        }

        const orderDate = getOrderDate(order);
        if (orderDate && isSameLocalDay(orderDate, now)) {
          todayOrders += 1;
          if (excluded) {
            todayCancelledOrFailed += 1;
          } else {
            todayRevenue += amount;
            if (paid) {
              todayPaidRevenue += amount;
            }
          }
        }
      }

      const fetchedAllOrders = metaTotalPages <= MAX_STATS_PAGES;
      const totalPaidRevenue = Number(statsData?.totalAmount) || 0;

      setSummary({
        todayOrders,
        totalOrders:
          statsData?.totalOrders !== undefined
            ? Number(statsData.totalOrders)
            : Number(metaTotalRecords) || 0,
        todayRevenue,
        todayPaidRevenue,
        totalRevenue: fetchedAllOrders ? totalActiveRevenue : totalPaidRevenue,
        totalPaidRevenue,
        todayCancelledOrFailed,
        totalRevenueIsPaidOnly: !fetchedAllOrders,
      });
    } catch {
      // Keep previous summary or leave empty if unavailable
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummaryStats();
  }, [fetchSummaryStats]);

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
        setTotalRecords((prev) => Math.max(0, prev - 1));
        toast.success("Order deleted permanently");
        setDeleteTarget(null);
        fetchSummaryStats();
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
    const requestId = ++fetchRequestIdRef.current;

    const fetchOrders = async () => {
      try {
        if (page === 1) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
        const res = await axios.get(
          `/api/admin/getorders?page=${page}&limit=${LIMIT}&statusFilter=${statusFilter}&sort=${sortOrder}`,
        );

        if (requestId !== fetchRequestIdRef.current) return;

        if (res.data.success) {
          const incoming: Order[] = res.data.recentOrders || [];
          setTotalRecords(Number(res.data.meta?.totalRecords) || 0);
          setOrders((prev) => {
            if (page === 1) return incoming;
            const seen = new Set(prev.map((o) => o.order_id || o._id || o.id));
            const uniqueNew = incoming.filter(
              (o) => !seen.has(o.order_id || o._id || o.id)
            );
            return [...prev, ...uniqueNew];
          });
        }
      } finally {
        if (requestId === fetchRequestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    fetchOrders();
  }, [page, statusFilter, sortOrder]);

  useEffect(() => {
    if (!orders.length) return;

    const ordersToLoad = orders.filter(
      (order) =>
        order.order_id && !requestedOrderIdsRef.current.has(order.order_id)
    );
    if (ordersToLoad.length === 0) return;

    for (const order of ordersToLoad) {
      requestedOrderIdsRef.current.add(order.order_id);
    }

    setOrderItemsMap((prev) => {
      const next = { ...prev };
      for (const order of ordersToLoad) {
        if (next[order.order_id] === undefined) {
          next[order.order_id] = "loading";
        }
      }
      return next;
    });

    ordersToLoad.forEach((order) => {
      const params = new URLSearchParams();
      if (order.user_id) params.set("userId", order.user_id);
      params.set("orderId", order.order_id);

      axios
        .get(`/api/admin/transactions/userspecific?${params.toString()}`)
        .then((res) => {
          const items: OrderItemDetail[] = res.data?.success
            ? res.data.details?.orderItems || []
            : [];
          if (!isMountedRef.current) return;
          setOrderItemsMap((prev) => ({
            ...prev,
            [order.order_id]: items,
          }));
        })
        .catch(() => {
          if (!isMountedRef.current) return;
          setOrderItemsMap((prev) => ({
            ...prev,
            [order.order_id]: [],
          }));
        });
    });
  }, [orders]);

  const summaryCards = [
    {
      title: "Today's Orders",
      value: summary ? summary.todayOrders.toLocaleString("en-IN") : "0",
      subtitle:
        summary && summary.todayCancelledOrFailed > 0
          ? `${summary.todayCancelledOrFailed} cancelled/failed`
          : "Placed today",
      icon: CalendarDays,
      tint: "bg-blue-50 text-blue-600",
    },
    {
      title: "Today's Revenue",
      value: summary ? formatCurrency(summary.todayRevenue) : "₹0",
      subtitle:
        summary && summary.todayPaidRevenue !== summary.todayRevenue
          ? `Paid: ${formatCurrency(summary.todayPaidRevenue)}`
          : "From today's orders",
      icon: TrendingUp,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Total Orders",
      value: summary ? summary.totalOrders.toLocaleString("en-IN") : "0",
      subtitle: "All time orders",
      icon: ShoppingBag,
      tint: "bg-amber-50 text-amber-600",
    },
    {
      title: "Total Revenue",
      value: summary ? formatCurrency(summary.totalRevenue) : "₹0",
      subtitle: summary
        ? summary.totalRevenueIsPaidOnly
          ? "Paid orders revenue"
          : summary.totalPaidRevenue !== summary.totalRevenue
          ? `Paid: ${formatCurrency(summary.totalPaidRevenue)}`
          : "All time active revenue"
        : "All time revenue",
      icon: IndianRupee,
      tint: "bg-teal-50 text-teal-700",
    },
  ];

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

      {/* Top Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => (
          <Card key={card.title} className="transition-shadow hover:shadow-md">
            <CardContent className="flex items-center gap-3.5 py-4">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.tint}`}
              >
                <card.icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">
                  {card.title}
                </p>
                {summaryLoading ? (
                  <Skeleton className="h-6 w-20 mt-1" />
                ) : (
                  <p className="text-xl font-bold text-slate-900 truncate">
                    {card.value}
                  </p>
                )}
                {!summaryLoading && (
                  <p className="text-[11px] text-stone-500 truncate mt-0.5">
                    {card.subtitle}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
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
            <Table className="min-w-[920px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Product</TableHead>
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
                  const orderDate = getOrderDate(order);
                  const isValidDate = orderDate !== null;
                  const itemEntry = orderItemsMap[order.order_id];
                  const isItemsLoading =
                    itemEntry === undefined || itemEntry === "loading";
                  const items = Array.isArray(itemEntry) ? itemEntry : [];

                  return (
                    <TableRow key={order._id || order.id} className="hover:bg-slate-50/50 transition-colors">
                      <TableCell>
                        <div className="font-semibold text-stone-900">
                          {customerName}
                        </div>
                        {order.shippingDetails?.phone && (
                          <div className="text-xs text-stone-500 font-normal">
                            {order.shippingDetails.phone}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-normal min-w-[200px] max-w-[260px]">
                        {isItemsLoading ? (
                          <Skeleton className="h-4 w-32" />
                        ) : items.length > 0 ? (
                          <div className="space-y-1.5">
                            {items.slice(0, 2).map((item, idx) => (
                              <div
                                key={`${order.order_id}-${item.product_id || idx}`}
                                className="flex items-center gap-2"
                              >
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className="h-8 w-8 rounded-md object-cover border border-stone-200 bg-stone-50 shrink-0"
                                  />
                                ) : (
                                  <div className="h-8 w-8 rounded-md border border-stone-200 bg-stone-50 text-stone-400 flex items-center justify-center shrink-0">
                                    <Package className="size-3.5" />
                                  </div>
                                )}
                                <div className="min-w-0 flex items-center gap-1.5">
                                  <span
                                    className="text-xs font-semibold text-stone-800 line-clamp-1"
                                    title={item.name}
                                  >
                                    {item.name}
                                  </span>
                                  <span className="text-[10px] font-bold text-stone-600 bg-stone-100 px-1.5 py-0.5 rounded shrink-0">
                                    ×{item.quantity}
                                  </span>
                                </div>
                              </div>
                            ))}
                            {items.length > 2 && (
                              <p className="text-[11px] font-medium text-stone-500 pl-10">
                                +{items.length - 2} more item
                                {items.length - 2 > 1 ? "s" : ""}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">—</span>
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

      {!loading && orders.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-1">
          <p className="text-xs font-medium text-stone-500">
            Showing {orders.length} of {totalRecords} order
            {totalRecords === 1 ? "" : "s"}
          </p>
          {orders.length < totalRecords && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => setPage((prev) => prev + 1)}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-5 py-2.5 text-sm font-semibold text-stone-800 shadow-xs transition hover:bg-stone-50 disabled:opacity-60 cursor-pointer"
            >
              {loadingMore && <Loader2 className="size-4 animate-spin" />}
              <span>
                {loadingMore
                  ? "Loading more..."
                  : `Show More (${Math.min(LIMIT, totalRecords - orders.length)} more)`}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Page;
