import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <section className="flex min-h-[65vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl rounded-[2rem] border border-border-soft bg-white px-7 py-12 text-center shadow-sm sm:px-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blush text-gold-dark">
          <Sparkles aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark">
          A little detour
        </p>
        <h1 className="mt-3 font-serif text-5xl font-semibold text-charcoal">Page not found</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted">
          This page may have moved, or the link may be taking you somewhere that no longer exists.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full bg-charcoal px-6 py-3 text-sm font-semibold text-white transition hover:bg-charcoal/90"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to AK Store
        </Link>
      </div>
    </section>
  );
}
