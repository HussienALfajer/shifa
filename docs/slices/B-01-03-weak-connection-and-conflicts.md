# B-01-03 API: late sending, conflicts, merge, export and dental lists

Status: Planned · Tier: T0 (clinical records, chart merge, export) · PR: auto-merge · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), criteria 17, 19, 20 on the server, Edge cases, Privacy · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-03 · Requirements: DEN-49, DEN-62
Needs: B-01-02. Decisions: ADR-0031, ADR-0057, OD-17.

## Goal
Records made without a connection arrive once and in order, two people never overwrite each other, and the mouth survives a merge of charts and leaves in the clinic's export.

## Plan
1. A batch answers `applied[]` and `refused[]` by command; one refusal does not hold back commands on other teeth; `deviceTime` is kept beside the server's time, which rules.
2. Conflicts: 409 `stale_tooth` with the server's records of those teeth only; the choice is a new command and the other version stays readable.
3. Merge of two charts: both histories move, `settle[]` lists the teeth that disagree, a dentist settles each; audited like the other merge steps.
4. Export: a table of tooth records in the clinic's export, with its classification.
5. Lists `dental_diagnoses` and `dental_reasons` in the platform's clinical lists; `dental_diagnoses` stays hidden until the advisor's review (OD-17), free text works meanwhile.

Tests written first: two writers on one tooth and on two (20); a batch sent twice, late, out of order, after signing (19); a merge with agreeing and disagreeing teeth; the export holds every record of one clinic and none of another; a hidden list (17).
Estimated hand-written lines: ~5,000.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
