import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { randomBytes } from "node:crypto";
import { hasAdminAccess, isAllowedAdminEmail } from "@/lib/security/admin-access";

function createContentSecurityPolicy(nonce: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const scriptSources = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (process.env.NODE_ENV !== "production") {
    scriptSources.push("'unsafe-eval'");
  }
  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    `style-src 'self' 'nonce-${nonce}' https://fonts.googleapis.com`,
    "style-src-attr 'unsafe-inline'",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: https://images.unsplash.com ${supabaseUrl}`,
    `connect-src 'self' ${supabaseUrl}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

function applySecurityHeaders(response: NextResponse, csp: string) {
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
  return response;
}

function createNextResponse(request: NextRequest, csp: string) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  const nonce = randomBytes(16).toString("base64");
  const csp = createContentSecurityPolicy(nonce);
  let response = createNextResponse(request, csp);

  const pathname = request.nextUrl.pathname;
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = pathname.slice(3) || "/";
    if (/^\/admin\/dashboard\/?$/.test(redirectUrl.pathname)) {
      redirectUrl.pathname = "/admin";
    }
    return applySecurityHeaders(NextResponse.redirect(redirectUrl), csp);
  }

  if (/^\/admin\/dashboard\/?$/.test(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin";
    return applySecurityHeaders(NextResponse.redirect(redirectUrl), csp);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    if (pathname.startsWith("/api/")) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: "Store backend is not configured. Add the Supabase settings to .env.local." },
          { status: 503 }
        ),
        csp
      );
    }

    if (
      pathname.startsWith("/account") ||
      pathname.startsWith("/wishlist") ||
      pathname.startsWith("/admin")
    ) {
      return applySecurityHeaders(NextResponse.redirect(new URL("/", request.url)), csp);
    }

    return applySecurityHeaders(response, csp);
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = createNextResponse(request, csp);
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect /account and /wishlist
  if ((pathname.startsWith("/account") || pathname.startsWith("/wishlist")) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), csp);
  }

  // Protect /admin and /api/admin
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (!user) {
      if (pathname.startsWith("/api/admin")) {
        return applySecurityHeaders(
          NextResponse.json({ error: "Authentication required" }, { status: 401 }),
          csp
        );
      }
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return applySecurityHeaders(NextResponse.redirect(loginUrl), csp);
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_blocked")
      .eq("id", user.id)
      .single();

    const isMissingSchema =
      profileError?.code === "PGRST205" ||
      profileError?.code === "42P01" ||
      profileError?.message?.includes("Could not find the table");

    const isMissingAdminProfile =
      !profile && profileError?.code === "PGRST116" && isAllowedAdminEmail(user.email);

    if (isMissingSchema) {
      if (pathname.startsWith("/api/admin")) {
        return applySecurityHeaders(
          NextResponse.json(
            { error: "Database schema is not initialized. Run supabase/schema.sql in Supabase SQL Editor." },
            { status: 503 }
          ),
          csp
        );
      }
      if (isAllowedAdminEmail(user.email)) {
        return applySecurityHeaders(response, csp);
      }
    }

    if (!isMissingAdminProfile && !hasAdminAccess(user.email, profile)) {
      if (pathname.startsWith("/api/admin")) {
        return applySecurityHeaders(
          NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 }),
          csp
        );
      }
      return applySecurityHeaders(NextResponse.redirect(new URL("/", request.url)), csp);
    }
  }

  return applySecurityHeaders(response, csp);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)",
  ],
};
