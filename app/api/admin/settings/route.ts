import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { siteSettingsSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";

export async function GET() {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const adminDb = createAdminSupabaseClient();
  const { data } = await adminDb.from("site_settings").select("*").eq("id", 1).single();
  return NextResponse.json({ settings: data });
}

export async function PUT(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = siteSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabaseClient();
    await adminDb
      .from("site_settings")
      .upsert({
        id: 1,
        store_name: sanitizeText(parsed.data.store_name),
        tagline: sanitizeText(parsed.data.tagline),
        logo_url: parsed.data.logo_url ?? "",
        contact_email: parsed.data.contact_email,
        contact_phone: sanitizeText(parsed.data.contact_phone),
        whatsapp_phone: sanitizeText(parsed.data.whatsapp_phone ?? ""),
        address: sanitizeText(parsed.data.address),
        currency_symbol: sanitizeText(parsed.data.currency_symbol),
        shipping_fee: parsed.data.shipping_fee,
        free_shipping_threshold: parsed.data.free_shipping_threshold,
      })
      .eq("id", 1);

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "UPDATE_SITE_SETTINGS",
      entityType: "site_settings",
      entityId: "1",
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
