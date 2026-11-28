"use client";

import React, { useEffect, useState } from "react";
import { Save, Loader2, Settings } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface SiteSettings {
  store_name: string;
  tagline: string;
  logo_url: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_phone: string;
  address: string;
  currency_symbol: string;
  shipping_fee: number;
  free_shipping_threshold: number;
}

const defaults: SiteSettings = {
  store_name: "AK Store",
  tagline: "Luxury Cosmetics & Bangles",
  logo_url: "",
  contact_email: "",
  contact_phone: "",
  whatsapp_phone: "",
  address: "",
  currency_symbol: "Rs.",
  shipping_fee: 200,
  free_shipping_threshold: 3000,
};

export default function AdminSettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SiteSettings>({ ...defaults });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings");
        if (!res.ok) throw new Error("Failed to load settings");
        const data = await res.json();
        if (active && data.settings) {
          setSettings({ ...defaults, ...data.settings });
        }
      } catch {
        if (active) showToast("Failed to load settings", "error");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, [showToast]);

  const set = (key: keyof SiteSettings, value: string | number) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save");
      }
      showToast("Settings saved successfully", "success");
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : "Failed to save settings",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 max-w-2xl">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-16 bg-blush/20 rounded-xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Settings className="h-6 w-6 text-gold" />
          <h1 className="text-2xl font-serif font-bold text-charcoal">
            Site Settings
          </h1>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving…" : "Save Settings"}
        </Button>
      </div>

      <div className="max-w-2xl space-y-6">
        {/* Store Info */}
        <section className="bg-white rounded-xl border border-blush/30 p-6">
          <h2 className="font-semibold text-charcoal mb-4">
            Store Information
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Store Name
              </label>
              <input
                type="text"
                value={settings.store_name}
                onChange={(e) => set("store_name", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="AK Store"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => set("tagline", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="Luxury Cosmetics & Bangles"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Logo URL
              </label>
              <input
                type="url"
                value={settings.logo_url}
                onChange={(e) => set("logo_url", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="https://…"
              />
              <p className="mt-1 text-xs text-charcoal/50">
                Paste a direct image URL for your store logo
              </p>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section className="bg-white rounded-xl border border-blush/30 p-6">
          <h2 className="font-semibold text-charcoal mb-4">
            Contact Information
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={settings.contact_email}
                onChange={(e) => set("contact_email", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="hello@akstore.pk"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Contact Phone
              </label>
              <input
                type="tel"
                value={settings.contact_phone}
                onChange={(e) => set("contact_phone", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="+92 300 0000000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                WhatsApp Order Number
              </label>
              <input
                type="tel"
                value={settings.whatsapp_phone}
                onChange={(e) => set("whatsapp_phone", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="+92 300 0000000"
              />
              <p className="mt-1 text-xs text-charcoal/50">
                Include the international country code; this number is used to open WhatsApp orders.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Address
              </label>
              <textarea
                value={settings.address}
                onChange={(e) => set("address", e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold resize-none"
                placeholder="Shop #12, Main Market, Lahore, Pakistan"
              />
            </div>
          </div>
        </section>

        {/* Currency & Shipping */}
        <section className="bg-white rounded-xl border border-blush/30 p-6">
          <h2 className="font-semibold text-charcoal mb-4">
            Currency &amp; Shipping
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Currency Symbol
              </label>
              <input
                type="text"
                value={settings.currency_symbol}
                onChange={(e) => set("currency_symbol", e.target.value)}
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                placeholder="Rs."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Shipping Fee (Rs.)
              </label>
              <input
                type="number"
                value={settings.shipping_fee}
                onChange={(e) =>
                  set("shipping_fee", Number(e.target.value))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={0}
              />
              <p className="mt-1 text-xs text-charcoal/50">
                Applied when order total is below the free shipping threshold
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-1">
                Free Shipping Threshold (Rs.)
              </label>
              <input
                type="number"
                value={settings.free_shipping_threshold}
                onChange={(e) =>
                  set("free_shipping_threshold", Number(e.target.value))
                }
                className="w-full px-3 py-2 border border-blush/40 rounded-lg text-sm focus:outline-none focus:border-gold"
                min={0}
              />
              <p className="mt-1 text-xs text-charcoal/50">
                Orders above this amount qualify for free shipping
              </p>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? "Saving…" : "Save Settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
