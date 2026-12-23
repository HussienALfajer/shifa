# ADR-0054: Patient files are encrypted in the API, one data key per file under the clinic's key

Status: Accepted (mechanism chosen by the owner, OD-237, 2026-12-16; details by Claude under the owner's delegation, 2026-12-23; pending owner confirmation) · Date: 2026-12-23 · Deciders: owner; Claude · Applies: [ADR-0035](0035-imaging-storage-upload-and-edge-push.md) (one bucket and one Garage key per tenant), [ADR-0021](0021-supporting-services.md) (Garage)

## Context
The platform stores its first files in [A-07-08](../slices/A-07-08-file-storage-and-upload.md): clinical attachments (photos of papers, PDF reports) and expense photos, at most 20 MB each. Spec A-07 criterion 24 asks that a stored object is not plaintext, that another clinic's key cannot read it and that a file opens only through the API for at most 5 minutes. OD-237 chose encryption in the API with AES-256-GCM: each file under its own data key, the data key wrapped by the clinic's key, which is held with the platform secrets and never in the database or the repository.

ADR-0035's clinic key for Orthanc is a file mounted into that clinic's container. The API serves every clinic from several processes, and a clinic is created at run time from the super admin's screen. A separate secret per clinic would mean the API writing into the secret store while it runs, and copying each new secret to every process.

## Decision
**Keys**
- **Platform root keys:** `STORAGE_ROOT_KEYS`, a list of `id:base64` pairs of 256 random bits each, held with the other platform secrets. The first is current; the others still read. The API does not start with a malformed list.
- **The clinic's key** is derived: HKDF-SHA-256 of the root key with the clinic's id. It is a 256-bit key of its own, the same in every API process, never written anywhere. This is the API's form of ADR-0035's "one key per tenant".
- **A data key per file:** 256 random bits, wrapped by the clinic's key (AES-256-GCM, random nonce, bound to the clinic, the file and the root key's id). The wrapped key and the root key's id are in the file's database row, never in Garage. Garage alone, or the database alone, opens nothing; deleting the row makes the file unreadable even in a copy of the bucket.
- **The clinic's Garage key** (access key id and secret) is derived from the same root key and imported into Garage, so no S3 secret is stored. It may read and write its own bucket only and owns nothing. File links are signed with another key derived from the root key.

**Format of an object** (`packages/storage/src/seal.ts`)
- `SHF1`, a random 32-byte salt, then the content in segments of 1 MiB, each sealed with AES-256-GCM.
- The segment key is HKDF of the data key, the salt and the object's place (clinic, file, part). So the original, its thumbnail, a staged chunk and the file name, and a second writing of any of them, never share a key.
- The nonce is the segment's number and whether it is the last (the STREAM construction): a segment that is moved, repeated, cut off or taken from another file, part or clinic does not open.
- Reading refuses an object that does not start with `SHF1`: a plaintext object is never served.

**Buckets**
- One per clinic, named from its id. The clinic's first upload creates the bucket and imports the key through Garage's admin API; each step may be repeated. This covers new and existing clinics alike, so clinic creation does not wait for storage and there is no backfill. `tenant_storage` records that it is done; it holds no secret.
- The API's admin token allows `CreateBucket`, `GetBucketInfo`, `ImportKey` and `AllowBucketKey` only.
- Staged chunks are in the same bucket under `staging/`, encrypted like any object. The API deletes them when the upload commits, is cancelled or has expired (24 hours).

**Rotation**
- A new root key goes first in the list. New files use it at once, and a clinic's next upload gives it a new Garage key. Old files open with the old key while it stays in the list. `rewrapKey()` moves a file's data key to the current root key without touching the object. After every row has moved, the old root key leaves the list and its Garage keys are deleted.
- If a root key leaks, whoever also holds a copy of the database and the bucket can open the files of that time. The answer is ADR-0035's: rewrite the objects under new data keys.

**Backups:** the root keys are backed up apart from the database's and Garage's backups. Losing them loses every file.

## Consequences
+ Garage, its operators, its disks and its backups never see a patient's file or its name.
+ A clinic cannot open another's file by any of three separate ways: row security on the wrapped key, the clinic's own Garage key, and the clinic's own encryption key.
+ Nothing to provision or to copy between processes for a new clinic.
− One root key protects every clinic: whoever reads the API's secrets can derive every clinic's key. The same process holds ADR-0035's per-clinic files in any design where it serves every clinic, so separate secrets would not narrow this; a key service (KMS) would, and `KeyRing` is the only place that would change.
− The API carries the bytes of every upload and download (at most 20 MB each, held in memory while they are checked), and limits how many it commits at once.
− Rotation needs a command that walks the rows (backlog, before the first production rotation).

## Alternatives considered
- **Garage SSE-C:** the key travels to Garage with every request, so Garage sees plaintext and keys.
- **Disk encryption only:** protects a stolen disk, not the Garage admin, a stolen S3 key or a bucket copy.
- **A secret file per clinic, as Orthanc has:** the API would have to write into the secret store at run time.
- **Browser-side encryption:** the server could not check the type, make a thumbnail or let another member open the file without a key exchange.
- **A library (Tink, age, AWS Encryption SDK):** each brings its own key format or a KMS; the construction above is Node's own AES-GCM and HKDF in about 100 lines, with tests for each tampering.

## Sources
OD-231, OD-237; spec [A-07](../specs/clinical/A-07-visit-and-clinical-record.md) criteria 23, 24; ADR-0035 (spike S4: Garage grants access per bucket); NIST SP 800-38D (GCM nonces), RFC 5869 (HKDF); Hoang, Reyhanitabar, Rogaway, Vizár, "Online Authenticated-Encryption and its Nonce-Reuse Misuse-Resistance" (STREAM); Garage v2.5 admin API v2, checked against the pinned image in `packages/storage/test/garage.test.ts`.
