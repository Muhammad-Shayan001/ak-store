import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { sendOrderStatusUpdateEmail } from "@/services/email";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  const { data: order, error } = await adminDb
    .from("orders")
    .select("*, items:order_items(*)")
    .eq("id", id)
    .single();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ order });
}

const updateOrderSchema = z.object({
  status: z.enum(["pending", "confirmed", "shipped", "delivered", "cancelled"]),
});

export async function PATCH(request: Request, { params }: Params) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();

    // Fetch current order
    const { data: currentOrder } = await adminDb
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();

    if (!currentOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const previousStatus = currentOrder.status;
    const newStatus = parsed.data.status;

    // Update status
    const { error: updateErr } = await adminDb
      .from("orders")
      .update({ status: newStatus })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: "Failed to update order status" }, { status: 500 });
    }

    // Restore stock if cancelled (only if previously not cancelled)
    if (newStatus === "cancelled" && previousStatus !== "cancelled") {
      await adminDb.rpc("restore_order_stock", { p_order_id: id });
    }

    // Send status update email (non-blocking)
    const customerEmail =
      currentOrder.guest_email ??
      (currentOrder.user_id
        ? await adminDb
            .from("profiles")
            .select("email")
            .eq("id", currentOrder.user_id)
            .single()
            .then(({ data }) => data?.email ?? null)
        : null);

    if (customerEmail) {
      sendOrderStatusUpdateEmail({
        to: customerEmail,
        orderNumber: currentOrder.order_number,
        customerName: currentOrder.customer_name,
        status: newStatus,
      }).catch((e) => console.error("[OrderStatus Email]", e));
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "UPDATE_ORDER_STATUS",
      entityType: "order",
      entityId: id,
      details: { from: previousStatus, to: newStatus, orderNumber: currentOrder.order_number },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Admin Order PATCH]", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
