import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shipping & Returns",
  description: "AK Store shipping policy and returns information.",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl font-bold text-charcoal">{title}</h2>
      <div className="text-sm text-muted leading-relaxed space-y-2">{children}</div>
    </div>
  );
}

export default function ShippingReturnsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <h1 className="font-serif text-5xl font-bold text-charcoal mb-10">Shipping &amp; Returns</h1>
      <div className="space-y-10 rounded-2xl border border-border-soft bg-white p-8">
        <Section title="Shipping Policy">
          <p>We deliver nationwide across Pakistan via trusted courier partners.</p>
          <p><strong className="text-charcoal">Standard Delivery:</strong> 3–5 business days after order confirmation. Delivery fee: Rs. 200.</p>
          <p><strong className="text-charcoal">Free Shipping:</strong> Orders above Rs. 3,000 qualify for free delivery.</p>
          <p><strong className="text-charcoal">Order Processing:</strong> Orders are processed within 24–48 hours on business days (Monday to Saturday). Orders placed on Sundays or public holidays are processed the next business day.</p>
          <p><strong className="text-charcoal">Payment:</strong> We currently offer Cash on Delivery (COD) only. Payment is collected upon delivery.</p>
        </Section>

        <Section title="Tracking Your Order">
          <p>Once your order is dispatched, you will receive an SMS with the tracking details. You can also track your order through the <strong className="text-charcoal">My Orders</strong> section of your AK Store account.</p>
        </Section>

        <Section title="Return &amp; Exchange Policy">
          <p>We want you to love your purchase. If you are not completely satisfied, we accept returns within <strong className="text-charcoal">7 days</strong> of delivery under the following conditions:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Item is unused, in its original packaging, and in the same condition as received.</li>
            <li>Cosmetics that have been opened or used cannot be returned for hygiene reasons, unless the product is defective or damaged.</li>
            <li>Bangles with manufacturing defects or damage in transit are eligible for a full exchange or refund.</li>
            <li>Sale and discounted items are not eligible for returns unless defective.</li>
          </ul>
        </Section>

        <Section title="How to Initiate a Return">
          <p>Contact us at <a href="mailto:hello@akstore.com" className="text-gold-dark hover:underline">hello@akstore.com</a> or call <a href="tel:+923001234567" className="text-gold-dark hover:underline">+92 300 1234567</a> within 7 days of delivery. Include your order number and reason for return.</p>
          <p>Once your return is approved, we will arrange a pickup at no charge for defective items. For other returns, the return shipping cost is borne by the customer.</p>
        </Section>

        <Section title="Refunds">
          <p>Refunds for COD orders are processed via bank transfer within 5–7 business days of receiving the returned item and confirming its condition. We will contact you to collect your bank details.</p>
        </Section>

        <Section title="Contact">
          <p>Questions about your order? Reach us at <a href="mailto:hello@akstore.com" className="text-gold-dark hover:underline">hello@akstore.com</a> — we reply within 24 hours.</p>
        </Section>
      </div>
    </div>
  );
}
