# A-12-03 Doctor statements, payouts and report files (API)

Status: Planned · Tier: T0 (money, tenancy/RLS, permissions, migration) · Branch: `feat/A-12-03-statements-and-files` (a project thread uses its own)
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

## Stopped at
Not started.

## Notes for the next session
None.
