"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Plus, Pencil, Trash2, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  parent_id: string | null;
  sort_order: number;
}

const emptyForm = {
  name: "",
  slug: "",
  description: "",
  image_url: "",
  parent_id: "",
  sort_order: 0,
};

export default function AdminCategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/categories");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCategories(data.categories || []);
    } catch {
      showToast("Failed to load categories", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCategories();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchCategories]);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditId(cat.id);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || "",
      image_url: cat.image_url || "",
      parent_id: cat.parent_id || "",
      sort_order: cat.sort_order,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this category? This cannot be undone.")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete");
      }
      showToast("Category deleted", "success");
      fetchCategories();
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
    if (!form.name.trim()) {
      showToast("Name is required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug:
          form.slug.trim() ||
          form.name
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^a-z0-9-]/g, ""),
        description: form.description || null,
        image_url: form.image_url || null,
        parent_id: form.parent_id || null,
        sort_order: Number(form.sort_order) || 0,
      };

      const url = editId
        ? `/api/admin/categories/${editId}`
        : "/api/admin/categories";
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

      showToast(editId ? "Category updated" : "Category created", "success");
      setModalOpen(false);
      fetchCategories();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  const parents = categories.filter((c) => !c.parent_id);
  const getChildren = (parentId: string) =>
    categories.filter((c) => c.parent_id === parentId);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-serif font-bold text-charcoal">
          Categories
        </h1>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add Category
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-16 bg-blush/20 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : parents.length === 0 ? (
        <div className="bg-white rounded-xl border border-blush/30 p-12 text-center">
          <p className="font-serif text-xl font-semibold text-charcoal">
            Create your first category
          </p>
          <p className="mt-2 text-sm text-charcoal/60">
            Categories help customers find cosmetics, bangles, and collections.
          </p>
          <Button onClick={openCreate} className="mt-5 gap-2">
            <Plus className="h-4 w-4" /> Add Category
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {parents.map((parent) => {
            const children = getChildren(parent.id);
            return (
              <div
                key={parent.id}
                className="bg-white rounded-xl border border-blush/30 overflow-hidden"
              >
                {/* Parent row */}
                <div className="flex items-center gap-4 p-4 hover:bg-cream/50">
                  {parent.image_url ? (
                    <Image
                      src={parent.image_url}
                      alt={parent.name}
                      width={48}
                      height={48}
                      className="rounded-lg object-cover h-12 w-12 flex-shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-lg bg-blush/30 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-charcoal">{parent.name}</p>
                    <p className="text-xs text-charcoal/50">
                      /{parent.slug} · {children.length} subcategories
                    </p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={() => openEdit(parent)}
                      className="p-2 rounded-lg hover:bg-blush/30 text-charcoal/60 hover:text-charcoal"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(parent.id)}
                      disabled={deleting === parent.id}
                      className="p-2 rounded-lg hover:bg-red-50 text-charcoal/60 hover:text-red-600"
                    >
                      {deleting === parent.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Children */}
                {children.length > 0 && (
                  <div className="border-t border-blush/20 divide-y divide-blush/10">
                    {children.map((child) => (
                      <div
                        key={child.id}
                        className="flex items-center gap-4 pl-8 pr-4 py-3 hover:bg-cream/30"
                      >
                        <ChevronRight className="h-3.5 w-3.5 text-charcoal/30 flex-shrink-0" />
                        {child.image_url ? (
                          <Image
                            src={child.image_url}
                            alt={child.name}
                            width={36}
                            height={36}
                            className="rounded-lg object-cover h-9 w-9 flex-shrink-0"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-lg bg-blush/20 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-charcoal">
                            {child.name}
                          </p>
                          <p className="text-xs text-charcoal/50">/{child.slug}</p>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => openEdit(child)}
                            className="p-2 rounded-lg hover:bg-blush/30 text-charcoal/60 hover:text-charcoal"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(child.id)}
                            disabled={deleting === child.id}
                            className="p-2 rounded-lg hover:bg-red-50 text-charcoal/60 hover:text-red-600"
                          >
                            {deleting === child.id ? (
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
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Edit Category" : "Add Category"}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({ ...f, name: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              placeholder="e.g. Lipsticks"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Slug
            </label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) =>
                setForm((f) => ({ ...f, slug: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              placeholder="auto-generated from name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Parent Category
            </label>
            <select
              value={form.parent_id}
              onChange={(e) =>
                setForm((f) => ({ ...f, parent_id: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
            >
              <option value="">None (top-level)</option>
              {parents
                .filter((p) => p.id !== editId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={2}
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Image URL
            </label>
            <input
              type="url"
              value={form.image_url}
              onChange={(e) =>
                setForm((f) => ({ ...f, image_url: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              placeholder="https://…"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Sort Order
            </label>
            <input
              type="number"
              value={form.sort_order}
              onChange={(e) =>
                setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              min={0}
            />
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
