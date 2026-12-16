# A-07-09 Attachments on the chart and the expense photo

Status: Planned · Tier: T0 · Branch: `feat/A-07-09-attachments-and-expense-photo`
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

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
