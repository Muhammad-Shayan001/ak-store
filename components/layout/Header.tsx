"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  Heart,
  User,
  Search,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { useCart, getCartItemCount } from "@/hooks/useCart";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function Header() {
  const router = useRouter();
  const { items, setDrawerOpen } = useCart();
  const itemCount = getCartItemCount(items);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const loadWishlistCount = async () => {
      try {
        const response = await fetch("/api/wishlist", { cache: "no-store" });
        if (!response.ok) {
          setWishlistCount(0);
          return;
        }
        const data = await response.json();
        setWishlistCount(
          Array.isArray(data.productIds) ? data.productIds.length : 0
        );
      } catch {
        setWishlistCount(0);
      }
    };

    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setIsLoggedIn(true);
        void loadWishlistCount();
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();
        setUserRole(profile?.role ?? "customer");
      } else {
        setIsLoggedIn(false);
        setUserRole(null);
        setWishlistCount(0);
      }
    };
    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    const handleWishlistChanged = () => {
      void loadWishlistCount();
    };
    window.addEventListener("wishlist:changed", handleWishlistChanged);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener("wishlist:changed", handleWishlistChanged);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(q ? `/shop?search=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border-soft bg-cream/95 backdrop-blur-md no-print">
      <div className="bg-gradient-to-r from-[#382a32] via-[#654656] to-[#382a32] text-cream text-center py-2 px-4 text-[11px] tracking-[0.12em]">
        A LITTLE TREAT FOR YOU: FREE SHIPPING ABOVE RS. 3,000 &bull;{" "}
        <span className="font-semibold text-[#f0d7b1]">WELCOME10</span> FOR 10% OFF
      </div>

      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-2 text-charcoal hover:bg-blush lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-white font-serif text-lg font-bold text-gold-dark shadow-sm">
              AK
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif text-[1.65rem] font-semibold tracking-tight text-charcoal">
                AK Store
              </span>
              <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-gold-dark sm:inline">
                Beauty, made yours
              </span>
            </span>
          </Link>
        </div>

        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-8 text-sm font-medium text-charcoal">
          <Link href="/shop" className="hover:text-gold-dark transition-colors">
            Shop All
          </Link>
          <Link href="/shop?category=cosmetics" className="hover:text-gold-dark transition-colors">
            Cosmetics
          </Link>
          <Link href="/shop?category=bangles" className="hover:text-gold-dark transition-colors">
            Bangles
          </Link>
          <Link href="/about" className="hover:text-gold-dark transition-colors">
            About
          </Link>
          <Link href="/track-order" className="hover:text-gold-dark transition-colors">
            Track Order
          </Link>
          <Link href="/contact" className="hover:text-gold-dark transition-colors">
            Contact
          </Link>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search products"
            className="rounded-lg p-2 text-charcoal hover:bg-blush"
          >
            <Search className="h-5 w-5" />
          </button>

          {userRole === "admin" && (
            <Link
              href="/admin"
              className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-blush px-2.5 py-1.5 text-xs font-semibold text-gold-dark hover:bg-blush-deep"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          )}

          <Link
            href={isLoggedIn ? "/wishlist" : "/login?redirect=/wishlist"}
            aria-label="Wishlist"
            className="relative rounded-lg p-2 text-charcoal hover:bg-blush"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>

          <Link
            href={isLoggedIn ? "/account" : "/login"}
            aria-label={isLoggedIn ? "My Account" : "Sign In"}
            className="rounded-lg p-2 text-charcoal hover:bg-blush"
          >
            <User className="h-5 w-5" />
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open shopping bag"
            className="relative rounded-lg p-2 text-charcoal hover:bg-blush cursor-pointer"
          >
            <ShoppingBag className="h-5 w-5" />
            {itemCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-charcoal px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-border-soft bg-white px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-xl gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lipsticks, highlighters, kundan bangles..."
              className="flex-1 rounded-lg border border-border-soft px-4 py-2 text-sm focus:border-gold focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="rounded-lg bg-charcoal px-4 py-2 text-sm font-medium text-white hover:bg-charcoal/90"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {mobileOpen && (
        <div className="border-t border-border-soft bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-3 text-sm font-medium text-charcoal">
            <Link href="/shop" onClick={() => setMobileOpen(false)} className="py-1">
              Shop All
            </Link>
            <Link href="/shop?category=cosmetics" onClick={() => setMobileOpen(false)} className="py-1">
              Cosmetics
            </Link>
            <Link href="/shop?category=bangles" onClick={() => setMobileOpen(false)} className="py-1">
              Bangles
            </Link>
            <Link href="/about" onClick={() => setMobileOpen(false)} className="py-1">
              About Us
            </Link>
            <Link href="/track-order" onClick={() => setMobileOpen(false)} className="py-1">
              Track Order
            </Link>
            <Link href="/contact" onClick={() => setMobileOpen(false)} className="py-1">
              Contact
            </Link>
            {userRole === "admin" && (
              <Link href="/admin" onClick={() => setMobileOpen(false)} className="py-1 text-gold-dark font-semibold">
                Admin Dashboard
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
