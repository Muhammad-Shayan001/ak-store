# Changelog

## Unreleased

- **Security:** Checkout now rejects signed-in accounts whose profile is blocked or missing. Guest checkout remains available.
- **Security:** Customer cancellation now changes order status and restores stock atomically, and an idempotency ledger prevents duplicate stock restoration on retries. Cancelled orders can no longer be reopened from the admin panel because the application does not re-reserve stock when reopening.
- **Security:** CSV exports now neutralize spreadsheet formula prefixes in text cells while preserving numeric values. Added a Node.js regression test for formula prefixes and CSV quoting.
- **Security:** Rate limits now use an atomic shared Upstash Redis window in production; production rate-limited endpoints fail closed with HTTP 503 when the shared limiter is not configured or available. Local development retains an in-memory fallback.
