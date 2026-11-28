import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { reviewSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();

    // Verify the user has received this product before allowing a review.
    const { data: purchased } = await supabase
      .from("order_items")
      .select("id, order:orders!inner(user_id, status)")
      .eq("product_id", parsed.data.product_id)
      .eq("order.user_id", session.userId)
      .eq("order.status", "delivered")
      .limit(1);

    if (!purchased || purchased.length === 0) {
      return NextResponse.json(
        { error: "Only verified purchasers can review this product" },
        { status: 403 }
      );
    }

    const { error } = await supabase.from("reviews").insert({
      product_id: parsed.data.product_id,
      user_id: session.userId,
      rating: parsed.data.rating,
      title: sanitizeText(parsed.data.title ?? ""),
      comment: sanitizeText(parsed.data.comment),
      status: "pending",
      is_verified_purchase: true,
    });

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "You have already submitted a review for this product" },
          { status: 400 }
        );
      }
      return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
    }

    return NextResponse.json({
      message: "Review submitted! It will appear once approved by our team.",
    });
  } catch (err) {
    console.error("[Review POST]", err);
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}
