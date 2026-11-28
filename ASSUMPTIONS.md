# AK Store — Assumptions & Design Decisions

This document records every assumption made during development where requirements were ambiguous or where a specific choice was made among multiple valid options.

---

## Payment

| Assumption | Details |
|-----------|---------|
| **COD only at launch** | Cash on Delivery is the sole payment method. The payment layer (`services/payment/index.ts`) is structured as a provider pattern so Stripe, JazzCash, or Easypaisa can be added by implementing the `PaymentProvider` interface without touching order logic. |
| **No payment confirmation** | COD orders are accepted immediately on checkout — no payment capture step. Online payment methods will require a webhook/callback handler to confirm payment before marking the order as "Confirmed". |

---

## Authentication & Security

| Assumption | Details |
|-----------|---------|
| **Admin created via SQL** | There is no admin signup flow. The first admin is promoted via `UPDATE public.profiles SET role = 'admin' WHERE email = '...'`. This prevents accidental admin self-registration. |
| **Supabase Auth for customers** | Email/password auth via Supabase. Social login (Google, Facebook) can be added from the Supabase Auth dashboard without code changes. |
| **In-memory rate limiter** | The rate limiter (`lib/security/rate-limit.ts`) uses a `Map` in process memory. This resets on server restart and **does not share state across multiple Vercel instances** (serverless functions). For production with high traffic, replace with [Upstash Redis](https://upstash.com) using `@upstash/ratelimit`. |
| **CSRF protection via Origin header** | API routes that mutate data check the `Origin` header against `NEXT_PUBLIC_APP_URL`. Supabase Auth handles CSRF for auth endpoints. |
| **No SMS/WhatsApp** | All order and status notifications are email-only. WhatsApp Business API or Twilio can be added to `services/email.ts` as a parallel channel. |

---

## Currency & Locale

| Assumption | Details |
|-----------|---------|
| **Pakistani Rupee (Rs.)** | All prices are stored in PKR (integers/decimals). The `formatPrice()` utility prefixes `Rs.` |
| **No multi-currency** | A single currency is used across the site. Multi-currency would require exchange rate management. |
| **No tax/GST calculation** | Prices are shown as-is. If GST needs to be applied, add a `tax_rate` field to `site_settings` and include it in the `place_order_atomic()` function. |

---

## Shipping

| Assumption | Details |
|-----------|---------|
| **Flat-rate shipping** | A single shipping fee (default Rs. 200) applies to all orders below the free shipping threshold (default Rs. 3,000). Both are configurable in Admin → Settings. |
| **Pakistan only** | The address form asks for city only (no province/country). International shipping would require zone-based shipping rates. |
| **No real-time tracking** | Order tracking is status-based (Pending → Confirmed → Shipped → Delivered), not courier-integrated. TCS/Leopards API integration can be added to populate a tracking number on the order. |

---

## Products & Inventory

| Assumption | Details |
|-----------|---------|
| **Soft delete (archive)** | Products are never hard-deleted. `is_archived = true` hides them from the shop while preserving `order_items` foreign key references. |
| **Stock deducted at order placement** | The `place_order_atomic()` PostgreSQL function atomically validates and deducts stock. Overselling is prevented. Stock is restored on cancellation. |
| **Low-stock threshold** | Default is 5 units. Configurable per product in the product form. Admin receives an email alert when stock hits or drops below this threshold. |
| **Variant stock is pooled** | Product-level `stock_quantity` is tracked, not per-variant. If per-variant stock tracking is needed, add `stock_quantity` to `product_variants` and update the atomic function. |
| **Reviews: verified purchasers only** | Only users with a "delivered" order containing the product can submit a review. This is enforced server-side in the `/api/reviews` route. |
| **Reviews are moderated** | All submitted reviews start with `status = 'pending'` and must be approved in the admin panel before appearing publicly. |

---

## Orders

| Assumption | Details |
|-----------|---------|
| **Guest checkout** | Guests can place orders without an account. Guest orders have `user_id = null`. |
| **Order cancellation window** | Customers can only cancel orders with status `pending`. Once an admin confirms the order, cancellation must go through the admin panel. |
| **No partial refunds** | The system does not support partial order cancellation or item-level refunds. Full order cancellation restores all stock. |
| **Order number format** | Auto-generated as `AK-XXXXXXXX` (8 random alphanumeric characters) for a readable reference on receipts and emails. |

---

## Email

| Assumption | Details |
|-----------|---------|
| **Gmail SMTP** | Uses Gmail SMTP with an App Password (not OAuth). Suitable for up to ~500 emails/day. For higher volume, switch `SMTP_*` variables to point to SendGrid, Mailgun, or AWS SES — no code changes needed. |
| **Email failures don't block orders** | All email sends are fire-and-forget with `.catch()` to log the error. An order placed successfully will never fail because of an email issue. |
| **Email retry** | The email service attempts up to 2 retries with a 1-second delay. All attempts (success and failure) are logged to the `email_logs` table. |
| **Admin email = SMTP_USER by default** | The `ADMIN_EMAIL` env variable can differ from `SMTP_USER`. Set `ADMIN_EMAIL` to whoever should receive order alerts and contact form messages. |

---

## Admin

| Assumption | Details |
|-----------|---------|
| **Single admin role** | There is one admin role with full access. A `super_admin` / `manager` permission hierarchy was not implemented but can be added by extending the `role` enum in the database. |
| **Admin activity log** | Key actions (product create/update/archive/duplicate, order status change, review approve/reject, customer block/unblock) are logged to `admin_activity_logs`. Not every read operation is logged to avoid noise. |
| **No image drag-and-drop reorder** | The AdminProductForm supports adding, removing, and reordering product images via "Move Up / Move Down" buttons. Full drag-and-drop reordering (e.g. with `@dnd-kit`) can be added as an enhancement. |

---

## SEO & Performance

| Assumption | Details |
|-----------|---------|
| **Static pages are hard-coded** | About, Shipping & Returns, Privacy Policy, and Terms pages contain placeholder/generic text. Update the content to match your actual business policies. |
| **Sitemap is generated server-side** | `app/sitemap.ts` queries Supabase at build time for product slugs. It has a 1-hour revalidation period in production. |
| **Google Fonts** | Cormorant Garamond (serif) + Plus Jakarta Sans (sans) are loaded from Google CDN. If network access to Google Fonts is blocked (e.g. in some countries), self-host the fonts using `next/font/local`. |

---

## Infrastructure

| Assumption | Details |
|-----------|---------|
| **Vercel serverless** | Deployed as Next.js App Router on Vercel. All API routes are serverless functions. Database connections use Supabase's connection pooler (pgBouncer) automatically. |
| **No Redis/queue** | Email is sent synchronously in API routes (with retry). For high-volume production, move email sending to a queue (e.g. BullMQ + Redis, or Inngest). |
| **Supabase Storage** | Product images are uploaded to the `product-images` Supabase Storage bucket. The bucket is public (read), admin-write only. 5MB max per file. Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`. |
| **Environment variables** | All secrets are in environment variables. `SUPABASE_SERVICE_ROLE_KEY` is used exclusively in server-only files (`lib/supabase/admin.ts`, API routes). It is never imported in client components. |
