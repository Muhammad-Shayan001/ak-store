import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Product } from "@/types/database";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function WishlistPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/wishlist");
  }

  const { data: wishlistRows } = await supabase
    .from("wishlists")
    .select(`
      product:products (
        *,
        category:categories!products_category_id_fkey(id, name, slug),
        images:product_images(id, url, alt_text, sort_order),
        variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
      )
    `)
    .eq("user_id", user.id);

  const products = (wishlistRows ?? [])
    .map((r) => r.product as unknown as Product | null)
    .filter((p): p is Product => !!p && p.is_active && !p.is_archived);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl font-bold text-charcoal mb-8">My Wishlist</h1>
      {products.length === 0 ? (
        <EmptyState
          title="Your Wishlist is Empty"
          description="Tap the heart icon on any cosmetic or bangle to save it here."
          actionLabel="Browse Shop"
          actionHref="/shop"
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} isWishlisted />
          ))}
        </div>
      )}
    </div>
  );
}
