# ADR 0003 — CSRF and Cookie Security

## Context
Cookie-based auth requires CSRF protection; PRD §5.2 mandates double-submit.

## Decision
- Access cookie: HttpOnly, SameSite=Lax, Secure in prod, Path=/.
- Refresh cookie: HttpOnly, SameSite=Strict, Secure in prod, Path=/api/v1/auth.
- CSRF: non-HttpOnly `cv_csrf` cookie echoed in `X-CSRF-Token` header; mismatch/missing → 403 CSRF_FAILURE.
- Origin/Referer validation on sensitive auth endpoints.
- Signed double-submit or session-bound equivalent acceptable.

## Alternatives considered
- SameSite=Strict only (rejected: breaks cross-site top-level navigation UX).
- CSRF token in body (rejected: inconsistent with header-based API).

## Consequences
- All state-changing cookie-authenticated endpoints must enforce CSRF.
- Frontend must read `cv_csrf` and send header.

## Status
Accepted
