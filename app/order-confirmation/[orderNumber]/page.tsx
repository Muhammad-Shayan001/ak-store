import React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-border-soft bg-white p-10 shadow-xs space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h1 className="font-serif text-4xl font-bold text-charcoal">Thank You!</h1>
        <p className="text-sm text-muted">
          Your order <strong className="text-charcoal">#{orderNumber}</strong> has been placed successfully.
        </p>
        <p className="text-xs text-muted leading-relaxed">
          We have sent an order confirmation to your email address. Payment will be collected via Cash on Delivery.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-4">
          <Link
            href="/account"
            className="rounded-lg border border-border-soft px-5 py-2.5 text-sm font-medium text-charcoal hover:bg-blush"
          >
            View My Orders
          </Link>
          <Link
            href="/track-order"
            className="rounded-lg border border-border-soft px-5 py-2.5 text-sm font-medium text-charcoal hover:bg-blush"
          >
            Track Order
          </Link>
          <Link
            href="/shop"
            className="rounded-lg bg-charcoal px-5 py-2.5 text-sm font-medium text-white hover:bg-charcoal/90"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
