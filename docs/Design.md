================================================================================
CLOUDVAULT — DESIGN.md
================================================================================

Purpose: This file is the design specification for an AI agent building the
CloudVault UI. It is self-contained. Read it fully before generating any
component, page, or style. Where this file conflicts with the PRD, this file
wins for visual/UX decisions; the PRD wins for functional/security/business
decisions.

Status: Ready for implementation
Design version: 1.0
Base font size: 16px
Spacing system: 8px
Theme: Light only (v1.0)
Language: English only (v1.0)

================================================================================
1. DESIGN PHILOSOPHY
================================================================================

CloudVault is an editorial, restrained, professional file-management
interface. It should feel like a tool someone uses daily, not a marketing
landing page. Trust and clarity beat decoration.

Three principles govern every decision:

1. Information density over airy symmetry. Dashboards and file lists should
   show useful content, not empty space.
2. Functional visual elements only. Every border, color, and icon has a
   reason. No decoration for decoration's sake.
3. Hierarchy through type and space, not color. Primary actions are visually
   obvious without needing loud color. Color is reserved for semantic meaning
   (danger, success, primary action).

If a design decision cannot be justified in one sentence, remove it.

================================================================================
2. ANTI-PATTERNS — DO NOT USE
================================================================================

These are blocking rules. Any of these in generated UI is a defect.

- Random glowing gradients.
- Purple, cyan, magenta, or "cyberpunk" lighting.
- Glassmorphism (backdrop-blur cards).
- Floating 3D shapes, blobs, or abstract spheres.
- Generic AI-generated illustrations (people at laptops, abstract networks).
- Cards with excessive border-radius (> 12px).
- Borders on every element.
- Decorative diamonds, sparkles, asterisks used as accents.
- Emojis in UI copy or navigation.
- Uniform three-column feature grids on marketing pages.
- Centered oversized heroes everywhere.
- Excessive whitespace (dashboard content should not float in a sea of
  padding).
- Inconsistent button styles across the app.
- Placeholder Lorem Ipsum.
- Fake or decorative statistics (numbers must come from real data or be
  omitted).
- Emoji-based icons in place of Lucide icons.
- Multiple primary-color buttons competing on the same screen.
- Hover effects that move elements (translation, scale) — use
  color/border/background instead.

================================================================================
3. DESIGN TOKENS
================================================================================

All tokens are exposed as CSS variables on :root and mirrored in Tailwind
config. Never hardcode hex values in components.

3.1 COLOR

:root {
  /* Surfaces */
  --cv-background: #F8F9FA;
  --cv-surface: #FFFFFF;
  --cv-surface-muted: #F3F5F4;
  --cv-surface-hover: #F0F2F1;

  /* Brand */
  --cv-primary: #245C4F;
  --cv-primary-hover: #19483D;
  --cv-primary-active: #123630;
  --cv-primary-subtle: #E6EFEC;
  --cv-primary-subtle-hover: #D6E5E0;

  /* Text */
  --cv-text: #202522;
  --cv-text-muted: #737B76;
  --cv-text-subtle: #9AA29D;
  --cv-text-inverse: #FFFFFF;

  /* Borders */
  --cv-border: #E6E9E7;
  --cv-border-strong: #D2D7D4;
  --cv-border-focus: #245C4F;

  /* Semantic */
  --cv-danger: #C43D3D;
  --cv-danger-hover: #A83030;
  --cv-danger-subtle: #F8E7E7;
  --cv-success: #247A50;
  --cv-success-subtle: #E5F2EB;
  --cv-warning: #A86A00;
  --cv-warning-subtle: #FBF0DC;
  --cv-info: #2A5A8C;
  --cv-info-subtle: #E6EEF7;

  /* Overlays */
  --cv-overlay: rgba(32, 37, 34, 0.45);
  --cv-focus-ring: rgba(36, 92, 79, 0.28);
}

Rules:
- --cv-primary is used only for primary actions, active nav states, focus
  rings, and links.
- --cv-danger is used only for destructive actions and error states.
- --cv-success is used only for success confirmations.
- Never introduce new hues. If a new color seems needed, it is a design smell
  — ask first.

3.2 TYPOGRAPHY

:root {
  --cv-font-heading: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif;
  --cv-font-body: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --cv-font-mono: 'JetBrains Mono', ui-monospace, monospace;

  --cv-text-xs: 12px;    --cv-text-xs-lh: 16px;
  --cv-text-sm: 14px;    --cv-text-sm-lh: 20px;
  --cv-text-base: 16px;  --cv-text-base-lh: 24px;
  --cv-text-lg: 18px;    --cv-text-lg-lh: 28px;
  --cv-text-xl: 20px;    --cv-text-xl-lh: 28px;
  --cv-text-2xl: 24px;   --cv-text-2xl-lh: 32px;
  --cv-text-3xl: 30px;   --cv-text-3xl-lh: 36px;
  --cv-text-4xl: 36px;   --cv-text-4xl-lh: 44px;
}

Type scale usage:
- xs (12px): metadata, timestamps, badges.
- sm (14px): secondary text, table cells, form help text.
- base (16px): body, primary text, input text.
- lg (18px): lead paragraphs on marketing pages.
- xl (20px): section headers in cards.
- 2xl (24px): page section headers.
- 3xl (30px): page titles (h1 in app).
- 4xl (36px): marketing hero headline only.

Font weight usage:
- Body: 400.
- Emphasis: 500.
- Card/section titles: 600.
- Page titles: 700.
- Hero headlines: 700.

Never use weight 800/900. Never use letter-spacing on body text. Never use
all-caps labels (exception: small badges may be uppercase at 11px with 0.04em
letter-spacing — use sparingly).

3.3 SPACING

Use only these values: 4, 8, 12, 16, 24, 32, 48, 64 px.

Mapping to Tailwind: 1=4px, 2=8px, 3=12px, 4=16px, 6=24px, 8=32px, 12=48px,
16=64px. Do not use odd values like 5px, 7px, 10px, 14px, 18px.

3.4 RADIUS

:root {
  --cv-radius-sm: 4px;   /* badges, small chips */
  --cv-radius-md: 6px;   /* inputs, buttons */
  --cv-radius-lg: 8px;   /* cards, modals */
  --cv-radius-full: 9999px; /* avatars, pills */
}

Maximum card radius is 8px. Never use 16px or 24px rounded cards.

3.5 SHADOWS

:root {
  --cv-shadow-xs: 0 1px 2px rgba(32, 37, 34, 0.05);
  --cv-shadow-sm: 0 1px 3px rgba(32, 37, 34, 0.08), 0 1px 2px rgba(32, 37, 34, 0.04);
  --cv-shadow-md: 0 4px 12px rgba(32, 37, 34, 0.08), 0 2px 4px rgba(32, 37, 34, 0.04);
  --cv-shadow-lg: 0 12px 32px rgba(32, 37, 34, 0.12), 0 4px 8px rgba(32, 37, 34, 0.06);
}

Shadows are subtle. Cards use xs or sm, not md. Modals and dropdowns use md
or lg. No colored shadows.

3.6 Z-INDEX

:root {
  --cv-z-base: 0;
  --cv-z-dropdown: 1000;
  --cv-z-sticky: 1100;
  --cv-z-overlay: 1200;
  --cv-z-modal: 1300;
  --cv-z-toast: 1400;
  --cv-z-tooltip: 1500;
}

3.7 MOTION

Motion follows the vendored animate skill in `docs/skills/animate/` and
PRD §16.12.

:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
  --cv-duration-fast: 120ms;
  --cv-duration-base: 180ms;
  --cv-duration-press: 160ms;
  --cv-duration-popover: 180ms;
  --cv-duration-backdrop: 250ms;
  --cv-duration-slow: 280ms;
  --cv-duration-drawer: 500ms;
}

Rules:
- Decide whether to animate first: motion must serve feedback, spatial
  consistency, state indication, or prevent a jarring change. No motion on
  keyboard-initiated or 100+/day actions. Data the user reads does not move
  for style.
- Use only `transform` and `opacity` (plus `clip-path` where the skill's
  recipes justify it). Never `transition: all`, never `scale(0)` entrances,
  never `ease-in` on UI, no keyframes on rapidly triggered elements.
- Easing: `--ease-out` for entrances/exits, `--ease-in-out` for on-screen
  movement, `--ease-drawer` for drawers. Do not invent curves.
- Durations: button press 100-160ms; tooltips/small popovers 125-200ms;
  dropdowns 150-250ms; modals/drawers 200-500ms; other UI under 300ms.
- Button press: `scale(0.97)` on `:active` with a 160ms ease-out transition.
- Popover menus scale from their trigger (origin at the trigger) with
  opacity. The mobile sidebar uses the drawer curve with a 250ms backdrop
  fade.
- Gate `:hover` motion with `@media (hover: hover) and (pointer: fine)`.
- Reduced motion: keep gentle opacity transitions and drop movement and
  position changes. Do not remove all transitions.
- Springs are reserved for interruptible gestures (drag to dismiss); bounce
  0.1-0.3. No spring on standard page UI.
- No bounce, no overshoot on standard page UI.

================================================================================
4. BREAKPOINTS AND LAYOUT GRID
================================================================================

Token   Width     Usage
sm      640px     Small tablets
md      768px     Tablets
lg      1024px    Laptop — sidebar appears here
xl      1280px    Desktop
2xl     1536px    Large desktop

4.1 App layout (authenticated)
- Sidebar: fixed left, width 240px at lg+, collapsible to 64px (icon-only).
  Hidden below lg (opens as an overlay drawer).
- Header: sticky top, height 56px. Contains search, upload button,
  notifications, user menu.
- Main content: full remaining width, max-width 1440px, padding 24px on
  desktop, 16px on mobile.
- Content grid: 12-column grid with 24px gutter inside the main content area.
  Use it selectively — not every page needs 12 columns.

4.2 Public layout
- Max content width 1200px, centered.
- Horizontal padding: 24px mobile, 48px desktop.
- Marketing sections separated by 64px vertical rhythm.

================================================================================
5. COMPONENT SPECIFICATIONS
================================================================================

Each component below is a spec, not a suggestion. Implement exactly these
states.

5.1 BUTTON

Variants: primary, secondary, ghost, danger, link.
Sizes: sm (32px height), md (40px height — default), lg (48px height).
States: default, hover, active, focus-visible, disabled, loading.

Primary
- Background: --cv-primary
- Text: --cv-text-inverse
- Border: 1px solid --cv-primary
- Hover: background --cv-primary-hover
- Active: background --cv-primary-active
- Radius: --cv-radius-md
- Padding: 0 16px (md), 0 12px (sm), 0 24px (lg)
- Font: --cv-font-body, 14px (sm/md) or 16px (lg), weight 500

Secondary
- Background: --cv-surface
- Text: --cv-text
- Border: 1px solid --cv-border-strong
- Hover: background --cv-surface-hover, border --cv-text-muted

Ghost
- Background: transparent
- Text: --cv-text
- Border: 1px solid transparent
- Hover: background --cv-surface-hover

Danger
- Background: --cv-danger
- Text: white
- Hover: --cv-danger-hover

Link
- Background: transparent
- Text: --cv-primary
- Underline on hover
- No padding

Focus-visible (all variants)
- outline: 2px solid var(--cv-border-focus); outline-offset: 2px;

Disabled
- opacity: 0.5; cursor: not-allowed; — no hover change.

Loading
- Show a 16px spinner before the label. Keep width stable (reserve space).

Icon buttons: square, same height/width, padding: 0, centered Lucide icon at
16px or 18px.

Rule: Only one primary button per screen region. Secondary actions use
secondary or ghost.

5.2 INPUT, TEXTAREA, SELECT

- Height: 40px (md), 32px (sm).
- Border: 1px solid --cv-border.
- Background: --cv-surface.
- Radius: --cv-radius-md.
- Padding: 0 12px.
- Font: 16px body (prevents iOS zoom).
- Placeholder color: --cv-text-subtle.

States:
- Hover: border --cv-border-strong.
- Focus: border --cv-primary, ring 0 0 0 3px var(--cv-focus-ring).
- Error: border --cv-danger, ring 0 0 0 3px rgba(196, 61, 61, 0.15). Error
  message below at 14px, --cv-danger.
- Disabled: background --cv-surface-muted, text --cv-text-muted.

Labels: always visible above the input, 14px weight 500, margin-bottom: 8px.
Required fields use a small dot or "required" text, never just an asterisk
without explanation.

Helper text: 14px --cv-text-muted below input, margin-top: 8px.

Select: native <select> styled with the same tokens. Add a Lucide ChevronDown
at the right, pointer-events: none.

5.3 CHECKBOX AND RADIO

- 16px box, 2px radius.
- Unchecked: 1px border --cv-border-strong, white fill.
- Checked: --cv-primary fill, white check.
- Focus: ring as inputs.
- Label 16px, gap: 8px, clickable area includes label.

5.4 CARD

- Background: --cv-surface
- Border: 1px solid --cv-border
- Radius: --cv-radius-lg (8px)
- Shadow: --cv-shadow-xs
- Padding: 24px (default), 16px (compact)
- No nested cards. If a card would contain another card, flatten the inner
  one into a bordered section.

5.5 MODAL / DIALOG

- Overlay: --cv-overlay, fade in 180ms.
- Panel: max-width 480px (default), 640px (wide), --cv-surface, radius 8px,
  shadow --cv-shadow-lg, padding 24px.
- Header: title 20px weight 600, close button (ghost icon) top-right.
- Body: 16px, margin-top: 16px.
- Footer: right-aligned buttons, margin-top: 24px, gap: 8px. Primary action
  rightmost.
- Focus trap while open. Esc closes. Focus returns to trigger on close.
  aria-modal="true", role="dialog", aria-labelledby pointing to title.
- Destructive confirmations: require typing a confirmation phrase for
  Empty Trash and Delete account. Show the phrase in --cv-surface-muted
  monospace.

5.6 DROPDOWN / MENU

- Panel: --cv-surface, 1px border --cv-border, radius 8px, shadow
  --cv-shadow-md, padding 4px.
- Item: height 36px, padding 0 8px, radius 4px, font 14px.
- Item hover: --cv-surface-hover.
- Item danger variant: text --cv-danger, hover background --cv-danger-subtle.
- Separator: 1px --cv-border, margin: 4px 0.
- Keyboard: arrow keys navigate, Enter selects, Esc closes.
- Position: anchored below trigger, flip above if not enough space.

5.7 TOOLTIP

- Background: --cv-text.
- Text: white, 12px, padding: 6px 8px, radius 4px.
- No arrow. Delay 300ms in, 0ms out.
- Max width 240px.

5.8 TOAST

- Position: bottom-right desktop, top-center mobile.
- Panel: --cv-surface, 1px border --cv-border, radius 8px, shadow
  --cv-shadow-md, padding 12px 16px, min-width 280px, max-width 420px.
- Left accent bar 3px colored by variant (success, danger, info).
- Title 14px weight 600, body 14px --cv-text-muted.
- Dismiss button (ghost X).
- Auto-dismiss: 5s success, 8s error. Error stays until dismissed if it has
  an action.
- Stack up to 3 toasts, offset 8px.

5.9 PROGRESS BAR

- Track: height 8px, --cv-border background, radius full.
- Fill: --cv-primary (or --cv-danger at >90% usage), radius full.
- Storage usage bar is always accompanied by text: "X of Y used" and
  "Z available".

5.10 FILE CARD (grid view)

- Size: min-width 180px, aspect-ratio 4 / 3.
- Padding: 16px.
- Border 1px --cv-border, radius 8px, background --cv-surface.
- Hover: border --cv-border-strong, shadow --cv-shadow-sm.
- Top: file-type icon at 32px, colored by category (see 5.12).
- Middle: filename (2-line truncate, 14px weight 500).
- Bottom: file size + date in 12px --cv-text-muted.
- Overflow: "…" button top-right on hover/focus.

5.11 FILE TABLE (list view)

- Header row: 40px, --cv-surface-muted background, 12px uppercase
  letter-spaced 0.04em text-muted.
- Rows: 52px, border-bottom 1px --cv-border.
- Row hover: --cv-surface-hover.
- Columns: icon+name (flex-1), category, size, modified, actions.
- Actions column: "…" icon button, 40px.
- Checkbox column reserved (but hidden in v1.0 — bulk actions out of scope).

5.12 FILE ICON

Category-based colors (uses Lucide icons at 20px in tables, 32px in cards):

Category     Lucide icon    Color
Documents    FileText       #2A5A8C (info)
Images       Image          #247A50 (success)
Videos       Video          #A86A00 (warning)
Audio        Music          #7A4BA8 (single allowed accent for file types only)
Archives     Archive        #737B76 (muted)
Others       File           #737B76 (muted)

Rule: the audio purple is the only non-palette color permitted, and only in
file-type icons. Do not use it anywhere else.

5.13 UPLOAD DROPZONE

- Dashed border 2px --cv-border-strong, radius 8px, padding 48px.
- Background: --cv-surface.
- Icon: UploadCloud at 40px, --cv-text-muted.
- Primary text: 16px weight 500, "Drop files here or click to upload."
- Secondary: 14px --cv-text-muted, "Max 100 MB per file. Up to 10 files."
- Dragover: border --cv-primary, background --cv-primary-subtle.
- Disabled (over quota): opacity 0.6, cursor not-allowed, primary text
  replaced with "Storage limit reached. Upgrade to upload." + primary button.

5.14 BREADCRUMB

- Items separated by ChevronRight at 12px, --cv-text-subtle.
- Item font 14px, --cv-text-muted, hover --cv-text.
- Current page: 14px weight 500, --cv-text.
- Truncate middle items with "…" when > 4 levels. First and last always
  visible.

5.15 PAGINATION

- Page-size select (25/50/100) left, page controls right.
- Controls: prev button, up to 5 page numbers, next button. Number buttons
  32×32px, radius 4px.
- Active page: background --cv-primary, text white.
- Disabled: --cv-text-subtle, no hover.

5.16 EMPTY STATE

- Centered vertically within its region, max-width 360px.
- Lucide icon at 40px --cv-text-subtle.
- Title 16px weight 600.
- Description 14px --cv-text-muted.
- Optional primary action button.
- No illustrations. No emojis.

5.17 LOADING SKELETON

- Background --cv-surface-muted, radius 4px, shimmer via opacity pulse (not
  gradient sweep).
- Pulse: opacity: 1 → 0.5 → 1 over 1.4s ease-in-out, infinite.
- Match the shape of the real content — a file row skeleton is one 52px row.

5.18 BADGE

- Height 20px (sm) or 24px (md), padding 0 8px, radius full.
- Font 11px weight 500, uppercase letter-spacing 0.04em (small badges only)
  or 12px sentence case (md).
- Variants: neutral (--cv-surface-muted, --cv-text-muted), success, danger,
  warning, info — using the -subtle background and base color as text.
- Plan badges in the dashboard use success for paid plans, neutral for Free.

5.19 AVATAR

- Circle, sizes sm (24px), md (32px), lg (40px), xl (64px).
- Fallback: initials on --cv-primary-subtle background, --cv-primary text,
  weight 500.

================================================================================
6. PAGE SPECIFICATIONS
================================================================================

6.1 LANDING PAGE

Goal: Communicate what CloudVault is, who it's for, and one clear CTA. No fake
stats.

Layout:
- Header: minimal, logo left, nav center or right (Product, Pricing, Docs),
  right side: "Log in" (ghost) + "Get started" (primary).
- Hero: left-aligned (not centered). Max-width 640px for the text column.
  Hero headline 36px weight 700. Subhead 18px --cv-text-muted. Two buttons:
  "Get started" (primary) + "See pricing" (secondary).
- Hero visual: to the right, a static screenshot mockup of the dashboard
  rendered as an actual HTML/Tailwind composition, not an image. Small: file
  list or file cards. Subtle shadow, no glow.
- Trust strip: one line "Built for individuals, students, freelancers, and
  small teams." 14px --cv-text-muted.
- Feature section: asymmetric two-column — a large text block on one side, a
  concrete UI detail (upload dropzone, share dialog, trash restore row) on
  the other. Alternate sides. Three sections max.
- Pricing preview: the four plans in a comparison table (not four identical
  cards). Highlight the Professional row/column subtly with
  --cv-primary-subtle.
- Footer: four columns (Product, Company, Legal, Contact), small 14px links,
  --cv-text-muted. No social icons unless real accounts exist.

Do not:
- Center the hero.
- Use three identical feature cards.
- Use gradients.
- Add testimonials unless real ones exist.
- Use animated counters.

6.2 PRICING PAGE

- Title 30px weight 700 "Simple storage, honest pricing."
- Toggle: Monthly / Yearly segmented control. Yearly saves ~17%.
- Comparison table layout (not cards): columns for each plan, rows for
  Storage, Price, Upgrade, Support. Plan column header shows plan name (20px
  weight 600) + price (24px weight 700) + billing period (14px muted).
- Free plan has no price — display "Free" with no KES value.
- All prices display as "KES 1,000" (no decimals, thousands separator with
  comma). Prices fetched from API, not hardcoded.
- Current plan highlighted with a border --cv-primary and a Current plan
  badge.
- CTA per column: "Get started" (primary for Free), "Upgrade" (primary for
  paid), "Downgrade" (secondary).

6.3 LOGIN AND REGISTRATION

- Split layout. Left 40%: editorial panel with brand mark, one-line value
  prop, and 2–3 bullet points at 14px --cv-text-muted (real content, no
  placeholders). Background --cv-primary-subtle.
- Right 60%: form, max-width 400px, centered vertically.
- Form title: 24px weight 700. Subtitle: 14px --cv-text-muted.
- Fields with visible labels and helper text.
- Submit button full width, lg size.
- Link below form: "Already have an account? Log in."
- On mobile: hide left panel, form takes full width.

6.4 EMAIL VERIFICATION

- Centered card, max-width 440px, radius 8px, border, padding 32px.
- Icon: MailCheck 32px --cv-primary.
- Title 20px weight 600 "Check your email."
- Body 16px. Shows the email on --cv-surface-muted chip.
- "Resend email" ghost button with 60s cooldown.

6.5 DASHBOARD

Layout: 12-column grid, 24px gutter, 24px page padding.

Row 1 — Storage card (col-span-8) + Plan card (col-span-4):
- Storage card:
  - Card style (5.4).
  - Title "Storage" 16px weight 600.
  - Big number: used GB / limit GB, 30px weight 700. Muted "of" separator.
  - Progress bar (5.9), color shifts to --cv-danger at ≥ 90%.
  - Below: "X available" 14px --cv-text-muted.
  - If over quota: inline --cv-danger banner with upgrade link.
- Plan card:
  - Current plan name 20px weight 700 with plan badge.
  - Renewal date 14px muted.
  - "Manage plan" secondary button.

Row 2 — Recent files (col-span-8) + Activity (col-span-4):
- Recent files:
  - Section header with title "Recent files" and "View all" ghost link.
  - Compact list rows (48px) with icon, name, size, relative time.
  - Empty state if none.
- Activity:
  - Title "Recent activity".
  - Vertical timeline: dot 8px --cv-primary-subtle with border, line 1px
    --cv-border.
  - Each item: 14px description, 12px timestamp muted.
  - Empty state if none.

Row 3 — Quick access (full width):
- Three folder chips: "My Files", "Favorites", "Trash" — cards with icon +
  label + count. Link to respective pages.

Do not: add a "welcome banner" with a giant name — greet with a subtle
"Welcome back, {firstName}" at 20px weight 600 above the grid, no card around
it.

6.6 MY FILES (list/grid)

- Toolbar row: breadcrumb left, view toggle (list/grid segmented), sort
  dropdown, "New folder" secondary button, "Upload" primary button.
- File area: grid (default) or table. Grid uses file cards (5.10) in a
  responsive grid with minmax(180px, 1fr). Table uses 5.11.
- Right-side details drawer (optional, opens on row/card click): file
  preview, metadata (name, type, size, uploaded, modified), share button,
  favorite toggle, download, delete.
- Context menu (right-click or "…"): Preview, Download, Rename, Move to
  folder, Favorite, Delete.
- Empty state (no files at all): dropzone (5.13) with "Upload your first
  file."
- Empty state (folder empty): "This folder is empty. Upload a file or drag
  files here."
- Below md: grid only, "…" button always visible, details drawer becomes
  full-screen modal.

6.7 FAVORITES

Same as My Files, filtered to favorited files. Empty state: "No favorites
yet. Star files to find them quickly."

6.8 TRASH

- Banner at top: "Files in Trash are permanently deleted after 30 days. X
  days remaining for the oldest item." 14px on --cv-warning-subtle, border
  --cv-warning.
- List of trashed items with deletedAt and days remaining.
- Actions: Restore, Delete permanently.
- "Empty Trash" is a danger button in the toolbar. Confirmation modal
  requires typing "EMPTY TRASH".
- Empty state: "Trash is empty."

6.9 FOLDER DETAIL

- Breadcrumb at top.
- Same toolbar as My Files.
- Rows show folders first (with folder icon), then files.
- Folder row: chevron-able to open, "…" menu with Rename, Delete.

6.10 FILE PREVIEW

- Full-page overlay or dedicated route.
- Left: preview area, centered, --cv-surface-muted background, max-height
  viewport minus header.
- Right: 320px details sidebar with metadata, actions, share section.
- Image previews: contain-fit, no border.
- PDF previews: embedded <object>/<iframe> on white surface with padding.
- Audio/video: native controls centered.
- Unsupported formats: file icon 64px, "Preview not available for this file
  type." + Download primary button.
- Close button top-left of overlay.

6.11 UPLOAD DIALOG

- Modal (5.5), wide (640px).
- Dropzone (5.13).
- Below: queued files list with per-file progress bar (5.9), filename, size,
  remove button.
- Footer: "Cancel" (secondary), "Upload N files" (primary, disabled if none
  or over quota).
- Quota check shown inline: "This will use X of Y available." If exceeds,
  red text and disabled primary.
- On completion: single success toast "N files uploaded." Modal closes.

6.12 SUBSCRIPTION AND BILLING PAGE

- Current plan card at top (reuse dashboard plan card).
- Plan comparison table (same as pricing page, but "Current plan" badge
  shown).
- Billing history table: date, reference, amount, status badge, receipt
  link. Empty state: "No payments yet."
- Cancel subscription: secondary button with confirmation modal explaining
  end-of-period behavior.

6.13 CHECKOUT (MOCK)

- Modal or dedicated page.
- Order summary card: plan name, billing interval, amount (KES X,XXX),
  renewal date.
- Mock payment notice: a bordered --cv-info-subtle block, "This is a
  simulated payment. No money will be charged. Use the controls below to
  simulate an outcome."
- Buttons: "Simulate success" (primary), "Simulate failure" (secondary),
  "Cancel" (ghost).
- After success: redirect to /dashboard?upgraded=1 with a success toast.

6.14 NOTIFICATIONS

- Dropdown panel from the header bell icon (width 360px, max-height 480px,
  scrollable).
- Unread count badge: 16px circle, --cv-danger, white text, top-right of
  bell.
- Item: 12px padding, hover --cv-surface-hover, unread dot 8px --cv-primary
  on left.
- Footer: "Mark all as read" (link).
- Full page accessible at /notifications — same items, paginated, filter by
  unread.

6.15 SETTINGS — PROFILE

- Two-column on desktop: nav rail (Account, Security, Preferences) left at
  200px, form right.
- Profile form: full name, username, bio (textarea), avatar upload (circle
  64px with "Change" ghost button).
- Save/cancel at bottom right.

6.16 SETTINGS — SECURITY

- Change password form (current, new, confirm).
- Active sessions list with device, last active, "Revoke" (ghost danger).
- "Logout all devices" (secondary, requires confirmation modal).
- Email change form with verification step.

6.17 PUBLIC SHARE PAGE

- Centered card max-width 480px, 24px padding on mobile.
- File icon 48px, filename 20px weight 600, size and upload date 14px muted.
- Download primary button.
- If password-protected: password input + "Access file" primary button.
- Expired: warning banner "This link has expired." Revoked: "This link is no
  longer available."
- No app chrome — dedicated minimal layout.

6.18 ADMIN DASHBOARD

- Same sidebar shell, but nav shows admin items only.
- Stats row: 4 metric cards (Users, Files, Storage, Active subs). Each card:
  label 14px muted, value 30px weight 700, delta 12px.
- Platform activity table below.
- Admin nav items: Overview, Users, Plans, Subscriptions, Transactions,
  Activity.

6.19 ADMIN USERS LIST

- Table with columns: Name (avatar + name + email), Username, Role, Status
  badge, Storage used, Joined, Actions.
- Search field above table.
- Actions menu: View, Suspend/Reactivate, Promote to admin.

6.20 ADMIN PLANS

- Table: Name, Storage, Monthly, Yearly, Active toggle, Edit.
- Edit opens a modal form. Warn if lowering storage below active subscriber
  usage.

================================================================================
7. NAVIGATION SHELL
================================================================================

7.1 SIDEBAR

- Width 240px expanded, 64px collapsed (icons only, tooltips on hover).
- Background --cv-surface.
- Border-right 1px --cv-border.
- Padding 12px 8px for nav item container.
- Brand: logo mark 24px + wordmark 16px weight 700 "CloudVault" at top,
  height 56px, aligned with header.
- Nav groups: section label 11px uppercase letter-spacing 0.08em
  --cv-text-subtle, padding: 16px 8px 8px.
- Nav item: height 36px, radius 6px, padding 0 8px, gap: 8px, icon 18px,
  font 14px weight 500, --cv-text-muted.
  - Hover: background --cv-surface-hover, text --cv-text.
  - Active: background --cv-primary-subtle, text --cv-primary, weight 600.
- Collapse toggle: bottom of sidebar, ghost icon button.
- Mobile (<lg): sidebar is a drawer that slides in from the left. Backdrop
  --cv-overlay. Close on backdrop click or Esc.

7.2 HEADER

- Height 56px, border-bottom 1px --cv-border, background --cv-surface,
  sticky top.
- Left: mobile menu button (below lg only), page title or search.
- Center: search input, width 320px at md+, full width below.
- Right: "Upload" primary button (sm size), notifications bell with badge,
  user avatar menu.

7.3 USER MENU

- Dropdown (5.6) from avatar.
- Header row: avatar lg, name, email (muted), no actions.
- Items: Profile, Settings, Billing, Help (if docs exist), Log out (danger
  variant).

================================================================================
8. CONTENT AND COPY RULES
================================================================================

- Use sentence case for titles, labels, and buttons — not Title Case.
  Exception: brand name "CloudVault".
- Buttons are verbs: "Upload", "Save changes", "Delete file", "Cancel".
- Empty states: describe the state, then what to do. "No files yet. Upload
  your first file to get started."
- Error messages: what happened + what to do. "File too large. Maximum size
  is 100 MB." Not "Error 413."
- Confirmation dialogs: describe the consequence, not the action. "This file
  will be permanently deleted. This cannot be undone."
- Never use "Oops", "Whoops", "Uh oh", emojis, or exclamation marks in error
  states.
- Numbers: comma thousands separators. Storage: "1.2 GB" (one decimal).
  Currency: "KES 1,000" (no decimals). Dates: "12 Mar 2026". Timestamps:
  "12 Mar 2026, 14:30".
- Relative times ("2 hours ago") only for activity/timestamps under 7 days;
  use absolute after.
- Filenames: preserve original case. Truncate with "…" in the middle if
  long, keeping the extension visible: "very-long-file…report.pdf".

================================================================================
9. ACCESSIBILITY REQUIREMENTS
================================================================================

Target WCAG 2.2 AA.

- Color contrast: All text must hit 4.5:1 against its background (3:1 for
  large text ≥ 18px or ≥ 14px bold).
- Focus: Every interactive element has a visible focus ring using
  outline: 2px solid var(--cv-border-focus); outline-offset: 2px;. Never
  outline: none without replacement.
- Keyboard: Every action reachable by Tab and activation by Enter/Space.
  Modals trap focus and restore on close. Dropdowns support arrow keys. Esc
  closes overlays.
- Semantics: Use <button>, <a>, <input>, <label>. ARIA only when semantics
  are insufficient (aria-modal, aria-labelledby, role="dialog", aria-live
  for toasts).
- Labels: Every input has a visible <label> associated by htmlFor.
  Placeholder is never the only label.
- Images: Decorative images alt="". Meaningful images have descriptive alt.
- Reduced motion: under `prefers-reduced-motion: reduce`, keep gentle opacity
  transitions and drop movement/transform changes (PRD §16.12,
  docs/skills/animate). Do not remove all transitions.
- Toasts: Announced via aria-live="polite" region.
- Icon-only buttons: Always have aria-label.

Test with axe DevTools. Any violation on the required pages is a defect.

================================================================================
10. RESPONSIVE BEHAVIOR
================================================================================

Region            ≥ 1024px           768–1023px         < 768px
Sidebar           Visible, 240px     Hidden, drawer     Hidden, drawer
Header search     320px inline       320px inline       Full width below header
Dashboard grid    12-col             8-col              1-col stack
File list         Table              Table              Grid only
Context menu      Right-click + "…"  "…"                "…" only
Details drawer    Right drawer       Right drawer       Full-screen modal
Modals            Centered, 480/640  Centered           Full-screen bottom sheet

Mobile rules:
- Primary actions (Upload) always reachable from the header.
- No horizontal scroll anywhere at 375px width. Tables become cards.
- Tap targets ≥ 44×44px on touch screens; desktop may be denser.
- Inputs use 16px text on mobile so iOS does not zoom on focus.
- Long headings, emails, file names and status text wrap or truncate;
  form action rows and list rows stack instead of squeezing.
- Submit buttons may be full width on mobile.
- Sidebar opens as overlay (max 85vw); hidden links are not tabbable while
  closed; backdrop closes the drawer.
- Apply these rules to every page: auth pages, dashboard, files, settings
  and error states. Verify responsive behavior when any UI changes.

================================================================================
11. ASSET AND ICON RULES
================================================================================

- Icons: Lucide React only. Stroke width 1.75 (default 2 is slightly heavy).
  Sizes: 16px inline, 18px in buttons, 20px in tables, 32px in file cards,
  40px in empty states/hero.
- Logo: a Lucide Box or Cloud mark in --cv-primary, plus wordmark
  "CloudVault" in Manrope weight 700 at 16px. Do not invent a custom logo.
- Illustrations: none. Use icons and composed UI mocks only.
- Images: only real screenshots or rendered HTML mocks. No stock photography
  in v1.0.

================================================================================
12. STATE MATRIX (REQUIRED)
================================================================================

For every page and major component, implement and visibly distinguish:

State          Visual
Loading        Skeleton matching final layout (5.17)
Empty          Empty state component (5.16)
Error          Inline error banner or full-page error card with retry
Over-quota     Banner + disabled upload affordances
Offline        Toast "You're offline. Some actions may fail."
Unauthorized   Redirect to login with returnTo

Forbidden: spinners replacing entire pages when a skeleton fits. Empty states
with fake placeholder text. Error states that only say "Something went wrong"
without a retry.

================================================================================
13. DATA DENSITY RULES
================================================================================

- No more than 3 levels of nested bordered containers. Prefer spacing over
  borders.
- Lists and tables always use --cv-border separators, never zebra striping.
- Numeric columns right-aligned. Text columns left-aligned.
- File tables show at most 6 columns at lg+. Below md, collapse into cards.
- Cards in grids never stretch to fill — use fixed-ish min-widths and let the
  grid breathe.

================================================================================
14. BUILD ORDER FOR THE AI
================================================================================

Implement in this exact order. Do not skip ahead; verify each milestone
before starting the next.

1. Tokens & primitives: CSS variables, Tailwind config, fonts, Button, Input,
   Select, Checkbox, Badge, Avatar.
2. Layout shell: Header, Sidebar, page container, mobile drawer behavior.
3. Overlays: Modal, Dropdown, Tooltip, Toast, confirmation dialog with typing.
4. Static pages: Landing, Pricing, Login, Register, Email verification.
5. App shell pages (empty): Dashboard, My Files, Favorites, Trash, Settings —
   with skeleton + empty states wired.
6. File components: File card, File table, File icon, breadcrumb,
   pagination, dropzone.
7. Upload flow: Dropzone → progress list → success.
8. File details: Preview modal, details drawer, share dialog.
9. Billing: Plan comparison, checkout mock, billing history.
10. Admin: Stats, users table, plans table.
11. Accessibility and responsive pass: axe on required pages, mobile audit.
12. Polish: hover states, focus rings, motion timings (docs/skills/animate), copy audit.

At each milestone, report: components built, files created, known gaps, and
screenshots or descriptions of the rendered result.

================================================================================
15. DEFINITION OF DONE — UI
================================================================================

A screen is complete only when:

- All states from §12 are implemented.
- Keyboard navigation works end-to-end.
- Focus rings are visible on every interactive element.
- No hardcoded colors, spacings, or radii — all use tokens.
- Mobile layout at 375px width is usable without horizontal scroll.
- Copy follows §8.
- No anti-pattern from §2 appears.
- Axe passes with zero violations on the page.

If any of these fails, the screen is not done.

================================================================================
16. AMBIGUITY PROTOCOL
================================================================================

If this file does not specify a visual decision:

1. Choose the most restrained option that matches §1.
2. Document the decision in a comment at the top of the component file.
3. Prefer no new color, no new radius, no new shadow, and no new spacing
   value.

If a decision would require inventing a color, radius, or spacing outside the
tokens in §3, stop and ask — do not invent tokens.

================================================================================
END OF DESIGN.md
================================================================================
