import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { z } from "zod";

const cartItemMutationSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().min(1).max(50),
});

async function getOrCreateCartId(supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>, userId: string) {
  const { data: existing } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .single();

  if (existing) return existing.id;

  const { data: created, error } = await supabase
    .from("carts")
    .insert({ user_id: userId })
    .select("id")
    .single();

  if (error || !created) throw new Error("Unable to initialize cart");
  return created.id;
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = cartItemMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart item" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const cartId = await getOrCreateCartId(supabase, session.userId);
    const variantId = parsed.data.variant_id ?? null;

    let query = supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("product_id", parsed.data.product_id);

    query = variantId ? query.eq("variant_id", variantId) : query.is("variant_id", null);
    const { data: existing } = await query.maybeSingle();

    if (existing) {
      await supabase
        .from("cart_items")
        .update({ quantity: Math.min(50, existing.quantity + parsed.data.quantity) })
        .eq("id", existing.id);
    } else {
      await supabase.from("cart_items").insert({
        cart_id: cartId,
        product_id: parsed.data.product_id,
        variant_id: variantId,
        quantity: parsed.data.quantity,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Cart POST]", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = cartItemMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart update" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const cartId = await getOrCreateCartId(supabase, session.userId);
    const variantId = parsed.data.variant_id ?? null;

    let query = supabase
      .from("cart_items")
      .update({ quantity: parsed.data.quantity })
      .eq("cart_id", cartId)
      .eq("product_id", parsed.data.product_id);

    query = variantId ? query.eq("variant_id", variantId) : query.is("variant_id", null);
    await query;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Cart PATCH]", err);
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const supabase = await createServerSupabaseClient();
    const cartId = await getOrCreateCartId(supabase, session.userId);

    if (body?.clearAll) {
      await supabase.from("cart_items").delete().eq("cart_id", cartId);
      return NextResponse.json({ ok: true });
    }

    const productId = z.string().uuid().safeParse(body?.product_id);
    if (!productId.success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const variantId = body?.variant_id ? z.string().uuid().parse(body.variant_id) : null;
    let query = supabase
      .from("cart_items")
      .delete()
      .eq("cart_id", cartId)
      .eq("product_id", productId.data);

    query = variantId ? query.eq("variant_id", variantId) : query.is("variant_id", null);
    await query;

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Cart DELETE]", err);
    return NextResponse.json({ error: "Failed to remove item" }, { status: 500 });
  }
}
