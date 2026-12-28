# B-01-02 API: the chart core

Status: Building · Tier: T0 (clinical records, RLS, migration, permission key) · PR: waits for the owner (a new permission key) · Branch: the thread's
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

## Design (before the first line)

**One append-only table, `tooth_event`.** Every write is an event on a *record* (`record_id`, made by the client). A record is a `tooth` record, a `note`, a `diagnosis` or a `dentition`. The present state, the versions of the teeth, the mouth on a day and whether a visit is empty are all computed from the events by the package; nothing derived is stored.
- Columns: `id`, `written_at` and `position` (the order of writing: always after the chart's last event, whatever the clock says; a repository test allows no sequence), `visit_id`, `command_id`, `command`, `subject`, `record_id`, `version` (1, 2, … per record; unique with it), `kind` (`added`, `changed`, `marked_done`, `ended`, `undone`), `tooth`/`beside`/`area`, `group_id` and `role` of a bridge's unit, the full values after `added`/`changed`/`marked_done`, for `ended` its `how`, reason, the surfaces it took and `ended_by_record_id`, for `undone` the event it takes back (`undoes`), `day` (the day it counts from), `written_by`. The keys of items, details and reasons are the package's; the database checks their shape only, so a new one needs no migration.
- It hangs off the visit and holds no patient id, so a merge that moves visits moves the mouth. `visit_content_guard` (A-07-07) refuses an insert into a signed or deleted visit; a new statement trigger refuses UPDATE and DELETE to everyone; `shifa_app` has SELECT and INSERT.
- A tooth's version is the number of events on it, those of discarded visits too; `0` is the whole mouth, the areas and the dentition.
- `dental_favourite`: one row per member, `adult[]`, `child[]`.

**What is in force.** An `undone` event takes back one earlier event; an `undone` that is itself taken back does nothing. A record whose `added` is taken back reads `ended.how = undone`. An `ended` may take only some surfaces (a filling on O of caries on M and O).

**One way to write.** `decide(mouth, command, context)` in the package answers a refusal or the new events; screen and server call it. Adding, changing, marking done, removing, ending as wrong and undoing are all: take the record and what it had ended out of the mouth, ask `whyNot`, compute what the new state ends, and write only the difference. What is given back but was treated meanwhile by a later record is ended again by that one. After it, no place may hold a conflict it did not hold before (a planned implant with a tooth there, a bridge without its hold): otherwise `impossible`.
- `add` carries `parts[]`: one record id for each tooth or area (a bridge's units share a `groupId`). One command is written whole or not at all, and is one undo.
- A record ends only what came before it in the order of writing, surface by surface: correcting a detail or a day never ends what was recorded after it; a surface gained later is treated then.
- What a treatment took of a record is kept by surface, so each comes back when what took it is taken back.
- A treatment ends caries only up to the day it was done: what was found later stays (the critic's 4). What a visit writes counts from the visit's day, also when its draft is finished on the next one. Its plans, and everything on a tooth that is gone, end whatever their day.
- Existing over existing: a treatment done now (`done_here`, or a plan marked done) replaces the old one of its kind (`replaced`); one only found where the same is already recorded is `already_recorded`; a finding with another detail (mobility 1 → 2; for caries, on the same surfaces only) replaces the old finding.
- An older treatment told now does not replace a newer one of ours (`already_recorded`).
- A bridge is named by its id or by any of its units, and always as a whole.
- A chart holds at most 5,000 events (`chart_full`): a real mouth stays far below, and one write on a fuller one would hold up every clinic.
- `ends[]` must name every record the command ends, else `would_end`; the package also says which of them the screen has to ask about (the trial's rule: not caries under its filling or crown, not the item's own plan).
- `remove` takes back what this visit wrote on the record; `undo` takes back the last command on it in this visit that still stands, so a second press goes one step further back; an undo is not undone. From another visit, signed or not (its dentist may have left), a plan can be changed, marked done or ended as wrong, and anything else only ended as wrong, also when something had already replaced it.

**The write route.** In one transaction: the command ids' locks (sorted), the visit's lock, an advisory lock on the chart, the commands answered before (read only now, so one still on its way when it was named in `after[]` is seen), the mouth read once, the commands decided one after the other in memory, the events, `clinical_command` rows, visit version, audit rows and signal written at the end. A base is right when the tooth stands at `baseVersions`, or its last event came from a command named in `after[]` (a list: a bridge follows several teeth). A refusal about the mouth is kept too, so that a repeat answers the same; one about the person or the visit (`forbidden`, `visit_signed`, `command_id_taken`) is not. Known commands are answered before the visit's state is asked, so a repeat after signing says «saved». The answer names the visit version it was written on: a client that read another one reads again before it signs. A record id is looked up in this chart alone; one it does not hold is `unknown_record`, and an `add` with an id the clinic already has is `id_taken`.

**Access.** Read: `clinical.notes.view` and the chart visible, as visits. Write: own draft visit with `clinical.notes.write`; or the key `dental.chart.assist` with `clinical.notes.view` in the visit's branch. In both the visit's doctor is verified with specialty `dental` and the clinic holds `pack.dental`; never in a support session. The assistant cannot write or take back notes, diagnoses and «سُجّل خطأً» (`forbidden` in `refused[]`), whatever command would do it. A write asks for the chart by the rule of a read («مرضاي فقط» counts every role). An answer that says more than the request wrote (others' records, a repeat, any refusal) writes a `dental.chart_viewed` row; audit rows hold ids and counts, never a tooth.

**Emptiness.** `visitsWithTeeth(tx, ids)` (an event in force other than `undone`) is asked by `draftsWhere` (`ready`, `empty`), signing, `visitView.empty` and `isWritten` (which also decides whether a moved appointment takes its visit along).

**Dentition.** By age until the dentist says otherwise; a tooth with a standing record keeps its place until then, so no plan disappears on a birthday. When the dentist lets a milk tooth go, its plans end and its findings stay with it. A change that would leave a recorded tooth without a place, or change one in a bridge, is refused. `Mouth` carries the dentition's events, and notes and diagnoses carry theirs, for `mouthOn`.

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
Not started.
