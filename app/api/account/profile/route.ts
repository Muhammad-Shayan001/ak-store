import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { profileUpdateSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";

export async function PATCH(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: sanitizeText(parsed.data.full_name),
        phone: sanitizeText(parsed.data.phone ?? ""),
      })
      .eq("id", session.userId);

    if (error) {
      return NextResponse.json({ error: "Unable to update profile" }, { status: 500 });
    }

    return NextResponse.json({ message: "Profile updated" });
  } catch {
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
