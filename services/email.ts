import nodemailer from "nodemailer";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { escapeHtml } from "@/lib/security/sanitize";
import { getSiteUrl } from "@/lib/site-url";

if (typeof window !== "undefined") {
  throw new Error("services/email.ts is server-only");
}

const STORE_NAME = process.env.SMTP_FROM_NAME || process.env.NEXT_PUBLIC_STORE_NAME || "AK Store";
const SITE_URL = getSiteUrl() ?? "";

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n\0-\x1f\x7f]/g, "").trim().slice(0, 998);
}

function isEmailAddress(value: string): boolean {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}

function htmlToText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|tr|li|div|table)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function smtpErrorSummary(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error
    ? String(error.code)
    : "";
  if (/^[A-Z0-9_]{1,40}$/.test(code)) {
    return `SMTP delivery failed (${code})`;
  }
  return "SMTP delivery failed";
}

function getTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "");

  if (!user || !pass) {
    return null;
  }

  const port = Number.parseInt(process.env.SMTP_PORT || "587", 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Invalid SMTP port");
  }
  const secureSetting = process.env.SMTP_SECURE?.toLowerCase();
  const secure = secureSetting === "true" || (secureSetting !== "false" && port === 465);
  const startTlsSetting = process.env.SMTP_STARTTLS?.toLowerCase();
  const requireTLS = startTlsSetting === "true" || (startTlsSetting !== "false" && !secure);

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure,
    requireTLS,
    auth: { user, pass },
  });
}

function brandedEmailLayout(title: string, bodyHtml: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF7F2;font-family:'Helvetica Neue',Arial,sans-serif;color:#222222;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF7F2;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border:1px solid #EADFD9;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background-color:#FDF2F4;padding:28px 32px;text-align:center;border-bottom:1px solid #EADFD9;">
              <h1 style="margin:0;font-family:Georgia,serif;font-size:28px;font-weight:600;color:#222222;letter-spacing:1px;">${escapeHtml(STORE_NAME)}</h1>
              <p style="margin:6px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#A67C37;">Cosmetics &amp; Handcrafted Bangles</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;font-size:15px;line-height:1.6;color:#222222;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="background-color:#FAF7F2;padding:20px 32px;text-align:center;border-top:1px solid #EADFD9;font-size:12px;color:#6B6460;">
              <p style="margin:0 0 6px;">&copy; ${new Date().getFullYear()} ${escapeHtml(STORE_NAME)}. All rights reserved.</p>
              <p style="margin:0;"><a href="${escapeHtml(SITE_URL)}" style="color:#A67C37;text-decoration:none;">Visit Storefront</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendAndLogEmail(params: {
  to: string;
  subject: string;
  template: string;
  html: string;
  text?: string;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  const to = sanitizeHeader(params.to);
  const subject = sanitizeHeader(params.subject);
  const fromName = sanitizeHeader(STORE_NAME) || "AK Store";
  const fromEmail = sanitizeHeader(process.env.SMTP_USER || "");
  const replyTo = sanitizeHeader(process.env.SMTP_REPLY_TO || "");
  let attempts = 0;
  let status: "sent" | "failed" = "failed";
  let errorMessage: string | null = null;
  let sent = false;

  try {
    if (!SITE_URL) {
      errorMessage = "A valid production site URL is not configured";
    } else if (!isEmailAddress(to)) {
      errorMessage = "Invalid recipient email address";
    } else if (!fromEmail || !process.env.SMTP_APP_PASSWORD) {
      errorMessage = "SMTP credentials are not configured";
    } else {
      const transporter = getTransporter();
      if (!transporter) {
        errorMessage = "SMTP credentials are not configured";
      } else {
        const safeReplyTo = isEmailAddress(replyTo) ? replyTo : undefined;

        for (let attempt = 1; attempt <= 3; attempt += 1) {
          attempts = attempt;
          try {
            await transporter.sendMail({
              from: { name: fromName, address: fromEmail },
              to,
              subject,
              ...(safeReplyTo ? { replyTo: safeReplyTo } : {}),
              html: params.html,
              text: params.text || htmlToText(params.html),
            });
            sent = true;
            status = "sent";
            errorMessage = null;
            break;
          } catch (error) {
            errorMessage = smtpErrorSummary(error);
            if (attempt < 3) {
              await new Promise((resolve) => setTimeout(resolve, 1000));
            }
          }
        }
      }
    }
  } catch {
    errorMessage = "Email service is unavailable";
  }

  try {
    const adminDb = createAdminSupabaseClient();
    const { error } = await adminDb.from("email_logs").insert({
      recipient: to || "[invalid recipient]",
      subject: subject || "[empty subject]",
      template: params.template,
      status,
      attempts,
      error_message: errorMessage,
      metadata: params.metadata ?? {},
    });
    if (error) {
      console.error("[Email] Failed to write email log");
    }
  } catch {
    console.error("[Email] Failed to write email log");
  }

  return sent;
}

export async function sendWelcomeEmail(to: string, fullName: string) {
  const safeName = escapeHtml(fullName || "Valued Customer");
  const html = brandedEmailLayout(
    `Welcome to ${STORE_NAME}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Welcome, ${safeName}!</h2>
      <p>Thank you for joining <strong>${escapeHtml(STORE_NAME)}</strong>. We are delighted to have you with us.</p>
      <p>Explore our curated collection of velvety cosmetics and handcrafted bangles designed to bring timeless elegance to your everyday moments.</p>
      <p style="margin:28px 0;text-align:center;">
        <a href="${escapeHtml(SITE_URL)}/shop" style="background-color:#222222;color:#FFFFFF;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Start Shopping</a>
      </p>
      <p style="font-size:13px;color:#6B6460;">If you signed up recently, please make sure to confirm your email address via the verification link sent by our authentication service.</p>
    `
  );

  return sendAndLogEmail({
    to,
    subject: `Welcome to ${STORE_NAME}`,
    template: "welcome",
    html,
  });
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  verificationLink: string
) {
  const html = brandedEmailLayout(
    "Verify your email address",
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Welcome, ${escapeHtml(fullName || "Valued Customer")}!</h2>
      <p>Please verify your email address to activate your ${escapeHtml(STORE_NAME)} account.</p>
      <p style="margin:28px 0;text-align:center;">
        <a href="${escapeHtml(verificationLink)}" style="background-color:#222222;color:#FFFFFF;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Verify Email Address</a>
      </p>
      <p style="font-size:13px;color:#6B6460;">If you did not create this account, you can ignore this message.</p>
    `
  );

  return sendAndLogEmail({
    to,
    subject: `Verify your ${STORE_NAME} account`,
    template: "email_verification",
    html,
  });
}

export interface OrderEmailItem {
  product_name: string;
  variant_label?: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export async function sendOrderConfirmationEmail(params: {
  to: string;
  orderNumber: string;
  customerName: string;
  shippingAddress: string;
  shippingCity: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  items: OrderEmailItem[];
}) {
  const itemRows = params.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #EADFD9;">
          <strong>${escapeHtml(item.product_name)}</strong>
          ${item.variant_label ? `<br/><span style="font-size:12px;color:#6B6460;">${escapeHtml(item.variant_label)}</span>` : ""}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #EADFD9;text-align:center;">${item.quantity}</td>
        <td style="padding:10px 0;border-bottom:1px solid #EADFD9;text-align:right;">Rs. ${Number(item.line_total).toLocaleString()}</td>
      </tr>`
    )
    .join("");

  const html = brandedEmailLayout(
    `Order Confirmation - ${params.orderNumber}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Thank you for your order, ${escapeHtml(params.customerName)}!</h2>
      <p>We have received your order <strong>#${escapeHtml(params.orderNumber)}</strong> and will begin preparing it shortly.</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-collapse:collapse;">
        <thead>
          <tr style="border-bottom:2px solid #222222;text-align:left;font-size:12px;text-transform:uppercase;color:#6B6460;">
            <th style="padding-bottom:8px;">Item</th>
            <th style="padding-bottom:8px;text-align:center;">Qty</th>
            <th style="padding-bottom:8px;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;font-size:14px;">
        <tr><td style="padding:4px 0;color:#6B6460;">Subtotal</td><td style="text-align:right;">Rs. ${Number(params.subtotal).toLocaleString()}</td></tr>
        ${params.discountAmount > 0 ? `<tr><td style="padding:4px 0;color:#A67C37;">Discount</td><td style="text-align:right;color:#A67C37;">-Rs. ${Number(params.discountAmount).toLocaleString()}</td></tr>` : ""}
        <tr><td style="padding:4px 0;color:#6B6460;">Shipping</td><td style="text-align:right;">${params.shippingFee === 0 ? "Free" : `Rs. ${Number(params.shippingFee).toLocaleString()}`}</td></tr>
        <tr><td style="padding:10px 0;font-weight:700;font-size:16px;border-top:1px solid #EADFD9;">Total (Cash on Delivery)</td><td style="padding:10px 0;font-weight:700;font-size:16px;text-align:right;border-top:1px solid #EADFD9;">Rs. ${Number(params.total).toLocaleString()}</td></tr>
      </table>
      <div style="margin-top:20px;padding:16px;background-color:#FAF7F2;border-radius:8px;font-size:13px;">
        <strong>Delivery Address:</strong><br/>
        ${escapeHtml(params.shippingAddress)}, ${escapeHtml(params.shippingCity)}
      </div>
    `
  );

  return sendAndLogEmail({
    to: params.to,
    subject: `Order Confirmed (#${params.orderNumber}) — ${STORE_NAME}`,
    template: "order_confirmation",
    html,
    metadata: { orderNumber: params.orderNumber },
  });
}

export async function sendNewOrderAdminAlert(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  shippingCity: string;
  total: number;
  itemCount: number;
}) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
  if (!adminEmail) return false;

  const html = brandedEmailLayout(
    `New Order Alert - ${params.orderNumber}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">New Order Received!</h2>
      <p><strong>Order Number:</strong> #${escapeHtml(params.orderNumber)}</p>
      <p><strong>Customer:</strong> ${escapeHtml(params.customerName)} (${escapeHtml(params.customerPhone)})</p>
      <p><strong>City:</strong> ${escapeHtml(params.shippingCity)}</p>
      <p><strong>Items:</strong> ${params.itemCount}</p>
      <p><strong>Order Total:</strong> Rs. ${Number(params.total).toLocaleString()}</p>
      <p style="margin-top:24px;">
        <a href="${escapeHtml(SITE_URL)}/admin/orders" style="background-color:#222222;color:#FFFFFF;padding:10px 22px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">View in Admin Panel</a>
      </p>
    `
  );

  return sendAndLogEmail({
    to: adminEmail,
    subject: `[New Order] #${params.orderNumber} — Rs. ${Number(params.total).toLocaleString()}`,
    template: "new_order_admin",
    html,
    metadata: { orderNumber: params.orderNumber },
  });
}

export async function sendOrderStatusUpdateEmail(params: {
  to: string;
  orderNumber: string;
  customerName: string;
  status: string;
}) {
  const statusUpper = params.status.charAt(0).toUpperCase() + params.status.slice(1);
  const statusMessages: Record<string, string> = {
    confirmed: "Great news! Your order has been confirmed and is being prepared for dispatch.",
    shipped: "Your order is on its way! Our courier partner will contact you prior to delivery.",
    delivered: "Your order has been delivered. We hope you love your new pieces from AK Store!",
    cancelled: "Your order has been cancelled. If you have any questions, please reach out to our support team.",
  };

  const message = statusMessages[params.status] ?? `Your order status has been updated to ${statusUpper}.`;

  const html = brandedEmailLayout(
    `Order ${statusUpper} - #${params.orderNumber}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Order Update: ${escapeHtml(statusUpper)}</h2>
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>${escapeHtml(message)}</p>
      <p><strong>Order Number:</strong> #${escapeHtml(params.orderNumber)}</p>
      <p style="margin-top:24px;">
        <a href="${escapeHtml(SITE_URL)}/account" style="background-color:#222222;color:#FFFFFF;padding:10px 22px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Track Your Order</a>
      </p>
    `
  );

  return sendAndLogEmail({
    to: params.to,
    subject: `Order #${params.orderNumber} is ${statusUpper} — ${STORE_NAME}`,
    template: "order_status_update",
    html,
    metadata: { orderNumber: params.orderNumber, status: params.status },
  });
}

export async function sendPasswordResetEmail(to: string, resetLink?: string) {
  const link = resetLink || `${SITE_URL}/reset-password`;
  const html = brandedEmailLayout(
    "Password Reset Request",
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Reset Your Password</h2>
      <p>We received a request to reset the password for your ${escapeHtml(STORE_NAME)} account.</p>
      <p style="margin:24px 0;text-align:center;">
        <a href="${escapeHtml(link)}" style="background-color:#222222;color:#FFFFFF;padding:12px 26px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Reset Password</a>
      </p>
      <p style="font-size:13px;color:#6B6460;">If you did not request a password reset, you can safely ignore this email.</p>
    `
  );

  return sendAndLogEmail({
    to,
    subject: `Password Reset Request — ${STORE_NAME}`,
    template: "password_reset",
    html,
  });
}

export async function sendContactFormAdminEmail(params: {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
  if (!adminEmail) return false;

  const html = brandedEmailLayout(
    `Contact Message: ${params.subject}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">New Contact Form Message</h2>
      <p><strong>From:</strong> ${escapeHtml(params.name)} (${escapeHtml(params.email)})</p>
      ${params.phone ? `<p><strong>Phone:</strong> ${escapeHtml(params.phone)}</p>` : ""}
      <p><strong>Subject:</strong> ${escapeHtml(params.subject)}</p>
      <div style="margin-top:16px;padding:16px;background-color:#FAF7F2;border-radius:8px;white-space:pre-wrap;">${escapeHtml(params.message)}</div>
    `
  );

  return sendAndLogEmail({
    to: adminEmail,
    subject: `[Contact] ${params.subject}`,
    template: "contact_message",
    html,
  });
}

export async function sendLowStockAdminAlert(
  products: Array<{ id: string; name: string; sku: string; remaining_stock: number }>
) {
  if (!products.length) return false;
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
  if (!adminEmail) return false;

  const rows = products
    .map(
      (p) =>
        `<li><strong>${escapeHtml(p.name)}</strong> (SKU: ${escapeHtml(p.sku)}) — Remaining: <strong>${p.remaining_stock}</strong></li>`
    )
    .join("");

  const html = brandedEmailLayout(
    "Low Stock Alert",
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;color:#A67C37;">Low Stock Alert</h2>
      <p>The following products have reached or fallen below their low-stock threshold:</p>
      <ul>${rows}</ul>
      <p style="margin-top:20px;">
        <a href="${escapeHtml(SITE_URL)}/admin/products" style="background-color:#222222;color:#FFFFFF;padding:10px 22px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Manage Inventory</a>
      </p>
    `
  );

  return sendAndLogEmail({
    to: adminEmail,
    subject: `[Low Stock Alert] ${products.length} product(s) running low`,
    template: "low_stock_alert",
    html,
    metadata: { products },
  });
}

export async function sendPaymentVerifiedEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  amount: number;
}) {
  const html = brandedEmailLayout(
    `Payment Verified - ${params.orderNumber}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Payment received</h2>
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>We have verified your payment for order <strong>#${escapeHtml(params.orderNumber)}</strong>.</p>
      <p><strong>Amount:</strong> Rs. ${Number(params.amount).toLocaleString()}</p>
      <p>Thank you for shopping with ${escapeHtml(STORE_NAME)}.</p>
    `
  );
  return sendAndLogEmail({
    to: params.to,
    subject: `Payment verified for order #${params.orderNumber} — ${STORE_NAME}`,
    template: "payment_verified",
    html,
    metadata: { orderNumber: params.orderNumber },
  });
}

export async function sendPaymentRejectedEmail(params: {
  to: string;
  customerName: string;
  orderNumber: string;
  reason?: string;
}) {
  const html = brandedEmailLayout(
    `Payment Update - ${params.orderNumber}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Payment needs attention</h2>
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p>We could not verify the payment for order <strong>#${escapeHtml(params.orderNumber)}</strong>.</p>
      ${params.reason ? `<p>${escapeHtml(params.reason)}</p>` : ""}
      <p>Please contact our support team if you believe this is a mistake.</p>
    `
  );
  return sendAndLogEmail({
    to: params.to,
    subject: `Payment update for order #${params.orderNumber} — ${STORE_NAME}`,
    template: "payment_rejected",
    html,
    metadata: { orderNumber: params.orderNumber },
  });
}

export async function sendBackInStockEmail(params: {
  to: string;
  customerName: string;
  productName: string;
  variantLabel?: string;
}) {
  const html = brandedEmailLayout(
    "An item is back in stock",
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">It's back in stock!</h2>
      <p>Hi ${escapeHtml(params.customerName)},</p>
      <p><strong>${escapeHtml(params.productName)}</strong>${params.variantLabel ? ` (${escapeHtml(params.variantLabel)})` : ""} is available again.</p>
      <p style="margin:28px 0;text-align:center;">
        <a href="${escapeHtml(SITE_URL)}/shop" style="background-color:#222222;color:#FFFFFF;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;display:inline-block;">Shop Now</a>
      </p>
    `
  );
  return sendAndLogEmail({
    to: params.to,
    subject: `${params.productName} is back in stock — ${STORE_NAME}`,
    template: "back_in_stock",
    html,
    metadata: { productName: params.productName },
  });
}

export async function sendDailySummaryEmail(params: {
  date: string;
  orderCount: number;
  revenue: number;
  lowStockProducts?: Array<{ name: string; remaining_stock: number }>;
}) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || process.env.SMTP_USER;
  if (!adminEmail) return false;

  const lowStockRows = (params.lowStockProducts ?? [])
    .map((product) => `<li>${escapeHtml(product.name)} — ${product.remaining_stock} remaining</li>`)
    .join("");
  const html = brandedEmailLayout(
    `Daily Store Summary - ${params.date}`,
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Daily Store Summary</h2>
      <p><strong>Date:</strong> ${escapeHtml(params.date)}</p>
      <p><strong>Orders:</strong> ${Number(params.orderCount).toLocaleString()}</p>
      <p><strong>Revenue:</strong> Rs. ${Number(params.revenue).toLocaleString()}</p>
      ${lowStockRows ? `<p><strong>Low-stock products:</strong></p><ul>${lowStockRows}</ul>` : "<p>There are no low-stock products to report.</p>"}
      <p><a href="${escapeHtml(SITE_URL)}/admin/reports">View Admin Reports</a></p>
    `
  );
  return sendAndLogEmail({
    to: adminEmail,
    subject: `[Daily Summary] ${params.date} — ${Number(params.orderCount).toLocaleString()} orders`,
    template: "daily_summary",
    html,
    metadata: { date: params.date, orderCount: params.orderCount },
  });
}

export async function sendEmailTest(to: string) {
  const html = brandedEmailLayout(
    "Email Configuration Test",
    `
      <h2 style="font-family:Georgia,serif;margin-top:0;">Email is configured</h2>
      <p>This test message confirms that the ${escapeHtml(STORE_NAME)} server can send email.</p>
    `
  );
  return sendAndLogEmail({
    to,
    subject: `Email configuration test — ${STORE_NAME}`,
    template: "email_test",
    html,
  });
}
