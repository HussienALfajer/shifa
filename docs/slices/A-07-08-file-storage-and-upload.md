# A-07-08 File storage: per-tenant encrypted bucket and resumable upload

Status: Merged ([#303](https://github.com/HussienALfajer/shifa/pull/303)) · Tier: T0 (infrastructure, patient files) · Branch: `feat/A-07-08-file-storage-and-upload`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 23, 24 (and the upload limits of "Money, abuse and privacy") · Requirements: CLN-14, CLN-15 · Decisions: ADR-0021, ADR-0035, OD-231, OD-237; new ADR-0054 (the encryption mechanism)

## Goal
The platform's first file storage: one Garage bucket and key per tenant, objects encrypted with a per-tenant key and never publicly readable, chunked uploads that resume from the last confirmed chunk, type checked by content, files served only through the API by links valid at most 5 minutes.

## Plan
0. ADR-0054 first (checkpoint, owner approval): encryption in the API, chosen by the owner at the plan (OD-237): each object (and each staged chunk) encrypted with AES-256-GCM under its own data key, the data key wrapped by the tenant's 256-bit key held with the platform secrets as ADR-0035 (never in the database or the repository), Garage never sees plaintext; streaming segment format for large files, key ids for rotation, the not-plaintext check.
1. Contracts — upload session (create with declared type and size, chunk PUT with offset and hash, status for resume, commit), file link answer; errors `file_too_large`, `file_type_unsupported`, `upload_rate_limited`, `upload_expired`.
2. Database — `stored_file` (tenant, object key, content type by sniffing, size, hash, thumbnail object, uploader) and `upload_session` (chunks confirmed, expiry). FORCE RLS, isolation cases.
3. API and infra — Garage in the dev and test stack (Testcontainers) and provisioning of a tenant's bucket and key (clinic create, and a backfill for existing clinics); `@shifa/storage` (S3 client pinned, per-tenant credentials, envelope encryption per ADR-0054); staging chunks encrypted with a TTL cleaner and a per-tenant quota (ADR-0035); content sniffing (JPEG, PNG, WebP, PDF magic bytes; HEIC refused); 20 MB, 50 per chart per day, rate limit per member; link route that checks permission at request time, streams the object and audits the open; no file name in a URL or a log.
4. Web — none (the uploader with resume is A-07-14).
5. Flutter — none.
6. End-to-end — none.

Tests written first: storage tests (another tenant's key cannot read the bucket, a stored object is not plaintext, wrong key fails); API tests of resume after a cut chunk, duplicate chunk idempotent, sniffing beats the name, size and daily limits, link expiry at 5 minutes, open audited; route matrix; isolation cases; leak test.
Estimated hand-written lines: ~4,400 (three checkpoints: ADR, storage package and provisioning, upload routes); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): the upload protocol steps 1–6 (`POST /files/uploads` with `purpose` `attachment` or `expense_photo`, chunks with `Upload-Offset` and 409 `offset_mismatch`, resume, commit with sniffing, HEIC refused, `checksum_mismatch`, 5-minute links, `attachments_daily_limit`, `rate_limited`), the file name only in bodies and encrypted metadata.
- Spec criteria added: none beyond 63 (no file name in a URL).
- Components: none.

## As built (2026-12-23)
- **Encryption** (ADR-0054, `packages/storage`): a data key per file, wrapped by the clinic's key, which is derived from a root key kept with the platform secrets. Files are at most 20 MB, so a file is sealed in memory at commit, in segments of 1 MiB, and decrypted a segment at a time when opened. The owner approved encryption in the API (OD-237); deriving the clinics' keys from one root key ring was decided in this slice.
- **Bucket and Garage key** are made with the clinic's first upload, not at its creation, so existing clinics need no backfill and a storage outage does not stop a sign-up.
- **Upload:** chunks of 1 MiB, each sealed and staged; at commit the whole file's hash, its type by content, the image's or the PDF's readability and the thumbnail (320 px) are checked. The chunk carries no hash of its own: the seal covers it at rest and the file's hash is checked at commit.
- **Limits:** 20 MB a file, 50 a chart in 24 hours, 60 starts a member in ten minutes, and bytes sent that nothing uses yet: 300 MB a member, 1.2 GB a clinic. Two commits run at once per process, taking turns between clinics.
- **Opening:** a signed link for one person of one clinic, five minutes; opening asks again for a role that reads such files. The file is decrypted and sent a segment (1 MiB) at a time, eight at once for a member. `StoredFiles` makes it; the routes that ask who may, and their audit rows, come with what they open: A-07-09.
- **Permission:** `files.use` (every clinic role) opens the upload routes; the purpose then asks for `clinical.attachments.upload` or `billing.cash.session`.
- **Local stack:** `pnpm storage:up` ([file-storage](../process/file-storage.md)). Tests start their own Garage.
- Migrations, both expand: `20261223082537_a07_files`, `20261223082538_a07_files_policies`. Rollback: drop the triggers, functions and policies and revoke the grants; the tables go with a later contract migration.
- New dependencies: `sharp` 0.35.6 (Apache-2.0; its prebuilt libvips is LGPL-3.0, loaded as a separate library), `aws4fetch` (MIT).
- Contract rows as built: see "As built, A-07-08" in the [contract](../specs/clinical/A-07-screen-contract.md).

## Stopped at
Merged (2026-12-23, #303).

## Evidence
- `pnpm verify:full` (2026-12-23): every step green but one test of 2,440 in `apps/api`, a list of a role's permissions that did not have the new `files.use`. The list was corrected and that file re-run alone, green; nothing else changed after the run but this file.
- Isolation suite: passes, with a case for each of the three new tables; the guards also as `shifa_app` and as the owner.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-23): one high finding, reported by both. Fixed, each with a test unless said:
  - High: one crafted PDF stalled the process for seconds, or made a commit answer 500 again and again. The page count is now read in bounded steps (`pdf-pages.ts`).
  - Medium: a commit or a chunk beside a merge of its chart could deadlock (the guard asks for the chart only when it changes); one member could hold every clinic's commits back; opening held whole files in memory without a limit; committed files nothing uses counted in no limit; the page count could be a child node's; `take()` did not compare the chart; no test of a commit that meets a cancel or an outage.
  - Low: images that must be held whole are limited; an old link asks for the role again; a file whose root key is gone can still be removed; a cancel repeats a removal cut short; a chunk that arrives after the end is removed (no test); `fileUploadCancel` declares 503; the texts corrected.
- Deferred to backlog: the generated Dart methods for raw bytes, uplinks below about 100 kbit/s, objects without a row

## Notes for the next session
- A-07-09: `StoredFiles.take()` names the chart; `link()`, `thumbnail()` and `nameOf()` check nothing about the caller, so each route that uses them needs its permission, "my patients only" and an audit row. `FileLink` needs a response fixture with the first route that answers it.
- A-07-14: chunks of `chunkSize`, one at a time; on 503 and 429 the file stays queued.
