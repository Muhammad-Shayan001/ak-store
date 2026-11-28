import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { categorySchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

export async function GET() {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const adminDb = createAdminSupabaseClient();
  const { data, error } = await adminDb
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }

  return NextResponse.json({ categories: data ?? [] });
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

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
    const { data, error } = await adminDb
      .from("categories")
      .insert({
        name: sanitizeText(parsed.data.name),
        slug: sanitizeText(parsed.data.slug),
        description: sanitizeText(parsed.data.description ?? ""),
        image_url: parsed.data.image_url ?? "",
        parent_id: parsed.data.parent_id ?? null,
        sort_order: parsed.data.sort_order ?? 0,
        is_active: parsed.data.is_active ?? true,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "A category with this slug already exists" }, { status: 400 });
      }
      return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "CREATE_CATEGORY",
      entityType: "category",
      entityId: data.id,
      details: { name: data.name },
    });

    return NextResponse.json({ category: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
