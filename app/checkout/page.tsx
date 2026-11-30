"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Tag, CheckCircle2, MessageCircle } from "lucide-react";
import { useCart, getCartSubtotal } from "@/hooks/useCart";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Address } from "@/types/database";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart } = useCart();
  const { showToast } = useToast();

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);

  const [customerName, setCustomerName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [shippingCity, setShippingCity] = useState("");
  const [notes, setNotes] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount_amount: number;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [shippingFeeSetting, setShippingFeeSetting] = useState(0);
  const [freeThreshold, setFreeThreshold] = useState(0);
  const [whatsappPhone, setWhatsappPhone] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();

    supabase
      .from("site_settings")
      .select("shipping_fee, free_shipping_threshold, whatsapp_phone")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (data) {
          setShippingFeeSetting(Number(data.shipping_fee));
          setFreeThreshold(Number(data.free_shipping_threshold));
          setWhatsappPhone(data.whatsapp_phone ?? "");
        }
      });

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        setIsLoggedIn(true);
        setGuestEmail(user.email ?? "");
        const [{ data: profile }, { data: addresses }] = await Promise.all([
          supabase.from("profiles").select("full_name, phone").eq("id", user.id).single(),
          supabase.from("addresses").select("*").eq("user_id", user.id).order("is_default", { ascending: false }),
        ]);

        if (profile) {
          setCustomerName(profile.full_name || "");
          setCustomerPhone(profile.phone || "");
        }
        if (addresses && addresses.length > 0) {
          setSavedAddresses(addresses as Address[]);
          const def = addresses[0] as Address;
          setCustomerName(def.full_name);
          setCustomerPhone(def.phone);
          setShippingAddress(def.address_line);
          setShippingCity(def.city);
        }
      }
    });
  }, []);

  const subtotal = getCartSubtotal(items);
  const discountAmount = appliedCoupon ? appliedCoupon.discount_amount : 0;
  const effectiveShipping =
    subtotal - discountAmount >= freeThreshold ? 0 : shippingFeeSetting;
  const total = Math.max(0, subtotal - discountAmount + effectiveShipping);
  const whatsappNumber = whatsappPhone.replace(/\D/g, "");
  const whatsappMessage = [
    "Hello AK Store! I would like to order:",
    ...items.map(
      (item) =>
        `- ${item.name}${item.variant_label ? ` (${item.variant_label})` : ""} x${item.quantity}`
    ),
    `Subtotal: ${formatPrice(subtotal)}`,
    `Shipping: ${effectiveShipping === 0 ? "Free" : formatPrice(effectiveShipping)}`,
    `Estimated total: ${formatPrice(total)}`,
    "Please confirm availability and delivery details.",
  ].join("\n");
  const whatsappUrl =
    whatsappNumber.length >= 8
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`
      : "";

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setValidatingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode, subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Invalid coupon", "error");
        setAppliedCoupon(null);
        return;
      }
      setAppliedCoupon({ code: data.code, discount_amount: data.discount_amount });
      showToast(`Coupon ${data.code} applied!`, "success");
    } catch {
      showToast("Failed to validate coupon", "error");
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    setPlacingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          guest_email: guestEmail,
          customer_phone: customerPhone,
          shipping_address: shippingAddress,
          shipping_city: shippingCity,
          notes,
          payment_method: "cod",
          coupon_code: appliedCoupon?.code || "",
          items: items.map((i) => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not place order", "error");
        return;
      }

      await clearCart();
      showToast("Order placed successfully!", "success");
      router.push(`/order-confirmation/${data.order_number}`);
    } catch {
      showToast("Network error while placing order", "error");
    } finally {
      setPlacingOrder(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Your bag is empty"
          description="Add cosmetics or bangles to your bag before checking out."
          actionLabel="Continue Shopping"
          actionHref="/shop"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl font-bold text-charcoal mb-8">Checkout</h1>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <form onSubmit={handlePlaceOrder} className="lg:col-span-2 space-y-6">
          {!isLoggedIn && (
            <div className="rounded-xl border border-border-soft bg-blush/50 p-4 text-sm flex items-center justify-between">
              <span>Checking out as a guest</span>
              <Link href="/login?redirect=/checkout" className="font-semibold text-gold-dark hover:underline">
                Sign in for faster checkout
              </Link>
            </div>
          )}

          {savedAddresses.length > 0 && (
            <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-3">
              <h2 className="font-serif text-xl font-semibold text-charcoal">Saved Addresses</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(addr.full_name);
                      setCustomerPhone(addr.phone);
                      setShippingAddress(addr.address_line);
                      setShippingCity(addr.city);
                    }}
                    className="rounded-xl border border-border-soft p-3 text-left text-xs hover:border-gold cursor-pointer"
                  >
                    <p className="font-semibold text-charcoal">{addr.label}</p>
                    <p className="text-muted mt-0.5">{addr.address_line}, {addr.city}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal">Delivery Details</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="c-name" className="block text-sm font-medium text-charcoal mb-1">
                  Full Name *
                </label>
                <input
                  id="c-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="c-phone" className="block text-sm font-medium text-charcoal mb-1">
                  Phone Number *
                </label>
                <input
                  id="c-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            {!isLoggedIn && (
              <div>
                <label htmlFor="c-email" className="block text-sm font-medium text-charcoal mb-1">
                  Email Address (for order confirmation) *
                </label>
                <input
                  id="c-email"
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="c-address" className="block text-sm font-medium text-charcoal mb-1">
                Street Address *
              </label>
              <input
                id="c-address"
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="House #, Street, Area"
                className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="c-city" className="block text-sm font-medium text-charcoal mb-1">
                City *
              </label>
              <input
                id="c-city"
                type="text"
                required
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="c-notes" className="block text-sm font-medium text-charcoal mb-1">
                Delivery Notes (Optional)
              </label>
              <textarea
                id="c-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any special instructions for the rider..."
                className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-charcoal">Payment Method</h2>
            <label className="flex items-start gap-3 rounded-xl border border-charcoal bg-blush/30 p-4 cursor-pointer">
              <input type="radio" name="payment" value="cod" defaultChecked className="mt-1" />
              <div>
                <p className="text-sm font-semibold text-charcoal">Cash on Delivery (COD)</p>
                <p className="text-xs text-muted mt-0.5">
                  Pay in cash when your parcel is delivered to your doorstep.
                </p>
              </div>
            </label>
          </div>

          <Button type="submit" isLoading={placingOrder} size="lg" className="w-full">
            Place Order ({formatPrice(total)})
          </Button>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-700/20 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4" />
              Order via WhatsApp
            </a>
          )}
        </form>

        {/* Order Summary */}
        <div className="rounded-2xl border border-border-soft bg-white p-6 h-fit space-y-5">
          <h2 className="font-serif text-2xl font-bold text-charcoal">Order Summary</h2>

          <ul className="divide-y divide-border-soft text-sm">
            {items.map((item) => {
              const unit = Math.max(0, (item.sale_price ?? item.price) + (item.price_adjustment || 0));
              return (
                <li
                  key={`${item.product_id}-${item.variant_id ?? "default"}`}
                  className="py-3 flex justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-charcoal">
                      {item.name} &times; {item.quantity}
                    </p>
                    {item.variant_label && (
                      <p className="text-xs text-muted">{item.variant_label}</p>
                    )}
                  </div>
                  <span className="font-semibold text-charcoal">
                    {formatPrice(unit * item.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Coupon Box */}
          <div className="border-t border-border-soft pt-4 space-y-2">
            <label htmlFor="coupon-input" className="text-xs font-semibold uppercase tracking-wider text-gold-dark flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5" /> Promo Code
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-input"
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Enter coupon code"
                className="flex-1 rounded-lg border border-border-soft px-3 py-2 text-sm uppercase focus:border-gold focus:outline-none"
              />
              <Button
                type="button"
                variant="outline"
                isLoading={validatingCoupon}
                onClick={handleApplyCoupon}
              >
                Apply
              </Button>
            </div>
            {appliedCoupon && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {appliedCoupon.code} applied (-{formatPrice(appliedCoupon.discount_amount)})
              </p>
            )}
          </div>

          <div className="border-t border-border-soft pt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatPrice(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted">Shipping</span>
              <span>{effectiveShipping === 0 ? "Free" : formatPrice(effectiveShipping)}</span>
            </div>
            <div className="border-t border-border-soft pt-3 flex justify-between text-base font-bold text-charcoal">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
