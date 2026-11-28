"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CartItemClient } from "@/types/database";

interface CartState {
  items: CartItemClient[];
  isAuthenticated: boolean;
  isSyncing: boolean;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  setAuthenticated: (auth: boolean) => void;
  setItems: (items: CartItemClient[]) => void;
  addItem: (item: CartItemClient) => Promise<void>;
  updateQuantity: (productId: string, variantId: string | null, quantity: number) => Promise<void>;
  removeItem: (productId: string, variantId: string | null) => Promise<void>;
  clearCart: () => Promise<void>;
  syncWithServer: () => Promise<void>;
}

function matchItem(a: CartItemClient, productId: string, variantId: string | null) {
  return a.product_id === productId && (a.variant_id ?? null) === (variantId ?? null);
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isAuthenticated: false,
      isSyncing: false,
      isDrawerOpen: false,

      setDrawerOpen: (open) => set({ isDrawerOpen: open }),

      setAuthenticated: (auth) => set({ isAuthenticated: auth }),

      setItems: (items) => set({ items }),

      addItem: async (newItem) => {
        const current = get().items;
        const existingIndex = current.findIndex((i) =>
          matchItem(i, newItem.product_id, newItem.variant_id)
        );

        let updated: CartItemClient[];
        if (existingIndex > -1) {
          updated = current.map((item, idx) =>
            idx === existingIndex
              ? {
                  ...item,
                  quantity: Math.min(item.max_stock, item.quantity + newItem.quantity),
                }
              : item
          );
        } else {
          updated = [
            ...current,
            {
              ...newItem,
              quantity: Math.min(newItem.max_stock, Math.max(1, newItem.quantity)),
            },
          ];
        }

        set({ items: updated, isDrawerOpen: true });

        if (get().isAuthenticated) {
          try {
            await fetch("/api/cart", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                product_id: newItem.product_id,
                variant_id: newItem.variant_id,
                quantity: newItem.quantity,
              }),
            });
          } catch (err) {
            console.error("Failed to sync cart add:", err);
          }
        }
      },

      updateQuantity: async (productId, variantId, quantity) => {
        if (quantity <= 0) {
          await get().removeItem(productId, variantId);
          return;
        }

        const updated = get().items.map((item) =>
          matchItem(item, productId, variantId)
            ? { ...item, quantity: Math.min(item.max_stock, quantity) }
            : item
        );
        set({ items: updated });

        if (get().isAuthenticated) {
          try {
            await fetch("/api/cart", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                product_id: productId,
                variant_id: variantId,
                quantity,
              }),
            });
          } catch (err) {
            console.error("Failed to sync cart update:", err);
          }
        }
      },

      removeItem: async (productId, variantId) => {
        const updated = get().items.filter(
          (item) => !matchItem(item, productId, variantId)
        );
        set({ items: updated });

        if (get().isAuthenticated) {
          try {
            await fetch("/api/cart", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                product_id: productId,
                variant_id: variantId,
              }),
            });
          } catch (err) {
            console.error("Failed to sync cart remove:", err);
          }
        }
      },

      clearCart: async () => {
        set({ items: [] });
        if (get().isAuthenticated) {
          try {
            await fetch("/api/cart", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ clearAll: true }),
            });
          } catch (err) {
            console.error("Failed to clear server cart:", err);
          }
        }
      },

      syncWithServer: async () => {
        set({ isSyncing: true });
        try {
          const guestItems = get().items;
          const res = await fetch("/api/cart/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: guestItems.map((i) => ({
                product_id: i.product_id,
                variant_id: i.variant_id,
                quantity: i.quantity,
              })),
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.items)) {
              set({ items: data.items, isAuthenticated: true });
            }
          }
        } catch (err) {
          console.error("Cart sync failed:", err);
        } finally {
          set({ isSyncing: false });
        }
      },
    }),
    {
      name: "ak-store-cart",
      partialize: (state) => ({ items: state.items }),
    }
  )
);

export function getCartSubtotal(items: CartItemClient[]): number {
  return items.reduce((sum, item) => {
    const base = item.sale_price ?? item.price;
    const unit = Math.max(0, base + (item.price_adjustment || 0));
    return sum + unit * item.quantity;
  }, 0);
}

export function getCartItemCount(items: CartItemClient[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}
