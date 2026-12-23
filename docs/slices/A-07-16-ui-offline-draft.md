# A-07-16 UI code 6: the offline draft and the sign-out warning

Status: Merged ([#312](https://github.com/HussienALfajer/shifa/pull/312)) · Tier: T0 (patient data on the device) · Branch: the thread's
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 27, 39, 43, 50, 55, 56, 58 · Requirements: CLN-32, CLN-37 · Decisions: [ADR-0057](../adr/0057-device-key-for-what-waits-offline.md), OD-254, ADR-0031, OD-17

Split from [A-07-15](A-07-15-ui-offline-draft-and-settings.md) on 2026-12-23: the settings screens depend on no parallel slice, while this part extends the chart (A-07-13) and the device's upload queue (A-07-14).

## Goal
A doctor who loses the connection keeps typing («غير متصل · حُفظ على الجهاز»), the text survives a reload and is sent on reconnect with its starting version (conflict as criterion 7); sign-out warns of unsent text and queued uploads, then deletes them or keeps them on the device.

## Plan (built)
1. **API:** `GET /me/device-key` (`apps/api/src/modules/identity/device-key.ts`): the member's key in the session's clinic; refused to support.
2. **Device** (`packages/web-shell/src/clinical/device/`): `box.ts` seals a row, `key.ts` asks for the key, `store.ts` holds the notes and writes and clears old stores, `open-note.ts` keeps an open visit's text, `send-kept.ts` sends one row, `device.ts` runs the queue (one tab sends, a Web Lock), `provider.tsx` mounts it for the session. The upload queue uses the same key.
3. **Screens:** the visit's note, vitals (also from the queue card) and diagnoses offline; `tray.tsx`, what waits and what needs its member; `sign-out.tsx`, the warning before «خروج», before a change of clinic and at the idle end.
4. **Sign-out without a connection:** `src/owed-sign-out.ts`, `session.ts`, `router.tsx`.
5. **End-to-end:** `clinic-web-a07-offline.spec.ts`.

## Evidence
- Slice tests: `apps/api/test/identity/device-key.test.ts`; web-shell `a07-device` (store, key, queue), `a07-device-cleanup`, `a07-offline` (pages), `a07-owed-sign-out`.
- Journey: 4 passed against the built API and a real database: typed offline, kept unreadable on the disk, sent by itself on reconnect; the same section written on another device shows both texts; an offline sign-out closes the visit here and on the server at the next answer, another member sees nothing and the same doctor finds the text; send then leave, and delete after a second question. Axe clean in light and dark at 1280, 768 and 390 px.
- `verify`: every affected typecheck, lint and test was run once: 88 of 90 tasks passed. The other two were `web-shell` lint (two test files over 400 lines, one style error) and two API tests: `route-matrix` timed out in its setup while the rest ran beside it and passes alone; `signing` compared the branch's day with the UTC day and failed in the evening. Each was fixed and re-run by path; CI is the full gate.

## Decisions on screen
- **Kept rows open only for their member** (ADR-0057). Without a connection a reloaded page cannot ask for the key, so the text comes back when the line does.
- **A change of clinic** sends for up to 3 seconds, then leaves the rest on the device and says so.
- **The reception queue's changes (A-05)** keep their own dialog, which follows the clinical one when both have something.
- **The use of a phrase** is not counted offline: it is a hint for sorting, not worth a row.

## Found while building
- A sign-out without a connection left the session open on the server, and the next page load in that browser used it; and the page that was left stayed on the screen until the line came back. Both are older than A-07 and are fixed here.

- `apps/api/test/clinical/signing.test.ts` (A-07-07) failed when the branch's day was not the UTC one; it now takes the branch's day.
- `test/a07-upload.test.ts` asserted that the upload key cannot be exported; it now asserts that no key is stored at all.

## Reviews (one round each: `reviewer`, `security-reviewer`, `critic`)
Fixed, each with a test: the key was never asked for again after a second factor; words taken back after a lost answer were not sent; a late answer to a page that was left could delete the next page's row; a change of clinic went on while text was neither saved nor kept; other tabs stayed open after an offline sign-out; a slow sign-in could be sent back by the mark; a support answer cleared the mark; «احذفها» deleted before the second dialog was answered; a store of A-07-14, whose key lies beside its files, was left to age. From the critic: the delete question stands beside the list, the tray says which rows need a decision, kept vitals have names, the popover keeps its margin on a phone.
Left for later: `docs/backlog.md` "From A-07-16".

## Differences from the drawings
- The sentence on files says that viewing them needs the line and that an attached one waits on the device: the drawing said attaching stops, which A-07-14 changed.
- The offline banner does not say since when; kept vitals show no range marks (the server judges ranges); «احذف واخرج» has no icon.

## Notes for the next session
None: this is the last slice of A-07.
