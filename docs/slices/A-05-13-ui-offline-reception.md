# A-05-13 UI code 3: offline reception

Status: Planned · Tier: T0 (offline sync, patient data on a device) · Branch: `feat/A-05-13-ui-offline-reception`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 15 («مؤقت»), 16 (not synced), 18 (offline), 21–26 on the device; offline banner and «بعد المزامنة» · Requirements: SCH-30 to SCH-34 · Decisions: ADR-0031, OD-37, OD-170

After A-05-08, A-05-09, A-05-11 and A-05-12. Last slice of A-05.

## Goal
When the internet drops, reception keeps today's queue working on the same device (registration with a provisional number, walk-ins, every queue action, tickets «مؤقت», the day list, the tier-1 screen) and syncs without loss, showing every remap and conflict with reprint.

## Plan
### Part 1 — store and outbox (checkpoint)
IndexedDB store (`idb`) of the branch's today from the snapshot and changes; persistent storage requested; the outbox engine from the spike moved into clinic-web (in order, same ids on retry, 401 keeps the queue, sign-out warns then deletes); the queue screens read the local store when offline.
### Part 2 — offline actions and after sync
Each offline action as a command; offline banner (time offline, pending count, «متصل»); offline tickets «مؤقت» and the A4 day list (SCH-30); the tier-1 screen offline; «بعد المزامنة» (remaps with reprint, conflicts, probable duplicates for the owner); everything else says it needs the network.

Tests written first: the S1 scenario suite pointed at the real reception module (2 h offline on two devices, degraded link with a cut mid-upload, token expiry, browser restart, tenant scoping, after midnight); golden image of the «مؤقت» ticket; Playwright offline walk-in and reprint against the real backend; store deleted at sign-out.
Estimated hand-written lines: ~5,000 (part 1 ~2,400, part 2 ~2,600), above the budget unless the owner splits it.

Pilot gate (spec): the owner's 2-hour manual run on two devices (OD-37 checklist) and a real-printer run of both widths (OD-39) before the first pilot.

## From A-05-01
Screens: the offline and sync banners, `A05Sync`, offline walk-ins and tickets «مؤقت», the tier-1 window offline; improvements 10, 11, 12, 14, 15, 16; criteria 41, 42.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~5,000 + improvements ~300 = **~5,300**, over the budget (see the re-plan in A-05-01).

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Scenario suite: —
- Reviewer and security reviewer findings: —
