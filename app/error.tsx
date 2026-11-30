"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw, Sparkles } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (error.digest) {
      console.error("Page render failed. Reference:", error.digest);
    }
  }, [error.digest]);

  return (
    <section className="flex min-h-[65vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl rounded-[2rem] border border-border-soft bg-white px-7 py-12 text-center shadow-sm sm:px-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blush text-gold-dark">
          <Sparkles aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark">
          A brief pause
        </p>
        <h1 className="mt-3 font-serif text-4xl font-semibold text-charcoal">
          We couldn&apos;t load this page
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted">
          Your details are safe. Please try again, or return to the store.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-charcoal px-6 py-3 text-sm font-semibold text-white transition hover:bg-charcoal/90"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full border border-border-soft px-6 py-3 text-sm font-semibold text-charcoal transition hover:bg-blush"
          >
            Return home
          </Link>
        </div>
      </div>
    </section>
  );
}
