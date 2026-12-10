# A-03-10 UI code 2, owner tools: merge, read log, patient fields and «مرضاي فقط»

Status: Merged ([#212](https://github.com/HussienALfajer/shifa/pull/212), 2026-11-30) · Tier: T1 · Branch: `feat/A-03-10-ui-owner-tools` (built in a cloud session on `claude/determined-mendel-xs91io`)
Spec: [A-03](../specs/patients/A-03-patients.md) screens merge, «من فتح هذا الملف», «حقول ملف المريض» and «مرضاي فقط»; criteria 8, 11, 14, 15, 17, 19 and 34–41 as seen on screen · Requirements: CLN-41, CLN-45, PLT-13, PLT-30 to PLT-36, PLT-44 · Decisions: ADR-0008, ADR-0040, ADR-0046, ADR-0047

Second and last UI code slice of A-03, after A-03-09 (the merge opens from the chart and the fields appear in its form). Re-planned at A-03-01 checkpoint 3 (owner, 2026-11-27): it takes the former A-03-11; above the ~4,000-line budget by the owner's choice (ADR-0032).

## Goal
The owner merges two charts, reads who opened each chart, manages the clinic's patient fields and the "my patients only" setting, as drawn.

## Plan
1. **Contract check** — every row of `A03Merge`, `A03ReadLog`, `A03Fields` and `A03MyPatients` in the [contract](../specs/patients/A-03-screen-contract.md) against the built API; mismatches fixed in the API.
2. **Web**, with the components of A-03-12 (EditableList, RecordList, RecordHeader, DescriptionList, Drawer «wide»):
   - Merge (owner): pick the other chart (active only), the two charts side by side with the older kept by default, a choice per differing field, what is joined, the confirmation naming both file numbers; states not active, stale and done.
   - «من فتح هذا الملف»: DataTable paged by 50 with the Pagination, «مع الحقول الحساسة», the «الدعم الفني» filter with counts (improvement 6); none yet (safety), error, support session.
   - «حقول ملف المريض»: fields by section with type icon, flags and roles, up and down within a section, the two meters, archived fields with days left and restore (chart counts, improvement 8); the wide panel per type (lengths, value shape presets or a custom expression, choices in EditableList, default), required, searchable (5), sensitive (never searchable), print, view and edit roles, type fixed on edit, archive question; none yet, limit full, every 409 by its row.
   - Clinic settings «المرضى»: «مرضاي فقط» with its source, the A-02 lock and its impact (improvement 7); the link to the fields with their use.
3. **Flutter** — none.
4. **End-to-end** (real backend) — the owner merges two charts and the merged number opens the kept chart; "my patients only" hides a chart from a doctor (search and direct link); the owner adds «جهة الإحالة» (single choice, searchable), reception fills it on registration and finds the chart by it; the limit full at 20. Screenshots light and dark on three sizes compared with the drawings; axe.

Tests written first: the four journeys; the panel per type and per contract error; merge and log states from the contract rows.
Estimated hand-written lines: ~4,440 (merge ~800, read log ~350, fields page and panel ~1,710, setting ~250, journeys and tests ~1,330).

## From A-03-01 (re-plan, 2026-11-27)
- Contract rows: every row of `A03Merge`, `A03ReadLog`, `A03Fields`, `A03MyPatients`.
- Criteria added on screen: 34–41.
- Components: none built here; they come from A-03-12.
- Drawings: `A03Merge`, `A03ReadLog`, `A03Fields`, `A03MyPatients` (approved 2026-11-27).
- New estimate: ~4,440, about 440 over the budget (owner's choice).

## Locked test changes
Each under OD-148 (the test asserted what the component or the API never does; no assertion was loosened):
- `test/a03-read-log.test.tsx`: a `querySelector` typed `<HTMLElement>` (type check only). The DataTable is a virtualised `role="grid"`, not a `<table>`, and draws only the rows in view: the header and the drawn rows are read from the grid, a page's size from the Pagination's summary («عرض 101–127 من 127») or the grid's `aria-rowcount`. The receptionist's case answers its chart with `allowed.readLog: false`, as the API does, so the chart it lands on reads no log. The fixture marks every fifth opening sensitive, so «نعم» is in the drawn rows.
- `test/a03-fields.test.tsx`: the API answers a taken label and a duplicate choice with the code `custom` (`fields.service.ts`, `field-draft.ts`), not the invented `taken` and `duplicate`; a RecordList tool at its section's end is `aria-disabled` (kept focusable by design), not `disabled`.

## Stopped at
Built, reviewed and verified; PR open (cloud session, branch `claude/determined-mendel-xs91io`).

## Evidence
- **Contract check (2026-11-30):** every row of `A03Merge`, `A03ReadLog`, `A03Fields` and `A03MyPatients` matches the built API (`packages/contracts/src/patient-merge.ts`, `patient-reads.ts`, `patient-fields.ts`, `team.ts`, `patients.ts` search `excludeId`/`forMerge`): routes, fields, statuses and error codes as listed. No API change. Noted: the API answers a taken label and a duplicate choice with `custom`, too few or too many choices with `too_small`/`too_big` (all `body.options`); the panel maps each to its words.
- **Tests first:** `packages/web-shell/test/a03-{merge,read-log,fields,my-patients}.test.tsx` (fixtures in `a03-owner-support.ts`) and `e2e/tests/clinic-web-a03-owner.spec.ts` written, run red for the right reasons (no route, no menu item, no card: 49 failed), linted, locked. Changes after locking: under "Locked test changes" above, plus three journey selectors: «لا يوجد هذا الملف» is the approved not-found title (A-03-09), required fields are found by role (their names carry the asterisk), and the new field's row by its exact name (three matches otherwise).
- **Page tests:** web-shell 613 passed (66 files): the four new files 50, the review's regressions 3 (`test/a03-owner-review.test.tsx`).
- **Reviewer** (fresh context, 2026-11-30): two blocking findings, fixed with regression tests. B1 a restored choice was sent without `archived` (the API reads a missing flag as unchanged, so it stayed archived while «حُفظ» showed); existing choices now always carry `archived`. B2 the done screen named the last of `mergedFileNumbers`, which the API sorts by number; it now names the preview's other chart. Non-blocking fixed: field writes refresh the registration form's fields (N1); a merge refreshes the count and recent list (N2); an unlocked value from the platform or plan says «من: الإدارة» (N4). Deferred to `docs/backlog.md`: a multi-choice default in the panel (N3), the read log in a journey, locked tests committed on their own first. Also found by `verify`: a phone typed into the fixtures, replaced with the synthetic generator.
- **Journeys** (sixth seeded clinic, multi-doctor, added to `e2e/scripts/seed.ts`): (1) the owner opens the merge from a chart's «المزيد», picks the person's second chart by its file number, sees the comparison, confirms with both numbers, and the merged number searched in «المرضى» opens the kept chart; (2) a doctor is added and signs in; «مرضاي فقط» turned on from settings; the doctor no longer finds the chart they do not treat and its link shows «لا يوجد هذا الملف», while their own is found; (3) «جهة الإحالة» added on the screen (searchable), filled on a registration, the chart found by its value; (4) at 20 fields «حقل جديد» is disabled with «وصلت إلى 20 حقلًا», looked at 1440, 1024 and 390. All 41 journeys passed; every screen axe clean, light and dark (a `heading-order` finding on the empty states fixed: their heading is level 2).
- **Not as planned, decided here:** journey (3) uses a text field, since choices and yes/no are never searchable (OD-146 point 3); the single-choice field and its EditableList are covered by the page tests.
- **`verify` (fast):** format, lint-root, scripts-test, file-length, pub-get, drift, instructions, typecheck+lint+test, e2e PASS on the final tree (see the PR). The slice touches no build, boot, DB harness, drift generator or CI: CI's `verify (full)` is the gate.
- **Screenshots** (`E2E_SHOTS`, outside the repository; Arabic RTL, light and dark): `a03-merge-pick`, `-compare`, `-confirm`, `-done`, `a03-my-patients-off`, `-saved`, `a03-fields-empty`, `-new`, `-list`, `-full`, `-1024`, `-390`; compared with `A03Merge`, `A03MyPatients`, `A03Fields` read from "Shifa Screens · Clinic web" (version 1795803267-332d); `A03ReadLog` by the page tests (no journey opens it). Fixed after the comparison: «المرضى» moved below every A-02 card on the settings page, as drawn. Remaining differences, explained:
  - The merge and read-log pages never read the chart (each read is audited): the back link says «ملف المريض» until the merge preview names the patient, and the read log's line does not name the patient or the file number.
  - «القسم» is a text field (an existing section or a new one), not the drawn Combobox: the Combobox cannot take a new value.
  - The two merge sides are RecordHeaders in a bordered frame (the kept one tinted); «ما يُجمع» lists only the doctors who join (the API sends those, not both charts').
  - Date fields have no default in the panel (the drawing shows defaults for text and choices only).

## Notes for the next session
- Nothing to resume: the slice is built; the PR carries the review.
