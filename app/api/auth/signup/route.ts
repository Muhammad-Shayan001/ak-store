import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { signupSchema } from "@/lib/validations/schemas";
import { getClientIp } from "@/lib/security/rate-limit.mjs";
import { enforceRateLimit } from "@/lib/security/rate-limit-response";
import { verifyCsrfOrigin, sanitizeText } from "@/lib/security/sanitize";
import { getSiteUrl } from "@/lib/site-url";
import { sendVerificationEmail, sendWelcomeEmail } from "@/services/email";

const MAX_SIGNUP_REQUEST_BYTES = 8 * 1024;

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ error: "Content-Type must be application/json" }, { status: 415 });
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return NextResponse.json({ error: "Invalid Content-Length" }, { status: 400 });
    }
    if (Number(contentLength) > MAX_SIGNUP_REQUEST_BYTES) {
      return NextResponse.json({ error: "Signup request is too large" }, { status: 413 });
    }
  }

  const ip = getClientIp(request);
  const ipLimitResponse = await enforceRateLimit(
    `signup:${ip}`,
    5,
    15 * 60 * 1000,
    "Too many signup attempts. Please try again later."
  );
  if (ipLimitResponse) return ipLimitResponse;

  try {
    const reader = request.body?.getReader();
    if (!reader) {
      return NextResponse.json({ error: "Request body is required" }, { status: 400 });
    }

    const chunks: Uint8Array[] = [];
    let bodySize = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bodySize += value.byteLength;
      if (bodySize > MAX_SIGNUP_REQUEST_BYTES) {
        await reader.cancel();
        return NextResponse.json({ error: "Signup request is too large" }, { status: 413 });
      }
      chunks.push(value);
    }

    const bodyBytes = new Uint8Array(bodySize);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    let body: unknown;
    try {
      body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes));
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const emailLimitResponse = await enforceRateLimit(
      `signup:email:${email.toLowerCase()}`,
      5,
      15 * 60 * 1000,
      "Too many signup attempts. Please try again later."
    );
    if (emailLimitResponse) return emailLimitResponse;

    const fullName = sanitizeText(parsed.data.full_name);
    const phone = sanitizeText(parsed.data.phone ?? "");

    const siteUrl = getSiteUrl();
    if (!siteUrl) {
      return NextResponse.json(
        { error: "Account registration is temporarily unavailable." },
        { status: 503 }
      );
    }

    const adminDb = createAdminSupabaseClient();
    const { data, error } = await adminDb.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        redirectTo: `${siteUrl}/auth/callback?next=/account`,
        data: {
          full_name: fullName,
          phone,
        },
      },
    });

    if (error) {
      console.error("[Signup] Supabase error:", error.message);
      return NextResponse.json(
        { error: "Unable to create account. Please verify your details or try another email." },
        { status: 400 }
      );
    }

    const verificationLink = data.properties.action_link;
    const verificationSent = await sendVerificationEmail(
      email,
      fullName,
      verificationLink
    );
    if (!verificationSent) {
      const { error: cleanupError } = await adminDb.auth.admin.deleteUser(data.user.id);
      if (cleanupError) {
        console.error("[Signup] Failed to remove unverified user after email failure");
      }
      return NextResponse.json(
        { error: "Unable to send a verification email. Please try again later." },
        { status: 503 }
      );
    }

    // Fire welcome email (non-blocking)
    sendWelcomeEmail(email, fullName).catch((err) =>
      console.error("[Signup] Welcome email error:", err)
    );

    return NextResponse.json({
      message: "Account created! Please check your email to verify your account.",
    });
  } catch (err) {
    console.error("[Signup] Unexpected error:", err);
    return NextResponse.json({ error: "An unexpected error occurred" }, { status: 500 });
  }
}
