# ADR 0002 — Token and Session Management

## Context
Need access/refresh lifecycle, rotation, reuse detection, and immediate invalidation on password change.

## Decision
- Access JWT claims: sub, iat, exp, jti; plus `av` (authVersion).
- Refresh tokens: opaque random, SHA-256 hashed in DB, grouped by `familyId`.
- Rotation: new refresh issued, old marked revoked; reuse of revoked token revokes entire family and creates SECURITY_ALERT.
- `authVersion` on User incremented on password change/email change confirmation/account deletion; access tokens with stale `av` rejected.
- Multiple concurrent sessions allowed (no cap in v1.0).

## Alternatives considered
- Single refresh token (rejected: no reuse detection).
- JWT refresh (rejected: revocation hard; opaque allows DB revocation).

## Consequences
- Every authenticated request re-reads user status and authVersion (DB hit).
- Family tracking requires careful transactional handling.

## Status
Accepted
