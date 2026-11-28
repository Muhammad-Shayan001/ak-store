"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Mail, MailOpen, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export default function AdminMessagesPage() {
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<"" | "unread" | "read">("");
  const limit = 20;

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (filter) params.set("filter", filter);
      const res = await fetch(`/api/admin/messages?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMessages(data.messages || []);
      setTotal(data.total || 0);
    } catch {
      showToast("Failed to load messages", "error");
    } finally {
      setLoading(false);
    }
  }, [page, filter, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMessages();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchMessages]);

  const toggleExpand = async (msg: ContactMessage) => {
    const isOpening = expanded !== msg.id;
    setExpanded(isOpening ? msg.id : null);

    if (isOpening && !msg.is_read) {
      try {
        const res = await fetch("/api/admin/messages", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message_id: msg.id, is_read: true }),
        });
        if (res.ok) {
          setMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m))
          );
        }
      } catch {
        // silent — message still expands
      }
    }
  };

  const totalPages = Math.ceil(total / limit);
  const unreadCount = messages.filter((m) => !m.is_read).length;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-serif font-bold text-charcoal">
            Messages
          </h1>
          {unreadCount > 0 && (
            <p className="text-sm text-gold font-medium mt-0.5">
              {unreadCount} unread
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {(["", "unread", "read"] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filter === f
                  ? "bg-charcoal text-white"
                  : "bg-white border border-blush/40 text-charcoal/70 hover:border-charcoal"
              }`}
            >
              {f === "" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-20 bg-blush/20 rounded-xl animate-pulse"
            />
          ))
        ) : messages.length === 0 ? (
          <div className="bg-white rounded-xl border border-blush/30 p-12 text-center">
            <p className="text-charcoal/50">No messages found.</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`bg-white rounded-xl border transition-colors ${
                !msg.is_read
                  ? "border-gold/40 shadow-sm"
                  : "border-blush/30"
              }`}
            >
              <button
                className="w-full flex items-start gap-4 p-4 text-left hover:bg-cream/40 rounded-xl transition-colors"
                onClick={() => toggleExpand(msg)}
              >
                <div className="mt-0.5 flex-shrink-0">
                  {msg.is_read ? (
                    <MailOpen className="h-5 w-5 text-charcoal/40" />
                  ) : (
                    <Mail className="h-5 w-5 text-gold" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-charcoal">
                      {msg.name}
                    </span>
                    {!msg.is_read && (
                      <span className="inline-flex px-1.5 py-0.5 bg-gold/20 text-gold text-xs font-medium rounded">
                        New
                      </span>
                    )}
                    <span className="text-xs text-charcoal/50 ml-auto">
                      {formatDateTime(msg.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-charcoal/60 mt-0.5">
                    {msg.email}
                    {msg.phone && ` · ${msg.phone}`}
                  </p>
                  {msg.subject && (
                    <p className="text-sm font-medium text-charcoal/80 mt-1 truncate">
                      {msg.subject}
                    </p>
                  )}
                  {expanded !== msg.id && (
                    <p className="text-sm text-charcoal/60 truncate mt-1">
                      {msg.message}
                    </p>
                  )}
                </div>
                <div className="flex-shrink-0 mt-0.5">
                  {expanded === msg.id ? (
                    <ChevronUp className="h-4 w-4 text-charcoal/40" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-charcoal/40" />
                  )}
                </div>
              </button>

              {expanded === msg.id && (
                <div className="px-4 pb-4 pl-14 border-t border-blush/20 pt-3">
                  <p className="text-sm text-charcoal/80 whitespace-pre-wrap">
                    {msg.message}
                  </p>
                  <a
                    href={`mailto:${msg.email}?subject=Re: ${encodeURIComponent(
                      msg.subject || "Your message"
                    )}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm text-gold hover:text-gold/80 font-medium"
                  >
                    <Mail className="h-4 w-4" /> Reply via Email
                  </a>
                </div>
              )}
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
