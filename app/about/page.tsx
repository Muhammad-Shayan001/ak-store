import React from "react";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Sparkles, Heart, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about AK Store — our story, values, and commitment to quality cosmetics and handcrafted bangles.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-20">
      {/* Hero */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 items-center">
        <div className="space-y-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-gold-dark">Our Story</p>
          <h1 className="font-serif text-5xl font-bold text-charcoal leading-tight">
            Beauty Rooted in Tradition, Elevated by Care
          </h1>
          <p className="text-muted leading-relaxed">
            AK Store was born from a simple belief: every woman deserves access to quality cosmetics
            and handcrafted jewelry that celebrate her individuality. Founded in Lahore, Pakistan,
            we curate velvety lip colors, radiant face products, and artisan bangles designed to
            complement every skin tone, every occasion, and every budget.
          </p>
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 rounded-lg bg-charcoal px-6 py-3 text-sm font-semibold text-white hover:bg-charcoal/90"
          >
            Explore Our Collection
          </Link>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border-soft">
          <Image
            src="https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=900&q=80"
            alt="AK Store — beauty and bangles curated with care"
            fill
            className="object-cover"
          />
        </div>
      </div>

      {/* Values */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        {[
          {
            icon: <Sparkles className="h-6 w-6" />,
            title: "Authenticity",
            desc: "Every product we carry is carefully vetted for quality, skin safety, and ingredient transparency.",
          },
          {
            icon: <Heart className="h-6 w-6" />,
            title: "Craftsmanship",
            desc: "Our bangles are handcrafted by skilled artisans in Lahore, preserving centuries-old jewelry traditions.",
          },
          {
            icon: <ShieldCheck className="h-6 w-6" />,
            title: "Trust",
            desc: "Cash on Delivery, easy returns, and responsive customer care — shopping with us should feel safe and simple.",
          },
        ].map((v) => (
          <div
            key={v.title}
            className="rounded-2xl border border-border-soft bg-white p-6 space-y-3 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blush text-gold-dark">
              {v.icon}
            </div>
            <h2 className="font-serif text-xl font-bold text-charcoal">{v.title}</h2>
            <p className="text-sm text-muted leading-relaxed">{v.desc}</p>
          </div>
        ))}
      </div>

      {/* Stats */}
      <div className="rounded-2xl bg-charcoal text-white p-10">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 text-center">
          {[
            { num: "500+", label: "Products" },
            { num: "10K+", label: "Happy Customers" },
            { num: "50+", label: "Artisan Bangle Designs" },
            { num: "COD", label: "Nationwide Delivery" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-serif text-4xl font-bold text-gold">{stat.num}</p>
              <p className="text-sm text-white/70 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="text-center space-y-4">
        <h2 className="font-serif text-3xl font-bold text-charcoal">
          Questions? We&apos;re Here.
        </h2>
        <p className="text-muted">Our team is happy to help you find the perfect shade or bangle set.</p>
        <Link
          href="/contact"
          className="inline-flex items-center gap-2 rounded-lg border border-border-soft bg-white px-6 py-3 text-sm font-semibold text-charcoal hover:bg-blush"
        >
          Contact Us
        </Link>
      </div>
    </div>
  );
}
