# Changelog

## Unreleased

- **Security:** Checkout now rejects signed-in accounts whose profile is blocked or missing. Guest checkout remains available.
- **Security:** Customer cancellation now changes order status and restores stock atomically, and an idempotency ledger prevents duplicate stock restoration on retries. Cancelled orders can no longer be reopened from the admin panel because the application does not re-reserve stock when reopening.
