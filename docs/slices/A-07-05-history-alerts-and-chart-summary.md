# A-07-05 History, alerts and the chart's clinical summary

Status: Merged ([#300](https://github.com/HussienALfajer/shifa/pull/300)) · Tier: T0 · Branch: `feat/A-07-05-history-alerts-and-chart-summary`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 14–16, 28, 29 · Requirements: CLN-01 (alerts, problems, medications and visits cards), CLN-02, CLN-03 (visits; attachments in A-07-09), CLN-12, CLN-13 (source field) · Decisions: OD-106, OD-229

## Goal
The assistant and doctor keep the chart's history (allergies or «لا حساسية معروفة», chronic diseases, medications with «مضاد تخثر», surgeries, family and social notes, pregnancy) edited with history and ended, never deleted; alert chips and the summary cards and timeline reach every viewer of clinical content and nobody else.

## Plan
1. Contracts — `clinical-history` schemas per type (source clinic or self-reported, recorder, date, «تنبيه» flag), alert chips, chart summary (alerts, active problems, current medications, last visits), timeline page with type and doctor filters.
2. Database — `history_item` (type, payload by type, source, state active/ended with reason) and `history_item_revision` (append-only before/after); pregnancy with expected date (chip hidden after it). FORCE RLS, isolation cases; the A-03 merge moves items.
3. API — create, edit (a revision row), end «لم يعد قائماً» with reason; «لا حساسية معروفة» exclusive with active allergies; alerts endpoint; summary and timeline reads (attachments join in A-07-09); `clinical.notes.view` required for every read, the receptionist gets 403 and no chips; «my patients only».
4. Web — none (A-07-13).
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of each type's create/edit/end with revisions, sources, NKDA rule, pregnancy chip expiring, alert chips for viewers and absent for the receptionist and accountant, timeline filters, merged chart; route matrix; isolation cases; audit rows; leak test.
Estimated hand-written lines: ~4,200; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): `GET /clinical/patients/:id/alerts`, `summary` (with `reviewedHistory`), `timeline` (keyset paging, merged items with `fromFileNumber`), `GET /clinical/visits/:id/brief`, the history routes (add, `no-known-allergy`, edit with revisions, end, `confirm`, `reviewed`), `GET /clinical/lists/allergens` and its platform versions, 403 `reason: clinical_toggle_off`, the `AlertChip` shape with severities.
- Existing API: A-03's merge moves the clinical rows and combines history and problems once; the merge preview gains `clinicalCounts`.
- Spec criteria added: 33 (alert severities), 35 («من الملف»), 46 (merged chart), 47 (toggle off), 48 (a visit read in its timeline row), 49 (self-reported items confirmed), 50 (history read-only offline, «لا حساسية معروفة» ended by an allergy, duplicate agent refused), 51 (common allergens list, «راجعتُه اليوم»).
- Components: none (AlertChip in A-07-10).

## As built (2026-12-23)
- **Whose what.** The chips, the history, the problems and the vitals trend are the patient's in every branch. Visits (timeline, last visits, «آخر زيارة») are only those of the branches where the member reads visits, so a doctor of one branch does not learn of another's.
- **The history** is one table by type with checked fields. A change keeps what was replaced in `history_item_revision`; an item is ended with a day and a reason, never deleted, and stays readable. At most 300 items on a chart, ended ones too (`history_full`).
- **«لا حساسية معروفة»** is a row of its own: refused beside an active allergy (409 `allergies_recorded`), ended the same day by the first allergy.
- **Chips:** a severe allergy is critical; other allergies, an anticoagulant and a chronic disease are warnings; a flagged item and a pregnancy are information. A pregnancy's chip goes the day after its expected date. A chart says «لم تُسجَّل الحساسية» until something was recorded.
- **The chart's day** is Asia/Damascus: a chart belongs to no branch.
- **A merge** moves visits (each keeps the file it was written on, also after later merges), problems and history. Two active items combine only when they say the same (spelling folded): the clinic's word stays over the patient's own, a «تنبيه» on either is kept, and the other's source is shown in `alsoFrom`. What differs stays twice. An allergy on either chart ends the other's «لا حساسية معروفة». Two active problems of one diagnosis and side combine, the confirmed one stays. A list code is one disease in every list version, and a listed allergen is one agent by either name. Each move, combining, ending and «تنبيه» of a merge is an audit row of ids. Once a merge brings items, the kept chart's «راجعتُه اليوم» no longer counts.
- **The owner's switch:** the owner without `clinical.notes.view` gets 403 with `accessReason: clinical_toggle_off`. The contract said `reason`, which is taken by the validation details.
- **Audit:** each read of the chips, cards, timeline, history or revisions is one `clinical.chart_viewed` row naming the part; a visit read in its row is a `clinical.visit_viewed`.
- **The common allergens `2026.1`** (39) are Shifa's own wording, hidden until the super admin records a clinical review and enables them; free text works meanwhile.
- **No `commandId`** on the history's writes: they are online only (criterion 50) and a repeat is refused as a duplicate or stale.
- Files in the timeline and `hasAddenda` stay empty until A-07-09 and A-07-07.
- Migrations: `20261223045804_a07_history` (tables), `20261223045806_a07_history_policies` (row security, grants).

## Stopped at
Merged (2026-12-23).

## Evidence
- Slice tests: history, access, alerts, cards, timeline and brief, chart merge, leak test, route matrix, table access, support matrix and isolation cases pass.
- Chart speed (OD-244), a chart of 500 visits: opening (chips, cards and timeline at once) p95 83 ms, a page deep in the timeline 30 ms, a visit beside it 38 ms.
- `reviewer` and `security-reviewer` (2026-12-23): one blocking finding, found by both and fixed with tests: a merge that ended a statement or added «تنبيه» on the kept chart left no audit row, and named the other chart as the origin of rows that never left. Fixed too: an impossible timeline cursor (400, was 500), alike items missed (an allergen's two names, a code of two list versions), two alike of one chart kept as two, a review older than what a merge brought, a confirmation outliving a change of the item, answers of writes that changed nothing now audited as reads.
- `pnpm verify` (affected packages, 2026-12-23): all green.

## Notes for the next session
Medication stays free text until A-08's catalogue; keep the payload shape open for a catalogue id.
- A chart belongs to no branch, so a member who is a doctor in one branch and an assistant in another is limited by «مرضاي فقط» on the chart's own reads everywhere; on a visit the roles of its branch count.
- `history_item.source = self_reported` rows come with the patient's own form (A-11); tests write them directly.
