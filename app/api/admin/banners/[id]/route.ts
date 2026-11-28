import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { bannerSchema } from "@/lib/validations/schemas";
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
    return NextResponse.json({ error: "Invalid banner ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = bannerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid" }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();
    await adminDb.from("banners").update({
      title: sanitizeText(parsed.data.title),
      subtitle: sanitizeText(parsed.data.subtitle ?? ""),
      image_url: parsed.data.image_url,
      link_url: parsed.data.link_url,
      cta_text: sanitizeText(parsed.data.cta_text),
      placement: parsed.data.placement,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active,
    }).eq("id", id);

    await logAdminAction({ adminId: session.userId, adminEmail: session.email, action: "UPDATE_BANNER", entityType: "banner", entityId: id });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update banner" }, { status: 500 });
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
    return NextResponse.json({ error: "Invalid banner ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  await adminDb.from("banners").delete().eq("id", id);
  await logAdminAction({ adminId: session.userId, adminEmail: session.email, action: "DELETE_BANNER", entityType: "banner", entityId: id });
  return NextResponse.json({ ok: true });
}
