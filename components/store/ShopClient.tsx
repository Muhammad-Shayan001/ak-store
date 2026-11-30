"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, ChevronLeft, ChevronRight } from "lucide-react";
import { Category, Product } from "@/types/database";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";

interface ShopClientProps {
  products: Product[];
  totalCount: number;
  page: number;
  pageSize: number;
  categories: Category[];
  wishlistedIds: string[];
  isAuthenticated: boolean;
  initialFilters: {
    search: string;
    category: string;
    subcategory: string;
    minPrice: string;
    maxPrice: string;
    sort: string;
  };
}

export function ShopClient({
  products,
  totalCount,
  page,
  pageSize,
  categories,
  wishlistedIds: initialWishlist,
  isAuthenticated,
  initialFilters,
}: ShopClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [search, setSearch] = useState(initialFilters.search);
  const [category, setCategory] = useState(initialFilters.category);
  const [subcategory, setSubcategory] = useState(initialFilters.subcategory);
  const [minPrice, setMinPrice] = useState(initialFilters.minPrice);
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice);
  const [sort, setSort] = useState(initialFilters.sort);
  const [wishlist, setWishlist] = useState<string[]>(initialWishlist);
  const [mobileFilters, setMobileFilters] = useState(false);

  const rootCategories = categories.filter((c) => !c.parent_id);
  const selectedRoot = rootCategories.find((c) => c.slug === category);
  const subcategories = selectedRoot
    ? categories.filter((c) => c.parent_id === selectedRoot.id)
    : categories.filter((c) => c.parent_id !== null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const applyFilters = (overrides: Record<string, string | number> = {}) => {
    const params = new URLSearchParams();
    const next = {
      search,
      category,
      subcategory,
      minPrice,
      maxPrice,
      sort,
      page: 1,
      ...overrides,
    };

    if (next.search) params.set("search", String(next.search));
    if (next.category) params.set("category", String(next.category));
    if (next.subcategory) params.set("subcategory", String(next.subcategory));
    if (next.minPrice) params.set("minPrice", String(next.minPrice));
    if (next.maxPrice) params.set("maxPrice", String(next.maxPrice));
    if (next.sort && next.sort !== "newest") params.set("sort", String(next.sort));
    if (Number(next.page) > 1) params.set("page", String(next.page));

    const qs = params.toString();
    router.push(qs ? `/shop?${qs}` : "/shop");
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!isAuthenticated) {
      showToast("Please sign in to save items to your wishlist", "info");
      router.push("/login?redirect=/shop");
      return;
    }

    try {
      if (!productId?.trim()) {
        showToast("Could not identify this product", "error");
        return;
      }

      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId }),
      });
      const data = await res.json();
      if (res.ok) {
        setWishlist((prev) =>
          data.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        window.dispatchEvent(new CustomEvent("wishlist:changed"));
        showToast(
          data.wishlisted ? "Saved to wishlist" : "Removed from wishlist",
          "success"
        );
      } else {
        showToast(data.error || "Could not update wishlist", "error");
      }
    } catch {
      showToast("Could not update wishlist", "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-border-soft pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-4xl font-bold text-charcoal">
            {selectedRoot ? selectedRoot.name : "Shop Collection"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Showing {products.length} of {totalCount} products
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilters(!mobileFilters)}
            className="inline-flex items-center gap-2 rounded-lg border border-border-soft bg-white px-4 py-2 text-sm font-medium text-charcoal lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>

          <label htmlFor="sort-select" className="sr-only">
            Sort products
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              applyFilters({ sort: e.target.value, page: 1 });
            }}
            className="rounded-lg border border-border-soft bg-white px-3.5 py-2 text-sm text-charcoal focus:border-gold focus:outline-none"
          >
            <option value="newest">Newest Arrivals</option>
            <option value="popular">Best Selling</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Sidebar Filters */}
        <aside className={`${mobileFilters ? "block" : "hidden"} lg:block space-y-6`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters({ page: 1 });
            }}
            className="space-y-6 rounded-2xl border border-border-soft bg-white p-5"
          >
            <div>
              <label htmlFor="shop-search" className="block text-xs font-semibold uppercase tracking-wider text-gold-dark mb-2">
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                <input
                  id="shop-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full rounded-lg border border-border-soft pl-9 pr-3 py-2 text-sm focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-2">
                Category
              </h2>
              <div className="space-y-1.5 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setCategory("");
                    setSubcategory("");
                    applyFilters({ category: "", subcategory: "", page: 1 });
                  }}
                  className={`block w-full text-left py-1 rounded px-2 ${
                    !category ? "bg-blush font-semibold text-charcoal" : "text-muted hover:text-charcoal"
                  }`}
                >
                  All Categories
                </button>
                {rootCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.slug);
                      setSubcategory("");
                      applyFilters({ category: cat.slug, subcategory: "", page: 1 });
                    }}
                    className={`block w-full text-left py-1 rounded px-2 ${
                      category === cat.slug
                        ? "bg-blush font-semibold text-charcoal"
                        : "text-muted hover:text-charcoal"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {subcategories.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-2">
                  Subcategory
                </h2>
                <div className="space-y-1.5 text-sm">
                  {subcategories.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => {
                        const nextSub = subcategory === sub.slug ? "" : sub.slug;
                        setSubcategory(nextSub);
                        applyFilters({ subcategory: nextSub, page: 1 });
                      }}
                      className={`block w-full text-left py-1 rounded px-2 ${
                        subcategory === sub.slug
                          ? "bg-blush font-semibold text-charcoal"
                          : "text-muted hover:text-charcoal"
                      }`}
                    >
                      {sub.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gold-dark mb-2">
                Price Range (Rs.)
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder="Min"
                  aria-label="Minimum price"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full rounded-lg border border-border-soft px-3 py-1.5 text-sm focus:border-gold focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Max"
                  aria-label="Maximum price"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full rounded-lg border border-border-soft px-3 py-1.5 text-sm focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-charcoal px-4 py-2 text-sm font-medium text-white hover:bg-charcoal/90 cursor-pointer"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("");
                  setSubcategory("");
                  setMinPrice("");
                  setMaxPrice("");
                  setSort("newest");
                  router.push("/shop");
                }}
                className="rounded-lg border border-border-soft px-3 py-2 text-sm text-muted hover:text-charcoal cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {products.length === 0 ? (
            <EmptyState
              title={
                totalCount === 0
                  ? "Our new collection is on its way"
                  : "No pieces match these filters"
              }
              description={
                totalCount === 0
                  ? "We are preparing new cosmetics and bangles for the store. Please check back soon."
                  : "Try clearing one or more filters to discover more pieces."
              }
              actionLabel={totalCount === 0 ? "View Home" : "Clear Filters"}
              actionHref={totalCount === 0 ? "/" : "/shop"}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isWishlisted={wishlist.includes(product.id)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => applyFilters({ page: page - 1 })}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-soft bg-white px-3 py-2 text-sm disabled:opacity-40 hover:bg-blush cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" /> Prev
                  </button>
                  <span className="px-4 text-sm text-muted">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => applyFilters({ page: page + 1 })}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-soft bg-white px-3 py-2 text-sm disabled:opacity-40 hover:bg-blush cursor-pointer"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
