# ADR-0062: A clinic's full export is decided table by table, and Excel is written without ExcelJS

Status: Accepted (owner, 2026-12-24) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Amends: [ADR-0021](0021-supporting-services.md) (Excel library) · Relates to: [ADR-0004](0004-postgresql-pooled-tenancy-rls.md), [ADR-0054](0054-patient-files-encrypted-in-the-api.md), OD-273, OD-274

## Context
PLT-49 lets an owner take all of the clinic's data away. The schema has over a hundred tables and grows with every spec (A-09 and A-11 come next), so a hand-kept export list would silently miss new ones, or carry a secret out. `packages/db/src/schema/classification.ts` already lists every table once, and a test fails for a missing one.

ADR-0021 chose ExcelJS. Its last release is of October 2023, and `npm audit` reports a high advisory through its `unzipper` dependency (read 2026-12-24).

## Decision
- **The classification decides the export.** Every entry states `exported`, or not with a reason, and names the columns left out. The type makes the field required, and the architecture test also fails for an undecided column that is `bytea` or named as a hash, token, key or secret.
- **The archive, its dictionary and its manifest are generated from the classification and the Drizzle schema,** never from a second list.
- **It is read under the clinic's own policies** as `shifa_app` in one read-only REPEATABLE READ transaction, in batches within the OD-243 limits. No role gains a privilege.
- **It is written encrypted.** A ZIP with AES-256 under the owner's password, in parts stored as ADR-0054 objects. The password lives in the memory of the running job only, so a restart of the server asks for it again.
- **Excel through `ReportWriter`, write only.** `write-excel-file` replaces ExcelJS; no spreadsheet is ever read. The first export slice proves right-to-left sheets, 50,000 rows and text that stays text; if it fails there, another writer takes its place behind the same interface.

## Consequences
- A spec that adds a table decides its export in the same pull request.
- Windows Explorer cannot open an AES archive: owners need 7-Zip or WinRAR, which the page says.
- An export interrupted by a restart waits for the owner's password.
- One export at a time across the platform; revisit with many clinics.

## Alternatives considered
- A hand-written list of tables: misses new ones without a sound.
- A database dump: unreadable for a clinic, and holds secrets and plumbing.
- No password, a short link only: the file then lies open on a clinic's computer.
- ZipCrypto, which Explorer opens: broken encryption.
- FHIR: later, with ADR-0009's API.

## Sources
Spec [A-12](../specs/reporting/A-12-reports-and-export.md) criteria 31–41.
