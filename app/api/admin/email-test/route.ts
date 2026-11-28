import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/security/auth-guards";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { sendEmailTest } from "@/services/email";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const { error: authError, session } = await requireAdmin();
  if (authError || !session) return authError;

  const limit = checkRateLimit(`email-test:${session.userId}`, 3, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  const sent = await sendEmailTest(session.email);
  return NextResponse.json({ ok: sent }, { status: sent ? 200 : 503 });
}
