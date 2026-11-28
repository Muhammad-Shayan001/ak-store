import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { contactSchema } from "@/lib/validations/schemas";
import { getClientIp } from "@/lib/security/rate-limit.cjs";
import { enforceRateLimit } from "@/lib/security/rate-limit-response";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { sendContactFormAdminEmail } from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const ipLimitResponse = await enforceRateLimit(
    `contact:${ip}`,
    5,
    15 * 60 * 1000,
    "Too many messages sent. Please wait before trying again."
  );
  if (ipLimitResponse) return ipLimitResponse;

  try {
    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid contact form" },
        { status: 400 }
      );
    }

    const emailLimitResponse = await enforceRateLimit(
      `contact:email:${parsed.data.email.toLowerCase()}`,
      5,
      15 * 60 * 1000,
      "Too many messages sent. Please wait before trying again."
    );
    if (emailLimitResponse) return emailLimitResponse;

    const cleanData = {
      name: sanitizeText(parsed.data.name),
      email: parsed.data.email.trim(),
      phone: sanitizeText(parsed.data.phone ?? ""),
      subject: sanitizeText(parsed.data.subject),
      message: sanitizeText(parsed.data.message),
    };

    const adminDb = createAdminSupabaseClient();
    const { error } = await adminDb.from("contact_messages").insert(cleanData);

    if (error) {
      console.error("[Contact POST] DB error:", error.message);
      return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
    }

    sendContactFormAdminEmail(cleanData).catch((e) =>
      console.error("[Contact POST] Email failed:", e)
    );

    return NextResponse.json({
      message: "Thank you for reaching out! We will reply shortly.",
    });
  } catch (err) {
    console.error("[Contact POST]", err);
    return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
  }
}
