import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, Truck, ShieldCheck, Star, ArrowRight } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/store/ProductCard";
import { Banner, Category, Product, Review } from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let banners: Banner[] = [];
  let rootCategories: Category[] = [];
  let arrivalsList: Product[] = [];
  let bestSellerList: Product[] = [];
  let reviewList: Review[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    const [
      { data: bannerData },
      { data: categoryData },
      { data: newArrivalData },
      { data: bestSellerData },
      { data: testimonialData },
    ] = await Promise.all([
      supabase
        .from("banners")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("categories")
        .select("*")
        .is("parent_id", null)
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .limit(4),
      supabase
        .from("products")
        .select(`
        *,
        category:categories!products_category_id_fkey(id, name, slug),
        images:product_images(id, url, alt_text, sort_order),
        variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
      `)
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("created_at", { ascending: false })
        .limit(4),
      supabase
        .from("products")
        .select(`
        *,
        category:categories!products_category_id_fkey(id, name, slug),
        images:product_images(id, url, alt_text, sort_order),
        variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
      `)
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("sales_count", { ascending: false })
        .limit(4),
      supabase
        .from("reviews")
        .select(`
        *,
        profile:profiles(full_name),
        product:products(name, slug)
      `)
        .eq("status", "approved")
        .gte("rating", 4)
        .order("created_at", { ascending: false })
        .limit(3),
    ]);

    banners = (bannerData as Banner[] | null) ?? [];
    rootCategories = (categoryData as Category[] | null) ?? [];
    arrivalsList = (newArrivalData as Product[] | null) ?? [];
    bestSellerList = (bestSellerData as Product[] | null) ?? [];
    reviewList = (testimonialData as Review[] | null) ?? [];
  }

  const heroBanner = banners.find((b) => b.placement === "hero");
  const offerBanner = banners.find((b) => b.placement === "offer");

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Banner */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-blush via-cream to-[#f1e4dc]">
        <div aria-hidden="true" className="absolute -left-28 -top-24 h-80 w-80 rounded-full bg-white/60 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-40 right-1/3 h-80 w-80 rounded-full bg-blush-deep/50 blur-3xl" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:px-8 lg:py-24">
          <div className="relative z-10 space-y-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-dark shadow-sm backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              The AK Beauty Edit
            </span>
            <div className="space-y-4">
              <h1 className="max-w-xl font-serif text-5xl font-medium leading-[0.98] tracking-tight text-charcoal sm:text-6xl lg:text-7xl">
                {heroBanner?.title || (
                  <>
                    A little glow.
                    <br />
                    <span className="italic text-[#986c7b]">A lot of you.</span>
                  </>
                )}
              </h1>
              <p className="max-w-lg text-base leading-7 text-muted sm:text-lg">
                {heroBanner?.subtitle ||
                  "Thoughtfully chosen cosmetics and handcrafted bangles to make getting ready feel like your favourite part of the day."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href={heroBanner?.link_url || "/shop"}
                className="inline-flex items-center gap-2 rounded-full bg-charcoal px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-charcoal/15 transition hover:-translate-y-0.5 hover:bg-[#513847]"
              >
                {heroBanner?.cta_text || "Shop the collection"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/shop?category=bangles"
                className="inline-flex items-center gap-2 rounded-full border border-charcoal/15 bg-white/70 px-7 py-3.5 text-sm font-semibold text-charcoal transition hover:border-gold-dark/50 hover:bg-white"
              >
                Discover bangles
              </Link>
            </div>
            <p className="text-xs font-medium tracking-wide text-muted">
              Delivery charges shown at checkout <span className="mx-2 text-gold">&bull;</span> Cash on delivery
            </p>
          </div>

          <div className="relative mx-auto aspect-[4/3] w-full max-w-2xl rounded-[2rem] border-[7px] border-white/80 bg-white shadow-2xl shadow-[#6a4555]/15 lg:aspect-[5/4]">
            <div className="absolute -right-4 -top-4 z-10 flex h-20 w-20 rotate-6 flex-col items-center justify-center rounded-full bg-[#fffaf0] text-center text-[9px] font-bold uppercase leading-tight tracking-wider text-gold-dark shadow-lg sm:-right-6 sm:-top-6 sm:h-24 sm:w-24">
              Made for
              <br />
              your moment
              <Sparkles className="mt-1 h-4 w-4" />
            </div>
            <div className="absolute inset-0 overflow-hidden rounded-[1.55rem]">
              <Image
                src={
                  heroBanner?.image_url ||
                  "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=1400&q=85"
                }
                alt={heroBanner?.title || "AK Store beauty and cosmetics collection"}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal/40 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/50 bg-white/85 p-4 shadow-lg backdrop-blur-md sm:bottom-7 sm:left-7 sm:right-7 sm:p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold-dark">
                  Your everyday ritual, elevated
                </p>
                <p className="mt-1 font-serif text-xl font-semibold text-charcoal sm:text-2xl">
                  Find the little things that feel like you.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 rounded-2xl border border-border-soft bg-white p-6 sm:grid-cols-3">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-charcoal">Free Delivery</h2>
              <p className="text-xs text-muted">Shown by city at checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-charcoal">Cash on Delivery</h2>
              <p className="text-xs text-muted">Pay safely at your doorstep</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-charcoal">Authentic Quality</h2>
              <p className="text-xs text-muted">Skin-friendly formulas &amp; fine finishes</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      {rootCategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">
                Collections
              </p>
              <h2 className="font-serif text-3xl font-bold text-charcoal mt-1">
                Shop by Category
              </h2>
            </div>
            <Link href="/shop" className="text-sm font-medium text-gold-dark hover:underline">
              View All
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {rootCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/shop?category=${cat.slug}`}
                className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-border-soft bg-blush"
              >
                <Image
                  src={
                    cat.image_url ||
                    "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&q=80"
                  }
                  alt={cat.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal/75 via-charcoal/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-white">
                  <h3 className="font-serif text-3xl font-bold">{cat.name}</h3>
                  {cat.description && (
                    <p className="mt-1 text-sm text-white/90 line-clamp-1">{cat.description}</p>
                  )}
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
                    Explore {cat.name} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* New Arrivals */}
      {arrivalsList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">
                Just Landed
              </p>
              <h2 className="font-serif text-3xl font-bold text-charcoal mt-1">
                New Arrivals
              </h2>
            </div>
            <Link href="/shop?sort=newest" className="text-sm font-medium text-gold-dark hover:underline">
              Shop Newest
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {arrivalsList.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Offers Section */}
      {offerBanner && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-2xl bg-charcoal text-white">
            <div className="grid grid-cols-1 items-center lg:grid-cols-2">
              <div className="p-8 sm:p-12 space-y-4">
                <span className="inline-block rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-gold">
                  Limited Time Offer
                </span>
                <h2 className="font-serif text-3xl font-bold sm:text-4xl">
                  {offerBanner.title}
                </h2>
                {offerBanner.subtitle && (
                  <p className="text-sm text-white/80 leading-relaxed">
                    {offerBanner.subtitle}
                  </p>
                )}
                {offerBanner.link_url && (
                  <Link
                    href={offerBanner.link_url}
                    className="mt-2 inline-flex items-center gap-2 rounded-lg bg-gold px-6 py-3 text-sm font-semibold text-charcoal hover:bg-gold/90"
                  >
                    {offerBanner.cta_text || "View Offer"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
              {offerBanner.image_url && (
                <div className="relative h-64 lg:h-full min-h-[260px]">
                  <Image
                    src={offerBanner.image_url}
                    alt={offerBanner.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover opacity-90"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Best Sellers */}
      {bestSellerList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">
                Customer Favorites
              </p>
              <h2 className="font-serif text-3xl font-bold text-charcoal mt-1">
                Best Sellers
              </h2>
            </div>
            <Link href="/shop?sort=popular" className="text-sm font-medium text-gold-dark hover:underline">
              View Popular
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {bestSellerList.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Testimonials */}
      {reviewList.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">
              Verified Reviews
            </p>
            <h2 className="font-serif text-3xl font-bold text-charcoal mt-1">
              Customer Reviews
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {reviewList.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-border-soft bg-white p-6 space-y-3"
              >
                <div className="flex gap-1 text-gold">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-gold" />
                  ))}
                </div>
                {rev.title && <h3 className="font-semibold text-charcoal">{rev.title}</h3>}
                <p className="text-sm text-muted leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                <div className="pt-2 border-t border-border-soft text-xs text-muted flex justify-between">
                  <span className="font-medium text-charcoal">
                    {rev.profile?.full_name || "Verified Buyer"}
                  </span>
                  {rev.product && (
                    <Link href={`/product/${rev.product.slug}`} className="text-gold-dark hover:underline">
                      {rev.product.name}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
