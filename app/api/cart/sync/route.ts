import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { CartItemClient } from "@/types/database";
import { z } from "zod";

const syncSchema = z.object({
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        variant_id: z.string().uuid().nullable().optional(),
        quantity: z.number().int().min(1).max(50),
      }).strict()
    )
    .default([]),
}).strict();

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart data" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();

    let { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", session.userId)
      .maybeSingle();

    if (!cart) {
      const { data: newCart } = await supabase
        .from("carts")
        .insert({ user_id: session.userId })
        .select("id")
        .single();
      cart = newCart;
    }

    if (!cart) {
      return NextResponse.json({ items: [] });
    }

    // Merge guest items into DB cart
    for (const guestItem of parsed.data.items) {
      const variantId = guestItem.variant_id ?? null;
      let q = supabase
        .from("cart_items")
        .select("id, quantity")
        .eq("cart_id", cart.id)
        .eq("product_id", guestItem.product_id);

      q = variantId ? q.eq("variant_id", variantId) : q.is("variant_id", null);
      const { data: existing } = await q.maybeSingle();

      if (existing) {
        await supabase
          .from("cart_items")
          .update({ quantity: Math.min(50, Math.max(existing.quantity, guestItem.quantity)) })
          .eq("id", existing.id);
      } else {
        await supabase.from("cart_items").insert({
          cart_id: cart.id,
          product_id: guestItem.product_id,
          variant_id: variantId,
          quantity: guestItem.quantity,
        });
      }
    }

    // Fetch hydrated cart items
    const { data: dbItems } = await supabase
      .from("cart_items")
      .select(`
        id,
        product_id,
        variant_id,
        quantity,
        product:products (
          id, name, slug, price, sale_price, stock_quantity, is_active, is_archived,
          images:product_images (url, sort_order)
        ),
        variant:product_variants (
          id, name, value, price_adjustment, stock_quantity, is_active
        )
      `)
      .eq("cart_id", cart.id);

    const hydrated: CartItemClient[] = [];
    for (const row of dbItems ?? []) {
      const p = row.product as unknown as {
        id: string;
        name: string;
        slug: string;
        price: number;
        sale_price: number | null;
        stock_quantity: number;
        is_active: boolean;
        is_archived: boolean;
        images?: Array<{ url: string; sort_order: number }>;
      } | null;

      if (!p || !p.is_active || p.is_archived) continue;

      const v = row.variant as unknown as {
        id: string;
        name: string;
        value: string;
        price_adjustment: number;
        stock_quantity: number;
        is_active: boolean;
      } | null;

      const sortedImgs = (p.images ?? []).sort((a, b) => a.sort_order - b.sort_order);
      hydrated.push({
        id: row.id,
        product_id: p.id,
        variant_id: v?.id ?? null,
        name: p.name,
        slug: p.slug,
        image_url: sortedImgs[0]?.url ?? "",
        price: Number(p.price),
        sale_price: p.sale_price !== null ? Number(p.sale_price) : null,
        variant_label: v ? `${v.name}: ${v.value}` : null,
        price_adjustment: v ? Number(v.price_adjustment) : 0,
        max_stock: v ? v.stock_quantity : p.stock_quantity,
        quantity: row.quantity,
      });
    }

    return NextResponse.json({ items: hydrated });
  } catch (err) {
    console.error("[Cart Sync]", err);
    return NextResponse.json({ error: "Failed to sync cart" }, { status: 500 });
  }
}
