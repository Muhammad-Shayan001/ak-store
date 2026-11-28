"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Printer, Package } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatPrice, formatDateTime } from "@/lib/utils";
import { use } from "react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-blue-100 text-blue-800",
  shipped: "bg-purple-100 text-purple-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

const ALL_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled"];

interface OrderItem {
  id: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  variant_label: string;
  product_name: string;
  sku: string;
}

interface OrderDetail {
  id: string;
  order_number: string;
  status: string;
  payment_method: string;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  total: number;
  coupon_code: string | null;
  notes: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  shipping_city: string;
  guest_email: string | null;
  profiles: { full_name: string | null; email: string } | null;
  items: OrderItem[];
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { showToast } = useToast();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [notFoundState, setNotFoundState] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/orders/${id}`);
      if (res.status === 404) {
        setNotFoundState(true);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setOrder(data.order);
      setNewStatus(data.order.status);
    } catch {
      showToast("Failed to load order", "error");
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchOrder();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchOrder]);

  const handleStatusUpdate = async () => {
    if (!order || newStatus === order.status) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update");
      }
      showToast(`Order status updated to ${newStatus}`, "success");
      await fetchOrder();
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : "Failed to update status",
        "error"
      );
    } finally {
      setUpdating(false);
    }
  };

  if (notFoundState) return notFound();

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 bg-blush/20 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!order) return null;

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-sm text-charcoal/60 hover:text-charcoal"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <Button
          variant="outline"
          onClick={() => window.print()}
          className="gap-2 no-print"
        >
          <Printer className="h-4 w-4" /> Print Invoice
        </Button>
      </div>

      {/* Header */}
      <div className="bg-white rounded-xl border border-blush/30 p-6 mb-6 print:border-none">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-serif font-bold text-charcoal">
              Order #{order.order_number}
            </h1>
            <p className="text-sm text-charcoal/60 mt-1">
              Placed on {formatDateTime(order.created_at)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 no-print">
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold capitalize"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s}
                </option>
              ))}
            </select>
            <Button
              onClick={handleStatusUpdate}
              disabled={updating || newStatus === order.status}
              className="gap-2"
            >
              {updating ? "Updating…" : "Update Status"}
            </Button>
          </div>
          <div className="print:block hidden">
            <span
              className={`inline-flex px-3 py-1 rounded-full text-sm font-medium capitalize ${
                STATUS_COLORS[order.status]
              }`}
            >
              {order.status}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Items */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-blush/30 p-6">
            <h2 className="font-semibold text-charcoal mb-4 flex items-center gap-2">
              <Package className="h-5 w-5 text-gold" /> Items
            </h2>
            <div className="space-y-4">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-4 pb-4 border-b border-blush/20 last:border-0 last:pb-0"
                >
                  <div className="relative h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-blush/20">
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="h-6 w-6 text-blush" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-charcoal truncate">
                      {item.product_name}
                    </p>
                    {item.variant_label && (
                      <p className="text-xs text-charcoal/60 mt-0.5">
                        {item.variant_label}
                      </p>
                    )}
                    <p className="text-xs text-charcoal/50 mt-0.5">SKU: {item.sku}</p>
                    <p className="text-sm text-charcoal/70 mt-1">
                      {formatPrice(item.unit_price)} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-charcoal">
                      {formatPrice(item.line_total)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-6 pt-4 border-t border-blush/30 space-y-2">
              <div className="flex justify-between text-sm text-charcoal/70">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>
                    Discount{" "}
                    {order.coupon_code && `(${order.coupon_code})`}
                  </span>
                  <span>-{formatPrice(order.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm text-charcoal/70">
                <span>Shipping</span>
                <span>
                  {order.shipping_fee === 0
                    ? "Free"
                    : formatPrice(order.shipping_fee)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-charcoal text-base pt-2 border-t border-blush/30">
                <span>Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
              <div className="flex justify-between text-sm text-charcoal/60">
                <span>Payment Method</span>
                <span className="uppercase font-medium">
                  {order.payment_method}
                </span>
              </div>
            </div>
          </div>

          {order.notes && (
            <div className="bg-white rounded-xl border border-blush/30 p-6">
              <h2 className="font-semibold text-charcoal mb-2">Order Notes</h2>
              <p className="text-sm text-charcoal/70">{order.notes}</p>
            </div>
          )}
        </div>

        {/* Customer & Shipping */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-blush/30 p-6">
            <h2 className="font-semibold text-charcoal mb-4">Customer</h2>
            {order.profiles ? (
              <div className="space-y-1 text-sm">
                <p className="font-medium text-charcoal">
                  {order.profiles.full_name || order.customer_name}
                </p>
                <p className="text-charcoal/70">{order.profiles.email}</p>
              </div>
            ) : (
              <div className="space-y-1 text-sm">
                <p className="font-medium text-charcoal">{order.customer_name}</p>
                <p className="text-charcoal/70">{order.guest_email || "Guest checkout"}</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-blush/30 p-6">
            <h2 className="font-semibold text-charcoal mb-4">
              Shipping Address
            </h2>
            <div className="space-y-1 text-sm text-charcoal/80">
              <p className="font-medium text-charcoal">
                {order.customer_name}
              </p>
              <p>{order.customer_phone}</p>
              <p>{order.shipping_address}</p>
              <p>{order.shipping_city}</p>
              {order.notes && (
                <p className="mt-2 italic text-charcoal/60">
                  {order.notes}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-blush/30 p-6">
            <h2 className="font-semibold text-charcoal mb-3">
              Current Status
            </h2>
            <span
              className={`inline-flex px-3 py-1 rounded-full text-sm font-medium capitalize ${
                STATUS_COLORS[order.status]
              }`}
            >
              {order.status}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
