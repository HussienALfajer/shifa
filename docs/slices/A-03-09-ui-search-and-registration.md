# A-03-09 UI code 1, reception: search, registration and the chart

Status: Merged ([#208](https://github.com/HussienALfajer/shifa/pull/208), 2026-11-30) · Tier: T1 · Branch: `feat/A-03-09-ui-search-and-registration`
Spec: [A-03](../specs/patients/A-03-patients.md) screens «المرضى», «مريض جديد» / edit and «ملف المريض»; criteria 1–4, 7, 9–13, 16 and 21–33 as seen on screen · Requirements: CLN-01 (identity), CLN-39 to CLN-44 · Decisions: ADR-0040, ADR-0046, ADR-0047

First UI code slice of A-03, after every API slice (A-03-02 to A-03-08) and the component slice A-03-12 are merged. Re-planned at A-03-01 checkpoint 3 (owner, 2026-11-27): two UI slices instead of three, each above the ~4,000-line budget by the owner's choice (ADR-0032: CI warns, never fails); the components were moved to A-03-12.

## Goal
Reception finds a patient from one box, registers a new one in seconds (warned of duplicates, shown the family on the phone) and opens the chart summary; the owner archives and restores a chart; exactly as the approved drawings show.

## Plan
1. **Contract check** — every row of `A03Search`, `A03Register` and `A03Chart` in the [contract](../specs/patients/A-03-screen-contract.md) against the built API (fields, errors, statuses); a mismatch is fixed in the API on its own commit, never worked around in the client.
2. **Web** (`apps/clinic-web`; «المرضى» in the navigation for `patients.view`), with the components of A-03-12 (RecordList, RecordHeader, DescriptionList, Drawer «wide»):
   - Search page: the box (term in the body), results with why each matched (improvement 1), «فتحتها مؤخرًا» under the empty box (improvement 2), arrows and Enter (improvement 4), the owner's archived switch, «مريض جديد» from `permissions[]`, every empty, loading, rate-limited and error state, "my patients only".
   - Registration and edit in the wide Drawer (full page on a phone): name parts and the displayed name, phone with the family and relation (asked only with a holder), sex, date of birth or age with «~», second phone, previous number, treating doctors, custom fields by section with the shared validator; the duplicate box (open one, or acknowledge and register anyway, archived candidates included), hidden candidates, the stale edit, every 409 and 403 by its row, offline (never saves silently), failed (safe retry with the same id), saved with the file number and «فرد آخر من العائلة» (improvement 3).
   - Chart summary: RecordHeader (file number, estimated age, facts, created and last edited), family with «إضافة فرد من العائلة», treating doctors («غير نشط»), the clinic's fields by section (DescriptionList, «حساس»), the owner's read-log card (DataTable), actions from `allowed` (edit, the owner's menu: merge, archive), archive and restore with their questions; states archived, merged (link to the kept chart), not found or hidden (one page), loading, error, support read-only. The card frame is the one later specs add their cards to.
   - i18n keys in Arabic; no name, phone or term in a URL, a log or the service worker cache.
3. **Flutter** — none.
4. **End-to-end** (Playwright against the real backend) — register with a family phone and a relation; duplicate warning, then open the existing chart; search by a variant spelling from the vectors; the owner archives and restores a chart. Screenshots of every state, light and dark, desktop, tablet and phone, compared with the approved drawings; axe on each screen.

Tests written first: the four journeys; a form test per contract error; chart states from the contract rows.
Estimated hand-written lines: ~4,450 (search ~900, form ~1,380, chart summary ~1,250, journeys and tests ~920).

## From A-03-01 (re-plan, 2026-11-27)
- Contract rows: every row of `A03Search`, `A03Register`, `A03Chart`.
- Criteria added on screen: 21–33.
- Components: none built here; RecordList, RecordHeader, DescriptionList and the Drawer «wide» come from A-03-12.
- Drawings: `A03Search`, `A03Register`, `A03Chart` and their tablet and phone boards (approved 2026-11-27).
- New estimate: ~4,450, about 450 over the budget (owner's choice).

## Stopped at
Built, reviewed and verified; PR open (cloud session, branch `claude/bold-ptolemy-db9hp3`).

## Evidence
- **Contract check (2026-11-30):** every row of `A03Search`, `A03Register` and `A03Chart` matches the built API (`packages/contracts/src/patient*.ts`, `apps/api/src/modules/patients/*.controller.ts`): routes, request and response fields, statuses, error codes and permissions as listed. No API change. Not a mismatch: the contract row's `relation` "asked only with a holder" means the form leaves `relation` out when the family preview shows none (backlog item "The family preview hides charts" closed by this).
- **Tests first:** `packages/web-shell/test/a03-{search,register,chart}.test.tsx` and `a03-format.test.ts` (47 tests, fixtures in `a03-support.ts`) written and run red for the right reasons (no box, no «مريض جديد», no `format.ts`), then locked. Changed after locking, with the owner's consent (2026-11-30): eleven `x as …` casts written as `must(x)` and one import order, for lint (no assertion changed); and, after review B1, one expectation: a registration with nothing acknowledged now sends no `acknowledgedCandidateIds` (it asserted `[]`, the bug).
- **Page tests:** web-shell 560 passed (60 files), with the review's 12 regression tests in `test/a03-review.test.tsx`.
- **Journeys** (`e2e/tests/clinic-web-a03.spec.ts`, the fifth seeded clinic's owner): (1) registers on a phone with a holder, picks «ابنة», sees «سُجّل الملف 3», and «فرد آخر من العائلة» keeps the phone; (2) a registration like an existing chart shows «ملفات مشابهة» and «فتح الملف» opens it; (3) «احمد» finds «أحمد …» (the shared hamza variant), ↓ then Enter open it; tablet 768 and phone 390 widths; (4) the owner archives (question names the file number) and restores. 4 passed; every screen axe clean, light and dark.
- **`verify` (fast):** format, lint-root, scripts-test, file-length, pub-get, drift, typecheck+lint+test (89 tasks), e2e (37 journeys) PASS; instructions failed once on two CLAUDE.md files over 4,096 bytes, fixed by condensing. The slice touches no build, boot, DB harness, drift generator or CI: CI's `verify (full)` is the gate.
- **Screenshots** (`E2E_SHOTS`, outside the repository; Arabic RTL, light and dark): `a03-search-idle`, `-results`, `-tablet`, `-phone`, `a03-register-family`, `-duplicate`, `-saved`, `a03-chart-owner`, `-archive-ask`, `-archived`; compared with `A03Search`, `A03Register`, `A03Chart` read from "Shifa Screens · Clinic web" (version 1795803267-332d). Fixed after the comparison: the back arrow before «المرضى» on the chart, the clock before «فتحتها مؤخرًا», the search box on its own line on a phone. Remaining differences, explained:
  - «دمج مع ملف آخر» is in «المزيد» but disabled («قريبًا»), and the read-log card has no «السجل كاملًا»: both screens are A-03-10's.
  - The drawing's notes under doctors («أُضيفت عند التسجيل») need data the API does not send; an inactive doctor shows «لم يعد في الفريق · يبقى على الملف» and «غير نشط».
  - The drawing's dashed "later cards" note is drawing-only (it says so).
  - The read log is the DataTable with its columns menu, as built in A-02-08.
- **Reviewer** (fresh context, 2026-11-30): three blocking findings, fixed with regression tests: B1 `acknowledgedCandidateIds` was sent without a tick (always `[]`, a tick surviving a new list, retry skipping the check), which the server takes as acknowledging hidden candidates; now only ticked ids, the tick resets when the list changes, retry goes through the checks. B2 a saved edit or family registration invalidated the open chart, writing a second audited read; now only count, recent and reads are refreshed. B3 moving a chart to a held phone dropped the relation shown; now sent. Non-blocking fixed: a 400 on no shown field says «لم يُحفظ الملف»; a 5xx on archive or restore keeps the question open with its error; a doctor limited to their charts with none keeps the box and the notice; the term capped at 100; the stale notice cleared after an edit. Deferred to `docs/backlog.md`: estimated birth date in the edit (N7). Also found: the frame's header avatar was an image named "" while `GET /me` ran (axe `role-img-alt`, fixed), and its initials wrap at 32 px (backlog).
- **Not drawn, decided here:** the search waits 300 ms after typing (Enter at once); the family and duplicate lookups wait 300 ms after the field settles; «فتحتها مؤخرًا» says «قبل 5 دقائق» from the device's clock.

## Notes for the next session
- A-03-10 adds merge and the full read log: enable «دمج مع ملف آخر» in `src/patients/chart/actions.tsx` and add «السجل كاملًا» to `ReadsCard`.
