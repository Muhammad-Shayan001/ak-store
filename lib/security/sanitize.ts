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
 * Rejects requests without a browser source origin and enforces same-origin writes.
 */
export function verifyCsrfOrigin(request: Request): boolean {
  const origin = request.headers.get("origin") ?? request.headers.get("referer");
  if (!origin) return false;

  try {
    const originUrl = new URL(origin);
    const requestOrigin = new URL(request.url).origin;
    return originUrl.origin === requestOrigin;
  } catch {
    return false;
  }
}
