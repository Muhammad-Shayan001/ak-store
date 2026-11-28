import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/security/rate-limit.cjs";

export async function enforceRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  message: string
): Promise<NextResponse | null> {
  const result = await checkRateLimit(key, maxRequests, windowMs);

  if (!result.available) {
    return NextResponse.json(
      { error: "This service is temporarily unavailable. Please try again shortly." },
      { status: 503, headers: { "Retry-After": String(result.retryAfterSeconds) } }
    );
  }

  if (!result.allowed) {
    return NextResponse.json(
      { error: message },
      { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } }
    );
  }

  return null;
}
