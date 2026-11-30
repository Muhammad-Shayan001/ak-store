import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { z } from "zod";

export async function GET() {
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("wishlists")
    .select("product_id")
    .eq("user_id", session.userId);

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
    const parsed = z.object({ product_id: z.string().uuid() }).strict().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: existing } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", session.userId)
      .eq("product_id", parsed.data.product_id)
      .maybeSingle();

    if (existing) {
      await supabase.from("wishlists").delete().eq("id", existing.id);
      return NextResponse.json({ wishlisted: false });
    } else {
      await supabase.from("wishlists").insert({
        user_id: session.userId,
        product_id: parsed.data.product_id,
      });
      return NextResponse.json({ wishlisted: true });
    }
  } catch (err) {
    console.error("[Wishlist POST]", err);
    return NextResponse.json({ error: "Failed to update wishlist" }, { status: 500 });
  }
}
