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
  const status = searchParams.get("status") || "";
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = 20;

  const adminDb = createAdminSupabaseClient();
  let query = adminDb
    .from("reviews")
    .select(
      `*, profile:profiles(full_name, email), product:products(name, slug)`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count } = await query;
  return NextResponse.json({ reviews: data ?? [], total: count ?? 0 });
}

const reviewActionSchema = z.object({
  reviewId: z.string().uuid(),
  action: z.enum(["approve", "reject", "delete"]),
}).strict();

export async function PATCH(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = reviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { reviewId, action } = parsed.data;
    const adminDb = createAdminSupabaseClient();

    if (action === "delete") {
      await adminDb.from("reviews").delete().eq("id", reviewId);
    } else {
      const status = action === "approve" ? "approved" : "rejected";
      await adminDb.from("reviews").update({ status }).eq("id", reviewId);
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: `REVIEW_${action.toUpperCase()}`,
      entityType: "review",
      entityId: reviewId,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to process review" }, { status: 500 });
  }
}
