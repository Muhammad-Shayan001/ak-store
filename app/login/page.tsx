"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { useCart } from "@/hooks/useCart";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/account";
  const safeRedirect = (() => {
    if (!redirect.startsWith("/") || redirect.startsWith("//")) return "/account";

    try {
      const destination = new URL(redirect, window.location.origin);
      if (destination.origin !== window.location.origin) return "/account";
      return `${destination.pathname}${destination.search}${destination.hash}`;
    } catch {
      return "/account";
    }
  })();

  const { showToast } = useToast();
  const { syncWithServer } = useCart();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Sign in failed", "error");
        return;
      }

      await syncWithServer();
      showToast("Welcome back!", "success");
      if (data.role === "admin" && safeRedirect === "/account") {
        router.push("/admin");
      } else {
        router.push(safeRedirect);
      }
      router.refresh();
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-border-soft bg-white p-8 shadow-xs">
        <h1 className="font-serif text-3xl font-bold text-charcoal text-center">Sign In</h1>
        <p className="mt-2 text-center text-sm text-muted">
          Access your orders, saved addresses, and wishlist.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-charcoal mb-1.5">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-sm font-medium text-charcoal">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs text-gold-dark hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <Button type="submit" isLoading={loading} className="w-full" size="lg">
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New to AK Store?{" "}
          <Link href="/signup" className="font-medium text-gold-dark hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-muted">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
