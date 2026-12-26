# File storage (Garage)

Status: current · Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md) criteria 23, 24 · Requirements: CLN-14, CLN-15 · Decisions: [ADR-0054](../adr/0054-patient-files-encrypted-in-the-api.md), [ADR-0035](../adr/0035-imaging-storage-upload-and-edge-push.md) · Slice: [A-07-08](../slices/A-07-08-file-storage-and-upload.md)

The clinics' files (attachments, expense photos) are in Garage, one bucket and one Garage key per clinic. The API encrypts each file before it leaves the process and decrypts it when it is opened: Garage never holds a readable byte or a file's name.

## How it fits together
| Piece | Where | What it does |
|---|---|---|
| Encryption and clients | `packages/storage` | The key ring (`STORAGE_ROOT_KEYS`), the sealed object format, Garage's S3 and admin calls, the signed links. |
| Upload | `apps/api/src/modules/files/uploads.service.ts` | Start, chunks of 1 MiB, resume, commit (hash, type by content, thumbnail), cancel. Limits in `FILE_RULES` (`@shifa/contracts`) and `UPLOAD_LIMITS`. |
| Use | `StoredFiles` of the same module | `take()` a committed file for an attachment or an expense, `link()` to open it for five minutes, `thumbnail()`, `named()` for files with their names. Opening streams it a segment at a time (`openings.ts`). The using module checks who asks and audits it. |
| Cleaner | `upload-cleaner.ts` | After a clinic starts an upload, removes its uploads past 24 hours: their chunks, and files nothing took. |
| Database | `tenant_storage`, `upload_session`, `stored_file` | The clinic's bucket; uploads on their way; each file's wrapped key, sealed name, type and size. |

Without the `STORAGE_*` keys the API still starts, and the file routes answer 503 `service_unavailable`.

**The doctors' identity papers** (A-11a-02) are apart: one bucket of the platform, each paper under a data key of its own sealed by the same root keys (`apps/api/src/modules/verification/paper-storage.ts`). No clinic route reaches them. Losing the root keys loses them too; doctors would send them again.

## Run it locally
| Command | What it does |
|---|---|
| `pnpm storage:up` | First run: writes `infra/storage/.env` (git-ignored, mode `0600`) with Garage's secrets and a root key, never printed. Starts Garage (S3 on `127.0.0.1:3900`, admin on `127.0.0.1:3903`), applies its one-node layout and prints the four keys to add to `apps/api/.env`. |
| `pnpm storage:down` | Stops the stack. The files stay in its volumes. |

Tests start their own Garage with Testcontainers (`@shifa/storage/testing`): the same image and `garage.toml`, with fresh secrets. CI needs no service.

## Production notes
- **Secrets:** `STORAGE_ADMIN_TOKEN` and `STORAGE_ROOT_KEYS` live in the host's secret store. Give the API its own admin token, not Garage's master token: `garage admin-token create --scope CreateBucket,GetBucketInfo,ImportKey,AllowBucketKey shifa-api`.
- **Back up the root keys** apart from the database's and Garage's backups, offline and in two places. Without them every stored file is lost for good.
- **Network:** Garage's S3 and admin ports are internal. Browsers reach files through the API only; the reverse proxy forwards nothing to Garage.
- **Make a root key:** `echo "k2:$(openssl rand -base64 32)"`. The id is lower-case letters, digits and dashes.

## Change the root key
1. Add the new key at the **end** of `STORAGE_ROOT_KEYS` and restart every API process, so each can read it.
2. Move it to the **front** and restart again. New files use it, and each clinic gets a new Garage key with its next upload.
3. Move the old files' data keys (`rewrapKey()`). The command that walks the rows is not written yet ([backlog](../backlog/README.md)); until it has run, keep the old key in the list.
4. When no row of `stored_file`, `upload_session` or `tenant_storage` names the old key, remove it from the list and delete its keys in Garage (`garage key delete`).

## When Garage's data is lost or older than the database
`tenant_storage` says a clinic's bucket is made, so it is not made again, and the clinic's file routes answer 503. After restoring Garage, delete that clinic's `tenant_storage` row through the break-glass access ([data handling](../compliance/data-handling.md) §2): its next upload makes the bucket and key again. Files uploaded after the backup are lost; their rows stay.

## Updating Garage
Change the tag and digest together in `infra/storage/compose.yml` and in `GARAGE_IMAGE` (`packages/storage/test-harness/garage.ts`; a test compares them). Use an image at least 24 hours old.
