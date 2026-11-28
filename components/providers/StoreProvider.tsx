"use client";

import React, { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useCart } from "@/hooks/useCart";

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { setAuthenticated, syncWithServer } = useCart();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setAuthenticated(true);
        syncWithServer();
      } else {
        setAuthenticated(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        setAuthenticated(true);
        syncWithServer();
      } else if (event === "SIGNED_OUT") {
        setAuthenticated(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [setAuthenticated, syncWithServer]);

  return <>{children}</>;
}
