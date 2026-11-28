"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface ActivityLog {
  id: string;
  admin_email: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-100 text-green-700",
  update: "bg-blue-100 text-blue-700",
  delete: "bg-red-100 text-red-700",
  archive: "bg-orange-100 text-orange-700",
  approve: "bg-teal-100 text-teal-700",
  reject: "bg-yellow-100 text-yellow-700",
  block: "bg-red-100 text-red-700",
  unblock: "bg-green-100 text-green-700",
  duplicate: "bg-purple-100 text-purple-700",
};

function getActionColor(action: string): string {
  const key = Object.keys(ACTION_COLORS).find((k) =>
    action.toLowerCase().includes(k)
  );
  return key ? ACTION_COLORS[key] : "bg-gray-100 text-gray-700";
}

export default function AdminActivityPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const limit = 30;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      const res = await fetch(`/api/admin/activity?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch {
      showToast("Failed to load activity log", "error");
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLogs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchLogs]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Activity className="h-6 w-6 text-gold" />
          <h1 className="text-2xl font-serif font-bold text-charcoal">
            Activity Log
          </h1>
        </div>
        <Button variant="outline" onClick={fetchLogs} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Refresh
        </Button>
      </div>

      <div className="bg-white rounded-xl border border-blush/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-cream border-b border-blush/30">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">
                  Time
                </th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">
                  Admin
                </th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">
                  Action
                </th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">
                  Entity
                </th>
                <th className="text-left px-4 py-3 font-semibold text-charcoal/70">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/20">
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-blush/30 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-12 text-center text-charcoal/50"
                  >
                    No activity logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-cream/50 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-charcoal/60 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs text-charcoal/80">
                      {log.admin_email}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${getActionColor(
                          log.action
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {log.entity_type && (
                        <div>
                          <span className="text-xs font-medium text-charcoal capitalize">
                            {log.entity_type}
                          </span>
                          {log.entity_id && (
                            <span className="text-xs text-charcoal/40 ml-1 font-mono">
                              {log.entity_id.slice(0, 8)}…
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {log.details && (
                        <>
                          <button
                            onClick={() =>
                              setExpanded(
                                expanded === log.id ? null : log.id
                              )
                            }
                            className="text-xs text-gold hover:text-gold/80 font-medium"
                          >
                            {expanded === log.id ? "Hide" : "Show"} details
                          </button>
                          {expanded === log.id && (
                            <pre className="mt-2 text-xs bg-cream rounded p-2 overflow-x-auto max-w-xs text-charcoal/70">
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          )}
                        </>
                      )}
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
              Page {page} of {totalPages} · {total} total entries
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
