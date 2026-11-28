import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/security/auth-guards";
import { addressSchema } from "@/lib/validations/schemas";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAuth();
  if (authErr || !session) return authErr;

  try {
    const body = await request.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    if (parsed.data.is_default) {
      await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", session.userId);
    }

    const { data, error } = await supabase
      .from("addresses")
      .insert({
        user_id: session.userId,
        label: sanitizeText(parsed.data.label),
        full_name: sanitizeText(parsed.data.full_name),
        phone: sanitizeText(parsed.data.phone),
        address_line: sanitizeText(parsed.data.address_line),
        city: sanitizeText(parsed.data.city),
        postal_code: sanitizeText(parsed.data.postal_code ?? ""),
        is_default: parsed.data.is_default,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: "Unable to save address" }, { status: 500 });
    }

    return NextResponse.json({ address: data });
  } catch {
    return NextResponse.json({ error: "Unable to save address" }, { status: 500 });
  }
}
