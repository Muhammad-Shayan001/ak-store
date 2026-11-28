"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { X, Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import { useCart, getCartSubtotal } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export function CartDrawer() {
  const { items, isDrawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart();
  const subtotal = getCartSubtotal(items);

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/40 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label="Shopping Cart"
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-soft px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-gold-dark" />
            <h2 className="font-serif text-xl font-semibold text-charcoal">
              Your Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close cart"
            className="rounded-lg p-1.5 text-muted hover:bg-blush hover:text-charcoal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-12 w-12 text-blush-deep mb-3" />
              <p className="font-serif text-xl text-charcoal">Your bag is empty</p>
              <p className="mt-1 text-sm text-muted">
                Explore our cosmetics and handcrafted bangles to add items.
              </p>
              <Link
                href="/shop"
                onClick={() => setDrawerOpen(false)}
                className="mt-6 rounded-lg bg-charcoal px-6 py-2.5 text-sm font-medium text-white hover:bg-charcoal/90"
              >
                Shop Collection
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border-soft">
              {items.map((item) => {
                const base = item.sale_price ?? item.price;
                const unitPrice = Math.max(0, base + (item.price_adjustment || 0));
                return (
                  <li
                    key={`${item.product_id}-${item.variant_id ?? "default"}`}
                    className="flex gap-4 py-4"
                  >
                    <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-blush">
                      <Image
                        src={item.image_url || "/placeholder.png"}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex justify-between gap-2">
                        <div>
                          <Link
                            href={`/product/${item.slug}`}
                            onClick={() => setDrawerOpen(false)}
                            className="text-sm font-medium text-charcoal hover:text-gold-dark line-clamp-1"
                          >
                            {item.name}
                          </Link>
                          {item.variant_label && (
                            <p className="text-xs text-muted mt-0.5">{item.variant_label}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.product_id, item.variant_id)}
                          aria-label={`Remove ${item.name}`}
                          className="text-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center rounded-lg border border-border-soft">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.product_id, item.variant_id, item.quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="px-2 py-1 text-charcoal hover:bg-blush"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2.5 text-xs font-medium">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.product_id, item.variant_id, item.quantity + 1)
                            }
                            disabled={item.quantity >= item.max_stock}
                            aria-label="Increase quantity"
                            className="px-2 py-1 text-charcoal hover:bg-blush disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-sm font-semibold text-charcoal">
                          {formatPrice(unitPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border-soft bg-cream/60 px-6 py-5 space-y-4">
            <div className="flex items-center justify-between text-base font-semibold text-charcoal">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">
              Shipping and coupon discounts are calculated at checkout.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/cart" onClick={() => setDrawerOpen(false)}>
                <Button variant="outline" className="w-full">
                  View Cart
                </Button>
              </Link>
              <Link href="/checkout" onClick={() => setDrawerOpen(false)}>
                <Button className="w-full">Checkout</Button>
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
