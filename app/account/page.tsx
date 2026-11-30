import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { AccountClient } from "@/components/account/AccountClient";
import { Address, Order, Profile } from "@/types/database";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirect=/account");
  }

  const [{ data: profile }, { data: orders }, { data: addresses }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("orders")
      .select("*, items:order_items(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("addresses")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false }),
  ]);

  if (!profile) {
    redirect("/login");
  }

  return (
    <AccountClient
      profile={profile as Profile}
      initialOrders={(orders as Order[] | null) ?? []}
      initialAddresses={(addresses as Address[] | null) ?? []}
    />
  );
}
