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
}).strict();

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

    if (previousStatus === "cancelled" && newStatus !== "cancelled") {
      return NextResponse.json(
        { error: "Cancelled orders cannot be reopened" },
        { status: 409 }
      );
    }

    if (newStatus === "cancelled") {
      const { data: cancelled, error: cancelError } = await adminDb.rpc(
        "cancel_order_and_restore_stock",
        {
          p_order_id: id,
          p_user_id: null,
          p_expected_status: previousStatus,
        }
      );

      if (cancelError) {
        console.error("[Admin Order PATCH] Atomic cancellation failed:", cancelError.message);
        return NextResponse.json(
          { error: "Failed to cancel order and restore stock" },
          { status: 500 }
        );
      }

      if (!cancelled) {
        return NextResponse.json(
          { error: "The order status changed; refresh and try again" },
          { status: 409 }
        );
      }
    } else {
      const { data: updatedOrder, error: updateErr } = await adminDb
        .from("orders")
        .update({ status: newStatus })
        .eq("id", id)
        .eq("status", previousStatus)
        .select("id")
        .maybeSingle();

      if (updateErr) {
        return NextResponse.json({ error: "Failed to update order status" }, { status: 500 });
      }

      if (!updatedOrder) {
        return NextResponse.json(
          { error: "The order status changed; refresh and try again" },
          { status: 409 }
        );
      }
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
