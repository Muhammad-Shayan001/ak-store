import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "AK Store privacy policy — how we collect, use, and protect your data.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl font-bold text-charcoal">{title}</h2>
      <div className="text-sm text-muted leading-relaxed space-y-2">{children}</div>
    </div>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-serif text-5xl font-bold text-charcoal mb-2">Privacy Policy</h1>
      <p className="text-sm text-muted mb-10">Last updated: November 2026</p>
      <div className="space-y-10 rounded-2xl border border-border-soft bg-white p-8">
        <Section title="1. Information We Collect">
          <p>When you create an account or place an order, we collect: name, email address, phone number, delivery address, and order details.</p>
          <p>We automatically collect usage data such as pages visited, device type, and IP address to improve our services.</p>
        </Section>
        <Section title="2. How We Use Your Information">
          <ul className="list-disc pl-5 space-y-1">
            <li>To process and fulfill your orders</li>
            <li>To send order confirmation and status update emails</li>
            <li>To respond to your customer service inquiries</li>
            <li>To send newsletters (only if you opt in)</li>
            <li>To improve our website and product offerings</li>
          </ul>
        </Section>
        <Section title="3. Data Sharing">
          <p>We do not sell or rent your personal information to third parties. We share data only with service providers necessary to run our business (e.g., courier services for delivery, Supabase for secure data storage).</p>
        </Section>
        <Section title="4. Data Security">
          <p>Your data is stored securely using Supabase with Row Level Security. Passwords are hashed by Supabase Auth and never stored in plain text. All data is transmitted over HTTPS.</p>
        </Section>
        <Section title="5. Cookies">
          <p>We use essential cookies to maintain your session and shopping cart. We do not use tracking or advertising cookies.</p>
        </Section>
        <Section title="6. Your Rights">
          <p>You may request access to, correction of, or deletion of your personal data at any time by contacting us at <a href="mailto:hello@akstore.com" className="text-gold-dark hover:underline">hello@akstore.com</a>.</p>
        </Section>
        <Section title="7. Contact">
          <p>For privacy-related questions, email us at <a href="mailto:hello@akstore.com" className="text-gold-dark hover:underline">hello@akstore.com</a>.</p>
        </Section>
      </div>
    </div>
  );
}
