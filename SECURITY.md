# Security Policy

## Supported deployment

Security behavior depends on applying the repository's Supabase schema and migrations to the project used by the deployment. The live project configuration is not verifiable from this repository alone.

## Security controls

- Keep `SUPABASE_SERVICE_ROLE_KEY`, Gmail SMTP credentials, `ADMIN_EMAIL`, and Upstash credentials server-side. Never add a `NEXT_PUBLIC_` prefix to them.
- Set one administrator through `ADMIN_EMAIL`; privileged API handlers must use server-side authorization guards.
- Apply all SQL in `supabase/schema.sql` and `supabase/migrations/` in order. The database uses RLS and server-only RPCs for privileged order operations.
- Configure both Upstash REST variables in production. A missing/unavailable shared limiter causes rate-limited endpoints to fail closed; the in-memory fallback is for local development only.
- Rotate credentials immediately if they are shared, committed, or exposed in logs.
- Use HTTPS for production, configure Supabase Auth redirect URLs and email confirmations, and keep production keys out of preview deployments.

## Reporting a vulnerability

Please report security issues privately through GitHub's Security Advisories flow for this repository, if enabled, or contact the repository maintainer directly. Include the affected route/file, impact, and a minimal safe reproduction. Do not include live credentials, customer data, or exploit payloads that access other users' data.

## Credential rotation

Before launch, rotate any Supabase service-role key, administrator password, or SMTP App Password previously shared in chat or stored in an unsafe commit. The values are intentionally not included in this repository.
