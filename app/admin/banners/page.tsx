"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Plus, Pencil, Trash2, ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface Banner {
  id: string;
  title: string | null;
  subtitle: string | null;
  image_url: string;
  link_url: string | null;
  button_text: string | null;
  position: string;
  sort_order: number;
  is_active: boolean;
}

const emptyForm = {
  title: "",
  subtitle: "",
  image_url: "",
  link_url: "",
  button_text: "",
  position: "hero",
  sort_order: 0,
  is_active: true,
};

export default function AdminBannersPage() {
  const { showToast } = useToast();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [imgError, setImgError] = useState(false);

  const fetchBanners = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/banners");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setBanners(data.banners || []);
    } catch {
      showToast("Failed to load banners", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchBanners();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchBanners]);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setImgError(false);
    setModalOpen(true);
  };

  const openEdit = (banner: Banner) => {
    setEditId(banner.id);
    setForm({
      title: banner.title || "",
      subtitle: banner.subtitle || "",
      image_url: banner.image_url,
      link_url: banner.link_url || "",
      button_text: banner.button_text || "",
      position: banner.position,
      sort_order: banner.sort_order,
      is_active: banner.is_active,
    });
    setImgError(false);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this banner?")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/banners/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete");
      }
      showToast("Banner deleted", "success");
      fetchBanners();
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : "Failed to delete",
        "error"
      );
    } finally {
      setDeleting(null);
    }
  };

  const handleSave = async () => {
    if (!form.image_url.trim()) {
      showToast("Image URL is required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title || null,
        subtitle: form.subtitle || null,
        image_url: form.image_url.trim(),
        link_url: form.link_url || null,
        button_text: form.button_text || null,
        position: form.position,
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active,
      };

      const url = editId
        ? `/api/admin/banners/${editId}`
        : "/api/admin/banners";
      const method = editId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save");
      }
      showToast(editId ? "Banner updated" : "Banner created", "success");
      setModalOpen(false);
      fetchBanners();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-serif font-bold text-charcoal">
          Banners
        </h1>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add Banner
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-48 bg-blush/20 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="bg-white rounded-xl border border-blush/30 p-12 text-center">
          <ImageIcon className="h-10 w-10 text-blush mx-auto mb-3" />
          <p className="text-charcoal/50">No banners yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`bg-white rounded-xl border overflow-hidden ${
                banner.is_active
                  ? "border-blush/30"
                  : "border-blush/20 opacity-60"
              }`}
            >
              <div className="relative h-40">
                <Image
                  src={banner.image_url}
                  alt={banner.title || "Banner"}
                  fill
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3">
                  {banner.title && (
                    <p className="text-white font-semibold text-sm truncate">
                      {banner.title}
                    </p>
                  )}
                  {banner.subtitle && (
                    <p className="text-white/80 text-xs truncate">
                      {banner.subtitle}
                    </p>
                  )}
                </div>
                <div className="absolute top-2 right-2 flex gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      banner.is_active
                        ? "bg-green-500 text-white"
                        : "bg-gray-500 text-white"
                    }`}
                  >
                    {banner.is_active ? "Active" : "Inactive"}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-black/50 text-white capitalize">
                    {banner.position}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 p-3 border-t border-blush/20">
                <div className="flex-1 min-w-0">
                  {banner.link_url && (
                    <p className="text-xs text-charcoal/50 truncate">
                      → {banner.link_url}
                    </p>
                  )}
                  <p className="text-xs text-charcoal/40">
                    Sort: {banner.sort_order}
                  </p>
                </div>
                <button
                  onClick={() => openEdit(banner)}
                  className="p-1.5 rounded hover:bg-blush/30 text-charcoal/60 hover:text-charcoal"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(banner.id)}
                  disabled={deleting === banner.id}
                  className="p-1.5 rounded hover:bg-red-50 text-charcoal/60 hover:text-red-600"
                >
                  {deleting === banner.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Edit Banner" : "New Banner"}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Image URL *
            </label>
            <input
              type="url"
              value={form.image_url}
              onChange={(e) => {
                setForm((f) => ({ ...f, image_url: e.target.value }));
                setImgError(false);
              }}
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              placeholder="https://…"
            />
            {form.image_url && !imgError && (
              <div className="mt-2 relative h-24 rounded-lg overflow-hidden bg-blush/10">
                <Image
                  src={form.image_url}
                  alt="Preview"
                  fill
                  className="object-cover"
                  onError={() => setImgError(true)}
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Subtitle
            </label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) =>
                setForm((f) => ({ ...f, subtitle: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Link URL
              </label>
              <input
                type="text"
                value={form.link_url}
                onChange={(e) =>
                  setForm((f) => ({ ...f, link_url: e.target.value }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="/shop"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Button Text
              </label>
              <input
                type="text"
                value={form.button_text}
                onChange={(e) =>
                  setForm((f) => ({ ...f, button_text: e.target.value }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="Shop Now"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Position
              </label>
              <select
                value={form.position}
                onChange={(e) =>
                  setForm((f) => ({ ...f, position: e.target.value }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              >
                <option value="hero">Hero</option>
                <option value="offer">Offer</option>
                <option value="sidebar">Sidebar</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Sort Order
              </label>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    sort_order: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={0}
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="banner-active"
              checked={form.is_active}
              onChange={(e) =>
                setForm((f) => ({ ...f, is_active: e.target.checked }))
              }
              className="rounded border-blush/40 text-gold focus:ring-gold"
            />
            <label
              htmlFor="banner-active"
              className="text-sm font-medium text-charcoal"
            >
              Active
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : editId ? "Update" : "Create"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
