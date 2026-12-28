# B-01-02 API: the chart core

Status: Planned · Tier: T0 (clinical records, RLS, migration, permission key) · PR: waits for the owner (a new permission key) · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 1, 3–7, 10–18 on the server, Permissions · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-02 · Requirements: DEN-01 to DEN-11, DEN-15, DEN-24, CLN-33 to CLN-36
Needs: B-01-01 merged. Decisions: ADR-0009, ADR-0047, OD-330 to OD-333.

## Goal
A dentist's tooth records are stored for good, by the rules the owner approved, and no other clinic, role or signed visit can change them. No screen yet.

## Plan
1. **Package `packages/dental-chart`** (pure, shared by API and web): teeth and dentition by age, surfaces, the items and their details, what an item ends, what is refused and why, `mouthOn(records, day)`, the undo of a record. Moved from `spikes/s8-charts/prototype/src/dental/` and `src/visit/`, rewritten to the product's rules, not copied blindly.
2. **Contracts:** `clinical-teeth.ts` (`ToothRecord`, `Mouth`, `ToothCommand`), the three routes, the refusals `stale_tooth`, `would_end`, `impossible`, `already_ended`; then the generated clients.
3. **Database** (expand): records with their events (a change keeps what stood before), groups, tooth notes, diagnoses, dentition, a version per tooth, favourites; append-only by grant and guard; FORCE RLS, classification, isolation cases.
4. **API:** module `clinical-teeth` beside `clinical`: read, write in one transaction with the versions of the touched teeth, `commandId`; signing locks the records, and a visit with tooth records is not empty for signing, `Visit.empty`/`ready`, «بانتظار التوقيع», `delete-empty` or `seenAmong`. One result per command from the start (`applied[]`, `refused[]`), and the visit's new `version` in the answer.
5. **Access:** entitlement `pack.dental` (off everywhere), key `dental.chart.assist` (off by default, per member), specialty `dental` for writing; route matrix, support matrix.
6. The PR carries the five-line Arabic risk summary for the permission key.

Tests written first: tables of the package for criteria 5–7 and 11–16, the 14 faults of the [automated trial](../spikes/s8-automated-trial.md) among them; update and delete refused by the database (3); write before and after signing (4); each place that asks whether a visit is empty; sign right after a tooth write without reading again; assist without `clinical.notes.view` refused; with and without entitlement, specialty and key (1); each refusal and `would_end` (13, 14); a leak test that tooth, item and note reach no log, URL, signal or audit row; isolation cases.
Estimated hand-written lines: ~7,000. Parts for review: the package; database and API.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
