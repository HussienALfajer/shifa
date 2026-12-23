# A-07-14 UI code 4: «إرفاق ملف», resumable upload, gallery and viewer

Status: In review · Tier: T0 (patient files, upload queue on the device) · Branch: `feat/A-07-14-ui-attachments-and-upload`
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
Done (2026-12-23): every plan step.

## Evidence
- `pnpm verify` VERIFY_PENDING
- Isolation suite: n/a (no route, table or permission changed)
- Journey: `e2e/tests/clinic-web-a07-files.spec.ts`, 4 passed against the built API, a real database and a real Garage (`e2e/scripts/backend.ts` starts one): the line is cut after the first chunk, the files wait on the device, go on from 33 % and no chunk is sent twice; the doctor attaches on the visit and reads all; hide, «تراجع», and restore by the owner over the chart's live channel; an expense with its receipt. Axe clean in light and dark at 1280, 768 and 390 px.
- Reviewer findings fixed: REVIEW_PENDING
- Critic: CRITIC_PENDING
- Locked test changes: `a06-drawer.test.tsx` no longer asserts that an expense offers no photo (this slice brings it).

## Decisions on screen
- **The queue lives on the device, encrypted (OD-251):** each file in IndexedDB under an AES-GCM key of its own store that the page cannot export, one store per clinic and member. A file leaves the store when it is attached or removed. Signing out keeps it until the member is back; A-07-15 brings the warning and calls `uploadsWaiting()` and `clearUploads()` (`clinical/files/queue-store.ts`).
- **One tab sends at a time** (a Web Lock), the others show its progress. A file that the server refuses for good stops with its reason; an unanswered one is tried again by itself.
- **The visit offered (OD-252):** the open visit, else today's, else «زيارته الآن، إن كان في الغرفة», which the server resolves. A file that waited more than 15 minutes for the line goes to the chart alone: «الآن» is no longer true.
- **A PDF is shown by the browser's own reader (OD-253),** a page at a time; a browser without one offers «افتح في نافذة جديدة». No PDF library is shipped.
- **Reads are audited, so each is asked for once:** the gallery filters by type over one read; hidden files are a second one; the chart's visits are read only when a file names another visit or its form opens. After a change here or a signal there is one read again, 400 ms later. Thumbnails come as their cards near the screen and live in memory only.
- **An expense is never held by its photo:** it waits while the photo is on its way, and offers «احفظ دون الصورة» when it failed. The photo is not queued on the device.

## Differences from the drawings
- «الملفات» is a tab of the chart, between «التاريخ المرضي» and «المواعيد»; a member who attaches without reading sees what they attached there, by name, and opens details only.
- The viewer's sides follow Arabic: the left arrow is the next file.
- An enlarged picture is a region the keyboard scrolls; its arrows move the picture, not the list.
- Small upright pictures under 2 MB go as they are, without another loss of quality.

## Notes for the next session
A-07-15: the sign-out warning (`uploadsWaiting`, `clearUploads`). A future content security policy must allow `blob:` for images and frames (backlog, security headers).
