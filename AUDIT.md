# AK Store Security Audit

## Status and scope

Audit branch: `security-hardening`. Source inventory and static review are complete for the checked-in App Router/API code and Supabase schema. The three findings from the independent security review are fixed; additional issues found during implementation are also fixed in source. Local regression checks are listed below.

This is not a production security certification. No configured Supabase project, PostgreSQL/Supabase CLI, Upstash account, or live SMTP credentials are available for this audit. Consequently, deployment grants/RLS, migrations, live abuse limits, email delivery, race behavior under PostgreSQL concurrency, and end-to-end account/order flows remain externally unverified. Run the provided SQL tests and migrations in a disposable Supabase project before production.

## Stack and structure

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4.
- Supabase Auth, Postgres, Row Level Security, and Storage using `@supabase/ssr` and `@supabase/supabase-js`.
- Nodemailer sends email through Gmail SMTP.
- Zod request validation; Zustand storefront/cart state; Upstash Redis REST API for production rate limits.
- `app/`: storefront, account/admin pages, API routes, metadata routes.
- `components/`: storefront, admin, layout, cart, account, and shared UI.
- `lib/`: Supabase clients, auth/security helpers, validation, URL and utility helpers.
- `services/`: email, admin audit logging, and payment interfaces.
- `supabase/`: schema, migrations, and SQL regression checks.
- `scripts/`: local setup/environment checks.

## Page and metadata routes

- Storefront: `/`, `/about`, `/shop`, `/product/[slug]`, `/cart`, `/checkout`, `/wishlist`, `/track-order`, `/order-confirmation/[orderNumber]`
- Account/auth: `/account`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback`
- Customer care/legal: `/contact`, `/privacy-policy`, `/shipping-returns`, `/terms`
- Admin: `/admin`, `/admin/activity`, `/admin/banners`, `/admin/categories`, `/admin/coupons`, `/admin/customers`, `/admin/messages`, `/admin/orders`, `/admin/orders/[id]`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit`, `/admin/reports`, `/admin/reviews`, `/admin/settings`
- Metadata/error: `/robots.txt`, `/sitemap.xml`, custom `not-found.tsx` and `error.tsx`

## API endpoints

- Account: `GET/POST /api/account/addresses`, `DELETE /api/account/addresses/[id]`, `PATCH /api/account/profile`
- Admin: `/api/admin/activity`, `/api/admin/banners`, `/api/admin/banners/[id]`, `/api/admin/categories`, `/api/admin/categories/[id]`, `/api/admin/coupons`, `/api/admin/coupons/[id]`, `/api/admin/customers`, `/api/admin/email-test`, `/api/admin/messages`, `/api/admin/orders`, `/api/admin/orders/[id]`, `/api/admin/products`, `/api/admin/products/[id]`, `/api/admin/products/[id]/duplicate`, `/api/admin/reports/export`, `/api/admin/reviews`, `/api/admin/settings`, `/api/admin/upload`
- Authentication: `POST /api/auth/login`, `/api/auth/signup`, `/api/auth/forgot-password`
- Cart: `GET/POST/PATCH/DELETE /api/cart`, `POST /api/cart/sync`
- Storefront: `POST /api/contact`, `/api/coupons/validate`, `/api/newsletter`, `/api/orders`, `/api/orders/[id]/cancel`, `/api/orders/track`, `/api/reviews`; `GET/POST /api/wishlist`
- OAuth callback: `GET /auth/callback`

No `"use server"` server-action modules were found. Forms submit to the API routes above or Supabase Auth client functions.

## Database tables and RLS policy inventory

The schema defines 20 tables and enables RLS on each. These are repository policies and grants, not evidence that the remote database has applied them.

| Table | Policies/access intent |
|---|---|
| `profiles` | Users read their profile; admins read profiles. Users update their own row with role protection; admins can manage profiles. A trigger blocks self-changes to role, block status, or email. |
| `categories` | Public reads active categories; admins manage all categories. |
| `products` | Public reads active, non-archived products; admins manage all products. |
| `product_images` | Public reads images for visible products; admins manage images. |
| `product_variants` | Public reads active variants; admins manage variants. |
| `carts` | Authenticated users manage only their own cart. |
| `cart_items` | Authenticated users manage items only through a cart they own. |
| `wishlists` | Authenticated users manage only their own wishlist. |
| `addresses` | Authenticated users manage only their own saved addresses. |
| `coupons` | Public reads active coupons; admins manage coupons. Order pricing/use is revalidated in the atomic server-side RPC. |
| `orders` | Users read their own orders; admins read/update orders. Direct anon/authenticated insert/update/delete grants are revoked; order creation/cancellation use server-side service-role flows. |
| `order_items` | Users read items only for their own orders; admins read order items. Client writes are absent; order RPC writes them. |
| `reviews` | Public reads approved reviews; authors/admins can read their rows; authenticated inserts are constrained by a delivered-order trigger and forced pending moderation; admins moderate. |
| `contact_messages` | Admin-only table policies. Public submissions go through the validated/rate-limited server API; direct client inserts are revoked. |
| `banners` | Public reads active banners; admins manage banners. |
| `site_settings` | Public reads the settings row; admins update settings. Keep secrets out of this table. |
| `email_logs` | Admin-only access. |
| `admin_activity_logs` | Admin-only access. |
| `newsletter_subscribers` | Admins read subscribers; the validated/rate-limited server API uses service role to subscribe; direct client inserts are revoked. |
| `order_stock_restorations` | RLS enabled, no client policies, all client-role grants revoked; service role only. Primary key is the one-time restoration marker. |

## Storage buckets

- `product-images`: public-read bucket, 5 MiB limit, JPEG/PNG/WebP/AVIF MIME allowlist; upload/update/delete policies require admin access.
- No private payment screenshot bucket exists in this schema. Manual payment screenshot uploads are not implemented.

## Environment variables

Variables in `.env.example`:

- Public: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_STORE_NAME`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Server-only Supabase/admin: `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`
- Persistent limiter: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- Gmail SMTP: `SMTP_USER`, `SMTP_APP_PASSWORD`, `SMTP_FROM_NAME`, `SMTP_REPLY_TO`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_STARTTLS`
- Email notification recipient: `ADMIN_NOTIFICATION_EMAIL`
- Runtime/deployment provided: `VERCEL_URL`, `NODE_ENV`

Production rate-limited endpoints require both Upstash variables. They fail closed with HTTP 503 when configuration/service is unavailable. Local development may use the process-local fallback only.

## Secrets to rotate

- Rotate the Supabase service-role key and admin password previously exposed in an earlier blocked commit/chat context.
- Rotate the Gmail SMTP App Password previously shared in chat.
- The values are intentionally not repeated in this file. Revoke them and replace them in local and deployed environment settings.

## Findings

| ID | Severity | Location | Exploitation | Fix | Regression evidence |
|---|---|---|---|---|---|
| SEC-01 | Medium | `app/api/orders/route.ts` | A blocked customer with a still-valid session could call checkout because the order route used `getUser()` but did not check the profile suspension flag. | Rejects authenticated orders when the profile is missing or blocked; guest checkout remains available. | TypeScript/lint/build checks pass; local Supabase test still required to prove the live route/data behavior. |
| SEC-02 | Medium | `app/api/orders/[id]/cancel/route.ts`; `supabase/schema.sql` | Concurrent cancellation retries could each observe pending status and invoke stock restoration; repeated RPC calls could inflate inventory. | Atomic conditional status transition, row lock, and unique per-order restoration ledger; admin cancellation uses the same RPC and cancelled orders cannot be reopened without stock re-reservation. | `supabase/tests/order_cancellation_idempotency.sql` asserts a repeated restoration returns stock once. SQL test requires local Supabase/PostgreSQL and was not run here. |
| SEC-03 | Medium | `app/api/admin/reports/export/route.ts` | Guest-controlled customer names could become spreadsheet formulas when an admin opens an order CSV. | CSV serializer prefixes formula-leading text (including leading ASCII control/whitespace), quotes cells, and preserves numeric values. | `npm test`: formula prefixes, control-character prefix, quoting, numeric negatives, and row serialization pass. |
| SEC-04 | Medium | `lib/security/rate-limit.mjs`; rate-limited API routes | Process-local maps do not coordinate across serverless instances and can be bypassed by spreading requests across instances. | Atomic shared Upstash Redis script; keys are hashed; production fails closed without a working shared service. | `npm test` verifies hashed-key shared Redis request shape and fail-closed missing-config behavior. Live Upstash unavailable. |
| SEC-05 | Medium | `supabase/schema.sql`; `supabase/migrations/20261128_restrict_client_writes.sql` | Public table policies allowed direct writes to contact/newsletter rows and user cancellation updates outside the rate-limited/server workflow. | Removed permissive policies and revoked client write privileges; server routes perform validated writes. | `supabase/tests/rls_policy_hardening.sql` checks removed policies and ledger RLS. Not executed without local database. |
| SEC-06 | Low | `supabase/schema.sql`; `supabase/migrations/20261128_harden_definer_search_path.sql` | Search-path shadowing could affect security-definer functions if an attacker could create objects earlier in their search path. | Security-definer functions pin `search_path` to `pg_catalog, public`; table references are schema-qualified. | Static scan shows no remaining `SET search_path = public`; SQL migration not executed against a live project. |
| SEC-07 | Medium | `lib/security/sanitize.ts`; `app/api/cart/sync/route.ts` | Mutating API requests with absent Origin were accepted; cart synchronization also lacked a same-origin check. | Origin or Referer is required and must match the request origin; cart sync now applies the check. | Build/lint and route inspection pass. Browser-origin integration test not run. |

## Security checks and evidence

| Check | Status | Evidence / limitation |
|---|---|---|
| Source contains known exposed credential patterns | PASS (source scan) | Current source scan found none of the known disclosed values or common service-key/JWT patterns. Rotate historical credentials regardless. |
| `SUPABASE_SERVICE_ROLE_KEY` and SMTP credentials absent from browser bundle | PASS | Production `.next/static` was scanned for the server secret variable names and common Supabase/JWT secret formats; no server-only names or credential patterns were found. |
| `.env*`, `.vercel`, and build output ignored | PASS | `.gitignore` covers `.env*` with an explicit safe exception for `.env.example`, `.vercel`, `.next`, and build outputs. |
| Git history secret scan | PARTIAL | `gitleaks` is not installed. Branch history starts from the sanitized root commit, but an independent full-history scanner was unavailable. |
| Server-side user verification and admin checks | PASS (static review) | Proxy and protected route guards use verified Supabase users and server-side role/profile checks. Live anonymous/customer API matrix not run. |
| Blocked-customer checkout | PASS (source fix) | Checkout now checks the current profile block status before service-role order creation. No live Supabase test. |
| IDOR/RLS enforcement | PARTIAL | Owner filters and RLS policies are present in schema/routes; must test two real accounts against the configured database. |
| RLS on every schema table | PASS (static schema check) | All 20 tables, including the restoration ledger, have RLS enabled. Remote project status unknown. |
| RLS policy/grant default-deny for sensitive write paths | PASS (source and SQL regression test added) | Direct client writes removed from order, contact, and newsletter data; SQL test not run here. |
| Security-definer function search paths | PASS (static check) | Functions set `pg_catalog, public`; migration added for deployed schemas. |
| Atomic order placement / oversell resistance | PARTIAL | Order RPC locks rows and validates prices/stock server-side. Concurrent live database test not run. |
| Cancellation stock idempotency | PARTIAL | Atomic RPC and SQL regression test added; runtime SQL test not run. |
| Input validation and unexpected-field rejection | PASS (source) | API schemas use strict object validation; customer/review payload mismatches were corrected. Build and type-check required after final edits. |
| CSV formula injection | PASS | Node regression suite passes against formula prefixes and quote escaping. |
| CSRF/origin checks | PARTIAL | Mutating routes use same-origin verification; absent Origin/Referer now fails closed. Browser/deployment proxy behavior needs integration testing. |
| Persistent abuse limits | PARTIAL | Upstash is integrated and fail-closed in production; service is unconfigured locally, so live limits cannot be exercised. |
| HTTP security headers/CSP nonce | PARTIAL | Proxy config sets CSP nonce and standard headers. Verify browser response headers and CSP behavior in deployed hosting before launch. |
| Private payment screenshots / signed URLs | FAIL / not implemented | No private bucket or payment upload flow exists. |
| Gmail templates / actual delivery / durable queue | PARTIAL | Prior task sent one SMTP test; no comprehensive template or queue test in this audit. Current retries/logging are not a durable job queue. |
| npm dependency audit | PASS | `npm audit --omit=dev` completed with **0 vulnerabilities**. |
| Final lint/type-check/build | PASS | Lint completed with 0 warnings and 0 errors; `npx tsc --noEmit` passed; `npm run build --webpack` passed with all 57 static/dynamic pages generated. |
| Supabase security advisor / local PostgreSQL SQL tests | BLOCKED | Supabase CLI and `psql` are not installed; no project credentials are configured. |

## Remaining risks and required deployment checks

- Apply all files in `supabase/migrations/` in filename order after checking the base schema; then execute both SQL checks under `supabase/tests/` in a disposable project.
- Configure and verify Supabase RLS, auth email confirmations, redirect URLs, storage rules, and a fresh service-role key.
- Configure Upstash production credentials; otherwise protected write endpoints intentionally return 503 in production.
- Run `npm audit` with registry access, a full secret-history scan (e.g. gitleaks), and a built-browser-bundle secret scan.
- Perform anonymous/customer/admin direct API authorization and two-account IDOR tests against staging.
- Run concurrent checkout/cancellation tests, SMTP tests for every documented email type, and the complete checkout/status/cancel flow.
- Manual payment uploads, loyalty/referrals, bangle builder bundles, gift checkout, occasion management, skin/shade quiz, back-in-stock notifications, flash sales, city delivery configuration, Urdu/RTL, profit/inventory reports, and several other requested commerce features remain unimplemented.
- Before launch, rotate exposed credentials, set production site URLs, use separate preview keys, back up Supabase, enable monitoring/alerts, configure SPF/DKIM/DMARC, and document database recovery.
