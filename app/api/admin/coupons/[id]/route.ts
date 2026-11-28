import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { couponSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid" }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();
    await adminDb.from("coupons").update({
      code: sanitizeText(parsed.data.code),
      description: sanitizeText(parsed.data.description ?? ""),
      discount_type: parsed.data.discount_type,
      discount_value: parsed.data.discount_value,
      min_order_amount: parsed.data.min_order_amount,
      max_uses: parsed.data.max_uses ?? null,
      expires_at: parsed.data.expires_at || null,
      is_active: parsed.data.is_active,
    }).eq("id", id);

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "UPDATE_COUPON",
      entityType: "coupon",
      entityId: id,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update coupon" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid coupon ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  await adminDb.from("coupons").delete().eq("id", id);

  await logAdminAction({
    adminId: session.userId,
    adminEmail: session.email,
    action: "DELETE_COUPON",
    entityType: "coupon",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
