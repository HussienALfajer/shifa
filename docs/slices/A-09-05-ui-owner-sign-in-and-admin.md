# A-09-05 UI code 1: components, the owner's WhatsApp, sign-in and admin

Status: In progress (part 1 built 2026-12-24) · Tier: T0 (authentication screens) · Branch: `feat/A-09-05-ui-owner-sign-in-and-admin` (a project thread uses its own)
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

## Stopped at
Part 1 done; parts 2 to 4 next.

## Notes for the next session
None.
