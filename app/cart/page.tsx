"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Trash2, Plus, Minus, ArrowRight } from "lucide-react";
import { useCart, getCartSubtotal } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export default function CartPage() {
  const { items, updateQuantity, removeItem } = useCart();
  const subtotal = getCartSubtotal(items);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Your Shopping Bag is Empty"
          description="Looks like you haven't added any cosmetics or bangles yet."
          actionLabel="Explore Collection"
          actionHref="/shop"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl font-bold text-charcoal mb-8">Shopping Bag</h1>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2 divide-y divide-border-soft rounded-2xl border border-border-soft bg-white px-6">
          {items.map((item) => {
            const base = item.sale_price ?? item.price;
            const unitPrice = Math.max(0, base + (item.price_adjustment || 0));
            return (
              <div
                key={`${item.product_id}-${item.variant_id ?? "default"}`}
                className="flex gap-5 py-6"
              >
                <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-blush">
                  <Image
                    src={item.image_url || "/placeholder.png"}
                    alt={item.name}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex justify-between gap-4">
                    <div>
                      <Link
                        href={`/product/${item.slug}`}
                        className="font-serif text-lg font-semibold text-charcoal hover:text-gold-dark"
                      >
                        {item.name}
                      </Link>
                      {item.variant_label && (
                        <p className="text-xs text-muted mt-0.5">{item.variant_label}</p>
                      )}
                      <p className="text-sm text-muted mt-1">{formatPrice(unitPrice)} each</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.product_id, item.variant_id)}
                      aria-label={`Remove ${item.name}`}
                      className="text-muted hover:text-rose-600 h-fit"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <div className="inline-flex items-center rounded-lg border border-border-soft">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.product_id, item.variant_id, item.quantity - 1)
                        }
                        aria-label="Decrease quantity"
                        className="px-3 py-1.5 hover:bg-blush"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-3 text-sm font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.product_id, item.variant_id, item.quantity + 1)
                        }
                        disabled={item.quantity >= item.max_stock}
                        aria-label="Increase quantity"
                        className="px-3 py-1.5 hover:bg-blush disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-base font-bold text-charcoal">
                      {formatPrice(unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border-soft bg-white p-6 h-fit space-y-5">
          <h2 className="font-serif text-2xl font-bold text-charcoal">Order Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Subtotal</span>
              <span className="font-medium text-charcoal">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Shipping</span>
              <span className="text-muted">Calculated at checkout</span>
            </div>
          </div>
          <div className="border-t border-border-soft pt-4 flex justify-between font-bold text-base">
            <span>Estimated Total</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <Link href="/checkout" className="block">
            <Button className="w-full" size="lg">
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
