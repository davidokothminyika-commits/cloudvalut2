# CloudVault API

Base URL: `/api/v1`. Full endpoint list, request shapes and the error-code
catalog are specified in PRD §14.

## Implemented endpoints (Phase 1)

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/api/v1/health` | none | `200 { success, data: { status, environment, uptimeSeconds } }` |

No other endpoint exists yet. Authentication, files, sharing, plans, payments and
admin routes are implemented in Phases 2–8.

## Conventions in force

- Every response is either `{ success: true, data, meta? }` or
  `{ success: false, error: { code, message, details? } }`
  (types in `packages/shared/src/types/api.ts`).
- Unknown routes return `404` with `code: "NOT_FOUND"`.
- Unexpected failures return `500` with `code: "INTERNAL_ERROR"` and a generic
  message. Stack traces and internal details are logged, never returned.
- Validation failures become `400 VALIDATION_ERROR` with field-level `details`.
- Ownership failures for another user's resource return `404`, not `403`
  (AGENTS.md §6.16).

## Not yet implemented

The previous version of this document listed behaviour for file, share and
payment endpoints. That code does not exist in the repository, so those notes
have been replaced by this status section. They are restored as each endpoint is
implemented and verified.
