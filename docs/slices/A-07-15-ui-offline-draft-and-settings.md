# A-07-15 UI code 5: offline draft, sign-out warning, clinical settings and clinical lists

Status: Planned · Tier: T0 (patient data on the device) · Branch: `feat/A-07-15-ui-offline-draft-and-settings`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criterion 27; screens «الإعدادات السريرية» and admin «القوائم السريرية» · Requirements: CLN-32, CLN-37 · Decisions: ADR-0031, OD-17, OD-232, OD-233

## Goal
A doctor who loses the connection keeps typing («غير متصل · حُفظ على الجهاز»), the text survives a reload and is sent on reconnect with its starting version (conflict as criterion 7); sign-out warns of unsent text and queued uploads, then deletes them; the owner edits ranges and the unsigned period; the super admin enables a reviewed diagnosis list.

## Plan
1. Check the drawings and contract rows against A-07-02, A-07-03 and A-07-04's admin routes.
2. Web — IndexedDB draft store per visit (alongside A-05's store, cleared at sign-out), reconnect send, offline states for opening, signing, addenda and services; sign-out warning extended (A-05-16's dialog); «الإعدادات السريرية»; admin web «القوائم السريرية» (versions, review metadata, enable).
3. Flutter — none.
4. End-to-end — browser test: offline typing kept across reload and sent on reconnect; conflict shown when another device saved; sign-out deletes the draft; screenshots compared with the drawings.

Tests written first: store unit tests; page tests per state; the offline journey.
Estimated hand-written lines: ~3,300.

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
