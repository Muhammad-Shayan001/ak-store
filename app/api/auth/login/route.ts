import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { loginSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { isAllowedAdminEmail } from "@/lib/security/admin-access";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const ipLimit = checkRateLimit(`login:ip:${ip}`, 10, 15 * 60 * 1000);
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const emailLimit = checkRateLimit(`login:email:${email.toLowerCase()}`, 5, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Account temporarily throttled due to repeated failed attempts. Try again in 15 minutes." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const { data: initialProfile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_blocked, full_name")
      .eq("id", data.user.id)
      .single();
    let profile = initialProfile;

    if (!profile && profileError?.code === "PGRST116" && isAllowedAdminEmail(data.user.email)) {
      const adminDb = createAdminSupabaseClient();
      await adminDb
        .from("profiles")
        .update({ role: "customer" })
        .eq("role", "admin")
        .neq("id", data.user.id);

      const { data: createdProfile } = await adminDb
        .from("profiles")
        .upsert(
          {
            id: data.user.id,
            email: data.user.email ?? "",
            role: "admin",
            full_name: (data.user.user_metadata?.full_name as string) || "Admin",
            phone: "",
            is_blocked: false,
          },
          { onConflict: "id" }
        )
        .select("role, is_blocked, full_name")
        .single();

      profile = createdProfile;
    }

    if (profile?.is_blocked) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      message: "Signed in successfully",
      role:
        profile?.role === "admin" && isAllowedAdminEmail(data.user.email)
          ? "admin"
          : "customer",
      full_name: profile?.full_name ?? "",
    });
  } catch (err) {
    console.error("[Login] Unexpected error:", err);
    return NextResponse.json({ error: "Unable to sign in" }, { status: 500 });
  }
}
