# A-07-09 Attachments on the chart and the expense photo

Status: Merged ([#304](https://github.com/HussienALfajer/shifa/pull/304)) · Tier: T0 · Branch: `feat/A-07-09-attachments-and-expense-photo`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 2 (open on first attachment), 16 (timeline), 22, 25, 26, 28, 29 · Requirements: CLN-03 (attachments), CLN-14, CLN-15 · Decisions: OD-196, OD-231, OD-236

## Goal
Staff attach lab results, outside reports, film photos and other files to a chart (optionally a visit) on top of A-07-08's storage; reception uploads without reading; a wrong attachment is hidden with a reason, never deleted, and the owner restores it; A-06's expense takes a photo.

## Plan
1. Contracts — attachment (type, date, optional visit, thumbnail, «أُضيف بعد التوقيع», hidden with reason), gallery page, hide and restore; expense photo field.
2. Database — `attachment` (chart, file, type, date, visit, uploader, hidden state and reason), `cash_expense.photo_file_id`. FORCE RLS, isolation cases; the A-03 merge moves attachments.
3. API — attach after commit of an upload session (opens today's visit when the attachment names today's appointment), list and open (`clinical.notes.view`; `clinical.attachments.upload` alone sees only own uploads' names and state), hide by uploader or doctor with reason, owner lists hidden and restores (`clinical.setup.manage`), every open audited; timeline gains attachments; expense photo through the same upload (A-06's permission).
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of attach with types and dates, after signing marked, receptionist sees only own uploads and no clinical content, hide and restore with audit, owner-only hidden list, expense photo; route matrix; isolation cases; leak test (file names never logged).
Estimated hand-written lines: ~3,400; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): `GET /clinical/patients/:id/attach-context`, `POST /clinical/patients/:id/attachments`, the gallery with `includeHidden`, thumbnails, `PATCH /clinical/attachments/:id`, hide with the 24-hour window for the uploader (403 `hide_window_passed`), restore, the expense photo (`photoFileId` on A-06's expense, `PUT /billing/movements/:id/photo`, its link), the `clinical.attachment` signal.
- Spec criteria added: 53 (metadata corrected after upload, audited), 54 (who hides a file), 57 (a failed expense photo never blocks the expense; attached later until approval).
- Components: none (UploadRow and AttachmentThumb in A-07-10).

## As built (2026-12-23)
- **`attachment`** names its chart, its file (once), its type and date, perhaps a visit, who attached it and, when hidden, who, when and why. The files themselves stay the files module's; `StoredFiles.take()` hands one over once, for its purpose and chart.
- **Who** ([attachment-views.ts](../../apps/api/src/modules/clinical/attachment-views.ts)): `clinical.notes.view` sees every shown file; with `clinical.attachments.upload` alone (reception), one's own, without their visit, and opens none. Corrected by who attached it or a doctor treating the patient; hidden by the same, the first within 24 hours; taken back within ten seconds by who hid it; hidden ones seen and restored with `clinical.setup.manage` (and the owner's clinical switch on), never in a support session (OD-250). Off a signed visit, the uploader takes a file within 24 hours only (OD-249).
- **The visit:** a request without `visitId` goes to the visit of the patient's appointment in a room of the member's branch now, opened if it has none (criterion 2); null is the chart alone. A visit with a file is not empty; a hidden file does not count. A file joining a signed visit is marked, and never moves the visit's version.
- **Expense photo:** `cash_movement_photo`, a row beside the movement, instead of the planned `cash_expense.photo_file_id`: a cash movement is append-only. The newest photo is shown, earlier ones stay. A photo that is not there to take leaves the expense saved without one (criterion 57).
- **Audit:** `clinical.attachment_added`, `_changed` (before and after), `_hidden`, `_restored`, `_moved` (merge) on the attachment; `clinical.attachment_opened` on the chart, in its read log; `billing.expense_photo_attached` and `_opened` on the movement. A gallery with the hidden files says `hidden: included` in its read row; a write that changes nothing answers as a read, with its row. Ids and codes: never a file's name or a typed note.
- **Realtime:** `clinical.attachment` on the chart's own channel and on that of the visit concerned; the token takes `chartIds` as it takes `visitIds`.
- **Merge:** the other chart's attachments, hidden ones too, move to the kept chart and name the file they came from; the preview counts them.
- Migrations, both expand: `20261223100606_a07_attachments`, `20261223100613_a07_attachment_policies`. Rollback: drop the triggers, functions and policies and revoke the grants; the tables go with a later contract migration.
- Contract rows as built: see "As built, A-07-09" in the [contract](../specs/clinical/A-07-screen-contract.md).

## Stopped at
Merged (2026-12-23).

## Evidence
- `pnpm verify` (2026-12-23): every step green but one test of 2,456 in `apps/api`, the list of routes that answer bytes, which did not have the new thumbnail. The list was corrected and that file re-run alone, green; nothing else changed after the run but this file.
- Isolation suite: passes, with a case for each of the two new tables; the guards also as `shifa_app` and as the owner.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-23): nothing blocking. Fixed, each with a test unless said:
  - Medium: whoever uploaded a file could take it off a signed visit at any time (now within 24 hours, OD-249).
  - Low: attaching to an empty draft deleted at that moment (no test); a write that changes nothing answered without its read row; reception could tell from `afterSigning` that a visit was signed; a file hidden before the signing and restored after was not marked; the read log did not tell a gallery with the hidden files; an id's existence showed as 403 against 404; a support session listed hidden files (OD-250); a merge signals the old chart too; the audit of a change holds the mark before and after; texts corrected.
- Deferred to backlog: the approver finds no expense's photo from a list

## Notes for the next session
- A-07-14: thumbnails are `no-store` like every answer; keep them in memory while the gallery is open. An expense answered with `photo: null` after sending a `photoFileId` was saved without it: offer «أرفق الصورة لاحقًا».
- A form that shows `visitId: null` may send it back: it takes a file off no visit the member was not shown.
