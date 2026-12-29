# B-01-03 API: late sending, conflicts, merge, export and dental lists

Status: Done (2026-12-29) · Tier: T0 (clinical records, chart merge, export) · PR: auto-merge · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 17, 19, 20 on the server, Edge cases, Privacy · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-03 · Requirements: DEN-49, DEN-62
Needs: B-01-02. Decisions: ADR-0031, ADR-0057, OD-17.

## Goal
Records made without a connection arrive once and in order, two people never overwrite each other, and the mouth survives a merge of charts and leaves in the clinic's export.

## Plan
1. Commands made offline: `after` chains on one tooth, a refused one refuses what follows it on that tooth and nothing else; `deviceTime` is kept beside the server's time, which rules.
2. Conflicts: 409 `stale_tooth` with the server's records of those teeth only; the choice is a new command and the other version stays readable.
3. Merge of two charts: both histories move, `settle[]` lists the teeth that disagree, a dentist settles each with `settle`, which may keep both; audited like the other merge steps.
4. Export: a table of tooth records in the clinic's export, with its classification.
5. List `dental_diagnoses` in the platform's clinical lists; it stays hidden until the advisor's review (OD-17), free text works meanwhile.

Tests written first: two writers on one tooth and on two (20); add, change and «تم اليوم» on one tooth made offline (19); a batch sent twice, late, out of order, after signing (19); a merge with agreeing and disagreeing teeth; the export holds every record of one clinic and none of another; a hidden list (17).
Estimated hand-written lines: ~5,000.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
The design is in [dental-chart.md](../architecture/dental-chart.md), from "Late sending" on.
- A fresh agent critiqued the plan before the first line. Taken: `settle` is of merges only; two writers choose with `set_aside`, a `remove` whose name says why; a dropped treatment gives back all it had ended; `earlier_missing` apart from `earlier_refused`, which is now kept; `tooth_merge` holds the visits of both sides, so a chain of merges keeps its sides apart; `merges[]` and `settlements[]` in the answer; a settlement can be ended as wrong after signing; the kind of a diagnosis in the list the advisor reviews.
- Where the unsent version cannot be beside the other's, only the device can show it once more: the dialog's sentence «ما لا تبقيه يظل مقروءًا على السن» does not hold there (B-01-05).
- The live list travels in the mouth, not on a route of its own: it is short, only a dentist in a visit needs it, and it must be there offline.
- `dental_diagnoses` does not ask the reviewer's profession: its words are pharmacist and doctor, and a dentist reviews this one.

- A follower of a command whose answer was not kept (`earlier_missing`, `command_id_taken`) is asked to come again too: only a kept answer is one.
- Every write's answer carries `settle[]` and `merges[]` whole, not of its teeth alone: an answer about one tooth may settle another (a bridge). A screen needs no second read.
- `merges[].lastEventId` names the last event the answer itself holds: a record taken off in the visit that wrote it is not in it.

## Migrations
- `20261229012045_b01_teeth_merge` (expand): the table `tooth_merge`; `tooth_event.diagnosis_code` and `.diagnosis_list_version` (nullable) with their check; four word checks widened (`tooth_event` twice, `clinical_list_change`, `clinical_list_review`).
- `20261229012046_b01_teeth_merge_policies` (expand): its row security, grants (SELECT, INSERT) and append-only trigger.
- Rollback: the release before runs on them (it neither reads nor writes what is new). Dropping the table and the columns, and narrowing the checks, is a contract migration.

## Locked test changes
- `teeth-write.test.ts`, "a command made after a refused one is refused too": of B-01-02, where the refusal reached every tooth and was not kept. Criterion 19 says it follows on that tooth and nowhere else; the test now says so.
- `visits.test.ts` (the package) and the lists' tests: a diagnosis has a code and a list version; the platform has eight lists.

## Evidence
2026-12-29, on the last tree of each: `packages/dental-chart` 361 tests; `packages/db` guards, isolation and lists 423; `apps/api` `clinical`, `clinical-lists`, `patients`, `architecture`, `telemetry`, `exports`, `entitlements`, `capabilities`, `team` and `identity` 1,401 (two of `table-access` failed, were fixed and run again), and the dental files again after the review; `web-shell` lists 29. Typecheck and lint of the changed packages. The new tab was looked at in the browser, wide and phone.

## Review
- `critic` on the list's tab: six points, all taken (a dentist is named as the reviewer; plainer texts; no machine key beside a diagnosis).
- `reviewer` and `security-reviewer` on `3d2b97c0`. One high: after an answer that kept both, a later treatment taken back ended one of the two. Five medium: the kind of teeth after two merges; records after a merge shown as the other chart's; a change of the last event before a merge; a write on a merged chart told of other teeth without its `dental.chart_viewed` row; fifty `settle` on a chart filled by a script held the API for up to minutes (now 3.4 s on 9,800 events, and 0.01 s on a full one). Two low: an answer given in other charts; a write that waited for a merge now holds the chart it is moved to before the visit (`lockVisit`). All fixed, with tests but for the last, which needs two merges in one write.
- Second look, `reviewer` on `8a0cc738`: the high one had a remainder (a treatment the answer gave back could still end the kept record); fixed with its test, and 9,000 random sequences of merged charts, each write taken back, all give the mouth they had.
- Second look, `security-reviewer` on `8a0cc738`: one medium, a `settle` of the whole mouth on a chart merged tens of times asked every question again for each merge (2 s on 30 charts and 4,800 events, now 0.1 s: asked once).
- Both remainders were fixed after the second and last round, and not looked at again by a reviewer.

## Stopped at
Finished. Left: [backlog](../backlog/from-B-01-03.md).
