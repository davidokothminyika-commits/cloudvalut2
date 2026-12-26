# CloudVault

Secure web-based cloud storage platform for individuals and small teams.
Users upload, organise, share and recover files, and can upgrade storage
capacity through subscription plans priced in Kenyan Shillings (KES).

Version 1.0 scope and rules are defined in `docs/CLOUDVAULT_Product Requirements Document (PRD).txt`.
Visual and motion requirements are in `docs/Design.md` (see also PRD §16.12 and
`docs/skills/animate/`). Working rules for contributors and agents are in
`AGENTS.md`.

**Current state:** Phases 1–3 complete (foundation, authentication, core file
storage API). Next: Phase 4. See `PROGRESS.md`.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 3, React Router 7, TanStack Query 5, Lucide React |
| Backend | Node.js, Express 4, TypeScript, Prisma 6, Zod 4, Pino, Helmet, CORS |
| Database | PostgreSQL 16 |
| Tooling | npm workspaces, ESLint 9, Vitest/Supertest/Playwright (added in Phase 9) |

## Repository layout

```text
apps/api/          Express API, Prisma schema and migrations
apps/web/          React client, design tokens and app shell
packages/shared/   Shared constants, types and Zod schemas (built to CJS + ESM)
docs/              PRD, design, architecture, API and database documents
docs/skills/animate/  Vendored animate skill (UI motion and responsiveness rules)
mockup/            Static HTML design references
```

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 16 (Docker Compose file provided)
- Docker (optional, for the database only)

## Setup

```bash
npm install
cp .env.example .env      # then fill in the values
docker compose up -d      # starts PostgreSQL on port 5432
npm run prisma:migrate    # applies migrations
npm run dev               # API on :5000, web on :5173
```

The web client calls the API through a Vite proxy (`/api` -> `http://localhost:5000`),
so the browser needs no CORS changes in development.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Build shared, then run API and web together |
| `npm run dev:api` | Run only the API with tsx watch |
| `npm run dev:web` | Run only the Vite dev server |
| `npm run build` | Build shared, API and web for production |
| `npm run typecheck` | Build shared, then typecheck API and web |
| `npm run lint` | Lint every workspace with ESLint |
| `npm run prisma:generate` | Regenerate the Prisma client |
| `npm run prisma:migrate` | Create and apply a development migration |

`npm run build:shared` must run before building, typechecking or starting the
apps. The root scripts do this automatically.

## Health check

```bash
curl http://localhost:5000/api/v1/health
# {"success":true,"data":{"status":"ok","environment":"development","uptimeSeconds":12}}
```
