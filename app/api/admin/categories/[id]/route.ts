import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { categorySchema } from "@/lib/validations/schemas";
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
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid category" },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabaseClient();
    const { error } = await adminDb
      .from("categories")
      .update({
        name: sanitizeText(parsed.data.name),
        slug: sanitizeText(parsed.data.slug),
        description: sanitizeText(parsed.data.description ?? ""),
        image_url: parsed.data.image_url ?? "",
        parent_id: parsed.data.parent_id ?? null,
        sort_order: parsed.data.sort_order ?? 0,
        is_active: parsed.data.is_active ?? true,
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "UPDATE_CATEGORY",
      entityType: "category",
      entityId: id,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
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
    return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  const { error } = await adminDb.from("categories").delete().eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Cannot delete category — it may have associated products." },
      { status: 400 }
    );
  }

  await logAdminAction({
    adminId: session.userId,
    adminEmail: session.email,
    action: "DELETE_CATEGORY",
    entityType: "category",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
