# Data handling policy

Status: Draft · Last updated: 2026-12-25 · Owner: product owner
Sources: [RN-04 §6–§7], [RN-18 §4.11], [RN-16 §14], [RN-03 §2], [RN-01]

Purpose: define how personal and health data is handled across development, AI-agent tooling, staging and production, and which default still needs an owner decision. Decisions: [ADR-0023](../adr/0023-no-real-patient-data-in-dev.md), [ADR-0004](../adr/0004-postgresql-pooled-tenancy-rls.md), [ADR-0006](../adr/0006-one-organisation-model.md). Legal context: [Syrian data law](syria-data-law.md).

## 1. Environments
| Environment | Data allowed | Access |
|---|---|---|
| Development: cloud Project threads (primary), WSL2 (sandboxed), CI, Claude Code sessions | Synthetic data only | Developers and agents |
| Development on Windows (`D:\shifa`, no sandbox) | Synthetic data only; development `.env` values only | Developers and agents |
| Staging | Synthetic, or de-identified via a reviewed pipeline | Owner and named staff |
| Production | Real data | Clinics by role; platform staff only via audited support access |

- Synthetic data generator (`packages/testing`): multiple tenants, branches and doctors; Syrian Arabic names and naming patterns; +963 and +90 phones; three currencies; dental charts, fractures, PROM answers; synthetic or public test DICOM. Built in stages: the core (tenancy, people, phones, money) in 0.2-08 ([spec](../specs/foundation/0.2-08-synthetic-data-generator.md)); clinical data with Phases B–D. Synthetic phones can belong to real people, so non-production sending is allowlisted (MSG-32, OD-23).
- Claude Code: may read and edit `.env*`, secrets, dumps and data-export paths (ADR-0028); `.gitignore` and the CI secret scan keep them out of git; sandbox enabled under WSL2, an ephemeral container in the cloud; no production credentials on development machines.
- Logs, traces and error reports never contain personal or clinical data; a test fails if listed sensitive fields reach a logger. Telemetry is scrubbed twice, by an allowlist in the API and again in the Collector before storage (PLT-52, [observability](../process/observability.md)).

## 2. Production access
- Platform support access to a tenant: time-boxed, read-only by default, with a mandatory reason, visible to the clinic, fully audited.
- Database access: read-only roles by default; write access only through break-glass with second-person approval and audit. Never through an AI session.
- Tenant isolation: RLS on every tenant-scoped table, enforced and tested ([ADR-0004](../adr/0004-postgresql-pooled-tenancy-rls.md)).

## 3. Security controls
- Encryption in transit (TLS everywhere, including internal services where feasible) and at rest (disk, object storage, backups); application-level encryption for highly sensitive notes (e.g. psychotherapy notes in later packs). The clinics' files are encrypted by the API before they are stored ([ADR-0054](../adr/0054-patient-files-encrypted-in-the-api.md), [file storage](../process/file-storage.md)).
- Audit log (append-only, enforced by database permissions): every create/update/delete on clinical and financial data, every read of a patient chart, every export, every support-access session.
- Patients can see who viewed their file (clinic, role, date) in the patient app.
- Signed clinical notes are immutable; corrections are addenda. Payments and completed procedures are voided with a reason, never deleted.
- Staff MFA (mandatory for owners and super admins), session timeouts, device sessions list.
- On clinic computers: note text, vitals, diagnoses, what is recorded on the teeth and files waiting for the line are kept in the browser's own storage, encrypted, one store per clinic and member, and removed once sent or when the member deletes them; after 30 days another member's store is deleted unread, and so are one's own rows that no longer open. The key is given by the server to that member's session only and is never written on the device ([ADR-0057](../adr/0057-device-key-for-what-waits-offline.md), OD-254).
- After an idle sign-out a browser tab keeps, unencrypted, which page was open: the route's name, the ids in it (a patient's or a visit's among them) and the ids of the member, clinic and branch, no name or text. It is gone once used, at «خروج», when another person signs in, or with the tab, and is not followed after 12 hours (A-13-04).
- Backups: point-in-time recovery, encrypted, off-provider, restore drills quarterly ([ADR-0022](../adr/0022-deployment-portable-hosting.md)); RPO 5 min, RTO 4 h ([ADR-0029](../adr/0029-backup-targets-and-local-operations-stack.md)). How backups, restores and the weekly CI drill work: [backups and restore](../process/backup-restore.md).
- Verification target: OWASP ASVS 5.0 level appropriate to health data [RN-04 §6].

## 4. Patient rights and sharing
- Consent captured in the patient app and at the clinic (versioned consent texts).
- The clinic owns its clinical record. Cross-clinic sharing only with explicit, scoped, time-limited, revocable patient consent; sensitive categories excluded by default ([ADR-0006](../adr/0006-one-organisation-model.md)).
- Access, correction and export requests supported; deletion subject to the retention period.

## 5. Retention, release and tooling
- OD-13 Retention, **still open**: proposed configurable default of 10 years after the last visit for adults; for minors, until majority + 10 years. Not a Syrian legal requirement — a conservative design assumption [RN-03 §2].
- Release to the patient (OD-14, decided by OD-276, 2026-12-24): issued prescriptions, sick leaves, reports and referrals appear in the patient app by themselves; the visit summary and attachments only when the doctor shows them.
- Tooling (OD-06, decided 2026-11-08): the standard Claude Code configuration, for as long as no real data enters an agent's environment.
