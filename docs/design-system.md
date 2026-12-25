# CloudVault Design System

Tokens live in `apps/web/src/styles/tokens.css` (CSS variables) and
`apps/web/tailwind.config.ts` (Tailwind mapping). Full visual specification:
`docs/Design.md`. Rule source: PRD §16.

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

## Components built so far

`Button` (primary, secondary, ghost, danger; sm/md) and `EmptyState`.
Every data-driven surface provides loading, empty, error and success states;
the dashboard shows all four for the API status card.
