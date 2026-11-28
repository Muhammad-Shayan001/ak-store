"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { GripVertical, Trash2, Plus, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { slugify } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
}

interface ImageItem { url: string; alt_text: string; sort_order: number; }
interface VariantItem {
  id?: string;
  name: string;
  value: string;
  variant_type: "size" | "color" | "shade" | "other";
  price_adjustment: number;
  stock_quantity: number;
  sku_suffix: string;
  is_active: boolean;
}

interface ProductFormData {
  name: string;
  slug: string;
  description: string;
  category_id: string;
  subcategory_id: string;
  price: string;
  sale_price: string;
  sku: string;
  stock_quantity: string;
  low_stock_threshold: string;
  is_featured: boolean;
  is_active: boolean;
  images: ImageItem[];
  variants: VariantItem[];
}

interface AdminProductFormProps {
  initialData?: Partial<ProductFormData> & { id?: string };
  isEdit?: boolean;
}

export function AdminProductForm({ initialData, isEdit = false }: AdminProductFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState<ProductFormData>({
    name: initialData?.name ?? "",
    slug: initialData?.slug ?? "",
    description: initialData?.description ?? "",
    category_id: initialData?.category_id ?? "",
    subcategory_id: initialData?.subcategory_id ?? "",
    price: initialData?.price ?? "",
    sale_price: initialData?.sale_price ?? "",
    sku: initialData?.sku ?? "",
    stock_quantity: initialData?.stock_quantity ?? "0",
    low_stock_threshold: initialData?.low_stock_threshold ?? "5",
    is_featured: initialData?.is_featured ?? false,
    is_active: initialData?.is_active ?? true,
    images: initialData?.images ?? [],
    variants: initialData?.variants ?? [],
  });

  useEffect(() => {
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
  }, []);

  const rootCategories = categories.filter((c) => !c.parent_id);
  const subcategories = categories.filter(
    (c) => c.parent_id === form.category_id
  );

  const handleNameChange = (name: string) => {
    setForm((f) => ({
      ...f,
      name,
      slug: f.slug === "" || f.slug === slugify(f.name) ? slugify(name) : f.slug,
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) { showToast(data.error || "Upload failed", "error"); continue; }
        setForm((f) => ({
          ...f,
          images: [
            ...f.images,
            { url: data.url, alt_text: form.name, sort_order: f.images.length },
          ],
        }));
      }
      showToast("Images uploaded", "success");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = (idx: number) =>
    setForm((f) => ({
      ...f,
      images: f.images.filter((_, i) => i !== idx).map((img, i) => ({ ...img, sort_order: i })),
    }));

  const addVariant = () =>
    setForm((f) => ({
      ...f,
      variants: [
        ...f.variants,
        { name: "Size", value: "", variant_type: "size", price_adjustment: 0, stock_quantity: 0, sku_suffix: "", is_active: true },
      ],
    }));

  const updateVariant = (idx: number, field: keyof VariantItem, value: unknown) =>
    setForm((f) => ({
      ...f,
      variants: f.variants.map((v, i) => (i === idx ? { ...v, [field]: value } : v)),
    }));

  const removeVariant = (idx: number) =>
    setForm((f) => ({ ...f, variants: f.variants.filter((_, i) => i !== idx) }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        sale_price: form.sale_price ? Number(form.sale_price) : null,
        stock_quantity: Number(form.stock_quantity),
        low_stock_threshold: Number(form.low_stock_threshold),
        category_id: form.category_id || null,
        subcategory_id: form.subcategory_id || null,
        variants: form.variants.map((v) => ({
          ...v,
          price_adjustment: Number(v.price_adjustment),
          stock_quantity: Number(v.stock_quantity),
        })),
      };

      const url = isEdit && initialData?.id
        ? `/api/admin/products/${initialData.id}`
        : "/api/admin/products";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Save failed", "error");
        return;
      }

      showToast(isEdit ? "Product updated!" : "Product created!", "success");
      router.push("/admin/products");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-4xl">
      {/* Basic Info */}
      <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-5">
        <h2 className="font-semibold text-charcoal">Basic Information</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Product Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Slug *</label>
            <input
              type="text"
              required
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm font-mono focus:border-gold focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Description</label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none resize-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Category</label>
            <select
              value={form.category_id}
              onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value, subcategory_id: "" }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none"
            >
              <option value="">Select Category</option>
              {rootCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {subcategories.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">Subcategory</label>
              <select
                value={form.subcategory_id}
                onChange={(e) => setForm((f) => ({ ...f, subcategory_id: e.target.value }))}
                className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none"
              >
                <option value="">None</option>
                {subcategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Pricing & Inventory */}
      <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-5">
        <h2 className="font-semibold text-charcoal">Pricing &amp; Inventory</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Price (Rs.) *</label>
            <input type="number" required min={0} step={0.01} value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Sale Price (Rs.)</label>
            <input type="number" min={0} step={0.01} value={form.sale_price}
              onChange={(e) => setForm((f) => ({ ...f, sale_price: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">SKU *</label>
            <input type="text" required value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm font-mono focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Stock Qty *</label>
            <input type="number" required min={0} value={form.stock_quantity}
              onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Low Stock Alert at</label>
            <input type="number" min={0} value={form.low_stock_threshold}
              onChange={(e) => setForm((f) => ({ ...f, low_stock_threshold: e.target.value }))}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm focus:border-gold focus:outline-none" />
          </div>
        </div>
        <div className="flex gap-6">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
            Active (visible in store)
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.is_featured}
              onChange={(e) => setForm((f) => ({ ...f, is_featured: e.target.checked }))} />
            Featured on homepage
          </label>
        </div>
      </div>

      {/* Images */}
      <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-charcoal">Product Images</h2>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg border border-border-soft px-3 py-1.5 text-sm text-charcoal hover:bg-blush disabled:opacity-50 cursor-pointer"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload Images
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            className="hidden"
            onChange={handleImageUpload}
          />
        </div>

        <p className="text-xs text-muted">Max 5MB per image. JPEG, PNG, WebP, AVIF. First image is the primary product photo.</p>

        {form.images.length > 0 ? (
          <div className="flex flex-wrap gap-4">
            {form.images.map((img, idx) => (
              <div key={idx} className="relative group">
                <div className="relative h-24 w-20 overflow-hidden rounded-lg border border-border-soft bg-blush">
                  <Image src={img.url} alt={img.alt_text || `Image ${idx + 1}`} fill sizes="80px" className="object-cover" />
                </div>
                {idx === 0 && (
                  <span className="absolute top-1 left-1 rounded bg-charcoal px-1 py-0.5 text-[10px] text-white font-semibold">
                    Primary
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute -top-2 -right-2 hidden group-hover:flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white cursor-pointer"
                  aria-label="Remove image"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border-2 border-dashed border-border-soft p-8 text-center text-sm text-muted">
            No images uploaded yet. Click &ldquo;Upload Images&rdquo; to add product photos.
          </div>
        )}
      </div>

      {/* Variants */}
      <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-charcoal">Variants</h2>
            <p className="text-xs text-muted mt-0.5">Size, Color, Shade options for this product</p>
          </div>
          <button
            type="button"
            onClick={addVariant}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-soft px-3 py-1.5 text-sm text-charcoal hover:bg-blush cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Variant
          </button>
        </div>

        {form.variants.length > 0 && (
          <div className="space-y-3">
            {form.variants.map((v, idx) => (
              <div key={idx} className="grid grid-cols-6 gap-2 items-center rounded-lg border border-border-soft bg-cream/50 p-3">
                <div>
                  <label className="block text-[10px] text-muted mb-1">Type</label>
                  <select
                    value={v.variant_type}
                    onChange={(e) => updateVariant(idx, "variant_type", e.target.value)}
                    className="w-full rounded border border-border-soft px-2 py-1.5 text-xs focus:outline-none"
                  >
                    <option value="size">Size</option>
                    <option value="color">Color</option>
                    <option value="shade">Shade</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-muted mb-1">Label</label>
                  <input type="text" placeholder="e.g. Size" value={v.name}
                    onChange={(e) => updateVariant(idx, "name", e.target.value)}
                    className="w-full rounded border border-border-soft px-2 py-1.5 text-xs focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] text-muted mb-1">Value *</label>
                  <input type="text" required placeholder="e.g. 2.6" value={v.value}
                    onChange={(e) => updateVariant(idx, "value", e.target.value)}
                    className="w-full rounded border border-border-soft px-2 py-1.5 text-xs focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] text-muted mb-1">+/- Price</label>
                  <input type="number" step={0.01} value={v.price_adjustment}
                    onChange={(e) => updateVariant(idx, "price_adjustment", Number(e.target.value))}
                    className="w-full rounded border border-border-soft px-2 py-1.5 text-xs focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] text-muted mb-1">Stock</label>
                  <input type="number" min={0} value={v.stock_quantity}
                    onChange={(e) => updateVariant(idx, "stock_quantity", Number(e.target.value))}
                    className="w-full rounded border border-border-soft px-2 py-1.5 text-xs focus:outline-none" />
                </div>
                <div className="flex items-end justify-end gap-1 pb-0.5">
                  <label className="flex items-center gap-1 text-[10px] text-muted cursor-pointer">
                    <input type="checkbox" checked={v.is_active}
                      onChange={(e) => updateVariant(idx, "is_active", e.target.checked)} />
                    Active
                  </label>
                  <button type="button" onClick={() => removeVariant(idx)}
                    className="p-1 text-muted hover:text-rose-600 cursor-pointer" aria-label="Remove variant">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <Button type="submit" isLoading={saving} size="lg">
          {isEdit ? "Save Changes" : "Create Product"}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => router.push("/admin/products")}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
