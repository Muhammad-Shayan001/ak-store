import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/security/auth-guards";
import { enforceRateLimit } from "@/lib/security/rate-limit-response";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { sendEmailTest } from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const { error: authError, session } = await requireAdmin();
  if (authError || !session) return authError;

  const rateLimitResponse = await enforceRateLimit(
    `email-test:${session.userId}`,
    3,
    15 * 60 * 1000,
    "Too many email tests. Please try again later."
  );
  if (rateLimitResponse) return rateLimitResponse;

  const sent = await sendEmailTest(session.email);
  return NextResponse.json({ ok: sent }, { status: sent ? 200 : 503 });
}
