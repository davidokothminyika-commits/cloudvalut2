# CloudVault Design System

Tokens live in `apps/web/src/styles/tokens.css` (CSS variables) and
`apps/web/tailwind.config.ts` (Tailwind mapping). Full visual specification:
`docs/Design.md`. Rule source: PRD §16. Motion and responsive rules follow the
vendored skill in `docs/skills/animate/`.

## Palette (PRD §16.6, unchanged)

| Token | Value | Use |
|---|---|---|
| `background` | `#F8F9FA` | App background |
| `surface` | `#FFFFFF` | Cards, panels, bars |
| `primary` | `#245C4F` | Primary actions |
| `primary-hover` | `#19483D` | Primary hover |
| `text` | `#202522` | Body and headings |
| `muted` | `#737B76` | Secondary text |
| `border` | `#E6E9E7` | Dividers and outlines |
| `danger` | `#C43D3D` | Destructive actions and errors |
| `success` | `#247A50` | Success states |

## Extended tokens

These are derived from the base palette and used only for the stated purpose.
They add no new accent colour.

- Status messaging: `info` `#2D6A7E`, `warning` `#8A5A00` (never used for
  file-type meaning).
- Surfaces: `surface-muted` `#F1F3F2`, `surface-hover` `#F4F6F5`,
  `primary-subtle` `#E9F1EE`, `primary-subtle-hover` `#DDEAE5`,
  `danger-subtle` `#FCEEEE`.
- Borders: `border-strong` `#CCD2CE`, `border-focus` `#245C4F`.
- File-type colours will be added with the file features in Phase 3, restricted
  to icons and badges.

## Typography

- Headings: Manrope (500/600/700). Body: Inter (400/500/600).
- Body baseline 16px with generous line height; scale defined in
  `tailwind.config.ts` (`xs`–`3xl`).
- Fonts load from Google Fonts in `apps/web/index.html`. A self-hosted setup is
  required before production deployment (privacy and offline reliability).

## Geometry

- Spacing follows the 8px system: 8, 16, 24, 32, 48, 64.
- Radii: `sm` 4px, `md` 6px, `lg` 8px, `xl` 12px.
- Sidebar 16rem, topbar 4rem.

## Motion tokens

Defined in `tokens.css`, mapped in `tailwind.config.ts` (`ease-out`,
`ease-in-out`, `ease-drawer`, `duration-press`, `duration-popover`,
`duration-backdrop`, `duration-drawer`). Source: `docs/skills/animate`.

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Entrances and exits |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | On-screen movement |
| `--ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Mobile sidebar drawer |
| press | 160ms | Button `:active` scale 0.97 |
| popover | 180ms | Account menu scale + fade |
| backdrop | 250ms | Drawer overlay opacity |
| drawer | 500ms | Sidebar slide |

Rules: `transform` and `opacity` only, no `transition: all`, no `scale(0)`,
no `ease-in` on UI, hover motion gated to fine pointers, max 300ms for
non-drawer UI. Reduced motion keeps opacity transitions and removes movement.

## Responsive tokens and rules

- Breakpoints follow Tailwind defaults: sm 640, md 768, lg 1024, xl 1280.
- Mobile-first: 44px controls on touch (`h-11`), dense sizes from `sm`.
- Inputs use `text-base` on mobile (no iOS zoom) and `text-sm` from `sm`.
- Layouts stack below `sm`; long text uses `break-words` or `truncate`.
- Sidebar drawer is capped at 85vw and hidden from tab order while closed.
- Every page must be usable at 375px without horizontal scroll.

## Components built so far

`Button` (primary, secondary, ghost, danger; sm/md, press feedback),
`Field` (accessible label, error, hint), `EmptyState`, the app shell
(sidebar drawer, topbar, account menu), `FileIcon`, `FileMenu` and
`Pagination`, the shared dialog components (confirm, name, move, preview,
upload, file action dialogs and folder dialogs), `AvatarSection`, and the
auth/settings/dashboard/files pages.
File pages provide loading, empty, error and success states; the dashboard
shows all four for the API status card and a storage usage progress bar.
