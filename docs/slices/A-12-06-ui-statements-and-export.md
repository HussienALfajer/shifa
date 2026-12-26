# A-12-06 UI code 2: statements, «كشفي» and the full export

Status: Done (#351, 2026-12-25) · Tier: T0 (money and patient data on screen) · Branch: `feat/A-12-06-ui-statements-and-export` (a project thread uses its own)
Spec: [A-12](../specs/reporting/A-12-reports-and-export.md), criteria 16–22, 31–41, 43, 45–50, 53, 54, 58–61 on screen · Requirements: BIL-34, PLT-49 · Decisions: ADR-0046, ADR-0047, ADR-0055, OD-264, OD-273 to OD-275
Needs: A-12-04, and the components of A-12-05.

## Goal
The owner approves and pays doctors' shares, each doctor reads their own, and the owner takes the clinic's record from the settings.

## Plan
**Part 1: «كشوف الأطباء».** Months, the statement with its ladder and checks, approval, payment, reversal, the live switch, the printed A4 with the original amount.
**Part 2: «كشفي»** on phone and desktop; the line «حصة طبيب» in the drawer and the printed Z report; the new rights as rows of the team screen.
**Part 3: «تصدير بيانات العيادة».** Contents, files, password and code, progress, parts, stop, failure, log, the strip to other owners, the shell of a suspended clinic with this page alone.

Journeys: approve → pay; full export → download; a suspended clinic's owner downloads.

Tests written first: each state of the contract; a double press pays once; the suggested password comes from the browser's secure source and is in no request before the start, no log and no storage; a suspended session opens no other page; screenshots against the drawings.
Estimated hand-written lines: ~7,000 (above ADR-0032 by the owner's choice).

## From A-12-01
Every row of the [contract](../specs/reporting/A-12-screen-contract.md) for these screens, checked against the built API before coding; the drawings named there.

## Decisions
All by Claude (delegated); the differences from the drawings are in the contract, "As built in A-12-06".
- Every amount is the server's. The pages add, convert and compare nothing; the payment dialog shows a preview and sends the version it was read with.
- One command id for each dialog and content: a double press or a lost answer pays once.
- The archive's password lives in the dialog's state only and leaves in one request, with the owner's password and the code. The suggestion uses `crypto.getRandomValues` without bias.
- A download keeps what arrived (encrypted bytes only) in the memory of the tab, apart for each person; no storage of the browser holds any of it.
- A suspended clinic is one more kind of route (`export`) in `guard.ts`, so no page opens to it by being forgotten.
- The printed statement is a page of `@shifa/print-templates` beside the report's, printed by the browser.

## Evidence
- The components were written before their tests in this slice, and the locked list was not used. The tests cover every state of the contract's rows.
- Page tests: `packages/web-shell/test/a12-statement*`, `a12-export*`, `a12-home`, `a12-shares-elsewhere`; no total in a fixture is the sum of its lines, so a page that added would fail. Paper: `statement-page.test.ts` and three goldens of A4 (`statement-goldens.test.ts`).
- End-to-end on the built API (7 of 7): `clinic-web-a12-statements.spec.ts` (the owner approves last month and pays it in two payments from the drawer; the doctor reads their own on a phone; the drawer says «حصة طبيب»), `clinic-web-a12-export.spec.ts` (password and code, the archive opened with its password and no other, the clinic suspended and its owner downloading again). axe clean in light and dark at 1440, 820 and 390 px.
- `pnpm verify` on the final tree, its heavy parts run one after another (the session's memory does not hold them together); `verify (full)` in CI is the gate.

## Review
- `critic` (tablet and phone screenshots, wording, paper): 10 findings. Nine fixed (labels that hold for everyone, the ladder's names, the order of columns on a tablet, the texts of a clinic without files or with a suspended owner); the date of the last payment needs the API (backlog).
- `reviewer`: one blocking, fixed: the paper said «الباقي 0.00» before the approval, and the fixtures hid it by not answering as the API does. Eight others fixed: the short drawer in dollars, a note that followed the payment into the drawer, the next export while one is ready, the page read whole at each look, the refusals of a new beginning, a payment reversed by another, the fraction on paper, the automatic sign-out said beside a download.
- `security-reviewer`: no way across clinics or persons and none to pay twice. Fixed: the suggested password (over 62 bits, it was 50), an answer that arrives after sign-out, a deletion of an export that is not there. The rest is in the backlog.

## Notes for the next session
A-12 has no slice left. Seen on Windows (2026-12-25, synthetic archive in two parts): 7-Zip and WinRAR open it with its password, list the Arabic names and find no errors; the patients' book opens in Excel right to left with its Arabic headings.
