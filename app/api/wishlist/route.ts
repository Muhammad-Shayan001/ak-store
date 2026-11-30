import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { z } from "zod";

export async function GET() {
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("wishlists")
    .select("product_id")
    .eq("user_id", session.userId);

  if (error) {
    console.error("[Wishlist GET] Failed to load wishlist:", error.message);
    return NextResponse.json(
      { error: "Failed to load wishlist" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    productIds: (data ?? []).map((w) => w.product_id),
  });
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = z.object({
      product_id: z.string().uuid(),
      action: z.enum(["add", "remove", "toggle"]).optional().default("toggle"),
    }).strict().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id")
      .eq("id", parsed.data.product_id)
      .eq("is_active", true)
      .eq("is_archived", false)
      .maybeSingle();

    if (productError) {
      console.error("[Wishlist POST] Product lookup failed:", productError.message);
      return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
    }

    if (!product) {
      return NextResponse.json({ error: "Product is unavailable" }, { status: 404 });
    }

    const { data: existing, error: lookupError } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", session.userId)
      .eq("product_id", parsed.data.product_id)
      .maybeSingle();

    if (lookupError) {
      console.error("[Wishlist POST] Lookup failed:", lookupError.message);
      return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
    }

    const shouldRemove =
      parsed.data.action === "remove" ||
      (parsed.data.action === "toggle" && Boolean(existing));

    if (shouldRemove) {
      const { error: deleteError } = await supabase
        .from("wishlists")
        .delete()
        .eq("user_id", session.userId)
        .eq("product_id", parsed.data.product_id);

      if (deleteError) {
        console.error("[Wishlist POST] Delete failed:", deleteError.message);
        return NextResponse.json({ error: "Failed to remove from wishlist" }, { status: 500 });
      }

      return NextResponse.json({ wishlisted: false });
    }

    if (parsed.data.action === "toggle" || parsed.data.action === "add") {
      const { error: insertError } = await supabase
        .from("wishlists")
        .upsert({
        user_id: session.userId,
        product_id: parsed.data.product_id,
        }, { onConflict: "user_id,product_id", ignoreDuplicates: true });

      if (insertError) {
        console.error("[Wishlist POST] Insert failed:", insertError.message);
        return NextResponse.json({ error: "Failed to add to wishlist" }, { status: 500 });
      }

      return NextResponse.json({ wishlisted: true });
    }
  } catch (err) {
    console.error("[Wishlist POST]", err);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
