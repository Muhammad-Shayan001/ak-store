"use client";

import React, { useState } from "react";
import { Download, FileText, Package, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState<string | null>(null);

  const handleExport = async (type: "orders" | "products") => {
    setDownloading(type);
    try {
      const res = await fetch(`/api/admin/reports/export?type=${type}`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ak-store-${type}-${
        new Date().toISOString().split("T")[0]
      }.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(
        `${type.charAt(0).toUpperCase() + type.slice(1)} exported successfully`,
        "success"
      );
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Export failed", "error");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-serif font-bold text-charcoal mb-6">
        Reports &amp; Exports
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-2xl">
        {/* Orders */}
        <div className="bg-white rounded-xl border border-blush/30 p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-blush/20 rounded-lg">
              <FileText className="h-6 w-6 text-gold" />
            </div>
            <div>
              <h2 className="font-semibold text-charcoal">Orders Report</h2>
              <p className="text-sm text-charcoal/60">Export all orders as CSV</p>
            </div>
          </div>
          <p className="text-sm text-charcoal/60 mb-4">
            Includes order number, customer, phone, city, status, items, total,
            payment method, and date.
          </p>
          <Button
            onClick={() => handleExport("orders")}
            disabled={downloading === "orders"}
            className="w-full gap-2"
          >
            {downloading === "orders" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading === "orders" ? "Exporting…" : "Export Orders CSV"}
          </Button>
        </div>

        {/* Products */}
        <div className="bg-white rounded-xl border border-blush/30 p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-blush/20 rounded-lg">
              <Package className="h-6 w-6 text-gold" />
            </div>
            <div>
              <h2 className="font-semibold text-charcoal">Products Report</h2>
              <p className="text-sm text-charcoal/60">Export all products as CSV</p>
            </div>
          </div>
          <p className="text-sm text-charcoal/60 mb-4">
            Includes SKU, name, category, price, sale price, stock quantity,
            status, and creation date.
          </p>
          <Button
            variant="secondary"
            onClick={() => handleExport("products")}
            disabled={downloading === "products"}
            className="w-full gap-2"
          >
            {downloading === "products" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {downloading === "products" ? "Exporting…" : "Export Products CSV"}
          </Button>
        </div>
      </div>

      <div className="mt-8 bg-cream rounded-xl border border-blush/30 p-5 max-w-2xl">
        <h3 className="font-medium text-charcoal mb-2">About Exports</h3>
        <ul className="text-sm text-charcoal/70 space-y-1 list-disc list-inside">
          <li>Files are exported as UTF-8 CSV, compatible with Excel and Google Sheets.</li>
          <li>All data is exported — filter by date in your spreadsheet software.</li>
          <li>Monetary values are in Pakistani Rupees (Rs.).</li>
          <li>Large datasets may take a few seconds to generate.</li>
        </ul>
      </div>
    </div>
  );
}
