import React from "react";
import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ShopClient } from "@/components/store/ShopClient";
import { Category, Product } from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Cosmetics & Bangles",
  description:
    "Browse our full collection of cosmetics, lipsticks, highlighters, bridal kundan bangles, and minimalist everyday bracelets.",
};

const PAGE_SIZE = 12;

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const search = typeof sp.search === "string" ? sp.search.trim() : "";
  const category = typeof sp.category === "string" ? sp.category.trim() : "";
  const subcategory = typeof sp.subcategory === "string" ? sp.subcategory.trim() : "";
  const minPrice = typeof sp.minPrice === "string" ? sp.minPrice.trim() : "";
  const maxPrice = typeof sp.maxPrice === "string" ? sp.maxPrice.trim() : "";
  const sort = typeof sp.sort === "string" ? sp.sort.trim() : "newest";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  if (!isSupabaseConfigured()) {
    return (
      <ShopClient
        products={[]}
        totalCount={0}
        page={page}
        pageSize={PAGE_SIZE}
        categories={[]}
        wishlistedIds={[]}
        isAuthenticated={false}
        initialFilters={{ search, category, subcategory, minPrice, maxPrice, sort }}
      />
    );
  }

  const supabase = await createServerSupabaseClient();

  const { data: categoriesData } = await supabase
    .from("categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const categories = (categoriesData as Category[] | null) ?? [];

  let query = supabase
    .from("products")
    .select(
      `
      *,
      category:categories!products_category_id_fkey(id, name, slug),
      images:product_images(id, url, alt_text, sort_order),
      variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, is_active)
    `,
      { count: "exact" }
    )
    .eq("is_active", true)
    .eq("is_archived", false);

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%,sku.ilike.%${search}%`);
  }

  if (category) {
    const cat = categories.find((c) => c.slug === category);
    if (cat) {
      query = query.eq("category_id", cat.id);
    }
  }

  if (subcategory) {
    const sub = categories.find((c) => c.slug === subcategory);
    if (sub) {
      query = query.eq("subcategory_id", sub.id);
    }
  }

  if (minPrice && !Number.isNaN(Number(minPrice))) {
    query = query.gte("price", Number(minPrice));
  }

  if (maxPrice && !Number.isNaN(Number(maxPrice))) {
    query = query.lte("price", Number(maxPrice));
  }

  if (sort === "price_asc") {
    query = query.order("price", { ascending: true });
  } else if (sort === "price_desc") {
    query = query.order("price", { ascending: false });
  } else if (sort === "popular") {
    query = query.order("sales_count", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;
  query = query.range(from, to);

  const { data: productsData, count } = await query;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let wishlistedIds: string[] = [];
  if (user) {
    const { data: wData } = await supabase
      .from("wishlists")
      .select("product_id")
      .eq("user_id", user.id);
    wishlistedIds = (wData ?? []).map((w) => w.product_id);
  }

  return (
    <ShopClient
      products={(productsData as Product[] | null) ?? []}
      totalCount={count ?? 0}
      page={page}
      pageSize={PAGE_SIZE}
      categories={categories}
      wishlistedIds={wishlistedIds}
      isAuthenticated={!!user}
      initialFilters={{
        search,
        category,
        subcategory,
        minPrice,
        maxPrice,
        sort,
      }}
    />
  );
}
