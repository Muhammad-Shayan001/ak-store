"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, ShieldOff, Shield, Eye } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface Customer {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  role: string;
  is_blocked: boolean;
  created_at: string;
}

export default function AdminCustomersPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [toggling, setToggling] = useState<string | null>(null);
  const limit = 20;

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search) params.set("search", search);
      const res = await fetch(`/api/admin/customers?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setCustomers(data.customers || []);
      setTotal(data.total || 0);
    } catch {
      showToast("Failed to load customers", "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchCustomers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchCustomers]);

  const handleToggleBlock = async (customer: Customer) => {
    setToggling(customer.id);
    try {
      const res = await fetch("/api/admin/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: customer.id,
          is_blocked: !customer.is_blocked,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      showToast(
        customer.is_blocked ? "Customer unblocked" : "Customer blocked",
        "success"
      );
      fetchCustomers();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Action failed", "error");
    } finally {
      setToggling(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-serif font-bold text-charcoal">
          Customers
        </h1>
        <p className="text-sm text-charcoal/60">{total} total customers</p>
      </div>

      <div className="bg-white rounded-xl border border-blush/30 p-4 mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-charcoal/40" />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-blush/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream border-b border-blush/30">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Customer</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Phone</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Role</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Joined</th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/20">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-blush/30 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-charcoal/50"
                  >
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr
                    key={customer.id}
                    className={`hover:bg-cream/50 transition-colors ${
                      customer.is_blocked ? "opacity-60" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-charcoal">
                        {customer.full_name || "—"}
                      </div>
                      <div className="text-xs text-charcoal/50">
                        {customer.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-charcoal/70">
                      {customer.phone || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          customer.role === "admin"
                            ? "bg-gold/20 text-gold"
                            : "bg-blush/30 text-charcoal/70"
                        }`}
                      >
                        {customer.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-charcoal/60 text-xs">
                      {formatDateTime(customer.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          customer.is_blocked
                            ? "bg-red-100 text-red-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {customer.is_blocked ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        <Link
                          href={`/admin/orders?search=${encodeURIComponent(customer.email)}`}
                          className="inline-flex items-center gap-1 text-xs text-charcoal/60 hover:text-charcoal"
                          title="View orders"
                        >
                          <Eye className="h-4 w-4" /> Orders
                        </Link>
                        {customer.role !== "admin" && (
                          <button
                            onClick={() => handleToggleBlock(customer)}
                            disabled={toggling === customer.id}
                            className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg transition-colors ${
                              customer.is_blocked
                                ? "text-green-700 hover:bg-green-50"
                                : "text-red-600 hover:bg-red-50"
                            }`}
                          >
                            {customer.is_blocked ? (
                              <Shield className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldOff className="h-3.5 w-3.5" />
                            )}
                            {toggling === customer.id
                              ? "…"
                              : customer.is_blocked
                              ? "Unblock"
                              : "Block"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="border-t border-blush/20 px-4 py-3 flex items-center justify-between">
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
    </div>
  );
}
