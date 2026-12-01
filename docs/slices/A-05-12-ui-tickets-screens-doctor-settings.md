# A-05-12 UI code 2a: tickets, the public QR page and the waiting-room screen

Status: Planned · Tier: T1 · Branch: `feat/A-05-12-ui-tickets-screens-doctor-settings`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) screens ticket, public QR page, waiting-room screen; criteria 14–19, 40, 45–47 on screen

After A-05-05 to A-05-07 and A-05-10; may run beside A-05-11 if their files do not meet. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Tickets print at 58 and 80 mm from the browser; the patient's QR page shows their place; the waiting-room screen runs as a second window (tier 1, `BroadcastChannel`) or on a paired device (tier 2, Centrifugo with polling).

## Plan
Contract rows of the ticket, `A05Qr` and `A05Tv` checked against the built API first; the ticket HTML page sized to the roll (Vazirmatn, Western digits, the 10 mm tear-off block), reprint, a kiosk-printing setup note; the public page `/q/<token>` (every state, 20 s refresh, `noindex`, no session code loaded, «اتصال بالعيادة», I22); the TV `/tv` at 1280×720 and 1920×1080, dark: columns with waiting counts (I23), paging past four (I24), call flash and queue, last 5 calls, pairing code with its QR (I19), not connected, polling, no shift, revoked, burn-in shift (I25), the test flash «اختبار» (I9, TV side); both pages as their own entry chunks (criterion 47).

Tests written first: golden images of both ticket widths (normal and «نسخة»); a browser print run; page tests; Playwright: QR page states, tier-1 window following reception, polling with WebSocket blocked, screen and QR leak checks in the DOM; axe; screenshots compared with the drawings.
Estimated hand-written lines: ~3,200.

## From A-05-01
Screens `A05Tv` (10 states, both sizes), `A05Qr` (11 states), the ticket (`A05SheetTicket`); improvements 9 and 19 (TV side), 22–25; spec criteria 40, 45–47; contract sections TV and public page.

## From A-05-10
Components ready in `@shifa/ui`: `Ticket` with `ticketPrintCss(width, ticketHeightMm(ticket))` for the page's `@page` rule (two lengths: `80mm auto` is invalid and Chrome drops it), `TvColumn`, `CallFlash` (shows one call, reports `onDone(id)`, never shows an id twice; the screen keeps the queue and drops calls older than 60 s), `PairingCode`, `QrCode` `printSize`. TV sizes scale by one unit: `tv-720` on the screen's root for 1280×720; each TV component carries its own dark scope. The ticket names the `font-print` family (Vazirmatn first): the print page loads Vazirmatn itself (`@fontsource/vazirmatn`, licence in `dependency-licences.json`, ADR-0034), or the ticket prints in Shifa Sans Arabic.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Golden images and screenshots: —
- Reviewer findings: —
