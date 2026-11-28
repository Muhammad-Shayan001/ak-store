/**
 * Extensible Payment Layer.
 * Cash on Delivery (COD) is built-in. Future providers (Stripe, JazzCash, Easypaisa)
 * can implement PaymentProvider and be registered in getPaymentProvider().
 */

export type PaymentMethod = "cod";

export interface PaymentIntentResult {
  success: boolean;
  paymentStatus: "pending" | "paid" | "failed";
  transactionRef?: string;
  redirectUrl?: string;
  message?: string;
}

export interface PaymentProvider {
  id: PaymentMethod;
  label: string;
  description: string;
  initiatePayment(params: {
    orderId: string;
    orderNumber: string;
    amount: number;
    customerEmail?: string | null;
  }): Promise<PaymentIntentResult>;
}

const codProvider: PaymentProvider = {
  id: "cod",
  label: "Cash on Delivery (COD)",
  description: "Pay in cash when your order arrives at your doorstep.",
  async initiatePayment() {
    return {
      success: true,
      paymentStatus: "pending",
      message: "Cash on Delivery confirmed.",
    };
  },
};

const providers: Record<PaymentMethod, PaymentProvider> = {
  cod: codProvider,
};

export function getPaymentProvider(method: PaymentMethod): PaymentProvider {
  const provider = providers[method];
  if (!provider) {
    throw new Error(`Unsupported payment method: ${method}`);
  }
  return provider;
}

export function getAvailablePaymentMethods() {
  return Object.values(providers).map((p) => ({
    id: p.id,
    label: p.label,
    description: p.description,
  }));
}
