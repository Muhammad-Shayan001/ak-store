import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";

export async function GET(request: Request) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = 30;

  const adminDb = createAdminSupabaseClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count } = await adminDb
    .from("admin_activity_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  return NextResponse.json({ logs: data ?? [], total: count ?? 0 });
}
