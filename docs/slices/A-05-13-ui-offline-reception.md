# A-05-13 UI code 3a: offline reception, store and actions

Status: Planned · Tier: T0 (offline sync, patient data on a device) · Branch: `feat/A-05-13-ui-offline-reception`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) criteria 18 (offline), 21–23, 26, 41 on the device · Requirements: SCH-31 to SCH-33 · Decisions: ADR-0031, OD-37, OD-170

After A-05-08, A-05-09, A-05-11 and A-05-14. Split from the original slice at A-05-01 checkpoint 3 (owner 2026-12-01: sixteen slices, each within the PR budget).

## Goal
When the internet drops, reception keeps today's queue working on the same device: registration with a provisional number, walk-ins, every queue action, with the offline banner and pending marks, and the outbox sent in order when the link returns.

## Plan
IndexedDB store (`idb`) of the branch's today from the snapshot and changes; persistent storage requested; the outbox engine from the spike moved into clinic-web (in order, same ids on retry, 401 keeps the queue); the queue screens read the local store when offline; each offline action as a command (contract table); the banner (time offline, pending count, syncing, «متصل»), «طباعة قائمة اليوم» in it (I10), pending marks on rows (I11), «ما يعمل دون اتصال» and the storage line (I12, I15); everything else says it needs the network.

Tests written first: the S1 scenario suite pointed at the real reception module (2 h offline on two devices, a degraded link with a cut mid-upload, token expiry, browser restart, tenant scoping, after midnight); Playwright offline walk-in against the real backend.
Estimated hand-written lines: ~2,800.

## From A-05-01
The offline banner states of `A05Board`, `A05Sync` `pending` and `syncing`, offline states of `A05WalkIn`; improvements 10, 11, 12, 15; spec criterion 41; contract rows of the offline snapshot, changes and commands.

## Stopped at
Not started.

## Evidence
- `verify` (full): —
- Scenario suite: —
- Reviewer and security reviewer findings: —
