"use client";

import React, { useState } from "react";
import { Mail, Phone, MapPin, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";

export default function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not send message", "error");
        return;
      }
      setSubmitted(true);
      showToast("Message sent successfully!", "success");
    } catch {
      showToast("Network error. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">Get in Touch</p>
        <h1 className="font-serif text-5xl font-bold text-charcoal mt-2">Contact Us</h1>
        <p className="mt-3 text-muted max-w-xl mx-auto">
          Have a question about an order, a product, or a custom bangle request? We&apos;d love to hear from you.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-3">
        {/* Contact Info */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border-soft bg-white p-6 space-y-5">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-charcoal">Email</p>
                <a href="mailto:hello@akstore.com" className="text-sm text-muted hover:text-gold-dark">
                  hello@akstore.com
                </a>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
                <Phone className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-charcoal">Phone</p>
                <a href="tel:+923001234567" className="text-sm text-muted hover:text-gold-dark">
                  +92 300 1234567
                </a>
                <p className="text-xs text-muted mt-0.5">Mon–Sat, 10am–7pm PKT</p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-gold-dark">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-charcoal">Address</p>
                <p className="text-sm text-muted">Gulberg III, Lahore, Pakistan</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-border-soft bg-blush/40 p-5 text-sm text-muted space-y-2">
            <p className="font-semibold text-charcoal">Order Enquiries</p>
            <p>For fastest support, include your order number in the message.</p>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-2">
          {submitted ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-border-soft bg-white p-10 text-center">
              <div className="space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Send className="h-7 w-7" />
                </div>
                <h2 className="font-serif text-2xl font-bold text-charcoal">Message Sent!</h2>
                <p className="text-sm text-muted max-w-sm">
                  Thank you for reaching out. Our team will get back to you within 24 hours.
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-border-soft bg-white p-8 space-y-5"
            >
              <h2 className="font-serif text-2xl font-bold text-charcoal">Send a Message</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ct-name" className="block text-sm font-medium text-charcoal mb-1">
                    Full Name *
                  </label>
                  <input
                    id="ct-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ct-email" className="block text-sm font-medium text-charcoal mb-1">
                    Email Address *
                  </label>
                  <input
                    id="ct-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ct-phone" className="block text-sm font-medium text-charcoal mb-1">
                    Phone (Optional)
                  </label>
                  <input
                    id="ct-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ct-subject" className="block text-sm font-medium text-charcoal mb-1">
                    Subject *
                  </label>
                  <input
                    id="ct-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="ct-message" className="block text-sm font-medium text-charcoal mb-1">
                  Message *
                </label>
                <textarea
                  id="ct-message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                  className="w-full rounded-lg border border-border-soft px-3.5 py-2.5 text-sm focus:border-gold focus:outline-none resize-none"
                />
              </div>
              <Button type="submit" isLoading={loading} size="lg" className="w-full">
                <Send className="h-4 w-4" /> Send Message
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
