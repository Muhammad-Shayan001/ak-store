"use client";

import { useState } from "react";
import { Product } from "@/types/database";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";

export function WishlistClient({ initialProducts }: { initialProducts: Product[] }) {
  const [products, setProducts] = useState(initialProducts);
  const { showToast } = useToast();

  const handleRemove = async (productId: string) => {
    try {
      const response = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId, action: "remove" }),
      });
      const data = await response.json();

      if (!response.ok) {
        showToast(data.error || "Could not remove item", "error");
        return;
      }

      setProducts((current) => current.filter((product) => product.id !== productId));
      window.dispatchEvent(new CustomEvent("wishlist:changed"));
      showToast("Removed from wishlist", "success");
    } catch {
      showToast("Could not remove item", "error");
    }
  };

  if (products.length === 0) {
    return (
      <EmptyState
        title="Your Wishlist is Empty"
        description="Tap the heart icon on any cosmetic or bangle to save it here."
        actionLabel="Browse Shop"
        actionHref="/shop"
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isWishlisted
          onToggleWishlist={handleRemove}
        />
      ))}
    </div>
  );
}
