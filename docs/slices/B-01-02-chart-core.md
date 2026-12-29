# B-01-02 API: the chart core

Status: Done (#403, 2026-12-29) · Tier: T0 (clinical records, RLS, migration, permission key) · PR: merged on the owner's word (a new permission key) · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 1, 3–7, 10–18 on the server, Permissions · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-02 · Requirements: DEN-01 to DEN-11, DEN-15, DEN-24, CLN-33 to CLN-36
Needs: B-01-01 merged. Decisions: ADR-0009, ADR-0047, OD-330 to OD-333.

## Goal
A dentist's tooth records are stored for good, by the rules the owner approved, and no other clinic, role or signed visit can change them. No screen yet.

## Plan
1. **Package `packages/dental-chart`** (pure, shared by API and web): teeth and dentition by age, surfaces, the items and their details, what an item ends, what is refused and why, `mouthOn(records, day)`, the undo of a record. Moved from `spikes/s8-charts/prototype/src/dental/` and `src/visit/`, rewritten to the product's rules, not copied blindly.
2. **Contracts:** `clinical-teeth.ts` (`ToothRecord`, `Mouth`, `ToothCommand`), the three routes, the refusals `stale_tooth`, `would_end`, `impossible`, `already_ended`; then the generated clients.
3. **Database** (expand): records with their events (a change keeps what stood before), groups, tooth notes, diagnoses, dentition, a version per tooth, favourites; append-only by grant and guard; FORCE RLS, classification, isolation cases.
4. **API:** in the module `clinical` (its visits, locks and emptiness are internal to it), files `teeth*`: read, write in one transaction with the versions of the touched teeth, `commandId`; signing locks the records, and a visit with tooth records is not empty for signing, `Visit.empty`/`ready`, «بانتظار التوقيع», `delete-empty` or `seenAmong`. One result per command from the start (`applied[]`, `refused[]`), and the visit's new `version` in the answer.
5. **Access:** entitlement `pack.dental` (off everywhere), key `dental.chart.assist` (off by default, per member), specialty `dental` for writing; route matrix, support matrix.
6. The PR carries the five-line Arabic risk summary for the permission key.

Tests written first: tables of the package for criteria 5–7 and 11–16, the 14 faults of the [automated trial](../spikes/s8-automated-trial.md) among them; update and delete refused by the database (3); write before and after signing (4); each place that asks whether a visit is empty; sign right after a tooth write without reading again; assist without `clinical.notes.view` refused; with and without entitlement, specialty and key (1); each refusal and `would_end` (13, 14); a leak test that tooth, item and note reach no log, URL, signal or audit row; isolation cases.
Estimated hand-written lines: ~7,000. Parts for review: the package; database and API.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Design
[Dental chart](../architecture/dental-chart.md): the events, the one way to write, the write route, access. Written before the first line, and kept true by the later slices of B-01.

## Decisions
- **The plan's critique** (a fresh agent, before the first line): 15 findings, 13 taken into the design above. Not taken: a `settled` event kind now (B-01-03 widens the check when it writes the first one), and leaving `after[]` to B-01-03 (its row is this slice's).

- **Rules the spec leaves open,** taken as the prototype had them until a dentist tries the chart (OD-330): a ready steel crown is a crown (it ends caries and replaces a crown); an impacted tooth can be recorded as missing from the mouth and be extracted; a finding recorded again with another detail replaces the old one; caries found after a treatment's day is not ended by it; in a mixed dentition the places 1 to 7 are shown.
- **One `mouth` in the write's answer,** for all its commands, with the teeth they touched or a refusal names; the contract had records on each command. The other changes to the rows this slice owns are in the contract itself.
- **Kept refusals.** A repeat answers from `clinical_command`, which keeps the ids and the code of a refusal, never what was sent. A repeat that shows records writes a `dental.chart_viewed` row, as a read does.
- **The read of a visit asks for its mouth with `visitId`,** so one read says what may be done in the open visit; without it the mouth is read only.
- **A verified dentist** is asked of `doctor_profile` directly (an exception in the table-access test): an active membership, standing `verified`, approved specialty `dental`.
- **Archive:** both tables are in the clinic's full export, with Arabic words for every column and code.
- The tests of the package were written beside its code and committed first; those of the database and the API were written with their code.

- **From the reviews, left as it is:**
  - A second caries over the first (O, then M and O) records M alone, as the screen shows; taking off the first leaves M.
  - A plan done after part of it was already treated is done only where it was left: a surface nobody treated must not read as done.
  - One new `recordId` sent to two charts at the same moment can answer 500 once; nothing is written, and sent again it is `id_taken`.
  - A done bridge leaves the caries and the planned crown of its abutments, and a crown leaves a veneer: the prototype's rules, for the dentist who tries the chart.

## Migrations
`20261228203654_b01_dental_chart` (two new tables, one command kind, one index) and `20261228203656_b01_dental_chart_policies` (RLS, grants, triggers). They only add. Rollback: the API of before does not know the tables, so it runs beside them; dropping them loses what was recorded, so it is not done once a clinic holds `pack.dental` (none does).

## Locked test changes
None.

## Stopped at
Built. Its pull request waits for the owner's click. B-01-03 and B-01-04 start when he says so.

## Evidence
- `verify` on the final code: all steps but one test of 4,028 in the API, a missing row of the chart's read in the support matrix. Added (not a locked test) and run again; then the packages the gate had not reached (the web apps, the journeys' package, the patient app), alone.
- Reviewed at `78f7741a` (package; database and API; security), fixes at `6aa30743`. Fixed, each with a test: corrections that ended later records, surfaces lost by an undo, a bridge taken apart by one unit, a draft finished on the next day, two notes on one tooth, an older day drawn with later words, a wrong mark that an undo hid, a command refused while the one it follows was being written, refusals that left no trace of the read, one rule for whose chart is read and written, a leak test that did not see queries, and presses that could hold up every clinic (hence the limits). The second look's last findings are fixed and tested, without a third look.
- 3,000 mouths pressed at random, 40 presses each: no conflict, and all taken back leaves the mouth as it was.
- Left: [backlog](../backlog/from-B-01-02.md).
- Not checked: no screen exists yet; the member's new switch and the entitlement were not looked at in the browser, only their lists' tests; no dentist has tried the rules (OD-330).
