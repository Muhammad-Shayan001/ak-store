import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

export async function GET(request: Request) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = 20;

  const adminDb = createAdminSupabaseClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count } = await adminDb
    .from("profiles")
    .select("*", { count: "exact" })
    .eq("role", "customer")
    .order("created_at", { ascending: false })
    .range(from, to);

  return NextResponse.json({ customers: data ?? [], total: count ?? 0 });
}

const toggleBlockSchema = z.object({
  userId: z.string().uuid(),
  is_blocked: z.boolean(),
}).strict();

export async function PATCH(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = toggleBlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();
    await adminDb
      .from("profiles")
      .update({ is_blocked: parsed.data.is_blocked })
      .eq("id", parsed.data.userId)
      .eq("role", "customer"); // Safety: never block admins via this endpoint

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: parsed.data.is_blocked ? "BLOCK_CUSTOMER" : "UNBLOCK_CUSTOMER",
      entityType: "profile",
      entityId: parsed.data.userId,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update customer" }, { status: 500 });
  }
}
