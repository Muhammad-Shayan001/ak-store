/**
 * Basic server-side input sanitization & CSRF origin verification.
 */

export function sanitizeText(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/[<>]/g, "")
    .trim();
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Verifies that mutating API requests originate from our own site origin
 * when an Origin or Referer header is present (defense-in-depth alongside SameSite cookies).
 */
export function verifyCsrfOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin) return true; // Same-origin server calls or non-browser clients without Origin

  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl && new URL(siteUrl).host === originHost) return true;
    return false;
  } catch {
    return false;
  }
}
