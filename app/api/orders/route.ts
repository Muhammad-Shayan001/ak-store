import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkoutSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { getPaymentProvider } from "@/services/payment";
import {
  sendOrderConfirmationEmail,
  sendNewOrderAdminAlert,
  sendLowStockAdminAlert,
} from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`order:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many order attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout information" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("is_blocked")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError || !profile || profile.is_blocked) {
        return NextResponse.json(
          { error: "Your account cannot place orders" },
          { status: 403 }
        );
      }
    }

    const guestEmail = parsed.data.guest_email ? sanitizeText(parsed.data.guest_email) : null;
    if (!user && !guestEmail) {
      return NextResponse.json(
        { error: "Email address is required for guest checkout" },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabaseClient();

    // Execute atomic order placement in PostgreSQL
    const { data: rpcResult, error: rpcError } = await adminDb.rpc("place_order_atomic", {
      p_user_id: user?.id ?? null,
      p_guest_email: guestEmail ?? user?.email ?? null,
      p_customer_name: sanitizeText(parsed.data.customer_name),
      p_customer_phone: sanitizeText(parsed.data.customer_phone),
      p_shipping_address: sanitizeText(parsed.data.shipping_address),
      p_shipping_city: sanitizeText(parsed.data.shipping_city),
      p_notes: sanitizeText(parsed.data.notes ?? ""),
      p_payment_method: parsed.data.payment_method,
      p_coupon_code: parsed.data.coupon_code ? sanitizeText(parsed.data.coupon_code) : null,
      p_items: parsed.data.items.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id ?? "",
        quantity: item.quantity,
      })),
    });

    if (rpcError || !rpcResult) {
      console.error("[Order Create] RPC error:", rpcError?.message);
      return NextResponse.json(
        { error: rpcError?.message || "Unable to place order. Please check item availability." },
        { status: 400 }
      );
    }

    const orderId = rpcResult.order_id as string;
    const orderNumber = rpcResult.order_number as string;
    const subtotal = Number(rpcResult.subtotal);
    const discountAmount = Number(rpcResult.discount_amount);
    const shippingFee = Number(rpcResult.shipping_fee);
    const total = Number(rpcResult.total);
    const lowStockProducts = (rpcResult.low_stock_products ?? []) as Array<{
      id: string;
      name: string;
      sku: string;
      remaining_stock: number;
    }>;

    // Run extensible payment provider
    const paymentProvider = getPaymentProvider(parsed.data.payment_method);
    await paymentProvider.initiatePayment({
      orderId,
      orderNumber,
      amount: total,
      customerEmail: guestEmail ?? user?.email,
    });

    // Fetch order items for email receipt
    const { data: orderItems } = await adminDb
      .from("order_items")
      .select("product_name, variant_label, quantity, unit_price, line_total")
      .eq("order_id", orderId);

    const customerEmail = user?.email ?? guestEmail;
    if (customerEmail) {
      sendOrderConfirmationEmail({
        to: customerEmail,
        orderNumber,
        customerName: sanitizeText(parsed.data.customer_name),
        shippingAddress: sanitizeText(parsed.data.shipping_address),
        shippingCity: sanitizeText(parsed.data.shipping_city),
        subtotal,
        discountAmount,
        shippingFee,
        total,
        items: orderItems ?? [],
      }).catch((e) => console.error("[Order Email] Customer email failed:", e));
    }

    sendNewOrderAdminAlert({
      orderNumber,
      customerName: sanitizeText(parsed.data.customer_name),
      customerPhone: sanitizeText(parsed.data.customer_phone),
      shippingCity: sanitizeText(parsed.data.shipping_city),
      total,
      itemCount: (orderItems ?? []).reduce((s, i) => s + i.quantity, 0),
    }).catch((e) => console.error("[Order Email] Admin alert failed:", e));

    if (lowStockProducts.length > 0) {
      sendLowStockAdminAlert(lowStockProducts).catch((e) =>
        console.error("[Order Email] Low stock alert failed:", e)
      );
    }

    return NextResponse.json({
      order_id: orderId,
      order_number: orderNumber,
      total,
    });
  } catch (err) {
    console.error("[Order Create] Unexpected error:", err);
    return NextResponse.json(
      { error: "Unable to process your order at this time" },
      { status: 500 }
    );
  }
}
