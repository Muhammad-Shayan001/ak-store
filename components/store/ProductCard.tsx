"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ShoppingBag, Heart } from "lucide-react";
import { Product } from "@/types/database";
import { formatPrice, getDiscountPercentage } from "@/lib/utils";
import { useCart } from "@/hooks/useCart";
import { useToast } from "@/components/ui/ToastProvider";

interface ProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
}

export function ProductCard({
  product,
  isWishlisted = false,
  onToggleWishlist,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { showToast } = useToast();

  const primaryImage =
    product.images?.sort((a, b) => a.sort_order - b.sort_order)[0]?.url ??
    "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&q=80";

  const discount = getDiscountPercentage(product.price, product.sale_price);
  const effectivePrice = product.sale_price ?? product.price;
  const isOutOfStock = product.stock_quantity <= 0;

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isOutOfStock) return;

    const firstVariant = product.variants?.find((v) => v.is_active && v.stock_quantity > 0);

    await addItem({
      product_id: product.id,
      variant_id: firstVariant?.id ?? null,
      name: product.name,
      slug: product.slug,
      image_url: primaryImage,
      price: product.price,
      sale_price: product.sale_price,
      variant_label: firstVariant ? `${firstVariant.name}: ${firstVariant.value}` : null,
      price_adjustment: firstVariant?.price_adjustment ?? 0,
      max_stock: firstVariant ? firstVariant.stock_quantity : product.stock_quantity,
      quantity: 1,
    });
    showToast(`Added "${product.name}" to your bag`, "success");
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border-soft/80 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-charcoal/10">
      <Link href={`/product/${product.slug}`} className="relative aspect-[4/5] w-full overflow-hidden bg-blush">
        <Image
          src={primaryImage}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-dark shadow-sm">
            -{discount}%
          </span>
        )}
        {isOutOfStock && (
          <span className="absolute inset-0 flex items-center justify-center bg-charcoal/40 text-xs font-semibold uppercase tracking-wider text-white">
            Out of Stock
          </span>
        )}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!product.id) {
                showToast("This product cannot be saved right now", "error");
                return;
              }
              onToggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2 text-charcoal shadow-xs hover:bg-white"
          >
            <Heart
              className={`h-4 w-4 ${isWishlisted ? "fill-rose-500 text-rose-500" : ""}`}
            />
          </button>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          {product.category && (
            <p className="text-[11px] uppercase tracking-wider text-gold-dark font-medium">
              {product.category.name}
            </p>
          )}
          <Link
            href={`/product/${product.slug}`}
            className="mt-1 block font-serif text-xl font-semibold text-charcoal hover:text-gold-dark line-clamp-1"
          >
            {product.name}
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-charcoal">
              {formatPrice(effectivePrice)}
            </span>
            {product.sale_price !== null && product.sale_price < product.price && (
              <span className="text-xs text-muted line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={isOutOfStock}
            aria-label={`Add ${product.name} to bag`}
            className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-2 text-xs font-semibold text-charcoal transition-colors hover:bg-charcoal hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
