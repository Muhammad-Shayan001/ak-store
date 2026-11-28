import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { couponSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

export async function GET() {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const adminDb = createAdminSupabaseClient();
  const { data } = await adminDb
    .from("coupons")
    .select("*")
    .order("created_at", { ascending: false });

  return NextResponse.json({ coupons: data ?? [] });
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon data" },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabaseClient();
    const { data, error } = await adminDb
      .from("coupons")
      .insert({
        code: sanitizeText(parsed.data.code),
        description: sanitizeText(parsed.data.description ?? ""),
        discount_type: parsed.data.discount_type,
        discount_value: parsed.data.discount_value,
        min_order_amount: parsed.data.min_order_amount,
        max_uses: parsed.data.max_uses ?? null,
        expires_at: parsed.data.expires_at || null,
        is_active: parsed.data.is_active,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "Coupon code already exists" }, { status: 400 });
      }
      return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "CREATE_COUPON",
      entityType: "coupon",
      entityId: data.id,
      details: { code: data.code },
    });

    return NextResponse.json({ coupon: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}
