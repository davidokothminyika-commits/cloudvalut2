# ADR 0005 — Account Deletion and Retention

## Context
Account deletion must revoke access immediately; physical purge deferred.

## Decision
- Soft-delete: status → DELETED; refresh tokens revoked; access invalidated via authVersion increment; files/folders soft-deleted; shares revoked.
- Physical purge (files, folders, metadata) handled by a separately tracked background job (30-day retention), idempotent, with retry/failure handling and audit logging.
- Payment records retained as financial records, anonymized (user link → tombstone).

## Alternatives considered
- Immediate physical delete (rejected: no recovery window; breaks audit).

## Consequences
- Purge job tracked as separate backlog issue (not auto-assigned to Phase 9).

## Status
Accepted
