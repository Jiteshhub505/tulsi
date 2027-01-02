"use client";

import { Card, CardContent } from "@/components/ui/card";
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
  Phone,
  MapPin,
  Ban,
  MessageSquarePlus,
  Pencil,
  Check,
  X,
  Tag,
  Coins,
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
    created: "bg-blue-50 text-blue-700 border-blue-200",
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

  const [cancelTarget, setCancelTarget] = useState<{
    orderId: string;
    customerName: string;
    isSynced: boolean;
    remark: string;
  } | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [editingRemarkOrderId, setEditingRemarkOrderId] = useState<string | null>(null);
  const [remarkDraft, setRemarkDraft] = useState("");
  const [savingRemarkOrderId, setSavingRemarkOrderId] = useState<string | null>(null);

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
        const savedSr = res.data?.order?.shiprocket;
        const rawSr = res.data?.shiprocket;
        const normalizedShiprocket = savedSr
          ? {
              ...savedSr,
              orderId: savedSr.orderId ?? savedSr.order_id,
              shipmentId: savedSr.shipmentId ?? savedSr.shipment_id,
              awbCode: savedSr.awbCode ?? savedSr.awb_code,
              courierName: savedSr.courierName ?? savedSr.courier_name,
              status: savedSr.status || "NEW",
            }
          : {
              orderId: rawSr?.orderId ?? rawSr?.order_id ?? res.data?.order_id,
              shipmentId: rawSr?.shipmentId ?? rawSr?.shipment_id ?? res.data?.shipment_id,
              awbCode: rawSr?.awbCode ?? rawSr?.awb_code,
              courierName: rawSr?.courierName ?? rawSr?.courier_name,
              status: rawSr?.status || "NEW",
            };

        toast.success(
          res.data?.alreadySynced
            ? "Order is already synced with Shiprocket"
            : "Order pushed to Shiprocket!"
        );
        setOrders((prev) =>
          prev.map((o) =>
            o.order_id === orderId
              ? {
                  ...o,
                  shiprocket: normalizedShiprocket,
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

  const confirmCancelOrder = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const res = await axios.post("/api/admin/orders/cancel", {
        orderId: cancelTarget.orderId,
        remark: cancelTarget.remark.trim(),
      });
      if (res.data?.success) {
        const updatedOrder = res.data.order;
        setOrders((prev) =>
          prev.map((o) =>
            o.order_id === cancelTarget.orderId
              ? {
                  ...o,
                  order_status: "cancelled",
                  remark: updatedOrder?.remark ?? (cancelTarget.remark.trim() || o.remark),
                  shiprocket: updatedOrder?.shiprocket ?? o.shiprocket,
                }
              : o
          )
        );
        const coinAdj = res.data?.coinAdjustment;
        if (coinAdj?.reversedEarned > 0) {
          toast.success(
            `Order cancelled & ${coinAdj.reversedEarned} bonus coin${coinAdj.reversedEarned === 1 ? "" : "s"} deducted`
          );
        } else {
          toast.success("Order cancelled");
        }
        if (res.data?.shiprocketWarning) {
          toast.error(`Shiprocket note: ${res.data.shiprocketWarning}`);
        }
        setCancelTarget(null);
        fetchSummaryStats();
      } else {
        toast.error(res.data?.message || "Failed to cancel order");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to cancel order");
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveRemark = async (orderId: string) => {
    if (savingRemarkOrderId) return;
    setSavingRemarkOrderId(orderId);
    try {
      const res = await axios.patch("/api/admin/orders/remark", {
        orderId,
        remark: remarkDraft,
      });
      if (res.data?.success) {
        setOrders((prev) =>
          prev.map((o) =>
            o.order_id === orderId ? { ...o, remark: res.data.remark } : o
          )
        );
        toast.success(res.data.message || "Remark saved");
        setEditingRemarkOrderId(null);
        setRemarkDraft("");
      } else {
        toast.error(res.data?.message || "Failed to save remark");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to save remark");
    } finally {
      setSavingRemarkOrderId(null);
    }
  };

  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "not_pushed" | "shipped" | "cancelled" | "created" | "paid"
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
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Orders</h2>
      </div>

      {/* Filter & Sort Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: "ALL", label: "All Orders" },
            { id: "not_pushed", label: "Not Pushed" },
            { id: "shipped", label: "Shipped / Pushed" },
            { id: "cancelled", label: "Cancelled" },
            { id: "paid", label: "Paid" },
            { id: "created", label: "COD / Placed" },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                active
                  ? tab.id === "cancelled"
                    ? "bg-red-600 text-white border-red-600 shadow-xs"
                    : tab.id === "not_pushed"
                    ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                    : "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}

        <span className="hidden sm:inline-block h-5 w-px bg-stone-300 mx-1" />

        {(
          [
            { id: "desc", label: "Newest" },
            { id: "asc", label: "Oldest" },
          ] as const
        ).map((opt) => {
          const active = sortOrder === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSortOrder(opt.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                active
                  ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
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

      <div className="space-y-2.5">
        {loading && (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-xl border border-stone-200 bg-white px-4 py-3 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-5 w-32 rounded-full" />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-6 w-48 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && orders?.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-sm text-muted-foreground font-semibold">No orders found</p>
            </CardContent>
          </Card>
        )}

        {!loading &&
          orders &&
          orders.length > 0 &&
          orders.map((order) => {
            const sr = order.shiprocket as any;
            const isSynced = Boolean(
              sr?.orderId ||
                sr?.shipmentId ||
                sr?.awbCode ||
                sr?.order_id ||
                sr?.shipment_id ||
                sr?.awb_code
            );
            const hasAwb = Boolean(sr?.awbCode || sr?.awb_code);
            const awbCode = sr?.awbCode || sr?.awb_code;
            const srStatus = sr?.status || "";
            const isCancelled =
              order.order_status?.toLowerCase() === "cancelled" ||
              srStatus.toUpperCase() === "CANCELLED" ||
              srStatus.toUpperCase() === "CANCELED";

            const customerName = order.shippingDetails?.fullName || "Customer";
            const phone = order.shippingDetails?.phone || "";
            const email = order.shippingDetails?.email || "";
            const addr = order.shippingDetails;
            const shortLocation = [addr?.city, addr?.state].filter(Boolean).join(", ");
            const fullAddress = addr?.pinCode
              ? `${shortLocation || addr?.street || ""}${shortLocation || addr?.street ? " - " : ""}${addr.pinCode}`
              : shortLocation || addr?.street || "";
            const fullAddressTitle = [addr?.street, addr?.city, addr?.state, addr?.pinCode]
              .filter(Boolean)
              .join(", ");

            const orderDate = getOrderDate(order);
            const isValidDate = orderDate !== null;
            const itemEntry = orderItemsMap[order.order_id];
            const isItemsLoading =
              itemEntry === undefined || itemEntry === "loading";
            const items = Array.isArray(itemEntry) ? itemEntry : [];

            const paymentMethodLabel =
              order.paymentMethod?.toLowerCase() === "cod"
                ? "COD"
                : order.paymentMethod
                ? order.paymentMethod.toUpperCase()
                : "PREPAID";

            const isEditingRemark = editingRemarkOrderId === order.order_id;
            const isSavingRemark = savingRemarkOrderId === order.order_id;

            return (
              <div
                key={order._id || order.id}
                className={`rounded-xl border px-4 py-2.5 shadow-2xs transition hover:shadow-sm ${
                  isCancelled
                    ? "border-red-200 bg-red-50/20"
                    : "border-stone-200 bg-white"
                }`}
              >
                {/* Line 1: Customer, Phone, Product, Date, Amount, Status Badges */}
                <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-4 gap-y-1.5 min-w-0 flex-1">
                    {/* Customer + Phone */}
                    <div className="min-w-[155px] max-w-[200px] shrink-0">
                      <p className="text-sm font-bold text-stone-900 truncate" title={customerName}>
                        {customerName}
                      </p>
                      {phone ? (
                        <a
                          href={`tel:${phone}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                        >
                          <Phone className="size-3 text-emerald-600 shrink-0" />
                          {phone}
                        </a>
                      ) : email ? (
                        <p className="text-[11px] text-stone-500 truncate">{email}</p>
                      ) : null}
                    </div>

                    {/* Product */}
                    <div className="min-w-[180px] max-w-[280px] flex-1">
                      {isItemsLoading ? (
                        <Skeleton className="h-5 w-32" />
                      ) : items.length > 0 ? (
                        <div className="flex items-center gap-2 min-w-0">
                          {items[0].image ? (
                            <img
                              src={items[0].image}
                              alt={items[0].name}
                              className="h-7 w-7 rounded-md object-cover border border-stone-200 bg-stone-50 shrink-0"
                            />
                          ) : (
                            <div className="h-7 w-7 rounded-md border border-stone-200 bg-stone-50 text-stone-400 flex items-center justify-center shrink-0">
                              <Package className="size-3.5" />
                            </div>
                          )}
                          <span
                            className="text-xs font-semibold text-stone-800 truncate"
                            title={items.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                          >
                            {items[0].name}
                          </span>
                          <span className="text-[10px] font-bold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded shrink-0">
                            ×{items[0].quantity}
                          </span>
                          {items.length > 1 && (
                            <span
                              className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0"
                              title={items.slice(1).map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                            >
                              +{items.length - 1}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </div>

                    {/* Date & Time */}
                    {isValidDate && (
                      <div className="text-xs whitespace-nowrap shrink-0 min-w-[92px]">
                        <p className="font-semibold text-stone-800">
                          {orderDate.toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                        <p className="text-[10px] text-stone-400">
                          {orderDate.toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                          })}
                        </p>
                      </div>
                    )}

                    {/* Amount */}
                    <p className="text-sm font-extrabold text-emerald-800 whitespace-nowrap shrink-0 min-w-[82px]">
                      ₹
                      {Number(order.amount).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </p>
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-full border uppercase tracking-wider ${
                        paymentMethodLabel === "COD"
                          ? "bg-orange-50 text-orange-700 border-orange-200"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200"
                      }`}
                    >
                      {paymentMethodLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-full border uppercase tracking-wider ${
                        statusStyles[order.order_status] ??
                        "bg-stone-100 text-stone-600 border-stone-200"
                      }`}
                    >
                      {order.order_status === "created"
                        ? "Order Placed"
                        : order.order_status}
                    </span>
                    {srStatus ? (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-full border uppercase tracking-wider ${
                          srStatus.toUpperCase() === "DELIVERED"
                            ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                            : srStatus.toUpperCase().includes("CANCEL")
                            ? "bg-red-100 text-red-700 border-red-200"
                            : hasAwb
                            ? "bg-blue-100 text-blue-800 border-blue-200"
                            : "bg-amber-100 text-amber-800 border-amber-200"
                        }`}
                      >
                        {srStatus}
                      </span>
                    ) : isSynced ? (
                      <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                        Synced
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                        Not Synced
                      </span>
                    )}
                  </div>
                </div>

                {/* Line 2: Address, Meta, Remark & Action Buttons */}
                <div className="mt-2 pt-2 border-t border-stone-100 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1 text-[11px]">
                    {fullAddress && (
                      <span
                        className="inline-flex items-center gap-1 text-stone-600 max-w-[230px] truncate"
                        title={fullAddressTitle}
                      >
                        <MapPin className="size-3 text-stone-400 shrink-0" />
                        <span className="truncate">{fullAddress}</span>
                      </span>
                    )}
                    {order.couponCode && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                        <Tag className="size-2.5" />
                        {order.couponCode}
                      </span>
                    )}
                    {Boolean(order.coinsUsed && order.coinsUsed > 0) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                        <Coins className="size-2.5" />
                        -{order.coinsUsed}
                      </span>
                    )}
                    {Boolean(order.prepaidDiscount && order.prepaidDiscount > 0) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded shrink-0">
                        5% Prepaid: -₹{order.prepaidDiscount}
                      </span>
                    )}
                    {Boolean(order.coinsEarned && order.coinsEarned > 0) && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-stone-100 text-stone-700 border border-stone-200 px-1.5 py-0.5 rounded shrink-0">
                        <Coins className="size-2.5 text-amber-600" />
                        {order.coinsReverted ? (
                          <span className="line-through text-red-600">
                            +{order.coinsEarned}
                          </span>
                        ) : (
                          `+${order.coinsEarned}`
                        )}
                      </span>
                    )}
                    {awbCode && (
                      <span className="font-mono text-[10px] text-stone-500 bg-stone-50 border border-stone-200 px-1.5 py-0.5 rounded shrink-0">
                        AWB: {awbCode}
                      </span>
                    )}

                    {/* Inline Remark */}
                    {isEditingRemark ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-sm">
                        <input
                          type="text"
                          maxLength={500}
                          autoFocus
                          value={remarkDraft}
                          onChange={(e) => setRemarkDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveRemark(order.order_id);
                            if (e.key === "Escape") {
                              setEditingRemarkOrderId(null);
                              setRemarkDraft("");
                            }
                          }}
                          placeholder="Add remark..."
                          className="flex-1 min-w-0 rounded-md border border-emerald-400 bg-white px-2 py-1 text-[11px] font-medium text-stone-800 outline-hidden focus:ring-1 focus:ring-emerald-200"
                        />
                        <button
                          type="button"
                          disabled={isSavingRemark}
                          onClick={() => handleSaveRemark(order.order_id)}
                          className="inline-flex items-center justify-center p-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer disabled:opacity-60"
                          title="Save Remark"
                        >
                          {isSavingRemark ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Check className="size-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isSavingRemark}
                          onClick={() => {
                            setEditingRemarkOrderId(null);
                            setRemarkDraft("");
                          }}
                          className="inline-flex items-center justify-center p-1 rounded-md border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 cursor-pointer"
                          title="Cancel"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ) : order.remark ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRemarkOrderId(order.order_id);
                          setRemarkDraft(order.remark || "");
                        }}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-900 max-w-[260px] cursor-pointer"
                        title={`Remark: ${order.remark} (click to edit)`}
                      >
                        <Pencil className="size-2.5 text-amber-700 shrink-0" />
                        <span className="truncate">{order.remark}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRemarkOrderId(order.order_id);
                          setRemarkDraft("");
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 transition cursor-pointer shrink-0"
                      >
                        <MessageSquarePlus className="size-3 text-stone-500" />
                        Remark
                      </button>
                    )}
                  </div>

                  {/* Compact Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isSynced && !isCancelled && (
                      <button
                        type="button"
                        disabled={syncingOrderId === order.order_id}
                        onClick={() => handlePushToShiprocket(order.order_id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {syncingOrderId === order.order_id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Truck className="size-3" />
                        )}
                        <span>
                          {syncingOrderId === order.order_id
                            ? "Pushing..."
                            : "Push to Shiprocket"}
                        </span>
                      </button>
                    )}

                    {!isCancelled && (
                      <button
                        type="button"
                        onClick={() =>
                          setCancelTarget({
                            orderId: order.order_id,
                            customerName,
                            isSynced,
                            remark: order.remark || "",
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 transition cursor-pointer whitespace-nowrap"
                      >
                        <Ban className="size-3" />
                        Cancel
                      </button>
                    )}

                    <Link
                      href={`${adminBase}/orders/userspecific?userId=${order.user_id}&orderId=${order.order_id}`}
                    >
                      <button className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-800 transition cursor-pointer whitespace-nowrap">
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
                      className="p-1 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-md transition cursor-pointer"
                      title="Delete Order"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Cancel Order Modal with Optional Remark */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !cancelling && setCancelTarget(null)}
        >
          <div
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Ban className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Cancel this order?
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                  Order <span className="font-mono font-semibold">#{cancelTarget.orderId}</span> by{" "}
                  <span className="font-semibold">{cancelTarget.customerName}</span> will be marked
                  cancelled
                  {cancelTarget.isSynced ? " (we'll also attempt to cancel it in Shiprocket)" : ""}
                  , stock will be restored, and any bonus coins earned will be deducted.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700">
                Remark / Cancel Reason (optional)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={cancelTarget.remark}
                onChange={(e) =>
                  setCancelTarget((prev) =>
                    prev ? { ...prev, remark: e.target.value } : null
                  )
                }
                placeholder="e.g. Customer denied on confirmation call / Wrong address"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs sm:text-sm text-stone-800 outline-hidden focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={confirmCancelOrder}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-60"
              >
                {cancelling && <Loader2 className="size-3.5 animate-spin" />}
                {cancelling ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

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
