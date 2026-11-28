import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "AK Store terms and conditions of use.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl font-bold text-charcoal">{title}</h2>
      <div className="text-sm text-muted leading-relaxed space-y-2">{children}</div>
    </div>
  );
}

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-serif text-5xl font-bold text-charcoal mb-2">Terms of Service</h1>
      <p className="text-sm text-muted mb-10">Last updated: November 2026</p>
      <div className="space-y-10 rounded-2xl border border-border-soft bg-white p-8">
        <Section title="1. Acceptance of Terms">
          <p>By accessing or using the AK Store website, you agree to be bound by these Terms of Service. If you do not agree, please do not use our site.</p>
        </Section>
        <Section title="2. Products &amp; Pricing">
          <p>We reserve the right to modify product listings, prices, and availability at any time without notice. All prices are listed in Pakistani Rupees (Rs.) and are inclusive of applicable taxes where stated.</p>
          <p>We make every effort to display product colors and textures accurately. Slight variations may occur due to screen settings.</p>
        </Section>
        <Section title="3. Orders &amp; Payment">
          <p>Placing an order constitutes an offer to purchase. We reserve the right to cancel orders due to stock unavailability, pricing errors, or suspected fraud. You will be notified and no payment will be charged in such cases.</p>
          <p>Payment is currently via Cash on Delivery (COD) only. The exact amount shown at checkout will be collected upon delivery.</p>
        </Section>
        <Section title="4. User Accounts">
          <p>You are responsible for maintaining the confidentiality of your account credentials. You must not share your account with others. We reserve the right to suspend accounts found to be misused.</p>
        </Section>
        <Section title="5. Reviews">
          <p>Product reviews are only accepted from verified purchasers. We moderate reviews and reserve the right to remove content that is offensive, false, or violates these terms.</p>
        </Section>
        <Section title="6. Intellectual Property">
          <p>All content on this website — including images, text, logos, and product descriptions — is the property of AK Store and may not be reproduced without permission.</p>
        </Section>
        <Section title="7. Limitation of Liability">
          <p>AK Store shall not be liable for any indirect or consequential damages arising from the use of our products or website, to the fullest extent permitted by law.</p>
        </Section>
        <Section title="8. Governing Law">
          <p>These terms are governed by the laws of Pakistan. Any disputes shall be subject to the exclusive jurisdiction of the courts of Lahore.</p>
        </Section>
        <Section title="9. Contact">
          <p>Questions about these terms? Email us at <a href="mailto:hello@akstore.com" className="text-gold-dark hover:underline">hello@akstore.com</a>.</p>
        </Section>
      </div>
    </div>
  );
}
