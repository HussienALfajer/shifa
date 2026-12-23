# A-07-14 UI code 4: «إرفاق ملف», resumable upload, gallery and viewer

Status: Merged ([#308](https://github.com/HussienALfajer/shifa/pull/308)) · Tier: T0 (patient files, upload queue on the device) · Branch: `feat/A-07-14-ui-attachments-and-upload`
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
- `pnpm verify` all green on the final tree (fast, affected since `origin/main`)
- Isolation suite: n/a (no route, table or permission changed)
- Journey: `e2e/tests/clinic-web-a07-files.spec.ts`, 4 passed against the built API, a real database and a real Garage (`e2e/scripts/backend.ts` starts one): the line is cut after the first chunk, the files wait on the device, go on from 33 % and no chunk is sent twice; the doctor attaches on the visit and reads all; hide, «تراجع», and restore by the owner over the chart's live channel; an expense with its receipt. Axe clean in light and dark at 1280, 768 and 390 px.
- Reviewer findings fixed: independent review, 2 blocking and 7 others: the queue asks whose session answers before a file begins and before it believes a refusal (`queue-owner.ts`); 502, 503 and 504 are a cut line, never a file's failure; a file removed after its answer was lost says that it may be in the chart; one unreadable file stops itself alone; «عدّله شخص آخر» stays over the newer form; the timeline is read once for files attached together, and only while it is shown; the tab that chose the files says when they are in; a second start is counted apart. Security review, 3 medium and 2 low: M1 is the session check above (a small race remains until the server is told the expected member, backlog); M2 the browser asks before a link in a PDF takes the tab; L1 a PDF opens in its own window only where there is no reader; L2 a small picture that carries its place or device is drawn again
- Deferred: M3, the member-bound key and the clean-up by age → A-07-16, the offline slice split from A-07-15 (its notes); pdf.js and the expected member on the upload routes → backlog, "From A-07-14"
- Critic: one round, 10 claims, 9 fixed (the patient's name in the viewer, details and buttons on a phone, the waiting files over the gallery, the date hint, a tall picture's frame, one-line initials, three texts); the shared dialog's margin on a phone → backlog
- Locked test changes: `a06-drawer.test.tsx` no longer asserts that an expense offers no photo (this slice brings it); `a07-attach.test.tsx`: the wording of the visit offered to a patient in the room («زيارته الآن، إن كان في الغرفة»); `a07-gallery.test.tsx`: the hide text names the patient's file, no window button beside a reader; `a07-upload.test.ts`: 503 is a cut line.

## Decisions on screen
- **The queue lives on the device, encrypted (OD-251):** each file in IndexedDB under an AES-GCM key of its own store that the page cannot export, one store per clinic and member. A file leaves the store when it is attached or removed. Signing out keeps it until the member is back; A-07-16 brings the warning and calls `uploadsWaiting()` and `clearUploads()` (`clinical/files/queue-store.ts`).
- **One tab sends at a time** (a Web Lock), the others show its progress. A file that the server refuses for good stops with its reason; an unanswered one is tried again by itself.
- **The visit offered (OD-252):** the open visit, else today's, else «زيارته الآن، إن كان في الغرفة», which the server resolves. A file that waited more than 15 minutes for the line goes to the chart alone: «الآن» is no longer true.
- **A PDF is shown by the browser's own reader (OD-253),** a page at a time; a browser without one offers «افتح في نافذة جديدة». While one is open the browser asks before the tab is left. No PDF library is shipped.
- **Reads are audited, so each is asked for once:** the gallery filters by type over one read; hidden files are a second one; the chart's visits are read only when a file names another visit or its form opens. After a change here or a signal there is one read again, 400 ms later. Thumbnails come as their cards near the screen and live in memory only.
- **An expense is never held by its photo:** it waits while the photo is on its way, and offers «احفظ دون الصورة» when it failed. The photo is not queued on the device.

## Differences from the drawings
- «الملفات» is a tab of the chart, between «التاريخ المرضي» and «المواعيد»; a member who attaches without reading sees what they attached there, by name, and opens details only.
- The viewer's sides follow Arabic: the left arrow is the next file.
- An enlarged picture is a region the keyboard scrolls; its arrows move the picture, not the list.
- Small upright pictures under 2 MB go as they are, without another loss of quality, unless they carry their place or device.

## Notes for the next session
A-07-16: the sign-out warning (`uploadsWaiting`, `clearUploads`). A future content security policy must allow `blob:` for images and frames (backlog, security headers).
