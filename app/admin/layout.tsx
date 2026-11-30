import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { hasAdminAccess, isAllowedAdminEmail } from "@/lib/security/admin-access";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/admin");
  }

  const { data: initialProfile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_blocked, full_name, email")
    .eq("id", user.id)
    .single();
  let profile = initialProfile;

  const isMissingSchema =
    profileError?.code === "PGRST205" ||
    profileError?.code === "42P01" ||
    profileError?.message?.includes("Could not find the table");

  if (isMissingSchema && isAllowedAdminEmail(user.email)) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="max-w-xl w-full rounded-2xl border border-border-soft bg-white p-8 shadow-sm space-y-5">
          <div className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
            One-Time Database Setup Required
          </div>
          <h1 className="font-serif text-3xl font-bold text-charcoal">
            Initialize AK Store Database
          </h1>
          <p className="text-sm text-muted leading-relaxed">
            You are signed in as <strong className="text-charcoal">{user.email}</strong>, but the
            database tables have not been created in Supabase yet.
          </p>
          <ol className="list-decimal list-inside space-y-2 text-sm text-charcoal bg-cream/60 rounded-xl p-4 border border-border-soft">
            <li>
              Open your{" "}
              <a
                href="https://supabase.com/dashboard/project/ingtqjqwyqjmvvtranpp/sql/new"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-gold-dark underline"
              >
                Supabase SQL Editor
              </a>
              .
            </li>
            <li>
              Copy the full contents of <code className="bg-white px-1.5 py-0.5 rounded border border-border-soft">supabase/schema.sql</code> and click <strong>Run</strong>.
            </li>
            <li>
              Refresh this page after the schema has finished applying.
            </li>
          </ol>
        </div>
      </div>
    );
  }

  // Auto-provision admin profile if user existed in auth.users before schema.sql was run
  if (!profile && profileError?.code === "PGRST116" && isAllowedAdminEmail(user.email)) {
    const adminDb = createAdminSupabaseClient();
    await adminDb
      .from("profiles")
      .update({ role: "customer" })
      .eq("role", "admin")
      .neq("id", user.id);

    const { data: createdProfile } = await adminDb
      .from("profiles")
      .upsert(
        {
          id: user.id,
          email: user.email ?? "",
          role: "admin",
          full_name: (user.user_metadata?.full_name as string) || "Admin",
          phone: "",
          is_blocked: false,
        },
        { onConflict: "id" }
      )
      .select("role, is_blocked, full_name, email")
      .single();

    profile = createdProfile;
  }

  if (!profile || !hasAdminAccess(user.email, profile)) {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen bg-cream">
      <AdminSidebar
        adminName={profile.full_name || profile.email}
        adminEmail={profile.email}
      />
      <main className="flex-1 overflow-y-auto lg:ml-64">
        <div className="p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
