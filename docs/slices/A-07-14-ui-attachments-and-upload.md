# A-07-14 UI code 4: «إرفاق ملف», resumable upload, gallery and viewer

Status: Planned · Tier: T0 (patient files, upload queue on the device) · Branch: `feat/A-07-14-ui-attachments-and-upload`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens «إرفاق ملف», gallery, viewer, expense photo; criteria 22–26, 27 (queued uploads) on screen · Requirements: CLN-14, CLN-15 · Decisions: OD-196, OD-231, OD-236

## Goal
Reception photographs a lab paper and uploads it with progress; a cut connection resumes from the last chunk and an offline upload waits on the device; viewers browse the gallery and open images and PDFs; a wrong attachment is hidden «أُرفق خطأً» and the owner restores it; «صندوقي»'s expense takes a photo.

## Plan
1. Check the drawings and contract rows against A-07-08 and A-07-09.
2. Web — upload client (resize to 2560 px long side, thumbnail, chunks, resume, IndexedDB queue with retry, refused HEIC), «إرفاق ملف» dialog with every state, gallery and viewer (image zoom, PDF pages through the browser, «أُضيف بعد التوقيع», hidden items for the owner), timeline attachments, expense photo in A-06's dialog; short-lived links fetched on open, never stored.
3. Flutter — none.
4. End-to-end — journey: attachment upload with a cut (network blocked mid-upload, resumed) → doctor opens it; hide and restore; screenshots compared with the drawings.

Tests written first: unit tests of chunking, resume offset and resize; page tests per state (progress, queued, failed, too large, unsupported, no permission); the journey.
Estimated hand-written lines: ~4,300 (two checkpoints: «إرفاق ملف» with the queue and tray, then gallery and viewer); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «إرفاق ملف» with the upload protocol on the client (ten files, resize and rotate, the device queue, the tray), «المعرض والعارض» (thumbnails, viewer with previous and next, metadata edit, hide, restore), the expense photo in «صندوقي».
- Spec criteria on screen: 52, 53, 54, 55, 57.
- Components: UploadRow, AttachmentThumb (A-07-10).

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: n/a
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
—
