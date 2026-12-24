# A-09-05 UI code 1: components, the owner's WhatsApp, sign-in and admin

Status: Planned · Tier: T0 (authentication screens) · Branch: `feat/A-09-05-ui-owner-sign-in-and-admin` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
None.
