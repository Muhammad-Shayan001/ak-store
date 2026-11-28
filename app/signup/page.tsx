"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function SignupPage() {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not create account", "error");
        return;
      }
      setSubmitted(true);
      showToast("Account created! Please verify your email.", "success");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-border-soft bg-white p-8 text-center shadow-xs">
          <h1 className="font-serif text-3xl font-bold text-charcoal">Check Your Email</h1>
          <p className="mt-3 text-sm text-muted leading-relaxed">
            We&apos;ve sent a verification link to <strong>{email}</strong>. Please confirm your email address to activate your account.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-lg bg-charcoal px-6 py-2.5 text-sm font-medium text-white hover:bg-charcoal/90"
          >
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-border-soft bg-white p-8 shadow-xs">
        <h1 className="font-serif text-3xl font-bold text-charcoal text-center">Create Account</h1>
        <p className="mt-2 text-center text-sm text-muted">
          Join AK Store for faster checkout, order tracking, and wishlists.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="full_name" className="block text-sm font-medium text-charcoal mb-1">
              Full Name
            </label>
            <input
              id="full_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-charcoal mb-1">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-charcoal mb-1">
              Phone Number (Optional)
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-charcoal mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
            />
            <p className="mt-1 text-xs text-muted">
              Min 8 characters, including uppercase, lowercase, and a number.
            </p>
          </div>

          <Button type="submit" isLoading={loading} className="w-full" size="lg">
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-gold-dark hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
