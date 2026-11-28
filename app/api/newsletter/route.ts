import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { newsletterSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`newsletter:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = newsletterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const adminDb = createAdminSupabaseClient();
    await adminDb
      .from("newsletter_subscribers")
      .upsert({ email: parsed.data.email.toLowerCase(), is_active: true }, { onConflict: "email" });

    return NextResponse.json({ message: "Welcome to our newsletter!" });
  } catch (err) {
    console.error("[Newsletter POST]", err);
    return NextResponse.json({ error: "Unable to subscribe" }, { status: 500 });
  }
}
