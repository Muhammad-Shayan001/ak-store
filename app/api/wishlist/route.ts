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
      product_id: z.string().trim().min(1).max(200),
      action: z.enum(["add", "remove", "toggle"]).optional().default("toggle"),
    }).strict().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const productId = parsed.data.product_id;
    const isUuid = z.string().uuid().safeParse(productId).success;
    let productQuery = supabase
      .from("products")
      .select("id")
      .eq("is_active", true)
      .eq("is_archived", false)
      .limit(1);

    productQuery = isUuid
      ? productQuery.eq("id", productId)
      : productQuery.eq("slug", productId);

    const { data: productRows, error: productError } = await productQuery;

    if (productError) {
      console.error("[Wishlist POST] Product lookup failed:", productError.message);
      return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
    }

    const product = productRows?.[0];
    if (!product) {
      return NextResponse.json({ error: "Product is unavailable" }, { status: 404 });
    }

    const resolvedProductId = product.id;
    const { data: existing, error: lookupError } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", session.userId)
      .eq("product_id", resolvedProductId)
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
        .eq("product_id", resolvedProductId);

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
        product_id: resolvedProductId,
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
