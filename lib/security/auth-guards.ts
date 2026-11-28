import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { Profile } from "@/types/database";
import { hasAdminAccess } from "@/lib/security/admin-access";

export async function getCurrentUserProfile(): Promise<{
  userId: string;
  email: string;
  profile: Profile;
} | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || profile.is_blocked) return null;

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile: profile as Profile,
  };
}

export async function requireAuth() {
  const session = await getCurrentUserProfile();
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
      session: null,
    };
  }
  return { error: null, session };
}

export async function requireAdmin() {
  const session = await getCurrentUserProfile();
  if (!session) {
    return {
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
      session: null,
    };
  }
  if (!hasAdminAccess(session.email, session.profile)) {
    return {
      error: NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 }),
      session: null,
    };
  }
  return { error: null, session };
}
