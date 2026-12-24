# A-12-04 The full clinic export (API)

Status: Planned · Tier: T0 (patient data leaving the system, tenancy/RLS, migration) · Branch: `feat/A-12-04-full-export` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
None.
