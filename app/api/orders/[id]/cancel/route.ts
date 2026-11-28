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
  const { data: cancelled, error: cancelError } = await adminDb.rpc(
    "cancel_order_and_restore_stock",
    {
      p_order_id: order.id,
      p_user_id: session.userId,
      p_expected_status: "pending",
    }
  );

  if (cancelError) {
    console.error("[Cancel Order] Atomic cancellation failed:", cancelError.message);
    return NextResponse.json({ error: "Could not cancel order" }, { status: 500 });
  }

  if (!cancelled) {
    return NextResponse.json(
      { error: "This order is no longer eligible for cancellation" },
      { status: 409 }
    );
  }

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
