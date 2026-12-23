# A-07-16 UI code 6: the offline draft and the sign-out warning

Status: Planned · Tier: T0 (patient data on the device) · Branch: the thread's
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 27, 39, 43, 50, 55, 56, 58 · Requirements: CLN-32, CLN-37 · Decisions: ADR-0031, OD-17, OD-232, OD-233

Split from [A-07-15](A-07-15-ui-offline-draft-and-settings.md) on 2026-12-23: the settings screens depend on no parallel slice, while this part extends the chart (A-07-13) and the device's upload queue (A-07-14).

## Goal
A doctor who loses the connection keeps typing («غير متصل · حُفظ على الجهاز»), the text survives a reload and is sent on reconnect with its starting version (conflict as criterion 7); sign-out warns of unsent text and queued uploads, then deletes them or keeps them on the device.

## Plan
1. Check the drawings (`A07Extras`) and the contract's offline rows.
2. Web — IndexedDB draft store per visit (alongside A-05's store) encrypted with a key bound to the member, reconnect send, offline states for opening, vitals, diagnoses, phrases, signing, addenda and services; the sign-out warning extended (A-05-16's dialog); the same for the change of clinic and the idle end.
3. Flutter — none.
4. End-to-end — offline typing kept across a reload and sent on reconnect; the conflict when another device saved; sign-out deletes the draft; screenshots compared with the drawings.

Tests written first: store unit tests; page tests per state; the offline journey.
Estimated hand-written lines: ~2,500.

## Carried here
- From A-07-01: how the device key is bound to the member and when kept drafts are cleaned up is decided in this slice's plan (T0, security-reviewer).
- From A-07-11's review: until this slice, sign-out, «تبديل العيادة» and an idle session drop note text that is not saved yet without a question (the visit asks only when the page is left by navigation). `NoteSaver.unsaved` says whether there is any.
- From A-07-14: `uploadsWaiting` and `clearUploads` (`clinical/files/queue-store.ts`) for the warning; its upload store's key must be bound to the member too, and stores cleaned up by age.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
