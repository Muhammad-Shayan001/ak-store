import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { signupSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyCsrfOrigin, sanitizeText } from "@/lib/security/sanitize";
import { getSiteUrl } from "@/lib/site-url";
import { sendVerificationEmail, sendWelcomeEmail } from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`signup:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const emailLimit = checkRateLimit(
      `signup:email:${email.toLowerCase()}`,
      5,
      15 * 60 * 1000
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many signup attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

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
