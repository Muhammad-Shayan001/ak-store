import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";
import { Product, Review } from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isSupabaseConfigured()) {
    return { title: "Product Not Found" };
  }

  const supabase = await createServerSupabaseClient();
  const { data: product } = await supabase
    .from("products")
    .select("name, description, images:product_images(url, sort_order)")
    .eq("slug", slug)
    .eq("is_active", true)
    .eq("is_archived", false)
    .single();

  if (!product) {
    return { title: "Product Not Found" };
  }

  const images = (product.images as Array<{ url: string; sort_order: number }> | undefined) ?? [];
  const firstImage = images.sort((a, b) => a.sort_order - b.sort_order)[0]?.url;

  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: {
      title: product.name,
      description: product.description.slice(0, 160),
      images: firstImage ? [{ url: firstImage }] : [],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isSupabaseConfigured()) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();

  const { data: productData } = await supabase
    .from("products")
    .select(`
      *,
      category:categories!products_category_id_fkey(id, name, slug),
      images:product_images(id, url, alt_text, sort_order),
      variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, sku_suffix, is_active)
    `)
    .eq("slug", slug)
    .eq("is_active", true)
    .eq("is_archived", false)
    .single();

  if (!productData) {
    notFound();
  }

  const product = productData as Product;

  const [{ data: reviewsData }, { data: relatedData }, { data: { user } }] =
    await Promise.all([
      supabase
        .from("reviews")
        .select("*, profile:profiles(full_name)")
        .eq("product_id", product.id)
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
      supabase
        .from("products")
        .select(`
          *,
          category:categories!products_category_id_fkey(id, name, slug),
          images:product_images(id, url, alt_text, sort_order),
          variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
        `)
        .eq("category_id", product.category_id)
        .neq("id", product.id)
        .eq("is_active", true)
        .eq("is_archived", false)
        .limit(4),
      supabase.auth.getUser(),
    ]);

  let initialWishlisted = false;
  let canReview = false;

  if (user) {
    const [{ data: w }, { data: purchased }] = await Promise.all([
      supabase
        .from("wishlists")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_id", product.id)
        .maybeSingle(),
      supabase
        .from("order_items")
        .select("id, order:orders!inner(user_id, status)")
        .eq("product_id", product.id)
        .eq("order.user_id", user.id)
        .neq("order.status", "cancelled")
        .limit(1),
    ]);
    initialWishlisted = !!w;
    canReview = (purchased?.length ?? 0) > 0;
  }

  return (
    <ProductDetailClient
      product={product}
      reviews={(reviewsData as Review[] | null) ?? []}
      relatedProducts={(relatedData as Product[] | null) ?? []}
      initialWishlisted={initialWishlisted}
      isAuthenticated={!!user}
      canReview={canReview}
    />
  );
}
