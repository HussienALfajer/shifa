# A-12-03 Doctor statements, payouts and report files (API)

Status: Done (#337, 2026-12-24) · Tier: T0 (money, tenancy/RLS, permissions, migration) · Branch: `feat/A-12-03-statements-and-files` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 16–22, 27–30, 42, 45–50, 53, 54, 58 · Requirements: BIL-34, BIL-38, PLT-46 · Decisions: ADR-0018, ADR-0021, ADR-0054, ADR-0062, OD-08, OD-264, OD-275
Needs: A-12-02 (the share function, the report reads).

## Goal
The API works out, freezes and pays each doctor's share, and turns any report into an Excel or PDF file its maker alone can open.

## Plan
**Part 1: statements.** Live calculation from A-12-02's shares, lab cost by the rule's mode in proportion to what was collected; approval freezes rows and totals (append-only at the database); month order, no rule, changed total; settlements and carried negatives.
**Part 2: payouts and «كشفي».** Preview and payment at the give rate, cash-unit rounding, the movement kind `doctor_payout` in the session, expected cash and Z report, outside the drawer, reversal, nobody pays themselves unless an owner; own statements and the live switch; keys `commissions.*`.
**Part 3: files.** `write-excel-file` (ADR-0062; checked on npm again before adding), text never a formula; PDF through the A-08 service on the letterhead; a job, encrypted storage, the 5-minute link, deletion after 24 hours; `reports.export`.

New tenant tables with `tenant_id`, FORCE RLS, classification and isolation cases: statements, their rows, payouts, report files.

Tests written first: the sample month's statements by hand (rule change, three lab modes, half-paid line, no rule); a frozen row refuses UPDATE and DELETE at the database; two approvals at once; a refund, a late receipt and a lab cost after approval; negative carried; payout above the remainder, short drawer, no rate, own statement; reversal once; a doctor asking for another's gets 404; the file read back equals the report; `=1+1` stays text; row limits; PDF goldens; another member's file 404; gone after 24 h by a fake clock.
Estimated hand-written lines: ~8,000 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) owned by A-12-03, and its part of "Found in the existing API".

## What was built
- **Migrations** (kind: expand): `20261224145810_a12_statements_and_files` (tables `doctor_statement`, `doctor_statement_line`, `doctor_payout`, `report_file`; the cash movement kind `doctor_payout`; the file kind of a report) and `20261224145813_a12_statement_and_file_policies` (RLS, grants, append-only triggers, a reversal is the exact opposite of its payment). Rollback: drop the triggers, the function and the policies, then the four tables; no existing column changes.
- **Statements** in `apps/api/src/modules/reports/`: `statement-math.ts` (pure: rule of a day, share, refunds, payout parts), `statement-reads.ts` (SQL), `statement-build.ts` (a month worked out live), `statement-view.ts` (the answers), `statements.service.ts` (list, read, approve, live switch, «كشفي»), `payouts.service.ts`. Approval works the month out again under the doctor's lock and freezes it only when the total is the one read.
- **Settlements**: the first month after the last approved one takes what changed behind it: a refund at the rule of the collection it gives back, a late receipt, a lab cost set or changed since; and the negative total before it.
- **Payouts**: today's give rate, the cash unit, the last payment's fraction in «التقريب وفرق الصرف»; from the payer's own drawer it is a movement `doctor_payout`, in the expected cash and the Z report («حصة طبيب»).
- **Files**: `report-files.service.ts`, `report-file-job.ts`, `report-file-store.ts`, `report-writer.ts` (Excel, `write-excel-file`), and `report-tables.ts`, `report-words.ts`, `report-page.ts` in `@shifa/print-templates`. Excel and PDF come from the same tables, worked out from what the page is answered with. A file is made in the background with the rights its maker holds then, tried three times, and deleted 24 hours after it is ready.
- **Keys**: `commissions.view`, `commissions.approve`, `commissions.pay`, `commissions.own`, `commissions.own_live`, `reports.export`.
- Changes to the contract's shapes: "As built in A-12-03" in the [screen contract](../specs/reporting/A-12-screen-contract.md).

## Evidence
| Criteria | Tests (`apps/api/test/reports/` unless named) |
|---|---|
| 16, 17, 18 | `statements.test.ts` (two months worked out by hand: a rule change, three lab modes, a half-paid line, no rule), `statement-math.test.ts` |
| 19, 45, 46, 47, 58 | `statements.test.ts` («approving»), frozen rows in `packages/db/test/statement-guards.test.ts` |
| 20 | `statements.test.ts` («after the approval») |
| 21, 49, 54 | `payouts.test.ts`, `payout-rights.test.ts`, `statement-math.test.ts` («a payment»), `test/billing/sessions*.test.ts` |
| 22, 50 | `statements.test.ts` («كشفي») |
| 48 | `sample-month.test.ts`, `report-files.test.ts` (the figure «حصص الأطباء المدفوعة») |
| 27, 30, 42 | `report-files.test.ts` (real storage) |
| 28 | `report-writer.test.ts`, `report-files.test.ts` (the file read back equals the report) |
| 29 | `packages/print-templates/test/report-goldens.test.ts`, `report-page.test.ts` |
| 53 | `test/team/members.test.ts`, `test/access/catalogue.test.ts` |
| Isolation, roles, support session | `packages/db/test/isolation/cases/statements.ts`, `test/architecture/` (route matrix, table access), `test/support-access/support-matrix.test.ts` |

## Review
`reviewer` and `security-reviewer` ran on the first version; every finding below is fixed with a test, except those named in the [backlog](../backlog/README.md) («Statements and report files: small follow-ups»).
- Blocking (correctness): «كل الباقي» in SYP or TRY was refused, or left cents nobody could pay, for about one amount in ten.
- Blocking (security): a payout's preview told a cashier who counts blind what the drawer holds; a member no longer a cashier could still pay from a drawer left open; `commissions.pay` alone read a statement through a refused payment (it now needs `commissions.view` too).
- Also: the home missed a month that only settles an earlier one; a file whose last try ended with its process was tried for ever; payouts without a rate counted as nothing in a report; the same command with other content passed as a repeat; «كشفي» read the clinic's settled lines once a month; an old file opened after its maker lost a role; several Excel files at once held up every clinic (now one at a time).

## Notes for the next session
- A-12-04 reuses `report_file`'s pattern (a job by timer and by the next ask, `StoredFiles.keepReport`, the 5-minute link), not its table.
- A-12-05 names a downloaded file with the `download` attribute: the link answers `inline` like every file link, and the stored name says no clinic and no patient.
- A new column, code or group of a report needs its Arabic word in `report-words.ts`; `report-page.test.ts` fails until it has one.
