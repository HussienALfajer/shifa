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
Built (2026-12-03, cloud session): web layer done and green; browser check, review and PR follow. Built on branch `claude/vigilant-ritchie-7m040u` (the cloud session's required branch name) instead of the branch above.

## Built
- `packages/web-shell/src/tickets/ticket-print.tsx`: `ticketView()` (contract `Ticket` → `Ticket` props: width, normal/«نسخة»/«مؤقت», the zone's times) and `printTicket()` (an off-screen frame with the app's styles, Vazirmatn 400/600/700 from `@fontsource/vazirmatn` loaded only there, `ticketPrintCss(width, max(60, ticketHeightMm))`, print, frame removed even when printing throws). Setup note: [`docs/process/ticket-printing.md`](../process/ticket-printing.md) (kiosk printing, driver paper size, test print).
- `src/waiting/public-frame.tsx`: what both public pages sit in (i18n, RTL, theme; no shell, router, query cache or session); `publicFetch()` on the own origin without cookies.
- `src/waiting/qr/qr-page.tsx` (`/q/<token>`): every `A05Qr` state, token checked before any read, rereads every `refreshSeconds` and on «تحديث», stops when over, `noindex, nofollow`, «اتصال بالعيادة».
- `src/waiting/tv/` (`/tv`): `tv-model.ts` (paging, fresh calls by the state's `now`, burn-in, scale), `screen-source.ts` (device read with `Authorization: Screen`, Centrifugo, polling 5 s after the socket drops, `live=true` every 60 s while it is up, «اختبار»), `tv-screen.tsx`, `tv-pairing.tsx` (code, its QR, poll every 3 s, new code on expiry, 429 waits 30 s), `tv-app.tsx` (device token in `localStorage`, revoked → pairing).
- `src/waiting/local-screen.tsx`: tier 1 over `BroadcastChannel` (`screenFromToday()`, `LocalScreenHost`, `openLocalScreen()`, `useLocalScreenOpen()`); mounting the host and «فتح الشاشة» on the board is A-05-11's.
- `apps/clinic-web/src/main.tsx` dispatches on the path to three dynamic entries (`@shifa/web-shell/tv`, `@shifa/web-shell/qr`, `./shell.tsx`), so `/tv` and `/q/` load no session code (criterion 47).
- `@shifa/i18n`: namespace `waitingRoom`.

## Locked test changes (OD-148)
- `apps/clinic-web/test/entry-chunks.test.ts`: the session-free markers `/screen/state` and `/public/queue/` were also in the shell chunk (the shell bundles the whole contracts package, which names every route), so they could not tell the chunks apart; replaced with `shifa.tv.deviceToken` and `noindex, nofollow`, which only the TV and QR entries carry. The leak assertions are unchanged.
- `packages/web-shell/test/a05t-ticket-print.test.tsx` and its support fixture: `Ticket.width` is the string `'58' | '80'` in the contract; the fixtures wrote numbers. Changed to strings; assertions unchanged.

## Found
- `PublicQueueStatus` and `Ticket` carry no time zone: the QR page shows times in the phone's zone; the print caller passes the branch zone from the day's read. Backlog.
- Tier 1: `QueueCard.lastCall` has no call id, so the reception synthesises `queueId:at:number`; the doctor's name on tier 1 ignores the branch's ticket-label setting. Backlog.
- `@fontsource/vazirmatn` 5.3.0 is OFL-1.1. `dependency-licences.json` exists only in `packages/ui`; web-shell has none, so the licence is recorded here and in the backlog.

## Evidence
- `verify` (fast): —
- Golden images and screenshots: —
- Reviewer findings: —
