# Changelog

## Unreleased

- **Build:** Fixed production Tailwind CSS generation by using the Tailwind PostCSS plugin for Webpack builds, so Vercel receives the generated utility classes.
- **SEO:** Use Vercel's production host for canonical metadata, robots, and sitemap URLs when `NEXT_PUBLIC_SITE_URL` is unset.
- **Security:** Checkout now rejects signed-in accounts whose profile is blocked or missing. Guest checkout remains available.
- **Security:** Customer cancellation now changes order status and restores stock atomically, and an idempotency ledger prevents duplicate stock restoration on retries. Cancelled orders can no longer be reopened from the admin panel because the application does not re-reserve stock when reopening.
- **Security:** CSV exports now neutralize spreadsheet formula prefixes in text cells while preserving numeric values. Added a Node.js regression test for formula prefixes and CSV quoting.
- **Security:** Rate limits now use an atomic shared Upstash Redis window in production; production rate-limited endpoints fail closed with HTTP 503 when the shared limiter is not configured or available. Local development retains an in-memory fallback.
- **Security:** CSP script execution now uses a per-request nonce instead of `unsafe-inline`; style attributes remain permitted for Next.js image sizing and current UI presentation. Account, wishlist, and admin pages are marked `noindex`.
- **Experience:** Added branded 404 and generic retryable error pages that do not display internal exception details.
- **Security:** Same-origin verification now rejects mutating browser requests without an `Origin` or `Referer`, and cart synchronization is covered by this check.
- **Security:** Request object schemas now reject unexpected fields. Corrected customer blocking/review moderation payload names and strictly validate cart deletion requests.
- **Security:** Removed direct client insert/update policies for orders, contact messages, and newsletter subscriptions; these operations now go through the validated and rate-limited server APIs.
- **Security:** All security-definer database functions now pin `search_path` with `pg_catalog` before `public`.
- **Storefront:** Fixed wishlist adding, removing, persistence, and feedback across the shop, product detail, wishlist page, and header count. Wishlist API responses now report database errors and unavailable products instead of silently failing.
- **Storefront:** Wishlist API now accepts a valid product UUID or product slug, preventing `Invalid product ID` for slug-shaped or stale hydrated card payloads. Product heart handlers now guard against missing IDs and stop event propagation safely.
- **Data reset:** Removed source-seeded products, categories, variants, images, banners, coupons, and fake storefront copy. Added a live reset migration and confirmation-gated reset utility that preserves authentication accounts and profiles.
- **New store:** Improved zero-state storefront, catalog, category, and order views so an empty launch looks intentional and guides the admin to add the first data.
- **Security:** Direct dependency versions are pinned to the current lockfile versions and Dependabot updates are enabled for npm and GitHub Actions.
