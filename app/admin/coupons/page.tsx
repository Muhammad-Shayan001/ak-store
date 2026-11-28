"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Tag, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { formatPrice, formatDateTime } from "@/lib/utils";

interface Coupon {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_amount: number | null;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

const emptyForm = {
  code: "",
  discount_type: "percentage" as "percentage" | "fixed",
  discount_value: "",
  min_order_amount: "",
  max_uses: "",
  expires_at: "",
  is_active: true,
};

export default function AdminCouponsPage() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCoupons(data.coupons || []);
    } catch {
      showToast("Failed to load coupons", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCoupons();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchCoupons]);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditId(coupon.id);
    setForm({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value),
      min_order_amount: coupon.min_order_amount
        ? String(coupon.min_order_amount)
        : "",
      max_uses: coupon.max_uses ? String(coupon.max_uses) : "",
      expires_at: coupon.expires_at
        ? coupon.expires_at.split("T")[0]
        : "",
      is_active: coupon.is_active,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this coupon?")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/admin/coupons/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete");
      }
      showToast("Coupon deleted", "success");
      fetchCoupons();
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
    if (!form.code.trim() || !form.discount_value) {
      showToast("Code and discount value are required", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        min_order_amount: form.min_order_amount
          ? Number(form.min_order_amount)
          : null,
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        expires_at: form.expires_at
          ? new Date(form.expires_at).toISOString()
          : null,
        is_active: form.is_active,
      };

      const url = editId
        ? `/api/admin/coupons/${editId}`
        : "/api/admin/coupons";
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
      showToast(editId ? "Coupon updated" : "Coupon created", "success");
      setModalOpen(false);
      fetchCoupons();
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
          Coupons &amp; Discounts
        </h1>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add Coupon
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 bg-blush/20 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-white rounded-xl border border-blush/30 p-12 text-center">
          <Tag className="h-10 w-10 text-blush mx-auto mb-3" />
          <p className="text-charcoal/50">
            No coupons yet. Create your first discount code.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-blush/30 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-cream border-b border-blush/30">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Code</th>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Discount</th>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Min Order</th>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Usage</th>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Expires</th>
                  <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/20">
                {coupons.map((coupon) => {
                  const isExpired =
                    coupon.expires_at &&
                    new Date(coupon.expires_at) < new Date();
                  const isExhausted =
                    coupon.max_uses !== null &&
                    coupon.used_count >= coupon.max_uses;
                  return (
                    <tr
                      key={coupon.id}
                      className="hover:bg-cream/50 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-charcoal">
                        {coupon.code}
                      </td>
                      <td className="px-4 py-3 font-medium text-charcoal">
                        {coupon.discount_type === "percentage"
                          ? `${coupon.discount_value}%`
                          : formatPrice(coupon.discount_value)}{" "}
                        off
                      </td>
                      <td className="px-4 py-3 text-charcoal/70">
                        {coupon.min_order_amount
                          ? formatPrice(coupon.min_order_amount)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-charcoal/70">
                        {coupon.used_count}
                        {coupon.max_uses ? ` / ${coupon.max_uses}` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-charcoal/60">
                        {coupon.expires_at
                          ? formatDateTime(coupon.expires_at)
                          : "No expiry"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            !coupon.is_active || isExpired || isExhausted
                              ? "bg-red-100 text-red-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {!coupon.is_active
                            ? "Inactive"
                            : isExpired
                            ? "Expired"
                            : isExhausted
                            ? "Exhausted"
                            : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => openEdit(coupon)}
                            className="p-1.5 rounded hover:bg-blush/30 text-charcoal/60 hover:text-charcoal"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(coupon.id)}
                            disabled={deleting === coupon.id}
                            className="p-1.5 rounded hover:bg-red-50 text-charcoal/60 hover:text-red-600"
                          >
                            {deleting === coupon.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Edit Coupon" : "New Coupon"}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Code *
            </label>
            <input
              type="text"
              value={form.code}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  code: e.target.value.toUpperCase(),
                }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm font-mono focus:outline-none focus:border-gold uppercase"
              placeholder="SAVE20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Discount Type *
              </label>
              <select
                value={form.discount_type}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    discount_type: e.target.value as "percentage" | "fixed",
                  }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (Rs.)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Value *
              </label>
              <input
                type="number"
                value={form.discount_value}
                onChange={(e) =>
                  setForm((f) => ({ ...f, discount_value: e.target.value }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={0}
                placeholder={
                  form.discount_type === "percentage" ? "10" : "500"
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Min Order (Rs.)
              </label>
              <input
                type="number"
                value={form.min_order_amount}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    min_order_amount: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={0}
                placeholder="e.g. 2000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Max Uses
              </label>
              <input
                type="number"
                value={form.max_uses}
                onChange={(e) =>
                  setForm((f) => ({ ...f, max_uses: e.target.value }))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={1}
                placeholder="Unlimited"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-charcoal mb-1">
              Expires At
            </label>
            <input
              type="date"
              value={form.expires_at}
              onChange={(e) =>
                setForm((f) => ({ ...f, expires_at: e.target.value }))
              }
              className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
            />
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="coupon-active"
              checked={form.is_active}
              onChange={(e) =>
                setForm((f) => ({ ...f, is_active: e.target.checked }))
              }
              className="rounded border-blush/40 text-gold focus:ring-gold"
            />
            <label
              htmlFor="coupon-active"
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
