"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Star, Check, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface Review {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  profiles: { full_name: string | null; email: string } | null;
  products: { name: string; slug: string } | null;
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

export default function AdminReviewsPage() {
  const { showToast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [acting, setActing] = useState<string | null>(null);
  const limit = 20;

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set("status", statusFilter);
      const res = await fetch(`/api/admin/reviews?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setReviews(data.reviews || []);
      setTotal(data.total || 0);
    } catch {
      showToast("Failed to load reviews", "error");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchReviews();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchReviews]);

  const handleAction = async (
    id: string,
    action: "approve" | "reject" | "delete"
  ) => {
    setActing(id + action);
    try {
      const res = await fetch("/api/admin/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review_id: id, action }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      showToast(
        action === "approve"
          ? "Review approved"
          : action === "reject"
          ? "Review rejected"
          : "Review deleted",
        "success"
      );
      fetchReviews();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Action failed", "error");
    } finally {
      setActing(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-serif font-bold text-charcoal">
          Review Moderation
        </h1>
        <div className="flex gap-2 flex-wrap">
          {["pending", "approved", "rejected", ""].map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                statusFilter === s
                  ? "bg-charcoal text-white"
                  : "bg-white border border-blush/40 text-charcoal/70 hover:border-charcoal"
              }`}
            >
              {s === "" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-28 bg-blush/20 rounded-xl animate-pulse"
            />
          ))
        ) : reviews.length === 0 ? (
          <div className="bg-white rounded-xl border border-blush/30 p-12 text-center">
            <p className="text-charcoal/50">
              No {statusFilter || ""} reviews found.
            </p>
          </div>
        ) : (
          reviews.map((review) => (
            <div
              key={review.id}
              className="bg-white rounded-xl border border-blush/30 p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < review.rating
                              ? "fill-gold text-gold"
                              : "fill-blush/30 text-blush/30"
                          }`}
                        />
                      ))}
                    </div>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                        STATUS_COLORS[review.status]
                      }`}
                    >
                      {review.status}
                    </span>
                  </div>

                  {review.title && (
                    <p className="font-semibold text-charcoal mb-1">
                      {review.title}
                    </p>
                  )}
                  {review.body && (
                    <p className="text-sm text-charcoal/70 line-clamp-3">
                      {review.body}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-charcoal/50">
                    <span>
                      By{" "}
                      <strong>
                        {review.profiles?.full_name ||
                          review.profiles?.email ||
                          "Unknown"}
                      </strong>
                    </span>
                    <span>
                      Product:{" "}
                      <strong>{review.products?.name || "—"}</strong>
                    </span>
                    <span>{formatDateTime(review.created_at)}</span>
                  </div>
                </div>

                <div className="flex gap-2 flex-shrink-0">
                  {review.status !== "approved" && (
                    <button
                      onClick={() => handleAction(review.id, "approve")}
                      disabled={acting === review.id + "approve"}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 rounded-lg text-sm font-medium transition-colors"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {acting === review.id + "approve" ? "…" : "Approve"}
                    </button>
                  )}
                  {review.status !== "rejected" && (
                    <button
                      onClick={() => handleAction(review.id, "reject")}
                      disabled={acting === review.id + "reject"}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-yellow-50 text-yellow-700 hover:bg-yellow-100 rounded-lg text-sm font-medium transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                      {acting === review.id + "reject" ? "…" : "Reject"}
                    </button>
                  )}
                  <button
                    onClick={() => handleAction(review.id, "delete")}
                    disabled={acting === review.id + "delete"}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {acting === review.id + "delete" ? "…" : "Delete"}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-charcoal/60">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="text-sm py-1.5 px-3"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="text-sm py-1.5 px-3"
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
