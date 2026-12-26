# CloudVault — Legal and Compliance Checklist

Status: **Open — to do later.** Nothing in this document has been implemented yet.
Owner: product owner. Do not mark an item done without checking the real site.

This checklist records the legal-risk items requested on 2026-12-26. It is a
working list, not legal advice. A qualified lawyer should review the final
policies before launch.

## 1. Public legal pages (not built yet)

Add these pages and link them from the landing page, auth pages and footer:

- [ ] Privacy Policy (`/privacy`)
- [ ] Terms and Conditions (`/terms`)
- [ ] Cookie Policy (`/cookies`)
- [ ] Refund Policy (`/refunds`)

Each page must name the legal entity, contact address and effective date.
Remove any unsupported promise (for example "100% secure", "never lost",
"bank-grade", "unlimited"). Describe only what the product actually does.

## 2. Cookie consent

- [ ] Audit every cookie the site sets. Current known cookies are
  `cv_access`, `cv_refresh` and `cv_csrf`. They are strictly necessary for
  login and CSRF protection, so they normally do not need consent, but the
  Cookie Policy must list them.
- [ ] Decide whether a consent banner is required. Current code has **no**
  analytics, advertising or third-party tracking cookies, so a banner may not be
  required. Check the rules that apply in Kenya (Data Protection Act, 2019) and
  in the markets where users live (for example the EU ePrivacy Directive if EU
  users are served).
- [ ] If a consent banner is added, it must reject non-essential cookies by
  default, remember the choice, and allow withdrawal.

## 3. Data minimisation and form consent

- [ ] Review registration, login, profile, email change, upload and checkout
  forms. Collect only data the feature needs.
- [ ] Add explicit consent wording where required (for example accepting the
  Terms and Privacy Policy at registration, with links). Do not use pre-ticked
  boxes.
- [ ] Document the lawful basis and retention period for each data type:
  account, profile, avatar, files, Trash, payment records, logs, share access
  logs, notifications.
- [ ] Check the current account-deletion flow against the retention promises
  in the Privacy Policy (30-day purge job is still a Phase 9 item).

## 4. Refund and payment rules

- [ ] Write the Refund Policy for the mock/real subscription flow: billing
  cycle, cancellation, when a refund is allowed, how to request it, and the
  processing time. Prices are in KES.
- [ ] Confirm the policy matches the subscription rules in the PRD and the
  checkout UI. Do not promise refunds the product cannot perform.
- [ ] Keep mock payment clearly labelled as a test in development.

## 5. Analytics and third-party embeds

- [ ] Confirm there are no analytics or tracking scripts today. The current web
  client has none.
- [ ] Check external requests. `apps/web/index.html` loads Google Fonts, which
  sends the visitor's IP address to Google. Self-host the fonts before launch
  (already a PRD requirement) or disclose it in the Cookie/Privacy Policy.
- [ ] Check Lucide icons and other dependencies for licence compliance (ISC /
  MIT). Keep licence notices.
- [ ] Do not add third-party embeds (maps, videos, chats, ads) without a
  privacy review and consent where required.

## 6. Accessibility

- [ ] Keep WCAG 2.2 AA as the target (PRD §16.9). Run an axe check on landing,
  dashboard, files and pricing pages in CI.
- [ ] Check colour contrast for all text, buttons and status messages,
  including muted text and danger text on subtle backgrounds.
- [ ] Check every form is keyboard-friendly: logical tab order, visible focus,
  Enter submits, Esc closes dialogs, errors are announced.
- [ ] Use clear button labels ("Delete account", not "Submit"; "Move to Trash",
  not "OK").
- [ ] Add `alt` text to meaningful images. Decorative images use `alt=""`.
  File previews already use the file name as alt text; the avatar needs alt
  text too.
- [ ] Check motion respects `prefers-reduced-motion`.

## 7. Content and claims

- [ ] Remove fake reviews, testimonials, user counts, logos and statistics if
  any appear in mockups or landing content. Only show real data from the API.
- [ ] Remove unsupported claims (for example encryption strength, uptime SLA,
  certifications such as ISO/SOC 2, "enterprise", "zero-knowledge") unless the
  product truly meets them.
- [ ] Replace placeholder business details in mockups/footer (company name,
  registration number, address, phone, email) with real ones or remove them.
- [ ] Check copyright on all images, icons, fonts and mockup assets. Use only
  owned, licensed or generated assets; keep a licence record.

## 8. Local law and other risks

- [ ] Confirm which country's law governs (Kenya, given KES pricing) and list
  the applicable consumer and data-protection duties.
- [ ] Kenya Data Protection Act, 2019: registration as a data controller,
  privacy notice, data subject rights (access, correction, deletion,
  objection), breach notification, cross-border transfer rules.
- [ ] Consumer protection rules for subscriptions: clear pricing, renewal
  notice, easy cancellation, complaint contact.
- [ ] Check age limits and add a minimum-age statement if required.
- [ ] Keep a record of consent and policy versions.
- [ ] Add a DMCA / takedown contact if users can share public links.
- [ ] Check that uploaded content terms (acceptable use, prohibited files,
  user responsibility) are in the Terms.
- [ ] Review open-source licences and add a NOTICE/third-party licence file.
- [ ] Buy domain, trademark check on "CloudVault" name, and ensure no conflict.

## 9. When to do this

This is a launch-readiness task for the public pages and landing site. It can
be worked in parallel with Phase 5–9. Re-check this list before any public
release and before connecting a real payment provider.
