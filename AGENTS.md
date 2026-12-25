# AGENTS.md
## Project Phase and Progress Tracking

CloudVault development is organized into phases documented in `ROADMAP.md`.

The current implementation state is recorded in `PROGRESS.md`.

GitHub Issues are the source of truth for individual development tasks.

### Mandatory Rules

Before starting any development task:

1. Read `AGENTS.md`.
2. Read the relevant sections of `PRD.md` and `DESIGN.md`.
3. Read `ROADMAP.md` to identify the current phase.
4. Read `PROGRESS.md` to understand the latest project state.
5. Inspect relevant GitHub issues and dependencies.
6. Inspect the existing code before making changes.

### While Working

- Work only on tasks that belong to the current phase unless explicitly authorized otherwise.
- Do not assume an issue is complete because code has been written.
- Do not skip dependencies or acceptance criteria.
- Do not silently change approved architecture or requirements.
- Run the relevant tests and verification commands.
- Record blockers and explain their impact.

### After Completing a Task

1. Update the corresponding GitHub issue.
2. Update `PROGRESS.md`.
3. Update `ROADMAP.md` if phase-level status has changed.
4. Record relevant commits, tests, and verification evidence.
5. Identify the next actionable task.

### Phase Completion

A phase can only be marked COMPLETE when:

- All required phase issues are closed.
- All phase acceptance criteria are satisfied.
- Required automated tests pass.
- Relevant documentation is updated.
- No unresolved critical blockers remain.

The agent must not mark a phase complete based solely on its own assessment without verification evidence.

### New Agent Handover

Any new agent joining the project must first inspect the tracking documents and GitHub issues.

It must continue from the recorded project state rather than restarting completed work or assuming that unfinished work has been implemented.

If the documents and actual repository state disagree, investigate and report the discrepancy before proceeding.

This file defines the working rules for AI coding agents and developers contributing to CloudVault.

Read this file completely before starting any task. Then read the relevant sections of the documents referenced below. Inspect the existing codebase before proposing or implementing changes.

Your responsibility is to make changes that are correct, secure, maintainable, tested, and consistent with the approved CloudVault architecture.

Do not assume that a feature exists merely because it is described in the documentation. Verify its implementation in the codebase.

---

## 1. Product summary

CloudVault is a secure, web-based cloud storage platform for individuals and small teams.

Users can:

- Register, authenticate, and manage their accounts.
- Upload, download, rename, organize, and manage files.
- Create folders and organize files.
- Mark files as favorites.
- Move files to Trash and restore them.
- Share files where supported by the approved product scope.
- Monitor storage consumption and available capacity.
- Subscribe to plans and upgrade storage capacity.
- Manage subscription and payment history.

CloudVault uses Kenyan Shillings (KES) for its subscription pricing.

Version 1.0 targets:

- Single-instance deployment.
- Local filesystem storage behind a storage abstraction.
- A mock payment provider for development.
- A React and TypeScript frontend.
- An Express and TypeScript backend.
- Prisma ORM.
- PostgreSQL.

The implementation must follow the functional scope and constraints defined in `docs/PRD.md`.

Do not introduce features outside the approved v1.0 scope without an explicit product requirement or PRD amendment.

## 2. Source of truth

The following documents define the project requirements.

### 2.1 Product requirements

`docs/PRD.md` — Version 1.1.

This document is authoritative for:

- Product functionality.
- Business rules.
- User roles and permissions.
- Subscription plans.
- Storage quotas.
- Payment behavior.
- File lifecycle.
- Security requirements.
- API behavior.
- Acceptance criteria.
- Implementation phases.

### 2.2 Design requirements

`docs/DESIGN.md` — Version 1.0.

This document is authoritative for:

- Visual design.
- Layout and spacing.
- Typography.
- Colors.
- Components.
- Interaction patterns.
- Responsive behavior.
- Accessibility expectations.

### 2.3 Conflict resolution

If documents conflict:

- `DESIGN.md` wins for visual and UX decisions.
- `PRD.md` wins for functional, security, and business decisions.
- `AGENTS.md` defines implementation and development procedures.

If a technical implementation decision conflicts with an explicit PRD requirement, follow the PRD.

Do not implement features marked out of scope in PRD §1.6 without an explicit amendment.

### 2.4 Documentation verification

Before implementing a task:

1. Confirm that the referenced documentation exists.
2. Read the relevant sections.
3. Verify that referenced requirements and section numbers are current.
4. Inspect the existing implementation.
5. Identify any conflicts between documentation and code.
6. Report missing or outdated documentation instead of silently assuming its contents.

Never invent a requirement and present it as an existing product decision.

## 3. Approved technology stack

Do not replace or introduce alternative technologies without explicit approval.

### 3.1 Frontend

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- React Router.
- TanStack Query.
- Zustand.
- React Hook Form.
- Zod.
- Lucide React.
- Recharts.

### 3.2 Backend

- Node.js.
- Express.
- TypeScript.
- Prisma ORM.
- PostgreSQL.
- Zod.
- bcrypt.
- JWT.
- Multer.
- Helmet.
- CORS.
- express-rate-limit.
- Pino.

### 3.3 Infrastructure and testing

- Docker.
- Docker Compose.
- Vitest.
- Supertest.
- Playwright.
- GitHub Actions.

### 3.4 File storage

Use local filesystem storage through the `StorageService` abstraction defined by the architecture.

Business logic must not depend directly on physical filesystem paths.

Future storage providers must be implementable without rewriting file-management business logic.

### 3.5 Dependency rules

1. Check whether an existing dependency already provides the required functionality before installing another package.
2. Do not introduce dependencies without a clear technical justification.
3. Do not replace approved libraries with alternatives without approval.
4. Keep `package.json` and lockfiles synchronized.
5. Avoid unnecessary dependency upgrades.
6. Review dependency security advisories before introducing packages.
7. Do not use deprecated APIs when supported alternatives exist.

## 4. Repository structure

The approved high-level structure is:

```text
cloudvault/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── assets/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   ├── hooks/
│   │   │   ├── layouts/
│   │   │   ├── lib/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   └── types/
│   │   └── package.json
│   │
│   └── api/
│       ├── prisma/
│       │   ├── migrations/
│       │   ├── schema.prisma
│       │   └── seed.ts
│       ├── src/
│       │   ├── config/
│       │   ├── controllers/
│       │   ├── middleware/
│       │   ├── repositories/
│       │   ├── routes/
│       │   ├── services/
│       │   ├── jobs/
│       │   ├── utils/
│       │   ├── validators/
│       │   ├── app.ts
│       │   └── server.ts
│       └── package.json
│
├── packages/
│   └── shared/
│       ├── src/
│       │   ├── constants/
│       │   ├── schemas/
│       │   ├── types/
│       │   └── index.ts
│       └── package.json
│
├── docs/
│   ├── PRD.md
│   ├── DESIGN.md
│   ├── architecture.md
│   ├── api.md
│   ├── database.md
│   └── design-system.md
│
├── docker-compose.yml
├── package.json
├── package-lock.json
├── .env.example
├── .gitignore
└── AGENTS.md
```

This is the intended logical organization, not permission to restructure existing files unnecessarily.

Before creating directories or moving files:

- Inspect the current repository.
- Reuse existing conventions where they are appropriate.
- Avoid duplicate modules.
- Do not move or rename files unless required by the task.

If the actual repository structure differs, document the difference and make changes incrementally.

## 5. Commands

Use the existing package scripts. Verify their availability in `package.json` before executing them.

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Frontend only

```bash
npm run dev --workspace=apps/web
```

### Backend only

```bash
npm run dev --workspace=apps/api
```

### Lint

```bash
npm run lint
```

### Type checking

```bash
npm run typecheck
```

### Unit and integration tests

```bash
npm run test
```

### End-to-end tests

```bash
npm run test:e2e
```

### Database migrations

```bash
npm run prisma:migrate --workspace=apps/api
```

### Database seeding

```bash
npm run prisma:seed --workspace=apps/api
```

### Infrastructure

```bash
docker compose up -d
```

To stop development services:

```bash
docker compose down
```

Do not use destructive database commands against a database containing user data.

Never assume a command succeeded without checking its exit status and output.

If a documented command does not exist, inspect the workspace scripts and report the discrepancy. Do not silently invent a replacement command.

## 6. Working rules

1. Read this file and the relevant product documentation before implementing a task.
2. Inspect the current implementation before changing it.
3. Implement phases in the order defined in PRD §20.
4. Do not start Phase N+1 until Phase N has been verified and reported.
5. Follow existing architectural conventions.
6. Keep changes focused on the requested task.
7. Do not rewrite unrelated modules.
8. Do not introduce duplicate implementations of existing functionality.
9. Do not place business logic in React components or Express route files.
10. Use service and repository layers.
11. Validate all untrusted input.
12. Enforce authorization on the backend.
13. Never trust frontend-supplied authorization, ownership, quota, or payment results.
14. Never expose internal storage keys or physical file paths to clients.
15. Never hardcode prices, storage limits, or entitlements in the frontend. Read them from the API.
16. Every ownership-checked endpoint returns 404 rather than 403 when another user's resource is requested.
17. Every admin endpoint requires appropriate server-side role authorization.
18. Every state-changing cookie-authenticated endpoint enforces CSRF protection.
19. Quota-affecting operations take the `User` row lock and preserve the `storageUsedBytes` invariant defined in PRD §7.1.
20. Every background job is idempotent and has a test that executes it twice.
21. Do not weaken security controls to make a test pass.
22. Do not suppress TypeScript errors with `any`, `@ts-ignore`, or unsafe assertions without a documented technical justification.
23. Do not leave unfinished placeholders, fake success responses, or unimplemented production handlers.
24. If a requirement is ambiguous, stop and ask. Document the ambiguity rather than inventing a business rule.
25. Do not modify this file's rules or the PRD without explicit instruction.

## 7. Architecture and code conventions

### 7.1 General architecture

Use separation of concerns.

Frontend responsibilities:

- Components render UI.
- Hooks encapsulate reusable component behavior.
- Feature modules group related functionality.
- Services handle API communication.
- Zustand handles appropriate client-side global state.
- TanStack Query manages server state.

Backend responsibilities:

- Routes define HTTP endpoints and middleware composition.
- Controllers handle HTTP request and response concerns.
- Services contain business logic and coordinate operations.
- Repositories encapsulate database access where the repository layer is used.
- Middleware handles cross-cutting HTTP concerns.
- Validators define and enforce input schemas.
- Jobs implement scheduled and background processing.

Do not put business rules in route definitions or UI components.

### 7.2 TypeScript

1. Use TypeScript strict mode.
2. Prefer explicit types for public interfaces and service contracts.
3. Avoid `any`.
4. Use `unknown` for untrusted values and narrow them safely.
5. Avoid unnecessary type assertions.
6. Keep shared contracts consistent between frontend and backend.
7. Do not duplicate types when they can appropriately be shared through `packages/shared/`.

### 7.3 Naming conventions

- React components: `PascalCase`.
- React hooks: `useCamelCase`.
- Functions and variables: `camelCase`.
- Classes and types: `PascalCase`.
- Constants: `UPPER_SNAKE_CASE` where appropriate.
- Database models: `PascalCase`.
- Database fields: follow the established Prisma schema convention.
- Test files: use the existing project test naming convention consistently.

Use descriptive names. Avoid cryptic abbreviations.

### 7.4 Code quality

1. Keep functions focused and reasonably small.
2. Avoid unnecessary abstraction.
3. Avoid duplicated business logic.
4. Handle errors explicitly.
5. Avoid deeply nested conditional logic where clearer alternatives exist.
6. Use async/await consistently.
7. Avoid unhandled promise rejections.
8. Add comments for non-obvious decisions, not for code that is already self-explanatory.
9. Do not leave debugging statements in production code.
10. Keep formatting and lint rules consistent.

## 8. Environment and configuration

1. Maintain `.env.example` containing all required environment variable names and safe placeholder values.
2. Never commit `.env` files, passwords, credentials, API keys, private certificates, or JWT secrets.
3. Validate environment variables at application startup using Zod.
4. Fail startup when required configuration is missing or invalid.
5. Never silently substitute insecure production defaults.
6. Keep development, test, and production configuration separate.
7. Do not expose server-only environment variables to the Vite frontend.
8. Do not hardcode environment-specific URLs, ports, credentials, or storage locations.
9. Document every newly introduced environment variable.
10. Ensure `.gitignore` excludes local secrets, uploads, logs, temporary files, and generated artifacts as appropriate.

Environment variables should be defined according to the actual implementation. Typical examples include:

```env
NODE_ENV=development
PORT=5000
DATABASE_URL=
JWT_SECRET=
FRONTEND_URL=http://localhost:5173
UPLOAD_DIR=
```

This is an illustrative list, not permission to introduce unnecessary variables or insecure defaults.

## 9. Authentication and authorization

Authentication and authorization must be enforced by the backend.

### 9.1 Password handling

1. Hash passwords using bcrypt.
2. Never store plaintext passwords.
3. Never log passwords or password hashes.
4. Validate password requirements according to the PRD.
5. Use secure password-reset tokens.
6. Password-reset tokens must expire and be single-use.
7. Do not disclose whether an email address exists during password-reset requests unless the PRD explicitly requires otherwise.

### 9.2 JWT and sessions

1. Verify JWTs server-side.
2. Validate token signature and expiration.
3. Never trust unverified token contents.
4. Use the approved access-token and refresh-token strategy.
5. Define token expiration through configuration.
6. Invalidate or rotate refresh tokens according to the approved authentication design.
7. Do not expose sensitive authentication tokens through URLs or logs.

### 9.3 Cookies and CSRF

Where cookie-based authentication is used:

- Set `HttpOnly`.
- Set `Secure` in production.
- Configure an appropriate `SameSite` policy.
- Use an explicit cookie path and expiration policy where applicable.
- Enforce CSRF protection for state-changing requests.
- Validate request origins according to the approved architecture.

Do not disable CSRF protection as a shortcut.

### 9.4 Authorization

1. Derive user identity from verified authentication credentials.
2. Never accept request-body user IDs as proof of ownership.
3. Check resource ownership before performing protected operations.
4. Enforce role-based permissions server-side.
5. Admin access must require explicit role authorization.
6. Apply authorization consistently across related endpoints and services.
7. Never rely on hiding frontend controls as an authorization mechanism.

### 9.5 Authentication endpoint protection

Apply appropriate rate limits to:

- Login.
- Registration.
- Password-reset requests.
- Password-reset confirmation.
- Token refresh.
- Other sensitive authentication operations.

Do not reveal internal authentication errors to clients.

## 10. File storage and upload security

File management is a core CloudVault capability.

All physical storage operations must go through `StorageService`.

### 10.1 Upload validation

1. Validate file size on the server.
2. Validate allowed file types according to the PRD.
3. Validate extensions and MIME types.
4. Do not trust the browser-supplied MIME type alone.
5. Use content inspection where appropriate and supported.
6. Reject disallowed or malformed uploads.
7. Generate unique server-side storage keys.
8. Never use the original filename as the physical storage filename.
9. Sanitize filenames before storing or returning them.
10. Enforce upload quotas before accepting files.

### 10.2 Storage security

1. Keep physical storage outside publicly served directories.
2. Never expose physical filesystem paths to API clients.
3. Never construct storage paths directly from untrusted input.
4. Prevent path traversal.
5. Resolve and validate paths before filesystem operations.
6. Ensure storage operations remain inside the configured storage root.
7. Use the storage abstraction instead of direct filesystem access in business logic.
8. Do not assume a database record means the physical file exists.

### 10.3 File operations

Ownership and authorization must be checked for:

- Upload.
- Download.
- Rename.
- Move.
- Favorite and unfavorite.
- Trash.
- Restore.
- Permanent deletion.
- Sharing, where supported.

### 10.4 Database and filesystem consistency

Filesystem operations and database transactions are not automatically atomic together.

1. Define the failure strategy for each operation.
2. Avoid leaving orphaned files or invalid database records.
3. Handle partial failures explicitly.
4. Use compensating actions where necessary.
5. Log failures without exposing sensitive paths or user data.
6. Test interrupted uploads, failed deletions, and missing physical files.
7. Never permanently delete a file before authorization and consistency checks have passed.

### 10.5 Downloads

1. Verify ownership and permissions before serving files.
2. Do not expose internal storage paths.
3. Use safe download headers.
4. Prevent unauthorized access through guessed IDs or filenames.
5. Follow the approved sharing authorization rules where applicable.

## 11. Storage quotas and accounting

Storage accounting is a critical business invariant.

The authoritative quota rules are defined in PRD §7.1.

1. The backend is the source of truth for storage limits and usage.
2. Never trust client-supplied storage usage.
3. Quota-affecting operations must lock the relevant `User` row as required by the PRD.
4. Preserve the `storageUsedBytes` invariant.
5. Handle concurrent uploads safely.
6. Update usage consistently after successful upload and permanent deletion.
7. Apply the documented rules for Trash, restoration, replacement, and file movement.
8. Moving a file between folders must not incorrectly change total storage usage.
9. Renaming or favoriting must not change storage usage.
10. Plan changes must respect the approved quota policy.
11. Failed operations must not leave usage counters inconsistent.
12. Test concurrent uploads, failed uploads, deletion, restoration, and plan changes.

Never implement quota calculations independently in multiple services.

## 12. Subscription and payment rules

The backend is the authoritative source for:

- Available plans.
- Plan prices.
- Billing periods.
- Storage limits.
- Subscription status.
- Payment status.
- User entitlements.

### 12.1 Plans

1. Retrieve plan information from the backend.
2. Never hardcode plan prices or storage limits in frontend components.
3. Represent prices in the approved currency, KES.
4. Store and calculate monetary values using a safe representation, preferably integer minor units where appropriate.
5. Follow the approved monthly and yearly pricing rules.
6. Do not invent plan prices or storage capacities.
7. Preserve the approved Free, Starter, Professional, and Business plan structure.

### 12.2 Mock payment provider

1. Mock payment functionality is for development and testing.
2. Keep mock payment logic behind a clearly defined payment-provider interface.
3. Separate provider-specific payment logic from subscription business logic.
4. Never treat a frontend success message as proof of payment.
5. Payment outcomes must be determined and validated server-side.
6. Do not expose mock payment functionality as a real payment integration.
7. Clearly identify mock transactions in records and development interfaces.
8. Prevent mock payment endpoints from being used as production payment confirmation mechanisms.

### 12.3 Payment records

1. Record payment attempts and their outcomes.
2. Associate payments with the correct user and subscription context.
3. Prevent duplicate transaction processing.
4. Enforce uniqueness of provider transaction references where appropriate.
5. Store monetary amounts and currency consistently.
6. Never log sensitive payment credentials.
7. Handle failed, cancelled, pending, expired, and successful payment attempts according to the approved business rules.

### 12.4 Subscription lifecycle

1. Define subscription transitions according to the approved subscription state model.
2. Do not activate subscriptions before server-side payment verification.
3. Make payment confirmation idempotent.
4. Handle renewal, cancellation, expiration, and plan changes according to the PRD.
5. Apply entitlement changes transactionally.
6. Prevent duplicate activation from repeated requests.
7. Define downgrade behavior when existing storage exceeds the new plan limit.
8. Keep payment status and subscription status distinct.
9. Never allow the frontend to assign subscription status or storage entitlements.

If a lifecycle rule is not defined in the PRD, document the ambiguity and request clarification.

## 13. Background jobs and scheduled processing

All background jobs must have documented execution behavior.

Potential jobs include:

- Trash retention cleanup.
- Subscription expiration.
- Payment-session expiration.
- Other scheduled operations explicitly included in the PRD.

### 13.1 Job requirements

1. Every job must be idempotent.
2. Every job must have a documented purpose and execution frequency.
3. Use bounded batches for large datasets.
4. Prevent concurrent processing of the same records where necessary.
5. Handle partial failures.
6. Log execution results and failures.
7. Use safe retry behavior.
8. Avoid processing the same record repeatedly without progress.
9. Do not permanently delete user data outside approved retention rules.
10. Do not silently ignore failed records.

### 13.2 Testing

Every background job must have tests for:

- Successful execution.
- Repeated execution.
- Partial failure.
- Retry behavior.
- Concurrent execution where applicable.
- Records that should not be processed.

### 13.3 Scheduling

Use the scheduler and locking approach approved in `docs/architecture.md`.

Do not introduce multiple schedulers or competing job implementations without architectural approval.

## 14. API conventions

All API contracts must be documented in `docs/api.md`.

1. Follow the documented endpoint contracts.
2. Use consistent JSON response structures.
3. Validate request parameters, query strings, and request bodies with Zod.
4. Use centralized error-handling middleware.
5. Use appropriate HTTP status codes.
6. Never return stack traces or internal error details in production.
7. Never expose database credentials, physical storage paths, or sensitive internal fields.
8. Paginate collection endpoints.
9. Apply filtering and sorting on the backend where appropriate.
10. Avoid returning complete Prisma models when they expose unnecessary internal fields.
11. Use explicit response DTOs or serializers.
12. Document new endpoints, request schemas, response schemas, and error codes.
13. Avoid breaking existing API contracts without an approved change.
14. Keep API versioning consistent with the architecture.
15. Use appropriate request size limits.
16. Ensure error responses do not reveal sensitive information.

### 14.1 HTTP status codes

Use status codes consistently:

- `200` — Successful request.
- `201` — Resource created.
- `204` — Successful request with no response body.
- `400` — Invalid request.
- `401` — Authentication required or invalid.
- `403` — Authenticated user lacks permission for a non-ownership authorization restriction.
- `404` — Resource not found, including another user's protected resource.
- `409` — Conflict with current resource state.
- `413` — Payload too large.
- `415` — Unsupported media type.
- `422` — Valid request structure but invalid business input, where appropriate.
- `429` — Rate limit exceeded.
- `500` — Unexpected server error.

Follow the specific API contract if it defines a more precise behavior.

## 15. Frontend implementation conventions

Follow `docs/DESIGN.md` and `docs/design-system.md`.

### 15.1 State management

1. Use TanStack Query for server state.
2. Use Zustand for appropriate client-side global state.
3. Do not duplicate server state in Zustand.
4. Keep local component state local when possible.
5. Invalidate or update relevant queries after mutations.
6. Avoid unnecessary global state.

### 15.2 Forms and validation

1. Use React Hook Form for form handling.
2. Use Zod for validation.
3. Reuse shared schemas where appropriate.
4. Provide clear validation feedback.
5. Disable duplicate submissions when necessary.
6. Handle server-side validation errors.

### 15.3 API communication

1. Centralize API communication.
2. Avoid scattering raw fetch or Axios calls throughout components.
3. Handle authentication expiration consistently.
4. Handle unauthorized responses correctly.
5. Do not store sensitive authentication tokens in localStorage.
6. Do not assume frontend validation replaces backend validation.

### 15.4 Components

1. Keep components focused and reusable.
2. Avoid excessively large components.
3. Separate complex feature logic from presentation.
4. Use accessible HTML semantics.
5. Provide meaningful labels and accessible names.
6. Support keyboard interaction.
7. Avoid unnecessary `useEffect`-based data fetching.
8. Avoid unnecessary re-renders and premature optimization.

### 15.5 UI states

Every data-driven feature must provide appropriate:

- Loading states.
- Success states.
- Empty states.
- Error states.
- Disabled states.
- Confirmation states for destructive actions.

Handle network failures and expired sessions gracefully.

### 15.6 Responsive behavior

All features must work on desktop and mobile.

Do not treat responsive design as a final optional enhancement. Implement and test it as part of the feature.

## 16. Security and privacy

Security must be considered in every implementation, not only authentication.

1. Apply Helmet with appropriate security headers.
2. Configure CORS explicitly.
3. Never use unrestricted CORS in production.
4. Validate all untrusted input.
5. Use Prisma safely and avoid unsafe raw SQL.
6. If raw SQL is necessary, use parameterized queries.
7. Prevent SQL injection, XSS, CSRF, and path traversal.
8. Apply rate limiting to sensitive endpoints.
9. Avoid exposing sensitive data in logs.
10. Never commit credentials or secrets.
11. Avoid leaking whether protected resources belong to another user.
12. Enforce least privilege.
13. Protect administrative operations.
14. Avoid storing unnecessary personal information.
15. Use secure error handling.
16. Never disable a security control merely to make development easier.
17. Do not add analytics, tracking, or external data sharing without approval.

Security-sensitive changes must include appropriate tests.

## 17. Database and Prisma conventions

1. Prisma schema is the authoritative database model definition.
2. Use Prisma migrations for schema changes.
3. Never use `prisma db push` in production.
4. Do not manually edit migration history to conceal schema problems.
5. Review generated SQL when a migration changes critical data or constraints.
6. Consider indexes for frequently queried fields.
7. Use foreign keys and appropriate referential actions.
8. Use transactions for operations that must succeed or fail together.
9. Handle transaction failures explicitly.
10. Avoid unnecessary database queries and N+1 patterns.
11. Do not expose internal database IDs or fields unnecessarily.
12. Keep `docs/database.md` synchronized with significant schema changes.
13. Document important constraints, indexes, and data invariants.
14. Consider migration rollback and recovery strategies.
15. Never run destructive migrations against production without explicit authorization and a recovery plan.

For changes involving storage accounting, payments, subscriptions, or ownership, review transaction boundaries carefully.

## 18. Git and change management

1. Inspect `git status` before making changes.
2. Review existing user modifications before editing affected files.
3. Never discard user changes.
4. Do not run `git reset --hard`, force-push, rebase, or delete branches without explicit authorization.
5. Do not commit changes unless requested.
6. Do not modify unrelated files.
7. Keep changes focused and reviewable.
8. Do not commit `.env`, secrets, uploads, logs, or generated artifacts.
9. Do not upgrade dependencies unnecessarily.
10. Review `git diff` before reporting completion.
11. Report migrations, configuration changes, and breaking changes.
12. Never claim a change was committed, deployed, or tested unless it actually was.

## 19. Testing requirements

Testing must verify behavior, not merely code execution.

### 19.1 Unit tests

Cover:

- Business logic.
- Validation.
- Utility functions.
- Storage calculations.
- Subscription calculations.
- Quota enforcement.
- Permission checks.
- State transitions.

### 19.2 Integration tests

Cover:

- API endpoints.
- Database operations.
- Transactions.
- Authentication.
- Authorization.
- File storage operations.
- Payment processing.
- Subscription activation and cancellation.
- Error handling.

### 19.3 End-to-end tests

Cover important user workflows, including:

- Registration and login.
- Password reset.
- File upload and download.
- File organization.
- Folder operations.
- Favorites.
- Trash and restoration.
- Permanent deletion.
- Storage usage.
- Plan selection.
- Mock payment.
- Subscription activation.
- Subscription management.

Only test features included in the approved product scope.

### 19.4 Security tests

Cover:

- Cross-user resource access.
- Unauthorized administrative access.
- Invalid file uploads.
- Path traversal.
- CSRF protection.
- Rate limiting.
- Authentication expiration.
- Duplicate payment confirmation.
- Concurrent quota-affecting operations.

### 19.5 Test environment

1. Use isolated test data.
2. Do not run destructive tests against production databases or storage.
3. Clean up test-created records and files.
4. Do not depend on production credentials.
5. Ensure tests are repeatable.
6. Do not make tests pass by weakening production validation or security.

### 19.6 Test reporting

Always report:

- Tests executed.
- Tests passed.
- Tests failed.
- Tests skipped.
- Tests not executed.
- Known limitations.

Never claim that tests pass if they were not run.

## 20. Implementation phases

Follow the phase sequence defined in PRD §20.

Before starting a phase:

1. Identify its scope.
2. Read its acceptance criteria.
3. Identify dependencies.
4. Inspect existing implementation.
5. Identify required migrations and configuration changes.
6. Define the verification steps.

After implementing a phase:

1. Run relevant unit tests.
2. Run relevant integration tests.
3. Run E2E tests where applicable.
4. Run lint and type checking.
5. Review security implications.
6. Review the Git diff.
7. Update relevant documentation.
8. Report the verification results.

Do not begin the next phase until the current phase has been verified and reported.

If a phase cannot be completed because of a missing requirement or dependency, report the blocker instead of pretending it is complete.

## 21. Documentation requirements

Keep documentation synchronized with implementation.

Update the relevant documents when changes affect:

- `docs/PRD.md` — Product requirements, only with explicit approval.
- `docs/DESIGN.md` — Visual and UX requirements, only with explicit approval.
- `docs/architecture.md` — Architectural decisions and runtime behavior.
- `docs/api.md` — Endpoint contracts and error codes.
- `docs/database.md` — Database models, relationships, indexes, and invariants.
- `docs/design-system.md` — Design tokens and component conventions.
- `.env.example` — New environment variables.

Do not silently change authoritative product decisions.

New architectural decisions must include:

- The decision.
- The reason.
- Alternatives considered where relevant.
- Consequences and trade-offs.

Use an architecture decision record or the established architecture documentation format.

## 22. Definition of done

A feature is complete only when it satisfies the relevant acceptance criteria in PRD §23.

The following must be verified where applicable:

### Backend

- Database model and migration exist.
- Business logic is implemented in the correct layer.
- Input validation exists.
- Authentication and authorization are enforced.
- Error handling is implemented.
- Transactions and invariants are preserved.

### Frontend

- API integration is complete.
- Loading states exist.
- Success states exist.
- Empty states exist.
- Error states exist.
- Forms are validated.
- Responsive behavior works.
- Accessibility requirements are respected.

### Quality

- Unit tests pass.
- Integration tests pass.
- E2E tests pass where applicable.
- Lint passes.
- Type checking passes.
- Security and ownership rules are verified.
- Idempotency is verified where applicable.
- No known critical regression remains.

### Documentation

- Relevant documentation is updated.
- New configuration variables are documented.
- API contracts are updated.
- Database changes are documented.

### Final review

- Git diff has been reviewed.
- No unrelated modifications have been introduced.
- No secrets or debugging artifacts have been committed.
- Known limitations are reported.
- The feature has been verified against its acceptance criteria.

Do not mark work complete merely because the code has been written.

## 23. Required agent reporting format

After completing a task or implementation phase, report using this structure:

### 1. Summary

Briefly describe what was implemented.

### 2. Files changed

List the files created, modified, or deleted and explain their purpose.

### 3. Implementation details

Explain the important architectural and business logic decisions.

### 4. Database and configuration changes

Report migrations, schema changes, new environment variables, and configuration updates.

If none were required, explicitly state that.

### 5. Tests and verification

List each command executed and its actual result.

Distinguish between passed, failed, skipped, and unexecuted tests.

### 6. Security review

Explain the relevant authentication, authorization, validation, ownership, and data-integrity checks.

### 7. Outstanding issues

List known bugs, limitations, risks, or unresolved decisions.

### 8. Next milestone

Identify the next approved implementation task or phase.

Do not claim completion without evidence.

## 24. Final instructions

CloudVault must be developed as a maintainable, secure, production-oriented application.

Prioritize:

1. Correctness.
2. Security.
3. Data integrity.
4. Maintainability.
5. Accessibility.
6. Performance.
7. Visual consistency.

Do not prioritize speed of implementation over correctness.

Do not invent business rules, bypass security, introduce unapproved technologies, or implement out-of-scope functionality.

When requirements are unclear, stop and ask for clarification.

The goal is not simply to produce code that works in a demonstration. The goal is to build CloudVault as a reliable application that can be tested, maintained, extended, and deployed safely.
