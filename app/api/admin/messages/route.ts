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
  const unreadOnly = searchParams.get("unread") === "true";

  const adminDb = createAdminSupabaseClient();
  let query = adminDb
    .from("contact_messages")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });

  if (unreadOnly) query = query.eq("is_read", false);

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count } = await query;
  return NextResponse.json({ messages: data ?? [], total: count ?? 0 });
}

export async function PATCH(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const id = z.string().uuid().parse(body.id);
    const is_read = z.boolean().parse(body.is_read);

    const adminDb = createAdminSupabaseClient();
    await adminDb.from("contact_messages").update({ is_read }).eq("id", id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
