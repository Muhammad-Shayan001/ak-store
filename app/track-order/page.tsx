"use client";

import React, { useState } from "react";
import { PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface TrackingResult {
  order_number: string;
  status: string;
  created_at: string;
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<TrackingResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setOrder(null);

    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: orderNumber, phone }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to find that order.");
        return;
      }
      setOrder(data.order);
    } catch {
      setError("A network error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <section className="rounded-3xl border border-border-soft bg-white p-7 shadow-lg shadow-charcoal/5 sm:p-10">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-blush text-gold-dark">
          <PackageSearch className="h-6 w-6" />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Order care</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-charcoal">Track your order</h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Enter your order number and the phone number used at checkout. We only show the current order status.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="order-number" className="mb-1.5 block text-sm font-medium text-charcoal">
              Order number
            </label>
            <input
              id="order-number"
              required
              autoComplete="off"
              maxLength={40}
              value={orderNumber}
              onChange={(event) => setOrderNumber(event.target.value)}
              placeholder="AK-20261128-ABC123"
              className="w-full rounded-xl border border-border-soft px-4 py-3 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="order-phone" className="mb-1.5 block text-sm font-medium text-charcoal">
              Checkout phone number
            </label>
            <input
              id="order-phone"
              required
              type="tel"
              autoComplete="tel"
              maxLength={25}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+92 300 0000000"
              className="w-full rounded-xl border border-border-soft px-4 py-3 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <Button type="submit" className="w-full" isLoading={loading}>
            Find my order
          </Button>
        </form>

        {error && (
          <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        {order && (
          <div aria-live="polite" className="mt-6 rounded-2xl border border-border-soft bg-cream p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Order status</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="font-serif text-xl font-semibold text-charcoal">#{order.order_number}</p>
              <span className="rounded-full bg-blush px-3 py-1 text-xs font-bold capitalize text-gold-dark">
                {order.status}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">
              Placed {new Date(order.created_at).toLocaleDateString()}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
