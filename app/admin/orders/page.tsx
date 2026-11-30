"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, Download, Eye, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatPrice, formatDateTime } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-blue-100 text-blue-800",
  shipped: "bg-purple-100 text-purple-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

interface Order {
  id: string;
  order_number: string;
  status: string;
  total: number;
  payment_method: string;
  created_at: string;
  profiles: { full_name: string | null; email: string } | null;
  customer_phone: string;
  shipping_city: string;
  customer_name: string;
  guest_email: string | null;
}

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);

      const res = await fetch(`/api/admin/orders?${params}`);
      if (!res.ok) throw new Error("Failed to fetch orders");
      const data = await res.json();
      setOrders(data.orders || []);
      setTotal(data.total || 0);
    } catch {
      showToast("Failed to load orders", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, status, dateFrom, dateTo, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOrders();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOrders]);

  const exportCSV = () => {
    window.open("/api/admin/reports/export?type=orders", "_blank", "noopener,noreferrer");
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-serif font-bold text-charcoal">Orders</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchOrders} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
          <Button variant="outline" onClick={exportCSV} className="gap-2">
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-blush/30 p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-charcoal/40" />
          <input
            type="text"
            placeholder="Order #, customer, phone…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-blush/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream border-b border-blush/30">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Order #</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Customer</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Phone</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">City</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Total</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Status</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Date</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/20">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-blush/30 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center">
                    <p className="font-serif text-xl font-semibold text-charcoal">No orders yet</p>
                    <p className="mt-1 text-sm text-charcoal/50">
                      New customer orders will appear here automatically.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-cream/50 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-charcoal">
                      #{order.order_number}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-charcoal">
                        {order.profiles?.full_name || order.customer_name || "Guest"}
                      </div>
                      <div className="text-xs text-charcoal/50">{order.profiles?.email || order.guest_email}</div>
                    </td>
                    <td className="px-4 py-3 text-charcoal/70">{order.customer_phone}</td>
                    <td className="px-4 py-3 text-charcoal/70">{order.shipping_city}</td>
                    <td className="px-4 py-3 font-semibold text-charcoal">
                      {formatPrice(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          STATUS_COLORS[order.status] || "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-charcoal/60 text-xs">
                      {formatDateTime(order.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex items-center gap-1 text-gold hover:text-gold/80 font-medium text-sm"
                      >
                        <Eye className="h-4 w-4" /> View
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-blush/20 px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-charcoal/60">
              Showing {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="text-sm py-1.5 px-3"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="text-sm py-1.5 px-3"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
