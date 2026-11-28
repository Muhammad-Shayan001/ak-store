import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";

const trackingSchema = z
  .object({
    order_number: z
      .string()
      .trim()
      .min(8)
      .max(40)
      .regex(/^[A-Za-z0-9-]+$/)
      .transform((value) => value.toUpperCase()),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(25)
      .regex(/^[+0-9().\-\s]+$/),
  })
  .strict();

function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "");
}

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const rateLimit = checkRateLimit(
    `order-track:${getClientIp(request)}`,
    5,
    15 * 60 * 1000
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many tracking attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = trackingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid order number and phone number." }, { status: 400 });
    }

    const adminDb = createAdminSupabaseClient();
    const { data: order } = await adminDb
      .from("orders")
      .select("order_number, status, created_at, customer_phone")
      .eq("order_number", parsed.data.order_number)
      .maybeSingle();

    if (!order || normalizePhone(order.customer_phone) !== normalizePhone(parsed.data.phone)) {
      return NextResponse.json(
        { error: "We couldn't find an order matching those details." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      order: {
        order_number: order.order_number,
        status: order.status,
        created_at: order.created_at,
      },
    });
  } catch (error) {
    console.error("[Order Tracking] Lookup failed:", error);
    return NextResponse.json({ error: "Unable to look up this order right now." }, { status: 500 });
  }
}
