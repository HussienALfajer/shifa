# A-09-05 UI code 1: components, the owner's WhatsApp, sign-in and admin

Status: Done (#342, #348, 2026-12-25) · Tier: T0 (authentication screens) · Branch: `feat/A-09-05-ui-owner-sign-in-and-admin` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 5, 6, 13, 14, 24–27, 29–35, 45, 46, 48–51, 57, 58 on screen · Decisions: ADR-0046, ADR-0047, OD-267
Needs: A-09-03. Can run beside A-09-04.

## Goal
The owner links the clinic's WhatsApp, prints the poster and edits the texts; a member recovers a password from their own phone; the super admin sees which clinics need attention.

## Plan
**Part 1: components** in `packages/ui` from `A09SheetComponents`: MessageState, MessageBubble, MessageTaskRow, NoticeItem, NoticeBell (`/ui-component`).
**Part 2: the owner.** «واتساب العيادة», «الملصق والبطاقة» (print templates A4 and A5), «الرسائل والتذكيرات» with the editor.
**Part 3: accounts.** «نسيت كلمة المرور», «توثيق رقمي», invitations in the chooser: QR first on a computer, the button first on a phone.
**Part 4: admin web.** The clinic's «الرسائل» tab with UsageChart, «واتساب المنصة».

Tests written first: components with axe and RTL; each state against the approved drawing; the QR gone from the page and memory when linked or left; the editor refuses with the server's function; poster goldens; journeys against the real backend and fake WAHA: link → opt-in, forgotten password with TOTP.
Estimated hand-written lines: ~9,000 (above ADR-0032 by the owner's choice, OD-269).

## From A-09-01
Boards `A09WhatsApp`, `A09Poster`, `A09Events`, `A09Forgot`, `A09Account`, `A09Chooser`, `A09SheetComponents`, `A09ClinicMessaging`, `A09Platform`.

## Part 1: the components (2026-12-24)
In their own PR so that A-09-06 can start beside parts 2 to 4. MessageState, MessageBubble, MessageTaskRow, NoticeItem and NoticeBell are exported from `@shifa/ui` (`src/messaging.ts`), with stories, gate tests in both directions and their part of the design-system bundle. What the sheet left open:
- MessageState takes `reason` (a line under it) and `label` (another word for the same state).
- MessageBubble draws its own sunken pane, and `note` is the line above the bubble («كما تصل إلى المريض · بيانات تجريبية»).
- MessageTaskRow: `offline` stands beside the state, so a patient who stopped the messages is offered no WhatsApp offline either; offline, what the server has to hear waits and the call goes on. The call is a `tel:` link (`callHref`), `why` is the badge that says why the row waits, and an action whose callback is not given is not drawn (the contract's `allowed`).
- A phone: the component keeps the hour's column and the button's own width, as the sheet; `A09Tasks` on a phone draws «افتح واتساب» at full width. A-09-06 decides with its list.
- NoticeItem's link has its own words (`link.label`), so a row holds no nested control; a count over 99 is «+99».

The poster and card template (A4 and A5) is in the same PR: `posterHtml` in `@shifa/print-templates`, with goldens. Its phone comes in as it is read (the API answers E.164: format it first).

Review: one blocking finding (offline was a state of its own) and four small ones, all fixed.

## Parts 2 to 4: the screens (2026-12-24)
- **Owner** (`packages/web-shell/src/messaging/`): `/settings/whatsapp` with the linking (risk text, QR, waiting, linked), the trial message, unlinking and resuming, opt-in figures; `/settings/whatsapp/poster` (A4, A5, the card on the screen); `/settings/messages` with the switches and the editor, whose preview and refusals come from the function the server uses.
- **Accounts:** `/forgot-password`, linked from sign-in on the clinic app only; «توثيق رقمي» in My account; invitations in the chooser. `proof.tsx` is the one way a phone is proven; A-09-06 uses it at the desk.
- **Admin web:** the clinic's «الرسائل» tab (`/clinics/$id?tab=messages`), «واتساب المنصة» with the stop of all sending.
- The link QR, the codes, the numbers typed and the passwords live in component state: never in the query cache, a URL or storage. Nobody in a support session sees the QR or the poster.
- The page never says whether a number has an account before the phone is proven; an owner, a super admin and a number without an account read the same page.

## Evidence
- Page tests: `packages/web-shell/test/a09-*` (contract, WhatsApp, events, proof, admin, review), with the chooser's and the admin tabs' tests extended.
- Journeys: `e2e/tests/clinic-web-a09-messages.spec.ts`, six, against the built API, a real database and two fake gateways whose webhooks are the real ones: platform number linked; clinic linked and a patient opted in by writing; trial, poster and texts; phone verified; password recovered with a second factor behind it, the owner sent elsewhere; the clinic stopped by administration and the phone logged out. axe clean in light and dark at 390, 768 and 1280 px.
- Each screen compared with its approved drawing, state by state.

## Review of parts 2 to 4
`reviewer`, `security-reviewer` and `critic` (2026-12-24). Fixed, with tests in `a09-review.test.tsx`:
- Security: a clinic switched in another window could put its linking QR or its number under this clinic's name; each answer is now used only once the session is still this clinic's. A number changed while its code was asked for could show the first number's code beside the second.
- Blocking: the owner's page did not poll without a socket, nor leave a pause by itself; a verified member of one clinic had no way to the invitations (the header's switcher now leads to `/choose`); the editor could not save after a `stale`.
- A trial is followed until it arrived or failed; refusals read the state again; the poster never shows the number of before; a plan without WhatsApp has its own words; the fixtures take the server's own limits.
- Look: the QR overflowed its pane and «حسابي» was squeezed on a tablet; the clinic's last tabs were out of sight on a phone; no room is shown while nothing may be sent; the sample's date is tomorrow's, worked out by the server (it was a fixed date, also in the trial that is really sent); a booking at night is told in the morning; saving in the editor comes into view on a phone; phone numbers stay on one line.

Not changed: see the backlog, and A-09-06 for reception's way to the poster.

## Notes for the next session
A-09-06 reuses `messaging/text.ts`, `proof.tsx`, `opt-in-card.tsx` and `useOptIn`, and `e2e/support/phone.ts` for a patient who writes.
