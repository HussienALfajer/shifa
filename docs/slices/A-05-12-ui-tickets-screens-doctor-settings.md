# A-05-12 UI code 2: tickets, QR page, waiting-room screen, «دوري» and settings

Status: Planned · Tier: T1 · Branch: `feat/A-05-12-ui-tickets-screens-doctor-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens ticket, public QR page, waiting-room screen, «دوري», «إعدادات الدور», «الشاشات»; criteria 10, 14–19, 29 on screen

After A-05-04 to A-05-07 and A-05-10; may run beside A-05-11 if their files do not meet.

## Goal
Tickets print at 58 and 80 mm from the browser; the patient's QR page shows their place; the waiting-room screen runs as a second window (tier 1, `BroadcastChannel`) or on a paired device (tier 2, Centrifugo with polling); doctors call from «دوري»; the owner sets the queue and pairs screens.

## Plan
### Part 1 — ticket, QR page, waiting-room screen (checkpoint)
The ticket HTML page sized to the roll (Vazirmatn, Western digits, S3 tear-off block), reprint, a kiosk-printing setup note; the public QR page (every state, 20 s refresh, `noindex`, no session code loaded); the TV screen at 1280×720 and 1920×1080, dark, call flash, last 5 calls, pairing code screen, not connected, revoked, polling.
### Part 2 — «دوري» and settings
«دوري» on phone and tablet (every state), «إعدادات الدور», «الشاشات» (add, pair, rename, choose doctors or rooms, revoke, offline screen).

Tests written first: golden images of both ticket widths (online); a browser print run; page tests; Playwright — QR page states, tier-1 window following reception, pairing and revoke, polling with WebSocket blocked, screen and QR leak checks in the DOM; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~5,400 (part 1 ~3,000, part 2 ~2,400), above the budget unless the owner splits it.

## From A-05-01
Screens `A05MyQueue`, `A05QueueSettings`, `A05Screens`, `A05Tv` (`/tv`, tier 1 and tier 2), `A05Qr` (`/q/<token>`), the ticket print; improvements 17–25; criteria 40, 43–47.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~5,400 + improvements ~400 = **~5,800**, over the budget (see the re-plan in A-05-01).

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Golden images and screenshots: —
- Reviewer findings: —
