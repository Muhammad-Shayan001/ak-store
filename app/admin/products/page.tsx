"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Search, Pencil, Copy, Archive, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface AdminProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  sale_price: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  is_active: boolean;
  is_archived: boolean;
  is_featured: boolean;
  sales_count: number;
  created_at: string;
  images?: Array<{ url: string; sort_order: number }>;
  category?: { name: string } | null;
}

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const fetchProducts = useCallback(async (p = page, s = search, f = filter) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(p), search: s, filter: f });
      const res = await fetch(`/api/admin/products?${params}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setProducts(data.products ?? []);
      setTotal(data.total ?? 0);
    } catch {
      showToast("Failed to load products", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, filter, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchProducts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchProducts]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchProducts(1, search, filter);
  };

  const handleDuplicate = async (id: string, name: string) => {
    try {
      const res = await fetch(`/api/admin/products/${id}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || "Duplicate failed", "error"); return; }
      showToast(`"${name}" duplicated as inactive draft`, "success");
      fetchProducts(1, search, filter);
    } catch {
      showToast("Failed to duplicate product", "error");
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm("Archive this product? It will be hidden from the storefront.")) return;
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      if (!res.ok) { showToast("Archive failed", "error"); return; }
      showToast("Product archived", "success");
      fetchProducts(page, search, filter);
    } catch {
      showToast("Archive failed", "error");
    }
  };

  const handleBulkAction = async (action: "activate" | "deactivate" | "delete") => {
    if (selected.length === 0) { showToast("No products selected", "info"); return; }
    if (!confirm(`${action} ${selected.length} selected product(s)?`)) return;

    for (const id of selected) {
      if (action === "delete") {
        await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      } else {
        const res = await fetch(`/api/admin/products/${id}`);
        const { product } = await res.json();
        await fetch(`/api/admin/products/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...product, is_active: action === "activate", images: product.images ?? [], variants: product.variants ?? [] }),
        });
      }
    }

    setSelected([]);
    showToast("Bulk action applied", "success");
    fetchProducts(page, search, filter);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-charcoal">Products</h1>
          <p className="text-sm text-muted mt-1">{total} products total</p>
        </div>
        <Link href="/admin/products/new">
          <Button>
            <Plus className="h-4 w-4" /> Add Product
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-[200px] max-w-sm">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or SKU..."
              className="w-full rounded-lg border border-border-soft pl-9 pr-3 py-2 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">Search</Button>
        </form>

        <select
          value={filter}
          onChange={(e) => { setFilter(e.target.value); setPage(1); fetchProducts(1, search, e.target.value); }}
          className="rounded-lg border border-border-soft bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none"
        >
          <option value="">All Active</option>
          <option value="inactive">Inactive</option>
          <option value="low_stock">Low Stock</option>
          <option value="archived">Archived</option>
        </select>

        {selected.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => handleBulkAction("activate")}>Activate</Button>
            <Button variant="outline" size="sm" onClick={() => handleBulkAction("deactivate")}>Deactivate</Button>
            <Button variant="danger" size="sm" onClick={() => handleBulkAction("delete")}>Archive Selected</Button>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border-soft bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-border-soft bg-cream/50 text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-3 text-left">
                  <input type="checkbox" aria-label="Select all" onChange={(e) => setSelected(e.target.checked ? products.map((p) => p.id) : [])} />
                </th>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">SKU</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-soft">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted mx-auto" />
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="mx-auto max-w-sm">
                      <p className="font-serif text-xl font-semibold text-charcoal">Start your catalog</p>
                      <p className="mt-1 text-sm text-muted">
                        Add your first cosmetics or bangles product to publish it in the storefront.
                      </p>
                      <Link
                        href="/admin/products/new"
                        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-charcoal px-4 py-2 text-sm font-medium text-white"
                      >
                        <Plus className="h-4 w-4" /> Add Product
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const imgUrl = (p.images ?? []).sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
                  const isLowStock = p.stock_quantity <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className={`hover:bg-blush/10 ${selected.includes(p.id) ? "bg-blush/20" : ""}`}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={selected.includes(p.id)}
                          onChange={(e) =>
                            setSelected((prev) =>
                              e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                            )
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {imgUrl ? (
                            <div className="relative h-10 w-10 overflow-hidden rounded-lg bg-blush shrink-0">
                              <Image src={imgUrl} alt={p.name} fill sizes="40px" className="object-cover" />
                            </div>
                          ) : (
                            <div className="h-10 w-10 rounded-lg bg-blush-deep shrink-0" />
                          )}
                          <div>
                            <p className="font-medium text-charcoal max-w-[200px] truncate">{p.name}</p>
                            {p.is_featured && (
                              <span className="text-[10px] text-gold-dark font-semibold uppercase">★ Featured</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted font-mono text-xs">{p.sku}</td>
                      <td className="px-4 py-3 text-muted">{p.category?.name ?? "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div>
                          <p className="font-semibold text-charcoal">{formatPrice(p.sale_price ?? p.price)}</p>
                          {p.sale_price && (
                            <p className="text-xs text-muted line-through">{formatPrice(p.price)}</p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-semibold ${isLowStock ? "text-rose-600" : "text-charcoal"}`}>
                          {p.stock_quantity}
                        </span>
                        {isLowStock && <p className="text-[10px] text-rose-500">Low stock</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                          p.is_active ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}>
                          {p.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/admin/products/${p.id}/edit`} className="p-1.5 rounded hover:bg-blush text-muted hover:text-charcoal" aria-label="Edit">
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button type="button" onClick={() => handleDuplicate(p.id, p.name)} className="p-1.5 rounded hover:bg-blush text-muted hover:text-charcoal cursor-pointer" aria-label="Duplicate">
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleArchive(p.id)} className="p-1.5 rounded hover:bg-rose-50 text-muted hover:text-rose-600 cursor-pointer" aria-label="Archive">
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-border-soft px-4 py-3 flex items-center justify-between">
            <p className="text-xs text-muted">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => { const p = page - 1; setPage(p); fetchProducts(p, search, filter); }}
                className="rounded-lg border border-border-soft px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-blush cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => { const p = page + 1; setPage(p); fetchProducts(p, search, filter); }}
                className="rounded-lg border border-border-soft px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-blush cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
