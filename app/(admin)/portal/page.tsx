"use client";

import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CreditCard,
  XCircle,
  ShoppingCart,
  Download,
  ReceiptIndianRupee,
  Clock,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import axios from "axios";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { exportPDF } from "@/lib/admin/export/pdf";
import { Logo } from "@/components/logo";
import { useAdminBasePath } from "@/lib/admin-path";

type MonthlyData = { month: string; total: number };
type Stats = {
  totalAmount: number;
  totalOrders: number;
  paidOrdersCount?: number;
  failedPayments: number;
  cancelledOrders: number;
  createdOrders: number;
  monthlyRevenue: MonthlyData[];
};

export type Order = {
  id: string;
  _id?: string;
  order_id: string;
  user_id: string;
  amount: number;
  order_status: string;
  createdAt?: string | Date;
  shippingDetails?: {
    fullName: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    pinCode: string;
  };
  paymentMethod?: string;
  couponCode?: string;
  coinsUsed?: number;
  coinDiscount?: number;
  coinsEarned?: number;
  coinsReverted?: boolean;
  prepaidDiscount?: number;
  remark?: string;
  shiprocket?: {
    orderId?: number;
    shipmentId?: number;
    awbCode?: string;
    courierName?: string;
    status?: string;
    labelUrl?: string;
    invoiceUrl?: string;
  };
};

type RangeOption = "7d" | "14d" | "30d" | "monthly";
type ChartMetric = "revenue" | "orders";

const BATCH_LIMIT = 500;
const MAX_BATCH_PAGES = 10;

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

const toLocalDayKey = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const toLocalMonthKey = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
};

const classifyOrder = (order: Order): "paid" | "unpaid" | "cancelled" | "failed" => {
  const status = (order.order_status || "").toLowerCase();
  const srStatus = (order.shiprocket?.status || "").toLowerCase();
  if (
    status === "cancelled" ||
    status === "canceled" ||
    srStatus === "cancelled" ||
    srStatus === "canceled"
  ) {
    return "cancelled";
  }
  if (status === "failed") return "failed";
  if (status === "paid" || status === "completed" || status === "delivered") {
    return "paid";
  }
  return "unpaid";
};

const formatCurrency = (val: number) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const fetchStats = async (): Promise<Stats> => {
  const res = await axios.get("/api/admin/stats");
  if (!res.data.success) throw new Error("Stats fetch failed");
  return res.data.stats;
};

const fetchAllOrders = async (): Promise<{ orders: Order[]; totalRecords: number }> => {
  const firstRes = await axios.get(
    `/api/admin/getorders?limit=${BATCH_LIMIT}&page=1&statusFilter=ALL&sort=desc`
  );
  if (!firstRes.data.success) throw new Error("Orders fetch failed");

  let allOrders: Order[] = firstRes.data.recentOrders || [];
  const totalPages = Math.min(firstRes.data.meta?.totalPages || 1, MAX_BATCH_PAGES);
  const totalRecords = Number(firstRes.data.meta?.totalRecords) || allOrders.length;

  if (totalPages > 1) {
    const reqs = [];
    for (let p = 2; p <= totalPages; p++) {
      reqs.push(
        axios.get(
          `/api/admin/getorders?limit=${BATCH_LIMIT}&page=${p}&statusFilter=ALL&sort=desc`
        )
      );
    }
    const results = await Promise.allSettled(reqs);
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.data?.success) {
        allOrders = allOrders.concat(r.value.data.recentOrders || []);
      }
    }
  }

  return { orders: allOrders, totalRecords };
};

type ChartBucket = {
  key: string;
  label: string;
  fullLabel: string;
  paid: number;
  unpaid: number;
  totalRevenue: number;
  paidCount: number;
  unpaidCount: number;
  ordersCount: number;
};

export default function Dashboard() {
  const adminBase = useAdminBasePath();
  const [range, setRange] = useState<RangeOption>("14d");
  const [metric, setMetric] = useState<ChartMetric>("revenue");

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
  } = useQuery<Stats>({
    queryKey: ["admin-stats"],
    queryFn: fetchStats,
  });

  const {
    data: ordersData,
    isLoading: ordersLoading,
    isError: ordersError,
  } = useQuery<{ orders: Order[]; totalRecords: number }>({
    queryKey: ["admin-all-orders-analytics"],
    queryFn: fetchAllOrders,
    staleTime: 60_000,
  });

  const allOrders = ordersData?.orders ?? [];
  const recentOrders = allOrders.slice(0, 5);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDayKey(now);

    let paidRevenue = 0;
    let unpaidRevenue = 0;
    let cancelledRevenue = 0;
    let failedRevenue = 0;

    let paidCount = 0;
    let unpaidCount = 0;
    let cancelledCount = 0;
    let failedCount = 0;

    let todayOrders = 0;
    let todayPaidRevenue = 0;
    let todayUnpaidRevenue = 0;

    const byDay = new Map<
      string,
      { paid: number; unpaid: number; paidCount: number; unpaidCount: number; ordersCount: number }
    >();
    const byMonth = new Map<
      string,
      { paid: number; unpaid: number; paidCount: number; unpaidCount: number; ordersCount: number }
    >();

    for (const order of allOrders) {
      const amount = Number(order.amount) || 0;
      const kind = classifyOrder(order);
      const d = getOrderDate(order);

      if (kind === "paid") {
        paidRevenue += amount;
        paidCount += 1;
      } else if (kind === "unpaid") {
        unpaidRevenue += amount;
        unpaidCount += 1;
      } else if (kind === "cancelled") {
        cancelledRevenue += amount;
        cancelledCount += 1;
      } else {
        failedRevenue += amount;
        failedCount += 1;
      }

      if (d) {
        const dayKey = toLocalDayKey(d);
        const monthKey = toLocalMonthKey(d);

        if (dayKey === todayKey) {
          todayOrders += 1;
          if (kind === "paid") todayPaidRevenue += amount;
          if (kind === "unpaid") todayUnpaidRevenue += amount;
        }

        const dayEntry = byDay.get(dayKey) || {
          paid: 0,
          unpaid: 0,
          paidCount: 0,
          unpaidCount: 0,
          ordersCount: 0,
        };
        if (kind === "paid") {
          dayEntry.paid += amount;
          dayEntry.paidCount += 1;
          dayEntry.ordersCount += 1;
        } else if (kind === "unpaid") {
          dayEntry.unpaid += amount;
          dayEntry.unpaidCount += 1;
          dayEntry.ordersCount += 1;
        }
        byDay.set(dayKey, dayEntry);

        const monthEntry = byMonth.get(monthKey) || {
          paid: 0,
          unpaid: 0,
          paidCount: 0,
          unpaidCount: 0,
          ordersCount: 0,
        };
        if (kind === "paid") {
          monthEntry.paid += amount;
          monthEntry.paidCount += 1;
          monthEntry.ordersCount += 1;
        } else if (kind === "unpaid") {
          monthEntry.unpaid += amount;
          monthEntry.unpaidCount += 1;
          monthEntry.ordersCount += 1;
        }
        byMonth.set(monthKey, monthEntry);
      }
    }

    return {
      paidRevenue,
      unpaidRevenue,
      totalActiveRevenue: paidRevenue + unpaidRevenue,
      cancelledRevenue,
      failedRevenue,
      paidCount,
      unpaidCount,
      cancelledCount,
      failedCount,
      todayOrders,
      todayPaidRevenue,
      todayUnpaidRevenue,
      todayTotalRevenue: todayPaidRevenue + todayUnpaidRevenue,
      byDay,
      byMonth,
    };
  }, [allOrders]);

  const chartData = useMemo<ChartBucket[]>(() => {
    const now = new Date();
    if (range === "monthly") {
      // Show last 6 months ending at current month
      const buckets: ChartBucket[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = toLocalMonthKey(d);
        const entry = analytics.byMonth.get(key) || {
          paid: 0,
          unpaid: 0,
          paidCount: 0,
          unpaidCount: 0,
          ordersCount: 0,
        };
        buckets.push({
          key,
          label: d.toLocaleDateString("en-IN", { month: "short" }),
          fullLabel: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
          paid: entry.paid,
          unpaid: entry.unpaid,
          totalRevenue: entry.paid + entry.unpaid,
          paidCount: entry.paidCount,
          unpaidCount: entry.unpaidCount,
          ordersCount: entry.ordersCount,
        });
      }
      return buckets;
    }

    const days = range === "7d" ? 7 : range === "14d" ? 14 : 30;
    const buckets: ChartBucket[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDayKey(d);
      const entry = analytics.byDay.get(key) || {
        paid: 0,
        unpaid: 0,
        paidCount: 0,
        unpaidCount: 0,
        ordersCount: 0,
      };
      buckets.push({
        key,
        label: d.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
        }),
        fullLabel: d.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        paid: entry.paid,
        unpaid: entry.unpaid,
        totalRevenue: entry.paid + entry.unpaid,
        paidCount: entry.paidCount,
        unpaidCount: entry.unpaidCount,
        ordersCount: entry.ordersCount,
      });
    }
    return buckets;
  }, [analytics.byDay, analytics.byMonth, range]);

  const periodTotals = useMemo(() => {
    return chartData.reduce(
      (acc, b) => ({
        paid: acc.paid + b.paid,
        unpaid: acc.unpaid + b.unpaid,
        totalRevenue: acc.totalRevenue + b.totalRevenue,
        paidOrders: acc.paidOrders + b.paidCount,
        unpaidOrders: acc.unpaidOrders + b.unpaidCount,
        orders: acc.orders + b.ordersCount,
      }),
      { paid: 0, unpaid: 0, totalRevenue: 0, paidOrders: 0, unpaidOrders: 0, orders: 0 }
    );
  }, [chartData]);

  if (statsLoading || ordersLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <p className="text-lg animate-pulse text-muted-foreground">Loading analytics...</p>
      </div>
    );
  }

  if (statsError || ordersError || !stats) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <p className="text-destructive">Failed to load dashboard data. Please try again.</p>
      </div>
    );
  }

  const totalOrdersCount = Number(stats.totalOrders) || allOrders.length;
  const paidCount = allOrders.length > 0 ? analytics.paidCount : Number(stats.paidOrdersCount) || 0;
  const unpaidCount = allOrders.length > 0 ? analytics.unpaidCount : Number(stats.createdOrders) || 0;
  const cancelledCount = allOrders.length > 0 ? analytics.cancelledCount : Number(stats.cancelledOrders) || 0;
  const failedCount = allOrders.length > 0 ? analytics.failedCount : Number(stats.failedPayments) || 0;
  const paidRevenueTotal = allOrders.length > 0 ? analytics.paidRevenue : Number(stats.totalAmount) || 0;

  const statsCards = [
    {
      title: "Total Revenue",
      value: formatCurrency(analytics.totalActiveRevenue),
      subtitle: "Paid + Unpaid active",
      icon: Wallet,
      tint: "bg-teal-50 text-teal-700",
    },
    {
      title: "Paid Revenue",
      value: formatCurrency(paidRevenueTotal),
      subtitle: `${paidCount} paid order${paidCount === 1 ? "" : "s"}`,
      icon: ReceiptIndianRupee,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Unpaid Revenue",
      value: formatCurrency(analytics.unpaidRevenue),
      subtitle: `${unpaidCount} pending / COD`,
      icon: Clock,
      tint: "bg-amber-50 text-amber-600",
    },
    {
      title: "Today's Revenue",
      value: formatCurrency(analytics.todayTotalRevenue),
      subtitle: `${analytics.todayOrders} order${analytics.todayOrders === 1 ? "" : "s"} today`,
      icon: TrendingUp,
      tint: "bg-blue-50 text-blue-600",
    },
    {
      title: "Total Orders",
      value: totalOrdersCount.toLocaleString("en-IN"),
      subtitle: "All time orders",
      icon: ShoppingCart,
      tint: "bg-indigo-50 text-indigo-600",
    },
    {
      title: "Total Paid Orders",
      value: paidCount.toLocaleString("en-IN"),
      subtitle: `${totalOrdersCount > 0 ? Math.round((paidCount / totalOrdersCount) * 100) : 0}% of total`,
      icon: ReceiptIndianRupee,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Pending / Unpaid Orders",
      value: unpaidCount.toLocaleString("en-IN"),
      subtitle: `${totalOrdersCount > 0 ? Math.round((unpaidCount / totalOrdersCount) * 100) : 0}% of total`,
      icon: CreditCard,
      tint: "bg-amber-50 text-amber-600",
    },
    {
      title: "Cancelled / Failed",
      value: (cancelledCount + failedCount).toLocaleString("en-IN"),
      subtitle: `${cancelledCount} cancelled · ${failedCount} failed`,
      icon: XCircle,
      tint: "bg-red-50 text-red-600",
    },
  ];

  const paymentStatusData = [
    { name: "Paid", value: paidCount, amount: paidRevenueTotal, color: "#10b981" },
    { name: "Pending / Unpaid", value: unpaidCount, amount: analytics.unpaidRevenue, color: "#f59e0b" },
    { name: "Cancelled", value: cancelledCount, amount: analytics.cancelledRevenue, color: "#64748b" },
    { name: "Failed", value: failedCount, amount: analytics.failedRevenue, color: "#ef4444" },
  ];
  const pieData = paymentStatusData.filter((i) => i.value > 0);
  const hasChartData = chartData.some((b) =>
    metric === "revenue" ? b.totalRevenue > 0 : b.ordersCount > 0
  );
  const hasPaymentData = pieData.length > 0;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b bg-white">
        <div className="flex h-14 sm:h-16 items-center justify-between px-4 sm:px-6">
          <Logo className="h-6 sm:h-7" />
          <Button onClick={exportPDF} size="sm" className="bg-emerald-600 hover:bg-emerald-700 cursor-pointer">
            <Download className="h-4 w-4" /> Export
          </Button>
        </div>
      </header>

      <main id="admin-report" className="pdf-safe px-4 sm:px-6 py-5 sm:py-8 max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold mb-1 text-slate-900">Dashboard Overview</h1>
        <p className="text-sm text-muted-foreground mb-6">A quick look at how the store is performing.</p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          {statsCards.map((s) => (
            <Card key={s.title} className="transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-3.5 py-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${s.tint}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground truncate">{s.title}</p>
                  <p className="text-xl font-bold text-slate-900 truncate">{s.value}</p>
                  <p className="text-[11px] text-stone-500 truncate mt-0.5">{s.subtitle}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-7 mb-8">
          <Card className="lg:col-span-4">
            <CardHeader className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <CardTitle>
                    {metric === "revenue" ? "Revenue Overview" : "Orders Overview"}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {range === "monthly"
                      ? "Last 6 months (paid vs unpaid/COD)"
                      : `Last ${range === "7d" ? 7 : range === "14d" ? 14 : 30} days (paid vs unpaid/COD)`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border bg-slate-100 p-0.5">
                    {(["revenue", "orders"] as ChartMetric[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMetric(m)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                          metric === m
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {m === "revenue" ? "Revenue" : "Orders"}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex rounded-lg border bg-slate-100 p-0.5">
                    {(
                      [
                        { id: "7d", label: "7D" },
                        { id: "14d", label: "14D" },
                        { id: "30d", label: "30D" },
                        { id: "monthly", label: "Monthly" },
                      ] as { id: RangeOption; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRange(opt.id)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                          range === opt.id
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-center sm:text-left">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Period Total</p>
                  <p className="text-sm font-bold text-slate-900">
                    {metric === "revenue"
                      ? formatCurrency(periodTotals.totalRevenue)
                      : `${periodTotals.orders} orders`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-emerald-700">Paid</p>
                  <p className="text-sm font-bold text-emerald-700">
                    {metric === "revenue"
                      ? formatCurrency(periodTotals.paid)
                      : `${periodTotals.paidOrders} orders`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-amber-700">Unpaid / COD</p>
                  <p className="text-sm font-bold text-amber-700">
                    {metric === "revenue"
                      ? formatCurrency(periodTotals.unpaid)
                      : `${periodTotals.unpaidOrders} orders`}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="h-[300px] w-full">
                {hasChartData ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        interval={range === "30d" ? 3 : 0}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        allowDecimals={false}
                        tickFormatter={(value) =>
                          metric === "revenue" ? `₹${Number(value).toLocaleString("en-IN")}` : String(value)
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "#f1f5f9" }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const bucket = payload[0].payload as ChartBucket;
                          return (
                            <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-lg text-xs space-y-1.5 min-w-[160px]">
                              <p className="font-bold text-slate-900">{bucket.fullLabel}</p>
                              <div className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-1.5 text-slate-600">
                                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                  Paid
                                </span>
                                <span className="font-semibold text-emerald-700">
                                  {metric === "revenue"
                                    ? formatCurrency(bucket.paid)
                                    : `${bucket.paidCount} orders`}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-1.5 text-slate-600">
                                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                                  Unpaid / COD
                                </span>
                                <span className="font-semibold text-amber-700">
                                  {metric === "revenue"
                                    ? formatCurrency(bucket.unpaid)
                                    : `${bucket.unpaidCount} orders`}
                                </span>
                              </div>
                              <div className="border-t pt-1.5 flex items-center justify-between gap-4 font-bold text-slate-900">
                                <span>Total</span>
                                <span>
                                  {metric === "revenue"
                                    ? formatCurrency(bucket.totalRevenue)
                                    : `${bucket.ordersCount} orders`}
                                </span>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Legend
                        iconType="circle"
                        wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                      />
                      <Bar
                        dataKey={metric === "revenue" ? "paid" : "paidCount"}
                        name="Paid"
                        stackId="a"
                        fill="#10b981"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey={metric === "revenue" ? "unpaid" : "unpaidCount"}
                        name="Unpaid / COD"
                        stackId="a"
                        fill="#f59e0b"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No active orders in this period yet.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3 flex flex-col">
            <CardHeader>
              <CardTitle>Payment Status Breakdown</CardTitle>
              <p className="text-sm text-muted-foreground">
                {totalOrdersCount} total orders by status &amp; value
              </p>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-between gap-4">
              <div className="h-[220px] w-full">
                {hasPaymentData ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={86}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name, item) => [
                          `${value} orders (${formatCurrency(item?.payload?.amount || 0)})`,
                          String(name),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    No orders yet.
                  </div>
                )}
              </div>

              <div className="space-y-2 border-t pt-3">
                {paymentStatusData.map((item) => {
                  const pct =
                    totalOrdersCount > 0
                      ? Math.round((item.value / totalOrdersCount) * 100)
                      : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-slate-700 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-slate-500">
                          {item.value} ({pct}%)
                        </span>
                        <span className="font-bold text-slate-900 min-w-[70px] text-right">
                          {formatCurrency(item.amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Link href={`${adminBase}/orders`}>
              <Button variant="ghost" size="sm">View All</Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentOrders.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">No recent orders found.</p>
            ) : (
              recentOrders.map((order) => {
                const rawTs =
                  order.createdAt ||
                  (order.order_id?.startsWith("local_")
                    ? Number(order.order_id.split("_")[1])
                    : null);
                const d = rawTs ? new Date(rawTs) : null;
                const formattedDate =
                  d && !Number.isNaN(d.getTime())
                    ? d.toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : null;

                return (
                  <div key={order._id || order.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-lg border hover:bg-slate-50 transition">
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold leading-none text-sm truncate">{order.order_id}</p>
                      <p className="text-xs text-muted-foreground">
                        Customer: {order.shippingDetails?.fullName || "Customer"}
                        {formattedDate ? ` • ${formattedDate}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6">
                      <div className="text-left sm:text-right">
                        <p className="font-medium text-sm">₹{Number(order.amount).toFixed(2)}</p>
                        <Badge variant="secondary" className="text-[10px] uppercase">
                          {order.order_status === "created" ? "Order Placed" : order.order_status}
                        </Badge>
                      </div>
                      <Link href={`${adminBase}/orders/userspecific?userId=${order.user_id}&orderId=${order.order_id}`}>
                        <Button size="sm" variant="outline">Details</Button>
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
