import React from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingBag,
  Clock,
  Users,
  AlertTriangle,
  TrendingUp,
  Eye,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { formatPrice, formatDate } from "@/lib/utils";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin Dashboard | AK Store" };
export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const supabase = await createServerSupabaseClient();
  const adminDb = createAdminSupabaseClient();

  const [
    { data: ordersData },
    { count: totalCustomers },
    { data: productsData },
    { data: recentOrders },
    { data: topProducts },
  ] = await Promise.all([
    adminDb.from("orders").select("id, total, status, created_at"),
    adminDb.from("profiles").select("*", { count: "exact", head: true }).eq("role", "customer"),
    adminDb
      .from("products")
      .select("id, name, slug, sku, stock_quantity, low_stock_threshold, is_active, is_archived")
      .eq("is_active", true)
      .eq("is_archived", false),
    adminDb
      .from("orders")
      .select("id, order_number, customer_name, total, status, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    adminDb
      .from("products")
      .select("id, name, slug, sales_count, price, sale_price, images:product_images(url, sort_order)")
      .eq("is_active", true)
      .eq("is_archived", false)
      .order("sales_count", { ascending: false })
      .limit(5),
  ]);

  const orders = ordersData ?? [];
  const products = productsData ?? [];

  const totalRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((s, o) => s + Number(o.total), 0);
  const totalOrders = orders.length;
  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const lowStockProducts = products.filter(
    (p) => p.stock_quantity <= p.low_stock_threshold
  );

  const statusColor: Record<string, string> = {
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    confirmed: "bg-blue-50 text-blue-800 border-blue-200",
    shipped: "bg-purple-50 text-purple-800 border-purple-200",
    delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
    cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  };

  const statCards = [
    {
      label: "Total Revenue",
      value: formatPrice(totalRevenue),
      icon: DollarSign,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Total Orders",
      value: totalOrders.toLocaleString(),
      icon: ShoppingBag,
      color: "bg-blue-50 text-blue-700",
    },
    {
      label: "Pending Orders",
      value: pendingOrders.toLocaleString(),
      icon: Clock,
      color: "bg-amber-50 text-amber-700",
    },
    {
      label: "Total Customers",
      value: (totalCustomers ?? 0).toLocaleString(),
      icon: Users,
      color: "bg-purple-50 text-purple-700",
    },
    {
      label: "Low Stock Alerts",
      value: lowStockProducts.length.toLocaleString(),
      icon: AlertTriangle,
      color: "bg-rose-50 text-rose-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold text-charcoal">Dashboard</h1>
        <p className="text-sm text-muted mt-1">Welcome back, Admin</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-border-soft bg-white p-5 space-y-2"
          >
            <div className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${stat.color}`}>
              <stat.icon className="h-4.5 w-4.5" />
            </div>
            <p className="font-serif text-2xl font-bold text-charcoal">{stat.value}</p>
            <p className="text-xs text-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-3">
        {/* Recent Orders */}
        <div className="xl:col-span-2 rounded-2xl border border-border-soft bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-border-soft px-6 py-4">
            <h2 className="font-semibold text-charcoal">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs font-medium text-gold-dark hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-border-soft bg-cream/50 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="px-6 py-3 text-left">Order</th>
                  <th className="px-6 py-3 text-left">Customer</th>
                  <th className="px-6 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-right">Total</th>
                  <th className="px-6 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {(recentOrders ?? []).map((order) => (
                  <tr key={order.id} className="hover:bg-blush/20">
                    <td className="px-6 py-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium text-gold-dark hover:underline"
                      >
                        #{order.order_number}
                      </Link>
                    </td>
                    <td className="px-6 py-3 text-muted">{order.customer_name}</td>
                    <td className="px-6 py-3">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${statusColor[order.status] ?? ""}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right font-medium text-charcoal">
                      {formatPrice(order.total)}
                    </td>
                    <td className="px-6 py-3 text-right text-muted text-xs">
                      {formatDate(order.created_at)}
                    </td>
                  </tr>
                ))}
                {(!recentOrders || recentOrders.length === 0) && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-sm text-muted">
                      No orders yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Top Products */}
          <div className="rounded-2xl border border-border-soft bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-soft px-5 py-4">
              <h2 className="font-semibold text-charcoal">Top Products</h2>
              <TrendingUp className="h-4 w-4 text-muted" />
            </div>
            <ul className="divide-y divide-border-soft">
              {(topProducts ?? []).map((p, idx) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="text-xs font-bold text-muted w-4">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <Link href={`/admin/products/${p.id}/edit`} className="text-sm font-medium text-charcoal hover:text-gold-dark truncate block">
                      {p.name}
                    </Link>
                    <p className="text-xs text-muted">{p.sales_count} sold</p>
                  </div>
                  <span className="text-xs font-semibold text-charcoal shrink-0">
                    {formatPrice(p.sale_price ?? p.price)}
                  </span>
                </li>
              ))}
              {(!topProducts || topProducts.length === 0) && (
                <li className="px-5 py-6 text-center text-sm text-muted">No data</li>
              )}
            </ul>
          </div>

          {/* Low Stock Alerts */}
          {lowStockProducts.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-rose-200 px-5 py-4">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                <h2 className="font-semibold text-rose-800">Low Stock</h2>
              </div>
              <ul className="divide-y divide-rose-100">
                {lowStockProducts.slice(0, 5).map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <Link href={`/admin/products/${p.id}/edit`} className="font-medium text-rose-900 hover:underline truncate max-w-[180px]">
                      {p.name}
                    </Link>
                    <span className="ml-3 shrink-0 font-bold text-rose-700">
                      {p.stock_quantity} left
                    </span>
                  </li>
                ))}
                {lowStockProducts.length > 5 && (
                  <li className="px-5 py-2 text-xs text-rose-700 text-right">
                    <Link href="/admin/products?filter=low_stock" className="hover:underline">
                      +{lowStockProducts.length - 5} more
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
