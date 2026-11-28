import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { z } from "zod";

const validateSchema = z.object({
  code: z.string().trim().min(1),
  subtotal: z.number().min(0),
});

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(
    `coupon:${getClientIp(request)}`,
    10,
    15 * 60 * 1000
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many coupon attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid coupon request" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: coupon } = await supabase
      .from("coupons")
      .select("*")
      .ilike("code", parsed.data.code.trim())
      .eq("is_active", true)
      .maybeSingle();

    if (!coupon) {
      return NextResponse.json({ error: "Invalid or inactive coupon code" }, { status: 404 });
    }

    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
    }

    if (coupon.max_uses !== null && coupon.used_count >= coupon.max_uses) {
      return NextResponse.json({ error: "Coupon usage limit has been reached" }, { status: 400 });
    }

    if (parsed.data.subtotal < Number(coupon.min_order_amount)) {
      return NextResponse.json(
        { error: `Minimum order of Rs. ${Number(coupon.min_order_amount).toLocaleString()} required` },
        { status: 400 }
      );
    }

    const discountAmount =
      coupon.discount_type === "percentage"
        ? Math.round(((parsed.data.subtotal * Number(coupon.discount_value)) / 100) * 100) / 100
        : Math.min(parsed.data.subtotal, Number(coupon.discount_value));

    return NextResponse.json({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: Number(coupon.discount_value),
      discount_amount: discountAmount,
      description: coupon.description,
    });
  } catch (err) {
    console.error("[Coupon Validate]", err);
    return NextResponse.json({ error: "Unable to validate coupon" }, { status: 500 });
  }
}
