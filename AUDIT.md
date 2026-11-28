# AK Store Security Audit

## Status

This audit is in progress on the `security-hardening` branch. The repository inventory below was collected from the current source tree. Findings and verification status will be updated as the review and fixes proceed. Checks that require a live Supabase project, SMTP credentials, or deployment access cannot be represented as externally verified without those services.

## Stack and structure

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4.
- Supabase Auth, Postgres, Row Level Security, and Storage using `@supabase/ssr` and `@supabase/supabase-js`.
- Nodemailer sends email through Gmail SMTP.
- Zod provides request validation; Zustand manages client cart/store state.
- `app/`: storefront, account/admin pages, API routes, metadata routes.
- `components/`: storefront, admin, layout, cart, account, and shared UI.
- `lib/`: Supabase clients, auth/security helpers, validation, URL and utility helpers.
- `services/`: email, admin audit logging, and payment interfaces.
- `supabase/`: schema and migrations.
- `scripts/`: local setup/environment checks.

## Page and metadata routes

- `/`, `/about`, `/account`, `/cart`, `/checkout`, `/contact`
- `/forgot-password`, `/login`, `/reset-password`, `/signup`
- `/privacy-policy`, `/shipping-returns`, `/terms`
- `/shop`, `/wishlist`, `/track-order`
- `/product/[slug]`, `/order-confirmation/[orderNumber]`
- Admin: `/admin`, `/admin/activity`, `/admin/banners`, `/admin/categories`, `/admin/coupons`, `/admin/customers`, `/admin/messages`, `/admin/orders`, `/admin/orders/[id]`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit`, `/admin/reports`, `/admin/reviews`, `/admin/settings`
- Auth callback: `/auth/callback`
- Metadata routes: `/robots.txt`, `/sitemap.xml`
- Next.js not-found route is provided by the framework; no project `not-found.tsx` or error boundary was found in the initial inventory.

## API endpoints

- Account: `GET/POST /api/account/addresses`, `DELETE /api/account/addresses/[id]`, `PATCH /api/account/profile`
- Admin: `/api/admin/activity`, `/api/admin/banners`, `/api/admin/banners/[id]`, `/api/admin/categories`, `/api/admin/categories/[id]`, `/api/admin/coupons`, `/api/admin/coupons/[id]`, `/api/admin/customers`, `/api/admin/email-test`, `/api/admin/messages`, `/api/admin/orders`, `/api/admin/orders/[id]`, `/api/admin/products`, `/api/admin/products/[id]`, `/api/admin/products/[id]/duplicate`, `/api/admin/reports/export`, `/api/admin/reviews`, `/api/admin/settings`, `/api/admin/upload`
- Authentication: `POST /api/auth/login`, `/api/auth/signup`, `/api/auth/forgot-password`
- Cart: `GET/POST/PATCH/DELETE /api/cart`, `POST /api/cart/sync`
- Storefront: `POST /api/contact`, `/api/coupons/validate`, `/api/newsletter`, `/api/orders`, `/api/orders/[id]/cancel`, `/api/orders/track`, `/api/reviews`; `GET/POST /api/wishlist`
- OAuth callback: `GET /auth/callback`

## Server actions

No files containing a `"use server"` directive were found in the initial source inventory.

## Database tables

The schema in `supabase/schema.sql` defines:

`profiles`, `categories`, `products`, `product_images`, `product_variants`, `carts`, `cart_items`, `wishlists`, `addresses`, `coupons`, `orders`, `order_items`, `reviews`, `contact_messages`, `banners`, `site_settings`, `email_logs`, `admin_activity_logs`, and `newsletter_subscribers`.

The schema enables RLS for these 19 tables. Policy-level correctness and migration parity are under review; this inventory is not proof that the deployed database matches the repository schema.

## Storage buckets

- `product-images`: public-read bucket; schema policies restrict writes to administrators.
- A private payment-screenshot bucket was not present in the initial schema inventory.

## Environment variables

Variables documented in `.env.example`:

- Public: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_STORE_NAME`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Server-side Supabase/admin: `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`
- Gmail SMTP: `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM_NAME`, `SMTP_REPLY_TO`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_STARTTLS`
- Email notification recipient: `ADMIN_NOTIFICATION_EMAIL`

Source also reads `VERCEL_URL` (deployment-provided) and `NODE_ENV` (runtime-provided). Never place server-only values in `NEXT_PUBLIC_` variables.

## Secrets to rotate

- Rotate the Supabase service-role key and admin password previously exposed in the earlier blocked commit/chat context.
- Rotate the Gmail SMTP App Password previously shared in chat.
- The exposed values are intentionally not repeated here. Verify revocation and replace them in local and deployed environment settings.

## Findings and verification

Detailed findings, severity, affected source locations, fixes, and regression tests will be added after the independent security review and verification. Do not treat this inventory as a security attestation.
