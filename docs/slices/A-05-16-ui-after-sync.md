# A-05-16 UI code 3b: tickets «مؤقت», the day list and «بعد المزامنة»

Status: Planned · Tier: T0 (offline sync, patient data on a device) · Branch: `feat/A-05-16-ui-after-sync`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 15 («مؤقت»), 16 (not synced), 18 (tier 1 offline), 23–25, 42 on the device; offline print (SCH-30) · Requirements: SCH-30, SCH-34 · Decisions: ADR-0031, OD-37, OD-39, OD-170

After A-05-12 and A-05-13. Last slice of A-05. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
Offline tickets print «مؤقت», the A4 day list prints, the tier-1 screen keeps running offline, and after sync reception sees every remap and conflict, reprints changed tickets (one by one or all), and signs out only after a warning about unsent changes.

## Plan
Tickets «مؤقت» with provisional numbers and the offline token format; the A4 day list (SCH-30); the tier-1 window fed from the local store; «بعد المزامنة» (remaps with reprint and «إعادة طباعة التذاكر المتغيّرة», I14; conflicts in plain words with device and server times; duplicates referred to the owner; rows kept until «تمّت المراجعة», I16); sign-out with pending changes (AlertDialog) and the store deleted at sign-out; the expired-session state.

Tests written first: golden image of the «مؤقت» ticket; Playwright offline walk-in, sync with a remap and reprint against the real backend; a conflict after an online cancel; store deleted at sign-out.
Estimated hand-written lines: ~2,500.

Pilot gate (spec): the owner's 2-hour manual run on two devices (OD-37 checklist) and a real-printer run of both widths (OD-39) before the first pilot.

## From A-05-01
`A05Sync` `results`, `clean`, `signOut`, `expired`; the ticket «مؤقت» and «نسخة»; improvements 14, 16; spec criterion 42; contract rows of the after-sync lists.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Scenario suite: —
- Reviewer and security reviewer findings: —
