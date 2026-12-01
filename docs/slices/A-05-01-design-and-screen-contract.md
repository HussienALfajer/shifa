# A-05-01 Design slice: every A-05 screen and the screen-to-API contract

Status: Planned · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-05-01-design-and-screen-contract`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md), section "Screens" (all of it), criteria 1–30 as seen on screen · Requirements: SCH-16 to SCH-34 (as the spec lists them), VOX-14, VOX-19, VOX-20, VOX-24 visual parts · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, OD-80, OD-163 to OD-173

First slice of A-05 (ADR-0047, ADR-0053): nothing of A-05 is built before its drawings, contract and kept improvements are approved. No product code, so it may run beside the A-04 UI code slices A-04-07 and A-04-08.

## Goal
The owner tests every A-05 screen in Play (arrival to done, a walk-in, an emergency, «التالي» from reception and from «دوري», a ticket of each width, the QR page in every state, the TV flash, pairing a screen, an hour offline with remaps and conflicts after sync), keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-05-02 to A-05-09 build and A-05-11 to A-05-13 draw from.

## Plan
**Research first** (ADR-0053): the repository's research on the reception day, queues, tickets, displays and offline work (`docs/research/README.md`; RN-06, RN-07, RN-11 and the S1, S3, S6 spike results), then Claude's own research where it is thin (clinic and bank queue systems, thermal ticket layouts, waiting-room display practice, offline banners, TV legibility at distance), cited in this file.

Every board as in A-04-01: Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components (RecordList with its queue tones, Drawer «wide», CalendarGrid, Segmented Control, Dialog, PageBanner); `--shifa-*` tokens and type styles only; clinic web's frame; Arabic RTL, light and dark; desktop 1440, tablet 1024, phone 390; TV 1280×720 and 1920×1080 dark; ticket 58 and 80 mm; synthetic names from `@shifa/testing` only; every state reachable; checked for literal colours, unknown tokens and hand-drawn copies before showing. Page "Proposals" of "Shifa Screens · Clinic web" (ADR-0049).

### Checkpoint 1 — reception day (owner approval, one screen at a time)
`A05Board` «الدور اليوم» (every state of the spec), `A05WalkIn` drawer, arrival in A-04's list view and appointment detail (history with times and devices), emergency, delay and move dialogs, no-show count in booking, detail and chart card, `A05Ticket` preview 58 and 80 mm (online, «مؤقت», reprint), offline banner and «بعد المزامنة» (none, pending, conflicts, duplicates), screen status strip.

### Checkpoint 2 — doctor, settings, TV and public page (owner approval)
`A05MyQueue` «دوري» (phone, tablet), `A05QueueSettings` «إعدادات الدور», `A05Screens` «الشاشات» (pairing code entry, expired code, offline screen, revoke), `A05Tv` waiting-room screen (numbers per doctor or room, call flash, last 5 calls, delay, pairing code screen, no shift, not connected, revoked, polling), `A05Qr` public page (waiting, called, done, cancelled, expired, not yet synced, error).

### Analysis (both checkpoints; Arabic board for the owner, English in the repository)
1. **Screen-to-API contract** `docs/specs/scheduling/A-05-screen-contract.md` in the A-04 form: each screen and state → route, request and response fields, every error and status and the screen's behaviour, permission, owning slice A-05-02 to A-05-09. The offline commands get their own table (command type, payload, result, remap, conflict code). The realtime channels and signal payloads are listed. No name, phone, note or file number in a URL, a signal, the screen or the public page.
2. **Existing API met by these screens** (A-04 appointments, lifecycle and calendar reads, A-03 search and registration, sessions): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once, each with its source, what it adds, lines and slice; kept ones added to the spec as numbered criteria.
4. **Where the unauthenticated pages live** (the TV screen and the QR page): proposed with its reasons (Claude's recommendation: unauthenticated routes of clinic-web in their own entry chunk, no session code loaded), for the owner to keep or change.
5. **Missing components** (candidates: doctor queue card, queue row with marks, big-number tile and call flash for the TV, ticket layout, offline banner, sync result list, pairing code input and display) on their own sheets with every state (ADR-0046).

### Checkpoint 3 — re-plan
`/slice-plan` re-estimates A-05-02 to A-05-13 with the contract and the kept improvements; each slice file gains a "From A-05-01" section with its contract rows and components. The owner approves the final count before A-05-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,400 in the repository (contract ~1,000 with the command table, spec amendments ~200, slice and roadmap updates ~200).

## Stopped at
Not started.

## Evidence
- Owner approval per checkpoint: —
- Design system check: —

## Notes for the next session
- The A-04 contract (`docs/specs/scheduling/A-04-screen-contract.md`) is the form to copy; A-04-01 is the model slice.
