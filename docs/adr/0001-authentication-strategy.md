# ADR 0001 — Authentication Strategy

## Context
CloudVault v1.0 needs secure user authentication with email verification, password recovery, and role-based access. PRD §5 specifies cookie-based JWT auth.

## Decision
Use bcrypt (cost ≥12) for password hashing, JWT access tokens (short-lived) plus rotating refresh tokens stored hashed in the database, delivered via HttpOnly cookies. Email verification required before first login.

## Alternatives considered
- Session-based server-side sessions (rejected: less scalable, more state).
- Token-in-localStorage (rejected: XSS risk; PRD forbids).

## Consequences
- Backend is source of truth for identity and roles.
- Requires CSRF protection (see ADR 0003).
- Refresh rotation adds complexity but enables reuse detection.

## Status
Accepted
