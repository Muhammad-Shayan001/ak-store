"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, Package, User as UserIcon, Trash2 } from "lucide-react";
import { Address, Order, Profile } from "@/types/database";
import { formatDate, formatPrice } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

interface AccountClientProps {
  profile: Profile;
  initialOrders: Order[];
  initialAddresses: Address[];
}

export function AccountClient({
  profile,
  initialOrders,
  initialAddresses,
}: AccountClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"orders" | "addresses" | "profile">("orders");
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [addresses, setAddresses] = useState<Address[]>(initialAddresses);

  // Profile state
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone);
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address state
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState(profile.full_name);
  const [addrPhone, setAddrPhone] = useState(profile.phone);
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("");
  const [savingAddr, setSavingAddr] = useState(false);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not update profile", "error");
        return;
      }
      showToast("Profile updated!", "success");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    const res = await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Could not cancel order", "error");
      return;
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "cancelled" } : o))
    );
    showToast("Order cancelled", "success");
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          full_name: addrName,
          phone: addrPhone,
          address_line: addrLine,
          city: addrCity,
          is_default: addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not save address", "error");
        return;
      }
      setAddresses((prev) => [data.address, ...prev]);
      setAddrLine("");
      setAddrCity("");
      showToast("Address saved!", "success");
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const res = await fetch(`/api/account/addresses/${id}`, { method: "DELETE" });
    if (res.ok) {
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast("Address removed", "success");
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: "bg-amber-50 text-amber-800 border-amber-200",
      confirmed: "bg-blue-50 text-blue-800 border-blue-200",
      shipped: "bg-purple-50 text-purple-800 border-purple-200",
      delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
      cancelled: "bg-rose-50 text-rose-800 border-rose-200",
    };
    return map[status] ?? "bg-gray-50 text-gray-800 border-gray-200";
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-soft pb-6">
        <div>
          <h1 className="font-serif text-4xl font-bold text-charcoal">My Account</h1>
          <p className="text-sm text-muted mt-1">{profile.email}</p>
        </div>
        <Button variant="outline" onClick={handleLogout}>
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
      </div>

      <div className="flex gap-2 border-b border-border-soft pb-3">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "orders" ? "bg-charcoal text-white" : "text-muted hover:bg-blush"
          }`}
        >
          <Package className="h-4 w-4" /> Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("addresses")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "addresses" ? "bg-charcoal text-white" : "text-muted hover:bg-blush"
          }`}
        >
          <MapPin className="h-4 w-4" /> Addresses ({addresses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer ${
            tab === "profile" ? "bg-charcoal text-white" : "text-muted hover:bg-blush"
          }`}
        >
          <UserIcon className="h-4 w-4" /> Profile
        </button>
      </div>

      {tab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-border-soft bg-white p-10 text-center text-sm text-muted">
              You have not placed any orders yet.
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-border-soft bg-white p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft pb-3">
                  <div>
                    <p className="font-semibold text-charcoal">Order #{order.order_number}</p>
                    <p className="text-xs text-muted">{formatDate(order.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${statusBadge(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                    <span className="font-bold text-charcoal">{formatPrice(order.total)}</span>
                  </div>
                </div>

                <ul className="space-y-1.5 text-sm">
                  {order.items?.map((item) => (
                    <li key={item.id} className="flex justify-between text-muted">
                      <span>
                        {item.product_name}
                        {item.variant_label ? ` (${item.variant_label})` : ""} &times; {item.quantity}
                      </span>
                      <span className="text-charcoal font-medium">{formatPrice(item.line_total)}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted">
                  <span>
                    Deliver to: {order.shipping_address}, {order.shipping_city}
                  </span>
                  {order.status === "pending" && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleCancelOrder(order.id)}
                    >
                      Cancel Order
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "addresses" && (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold text-charcoal">Saved Addresses</h2>
            {addresses.length === 0 ? (
              <p className="text-sm text-muted">No saved addresses yet.</p>
            ) : (
              addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="rounded-xl border border-border-soft bg-white p-4 flex justify-between gap-4"
                >
                  <div className="text-sm space-y-1">
                    <p className="font-semibold text-charcoal">{addr.label}</p>
                    <p>{addr.full_name} &bull; {addr.phone}</p>
                    <p className="text-muted">
                      {addr.address_line}, {addr.city}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="text-muted hover:text-rose-600 h-fit"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="rounded-2xl border border-border-soft bg-white p-6 space-y-4 h-fit"
          >
            <h2 className="font-serif text-2xl font-bold text-charcoal">Add New Address</h2>
            <input
              type="text"
              required
              placeholder="Label (e.g. Home, Office)"
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Full Name"
              value={addrName}
              onChange={(e) => setAddrName(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              placeholder="Phone Number"
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Street Address"
              value={addrLine}
              onChange={(e) => setAddrLine(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="City"
              value={addrCity}
              onChange={(e) => setAddrCity(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm"
            />
            <Button type="submit" isLoading={savingAddr} className="w-full">
              Save Address
            </Button>
          </form>
        </div>
      )}

      {tab === "profile" && (
        <form
          onSubmit={handleUpdateProfile}
          className="max-w-md rounded-2xl border border-border-soft bg-white p-6 space-y-4"
        >
          <h2 className="font-serif text-2xl font-bold text-charcoal">Profile Details</h2>
          <div>
            <label htmlFor="p-name" className="block text-sm font-medium text-charcoal mb-1">
              Full Name
            </label>
            <input
              id="p-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="p-phone" className="block text-sm font-medium text-charcoal mb-1">
              Phone Number
            </label>
            <input
              id="p-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2 text-sm"
            />
          </div>
          <Button type="submit" isLoading={savingProfile}>
            Save Changes
          </Button>
        </form>
      )}
    </div>
  );
}
