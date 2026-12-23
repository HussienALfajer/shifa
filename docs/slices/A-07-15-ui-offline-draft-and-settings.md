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
Estimated hand-written lines: ~4,300 (two checkpoints: the device store, offline note, vitals and diagnoses and the sign-out warning, then «الإعدادات السريرية» and admin «القوائم السريرية»); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): every offline row (note, diagnoses, vitals, phrases, history read-only, files not viewable), the sign-out warning with the member-bound device key, «الإعدادات السريرية» (sample tile, change log), admin web «القوائم السريرية» (four tabs, versions, review, diff, enable, hide).
- Spec criteria on screen: 27, 43, 55, 56, 58, 60, 61.
- Plan decision carried from checkpoint 3: how the device key is bound to the member and when kept drafts are cleaned up is decided in this slice's plan (T0, security-reviewer).
- Components: VitalTile, DecimalField (A-07-10).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
- From A-07-14's security review (M3), part of this slice: the waiting files' store (`shifa-uploads:*`, `clinical/files/queue-store.ts`) keeps its AES key beside the files, so anyone at that browser profile can read them, signed in or not, and nothing removes a store whose member never comes back. The member-bound key and the clean-up by age cover this store too, not only the drafts; then correct OD-251 and `docs/compliance/data-handling.md`.
- From A-07-11's review: until this slice, sign-out, «تبديل العيادة» and an idle session drop note text that is not saved yet without a question (the visit asks only when the page is left by navigation). `NoteSaver.unsaved` says whether there is any.
