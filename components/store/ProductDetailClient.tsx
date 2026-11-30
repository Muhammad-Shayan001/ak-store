"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, ShoppingBag, Star, Check, Minus, Plus, ShieldCheck, Ruler } from "lucide-react";
import { Product, ProductVariant, Review } from "@/types/database";
import { formatPrice, formatDate, getDiscountPercentage } from "@/lib/utils";
import { useCart } from "@/hooks/useCart";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ProductCard } from "@/components/store/ProductCard";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

interface ProductDetailClientProps {
  product: Product;
  reviews: Review[];
  relatedProducts: Product[];
  initialWishlisted: boolean;
  isAuthenticated: boolean;
  canReview: boolean;
}

export function ProductDetailClient({
  product,
  reviews,
  relatedProducts,
  initialWishlisted,
  isAuthenticated,
  canReview,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const sortedImages = [...(product.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const activeVariants = (product.variants ?? []).filter((v) => v.is_active);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    activeVariants.find((v) => v.stock_quantity > 0) ?? activeVariants[0] ?? null
  );
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [handCircumference, setHandCircumference] = useState("");

  const isBangle = /bangle|bracelet/i.test(
    `${product.name} ${product.category?.name ?? ""}`
  );

  useEffect(() => {
    const storageKey = "ak-store-recently-viewed";
    let previousIds: string[];

    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      previousIds = Array.isArray(saved)
        ? saved.filter((id): id is string => typeof id === "string" && id !== product.id).slice(0, 5)
        : [];
      window.localStorage.setItem(storageKey, JSON.stringify([product.id, ...previousIds]));
    } catch (error) {
      console.warn("[Recently Viewed] Browser storage is unavailable:", error);
      return;
    }

    if (!isSupabaseConfigured() || previousIds.length === 0) return;

    let active = true;
    const supabase = createClient();
    void supabase
      .from("products")
      .select(`
        *,
        category:categories!products_category_id_fkey(id, name, slug),
        images:product_images(id, url, alt_text, sort_order),
        variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
      `)
      .in("id", previousIds)
      .eq("is_active", true)
      .eq("is_archived", false)
      .then(({ data, error }) => {
        if (error) {
          console.error("[Recently Viewed] Could not load products:", error.message);
          return;
        }
        if (!active || !data) return;
        const productsById = new Map(
          (data as Product[]).map((recentProduct) => [recentProduct.id, recentProduct])
        );
        setRecentProducts(
          previousIds
            .map((id) => productsById.get(id))
            .filter((recentProduct): recentProduct is Product => Boolean(recentProduct))
        );
      });

    return () => {
      active = false;
    };
  }, [product.id]);

  // Review form state
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const basePrice = product.sale_price ?? product.price;
  const effectivePrice = Math.max(
    0,
    basePrice + (selectedVariant ? Number(selectedVariant.price_adjustment) : 0)
  );
  const discount = getDiscountPercentage(product.price, product.sale_price);
  const availableStock = selectedVariant
    ? selectedVariant.stock_quantity
    : product.stock_quantity;

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const handleAddToCart = async () => {
    if (availableStock <= 0) return;

    await addItem({
      product_id: product.id,
      variant_id: selectedVariant?.id ?? null,
      name: product.name,
      slug: product.slug,
      image_url: sortedImages[0]?.url ?? "",
      price: product.price,
      sale_price: product.sale_price,
      variant_label: selectedVariant
        ? `${selectedVariant.name}: ${selectedVariant.value}`
        : null,
      price_adjustment: selectedVariant?.price_adjustment ?? 0,
      max_stock: availableStock,
      quantity,
    });

    showToast("Added to your shopping bag!", "success");
  };

  const handleToggleWishlist = async () => {
    if (!isAuthenticated) {
      showToast("Please sign in to save to wishlist", "info");
      router.push(`/login?redirect=/product/${product.slug}`);
      return;
    }

    if (!product.id?.trim()) {
      showToast("Could not identify this product", "error");
      return;
    }

    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: product.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setWishlisted(data.wishlisted);
      window.dispatchEvent(new CustomEvent("wishlist:changed"));
      showToast(data.wishlisted ? "Saved to wishlist" : "Removed from wishlist", "success");
    } else {
      showToast(data.error || "Could not update wishlist", "error");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          rating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit review", "error");
        return;
      }
      showToast(data.message || "Review submitted for approval", "success");
      setReviewTitle("");
      setReviewComment("");
    } catch {
      showToast("Network error", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-20">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-muted flex items-center gap-2">
        <Link href="/" className="hover:text-charcoal">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-charcoal">Shop</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link href={`/shop?category=${product.category.slug}`} className="hover:text-charcoal">
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-charcoal font-medium">{product.name}</span>
      </nav>

      {/* Main Product Section */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-border-soft bg-blush">
            <Image
              src={
                sortedImages[selectedImageIdx]?.url ||
                "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&q=80"
              }
              alt={sortedImages[selectedImageIdx]?.alt_text || product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
            {discount > 0 && (
              <span className="absolute left-4 top-4 rounded-full bg-charcoal px-3 py-1 text-xs font-semibold text-white">
                Save {discount}%
              </span>
            )}
          </div>

          {sortedImages.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {sortedImages.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer ${
                    idx === selectedImageIdx ? "border-gold-dark" : "border-border-soft"
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={img.alt_text || product.name}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-6">
          <div>
            {product.category && (
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">
                {product.category.name}
              </p>
            )}
            <h1 className="mt-1 font-serif text-3xl font-bold text-charcoal sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex items-center gap-4">
              <div className="flex items-baseline gap-2.5">
                <span className="text-2xl font-bold text-charcoal">
                  {formatPrice(effectivePrice)}
                </span>
                {product.sale_price !== null && product.sale_price < product.price && (
                  <span className="text-base text-muted line-through">
                    {formatPrice(product.price)}
                  </span>
                )}
              </div>
              {avgRating && (
                <div className="flex items-center gap-1 text-sm text-charcoal">
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  <span className="font-semibold">{avgRating}</span>
                  <span className="text-muted">({reviews.length})</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-muted whitespace-pre-line">
            {product.description}
          </p>

          {/* Variants */}
          {activeVariants.length > 0 && (
            <div className="space-y-2.5">
              <label className="block text-sm font-medium text-charcoal">
                {activeVariants[0].name}:{" "}
                <span className="text-gold-dark">{selectedVariant?.value}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {activeVariants.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  const out = variant.stock_quantity <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={out}
                      onClick={() => {
                        setSelectedVariant(variant);
                        setQuantity(1);
                      }}
                      className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isSelected
                          ? "border-charcoal bg-charcoal text-white"
                          : "border-border-soft bg-white text-charcoal hover:border-gold"
                      }`}
                    >
                      {variant.value}
                      {variant.price_adjustment > 0 && ` (+${formatPrice(variant.price_adjustment)})`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isBangle && (
            <details className="rounded-xl border border-border-soft bg-white p-4">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-charcoal">
                <Ruler className="h-4 w-4 text-gold-dark" />
                Bangle size guide &amp; fit helper
              </summary>
              <div className="mt-4 space-y-3 text-sm text-muted">
                <p>
                  For a closed bangle, measure around the widest part of your hand with your thumb tucked in;
                  wrist size alone may not predict whether it will pass over your hand.
                </p>
                <label htmlFor="hand-circumference" className="block text-xs font-medium text-charcoal">
                  Hand circumference in centimetres
                </label>
                <input
                  id="hand-circumference"
                  type="number"
                  min="10"
                  max="35"
                  step="0.1"
                  value={handCircumference}
                  onChange={(event) => setHandCircumference(event.target.value)}
                  placeholder="For example, 19.5"
                  className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none"
                />
                {Number(handCircumference) > 0 && (
                  <p aria-live="polite" className="rounded-lg bg-blush/60 p-3 text-charcoal">
                    Your hand circumference is approximately{" "}
                    <strong>
                      {(Number(handCircumference) / Math.PI).toFixed(1)} cm
                    </strong>{" "}
                    across. Compare this with the bangle&apos;s inner diameter and allow a little extra room
                    for comfortable fit. If unsure, contact us before ordering.
                  </p>
                )}
              </div>
            </details>
          )}

          {/* Stock Status */}
          <div className="text-sm">
            {availableStock > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <Check className="h-4 w-4" />
                In Stock ({availableStock} available)
              </span>
            ) : (
              <span className="text-rose-600 font-medium">Out of Stock</span>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center rounded-lg border border-border-soft bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3.5 py-2.5 text-charcoal hover:bg-blush"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(availableStock || 1, q + 1))}
                disabled={quantity >= availableStock}
                aria-label="Increase quantity"
                className="px-3.5 py-2.5 text-charcoal hover:bg-blush disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="lg"
              disabled={availableStock <= 0}
              onClick={handleAddToCart}
              className="flex-1 min-w-[180px]"
            >
              <ShoppingBag className="h-4 w-4" />
              {availableStock > 0 ? "Add to Bag" : "Out of Stock"}
            </Button>

            <button
              type="button"
              onClick={handleToggleWishlist}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              className="rounded-lg border border-border-soft bg-white p-3.5 text-charcoal hover:bg-blush cursor-pointer"
            >
              <Heart className={`h-5 w-5 ${wishlisted ? "fill-rose-500 text-rose-500" : ""}`} />
            </button>
          </div>

          <div className="rounded-xl border border-border-soft bg-blush/50 p-4 text-xs text-muted space-y-1.5">
            <p className="flex items-center gap-2 text-charcoal font-medium">
              <ShieldCheck className="h-4 w-4 text-gold-dark" />
              SKU: {product.sku}
            </p>
            <p>Cash on Delivery available nationwide. Free shipping on orders over Rs. 3,000.</p>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="border-t border-border-soft pt-12">
        <h2 className="font-serif text-3xl font-bold text-charcoal mb-6">
          Customer Reviews ({reviews.length})
        </h2>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">
                No reviews yet. Verified buyers can share their experience after ordering.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-border-soft bg-white p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-gold">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-gold" />
                      ))}
                    </div>
                    <span className="text-xs text-muted">{formatDate(rev.created_at)}</span>
                  </div>
                  {rev.title && <h3 className="font-semibold text-charcoal">{rev.title}</h3>}
                  <p className="text-sm text-muted">{rev.comment}</p>
                  <p className="text-xs text-charcoal font-medium">
                    {rev.profile?.full_name || "Customer"}{" "}
                    {rev.is_verified_purchase && (
                      <span className="ml-1 text-emerald-700">&bull; Verified Purchase</span>
                    )}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-border-soft bg-white p-6 h-fit">
            <h3 className="font-serif text-xl font-semibold text-charcoal mb-3">
              Write a Review
            </h3>
            {canReview ? (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1">Rating</label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= rating ? "fill-gold text-gold" : "text-border-soft"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="rev-title" className="block text-xs font-medium text-charcoal mb-1">
                    Title (Optional)
                  </label>
                  <input
                    id="rev-title"
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="rev-comment" className="block text-xs font-medium text-charcoal mb-1">
                    Review
                  </label>
                  <textarea
                    id="rev-comment"
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
                  />
                </div>
                <Button type="submit" isLoading={submittingReview} className="w-full">
                  Submit Review
                </Button>
              </form>
            ) : (
              <p className="text-sm text-muted">
                Only logged-in customers who have purchased this item can leave a review.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-border-soft pt-12">
          <h2 className="font-serif text-3xl font-bold text-charcoal mb-6">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {recentProducts.length > 0 && (
        <section className="border-t border-border-soft pt-12">
          <h2 className="mb-6 font-serif text-3xl font-bold text-charcoal">
            Recently viewed
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {recentProducts.map((recentProduct) => (
              <ProductCard key={recentProduct.id} product={recentProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
