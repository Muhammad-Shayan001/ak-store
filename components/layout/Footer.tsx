"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ui/ToastProvider";

export function Footer() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || "Subscribed successfully!", "success");
        setEmail("");
      } else {
        showToast(data.error || "Could not subscribe", "error");
      }
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="border-t border-border-soft bg-white text-charcoal no-print">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <h3 className="font-serif text-2xl font-bold">AK Store</h3>
            <p className="text-sm text-muted leading-relaxed">
              Curated cosmetics and handcrafted bangles designed to celebrate everyday grace and festive elegance.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-4">
              Shop
            </h4>
            <ul className="space-y-2.5 text-sm text-muted">
              <li><Link href="/shop" className="hover:text-charcoal">All Products</Link></li>
              <li><Link href="/shop?category=cosmetics" className="hover:text-charcoal">Cosmetics</Link></li>
              <li><Link href="/shop?category=bangles" className="hover:text-charcoal">Bangles</Link></li>
              <li><Link href="/wishlist" className="hover:text-charcoal">Wishlist</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-4">
              Customer Care
            </h4>
            <ul className="space-y-2.5 text-sm text-muted">
              <li><Link href="/about" className="hover:text-charcoal">About Us</Link></li>
              <li><Link href="/track-order" className="hover:text-charcoal">Track an Order</Link></li>
              <li><Link href="/contact" className="hover:text-charcoal">Contact Us</Link></li>
              <li><Link href="/shipping-returns" className="hover:text-charcoal">Shipping &amp; Returns</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-charcoal">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-charcoal">Terms of Service</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-4">
              Join Our Newsletter
            </h4>
            <p className="text-sm text-muted mb-3">
              Receive early access to new shades, bangle drops, and exclusive offers.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2">
              <label htmlFor="footer-newsletter" className="sr-only">
                Email address
              </label>
              <input
                id="footer-newsletter"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 rounded-lg bg-charcoal px-4 py-2 text-sm font-medium text-white hover:bg-charcoal/90 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "..." : "Join"}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-10 border-t border-border-soft pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <p>&copy; {new Date().getFullYear()} AK Store. All rights reserved.</p>
          <p>Cash on Delivery available nationwide.</p>
        </div>
      </div>
    </footer>
  );
}
