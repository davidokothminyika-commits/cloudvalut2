# ADR 0004 — Authorization and User Roles

## Context
Roles (USER/ADMIN) and resource ownership must be enforced server-side.

## Decision
- Role resolved from database on every protected request (never trust JWT role claim).
- Role middleware guards all `/api/v1/admin/*` routes; USER token → 403 FORBIDDEN.
- Ownership errors return 404 (not 403) to avoid existence leaks.
- Admin seed from env (idempotent, never overwrite role).

## Alternatives considered
- Role in JWT (rejected: stale on role change; PRD requires DB read).

## Consequences
- Extra DB read per request; acceptable for v1.0 scale.

## Status
Accepted
