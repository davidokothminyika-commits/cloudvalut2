# Animate skill (vendored)

Source: <https://github.com/emilkowalski/skills/tree/main/skills/animate>
Repository: <https://github.com/emilkowalski/skills>
Commit: `82d613b20ae1ef6e8c1951232d8f8edabf784f95`
License: MIT (see `LICENSE` in this folder)

`SKILL.md` and `RECIPES.md` are copied unchanged from the source repository.
They are recorded here so the CloudVault UI motion and responsiveness rules
have a stable, reviewable reference.

## How CloudVault uses this skill

- Motion tokens (`--ease-out`, `--ease-in-out`, `--ease-drawer`) and the
  matching Tailwind utilities live in `apps/web/src/styles/tokens.css` and
  `apps/web/tailwind.config.ts`.
- Rules derived from the skill are part of the requirements in PRD §16.8 and
  §16.12, `docs/Design.md` §3.7 and §10, and `docs/design-system.md`.
- Before adding motion to a component, follow the skill's order: decide whether
  it should animate at all, name the purpose, pick the cheapest tool, use
  `transform` and `opacity` only, and ship reduced-motion and hover-gating
  behavior with the animation.

Requirements summary:

- Animations must serve feedback, spatial consistency, state indication, or
  prevent a jarring change. Decorative motion on frequent or data-reading
  surfaces is not allowed.
- UI animation stays under 300 ms except drawers, modals, sheets and toasts.
  Use the token curves, not invented or built-in weak easings.
- Never use `transition: all`, `scale(0)` entrances, `ease-in` on UI, or
  keyframes on rapidly triggered elements.
- `prefers-reduced-motion: reduce` keeps gentle opacity transitions and drops
  movement; it does not remove all comprehension aids.
- Hover motion is gated with `@media (hover: hover) and (pointer: fine)`.
- Every page must work at 375 px width without horizontal scroll. Primary
  actions stay reachable, text wraps or truncates, and touch targets stay
  usable on mobile.
