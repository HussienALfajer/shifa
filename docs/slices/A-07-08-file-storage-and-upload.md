# A-07-08 File storage: per-tenant encrypted bucket and resumable upload

Status: Planned · Tier: T0 (infrastructure, patient files) · Branch: `feat/A-07-08-file-storage-and-upload`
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

## Stopped at
Planned (2026-12-16).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Also run `pnpm verify:full` (it touches the test harness and the dev stack).
