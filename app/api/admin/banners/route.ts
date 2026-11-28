import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { bannerSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

export async function GET() {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const adminDb = createAdminSupabaseClient();
  const { data } = await adminDb.from("banners").select("*").order("sort_order", { ascending: true });
  return NextResponse.json({ banners: data ?? [] });
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = bannerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid banner" }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();
    const { data, error } = await adminDb.from("banners").insert({
      title: sanitizeText(parsed.data.title),
      subtitle: sanitizeText(parsed.data.subtitle ?? ""),
      image_url: parsed.data.image_url,
      link_url: parsed.data.link_url,
      cta_text: sanitizeText(parsed.data.cta_text),
      placement: parsed.data.placement,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active,
    }).select().single();

    if (error) {
      return NextResponse.json({ error: "Failed to create banner" }, { status: 500 });
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "CREATE_BANNER",
      entityType: "banner",
      entityId: data.id,
    });

    return NextResponse.json({ banner: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create banner" }, { status: 500 });
  }
}
