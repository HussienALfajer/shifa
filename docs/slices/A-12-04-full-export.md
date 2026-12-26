# A-12-04 The full clinic export (API)

Status: Done (#344, 2026-12-24) · Tier: T0 (patient data leaving the system, tenancy/RLS, migration) · Branch: `feat/A-12-04-full-export` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 31–42, 59, 60 · Requirements: PLT-46, PLT-49 · Decisions: ADR-0054, ADR-0062, OD-264, OD-273, OD-274
Needs: A-12-03 (schema order; its tables are exported too).

## Goal
An owner, also of a suspended clinic, takes the clinic's whole record away in an encrypted archive anyone can read without us.

## Plan
**Part 1: the decision on every table.** Each classification entry says exported or not with its reason, and names the columns left out; the architecture test fails on an undecided table or secret column, for A-09 to A-11 as well.
**Part 2: the archive.** One snapshot for all tables; CSV per table, Excel books, Arabic «اقرأني», dictionary, manifest with counts and SHA-256; clinical content by the owner's right; files by choice; encryption and parts of 200 MB that 7-Zip and WinRAR open.
**Part 3: running it.** Password and fresh TOTP under the sign-in locks; one per clinic, one a day, one at a time on the platform; progress, stop at a restart, three tries, clean-up, 72 hours; range downloads by the starter alone; the log; the notice to the other owners; the annotation that opens these routes alone in a suspended clinic, proven by the route matrix.

New tenant table with FORCE RLS, classification and isolation case: export jobs with their parts.

Tests written first: an archive opened: counts equal the database, every link resolves, hashes match; a write during the export stays out; planted secrets and a second clinic's rows not found; wrong password; no MFA, wrong code, second in a day, support refused; without the clinical key; another owner's download refused; resumed part; a killed process; third failure cleans up; 72 h by a fake clock; suspended clinic reaches only these routes. By hand once: 7-Zip and Excel.
Estimated hand-written lines: ~6,500 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) owned by A-12-04, and its part of "Found in the existing API".

## What was built
- **Migrations** (kind: expand): `20261224203625_a12_clinic_exports` (tables `clinic_export`, `clinic_export_part`) and `20261224203627_a12_clinic_export_policies` (RLS, column grants, the no-login role `shifa_export` with `made_files_due()` and `clinic_exports_ahead()`). Rollback: drop the functions and the policies, then the two tables; no existing column changes. The role is in `packages/db/sql/roles.sql`.
- **The decision on every table**: `packages/db/src/schema/export-decisions.ts`, one line for each table of the classification. A table without one does not type-check; a column named or typed as a secret without one fails `test/architecture/export-decisions.test.ts`. The tables of A-11a-02 and A-09-03 are decided. The archive, its dictionary and its manifest come from these decisions and the schema alone.
- **The archive** in `apps/api/src/modules/exports/`: `zip.ts` (WinZip AES-256, ZIP64, written as it goes), `snapshot.ts` (one REPEATABLE READ snapshot), `csv.ts`, `books.ts` (Excel), `texts.ts` («اقرأني»), `words-*.ts` (Arabic words of every table, column and code: a missing one fails a test), `file-list.ts`, `archive.ts`.
- **Running it**: `exports.service.ts`, `export-job.ts` (one at a time on the platform, a lease of 60 s, three tries of what the storage or the database did not answer), `part-sink.ts` (parts of 197 MB in sealed pieces, nothing on a disk), `export-cleaner.ts`, `made-files-sweep.ts` (at start-up and every 10 minutes, for report files too).
- **Access**: `clinic.export`, an owner's alone; the password and a code never used, under the sign-in locks (`IdentityProof`); `@OpenWhenSuspended()` opens these routes alone to the owner of a suspended clinic.
- Changes to the contract's shapes: "As built in A-12-04" in the [screen contract](../specs/reporting/A-12-screen-contract.md).

Decided while building (reversible):
- The archive's password takes keyboard signs only: 7-Zip on Windows reads any other as another sign, and the archive would never open.
- A stopped export begins again for 24 hours only (security review M1): criterion 40 asks for the archive's password alone, so a session left open could otherwise take the clinic's data weeks later.
- The platform's verification papers, a doctor's own profile and photo are not in it: they are the person's, not the clinic's.

## Evidence
| Criteria | Tests (`apps/api/test/exports/` unless named) |
|---|---|
| 31, 41 | `starting.test.ts`; `test/architecture/route-matrix.test.ts` (a suspended clinic's owner reaches these routes alone); `test/support-access/support-matrix.test.ts` |
| 32, 33, 34, 36, 37 | `archive.test.ts` (counts equal the database, a write during the export stays out, no clinical content without the right, planted secrets and another clinic's rows not found); `words.test.ts` |
| 35 | `archive.test.ts` (every link leads to a row, hashes match); `packages/db/test/architecture/export-decisions.test.ts` |
| 38 | `archive.test.ts` (a wrong password), `words.test.ts` (entries of any size) |
| 39 | `starting.test.ts` (a range after a cut), `running.test.ts` (several parts, 72 hours by a fake clock) |
| 40 | `running.test.ts` (the line, a process that ends, three tries, a database away for a moment) |
| 42, 59, 60 | `starting.test.ts` |
| Isolation, grants | `packages/db/test/isolation/cases/`, `packages/db/test/privileges*.test.ts` |

By hand (2026-12-24, synthetic data): an archive split in two opened, tested «Everything is Ok» and was extracted with 7-Zip's current release (WebAssembly build) and with p7zip 16.02 (2016), which first called it damaged: the older end record now tells the counts too. The Excel books opened in LibreOffice, right to left. Not tried: WinRAR, 7-Zip on Windows and Microsoft Excel, none of which runs on the build machine; the owner's acceptance of A-12-06 covers them.

## Review
`reviewer` and `security-reviewer` ran on the first version. Fixed, with a test unless it is words alone:
- Blocking (correctness): the clean-up could remove the parts of an export begun again, which then ended ready with parts missing; the dictionary said that weekday 0 is Sunday (it is Saturday); a database away for a moment ended an export at the first try; the city of a place check could lead nowhere.
- Blocking (security): a stopped export could be begun again at any later time with an open session alone, and the other owners were not told.
- Also: the clinical right is asked again at a restart; «المقبوضات» tells credit from money received; one begun again counts on its new day; a run whose lease is over cannot revive; a file named as a formula is none in `files/index.csv`; more names count as secrets.

The rest is in the [backlog](../backlog/README.md) («The full export: small follow-ups»).

## Stopped at
Done.

## Notes for the next session
A-12-06 draws on "As built in A-12-04". A new table needs its line in `export-decisions.ts` and its Arabic words in `words-*.ts`.
