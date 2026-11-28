import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { getSiteUrl } from "@/lib/site-url";
import { sendPasswordResetEmail } from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const emailLimit = checkRateLimit(
      `forgot:email:${parsed.data.email.toLowerCase()}`,
      5,
      15 * 60 * 1000
    );
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    const siteUrl = getSiteUrl();
    if (siteUrl) {
      const adminDb = createAdminSupabaseClient();
      const { data, error } = await adminDb.auth.admin.generateLink({
        type: "recovery",
        email: parsed.data.email,
        options: {
          redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
        },
      });

      if (error) {
        console.error("[ForgotPassword] Could not generate recovery link");
      } else {
        const sent = await sendPasswordResetEmail(
          parsed.data.email,
          data.properties.action_link
        );
        if (!sent) console.error("[ForgotPassword] Recovery email delivery failed");
      }
    } else {
      console.error("[ForgotPassword] Production site URL is not configured");
    }

    // Always return generic success to prevent email enumeration
    return NextResponse.json({
      message: "If an account exists with that email, a password reset link has been sent.",
    });
  } catch (err) {
    console.error("[ForgotPassword] Unexpected error:", err);
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 });
  }
}
