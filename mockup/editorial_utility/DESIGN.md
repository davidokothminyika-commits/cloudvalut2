---
name: Editorial Utility
colors:
  surface: '#f6fbf5'
  surface-dim: '#d7dbd6'
  surface-bright: '#f6fbf5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f5f0'
  surface-container: '#ebefea'
  surface-container-high: '#e5e9e4'
  surface-container-highest: '#dfe4df'
  on-surface: '#181d1a'
  on-surface-variant: '#404945'
  inverse-surface: '#2c322e'
  inverse-on-surface: '#edf2ed'
  outline: '#707975'
  outline-variant: '#bfc9c4'
  surface-tint: '#31685a'
  primary: '#034438'
  on-primary: '#ffffff'
  primary-container: '#245c4f'
  on-primary-container: '#9ad2c2'
  inverse-primary: '#99d2c1'
  secondary: '#0f6c43'
  on-secondary: '#ffffff'
  secondary-container: '#9df2be'
  on-secondary-container: '#177047'
  tertiary: '#003e6d'
  on-tertiary: '#ffffff'
  tertiary-container: '#245587'
  on-tertiary-container: '#a1caff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#b5eedd'
  primary-fixed-dim: '#99d2c1'
  on-primary-fixed: '#00201a'
  on-primary-fixed-variant: '#155043'
  secondary-fixed: '#a0f4c1'
  secondary-fixed-dim: '#85d8a6'
  on-secondary-fixed: '#002111'
  on-secondary-fixed-variant: '#005231'
  tertiary-fixed: '#d2e4ff'
  tertiary-fixed-dim: '#a0c9ff'
  on-tertiary-fixed: '#001c37'
  on-tertiary-fixed-variant: '#12497a'
  background: '#f6fbf5'
  on-background: '#181d1a'
  surface-variant: '#dfe4df'
  cv-background: '#F8F9FA'
  cv-surface: '#FFFFFF'
  cv-surface-muted: '#F3F5F4'
  cv-surface-hover: '#F0F2F1'
  cv-primary: '#245C4F'
  cv-primary-hover: '#19483D'
  cv-primary-active: '#123630'
  cv-primary-subtle: '#E6EFEC'
  cv-primary-subtle-hover: '#D6E5E0'
  cv-text: '#202522'
  cv-text-muted: '#737B76'
  cv-text-subtle: '#9AA29D'
  cv-text-inverse: '#FFFFFF'
  cv-border: '#E6E9E7'
  cv-border-strong: '#D2D7D4'
  cv-border-focus: '#245C4F'
  cv-danger: '#C43D3D'
  cv-danger-hover: '#A83030'
  cv-danger-subtle: '#F8E7E7'
  cv-success: '#247A50'
  cv-success-subtle: '#E5F2EB'
  cv-warning: '#A86A00'
  cv-warning-subtle: '#FBF0DC'
  cv-info: '#2A5A8C'
  cv-info-subtle: '#E6EEF7'
  cv-file-audio: '#7A4BA8'
typography:
  headline-xl:
    fontFamily: Manrope
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
  headline-lg:
    fontFamily: Manrope
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 36px
  headline-md:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  headline-sm:
    fontFamily: Manrope
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-md:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-xs:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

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
:root {
  --cv-duration-fast: 120ms;
  --cv-duration-base: 180ms;
  --cv-duration-slow: 280ms;
  --cv-ease: cubic-bezier(0.2, 0, 0, 1);
}
Rules:
- Hover/focus transitions: 120ms.
- Modal/drawer open: 180ms.
- Large transitions (page-level): 280ms.
- No bounce, no spring, no overshoot.
- Respect prefers-reduced-motion: reduce — disable all non-essential
  transitions.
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
