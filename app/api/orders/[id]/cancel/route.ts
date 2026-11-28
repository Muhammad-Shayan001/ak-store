import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAuth } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { sendOrderStatusUpdateEmail } from "@/services/email";
import { z } from "zod";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .eq("user_id", session.userId)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.status !== "pending") {
    return NextResponse.json(
      { error: "Only pending orders can be cancelled" },
      { status: 400 }
    );
  }

  const adminDb = createAdminSupabaseClient();
  const { error: updateErr } = await adminDb
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", order.id)
    .eq("status", "pending");

  if (updateErr) {
    return NextResponse.json({ error: "Could not cancel order" }, { status: 500 });
  }

  await adminDb.rpc("restore_order_stock", { p_order_id: order.id });

  const email = session.email || order.guest_email;
  if (email) {
    sendOrderStatusUpdateEmail({
      to: email,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      status: "cancelled",
    }).catch((e) => console.error("[Cancel Order] Email error:", e));
  }

  return NextResponse.json({ message: "Order cancelled and stock restored" });
}
