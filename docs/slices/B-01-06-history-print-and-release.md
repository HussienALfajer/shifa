# B-01-06 API: photo tags, note text, print and release to the app

Status: Planned · Tier: T0 (clinical content leaves the clinic; migration) · PR: auto-merge · Branch: the thread's
Specs: [B-01b](../specs/dental/B-01b-dental-chart-reading.md), criteria 2–6, 11–13, 15, 17, 18 on the server · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-06 · Requirements: DEN-13, DEN-14, DEN-25, DEN-57, PAT-25
Needs: B-01-03. Runs after B-01-05 (one thread on the contract at a time). Decisions: ADR-0058, ADR-0062, OD-334.

## Goal
A photo belongs to its teeth, the mouth prints as an issued document, and a patient gets a copy of the mouth only when their dentist sends it.

## Plan
1. In `packages/dental-chart`: the note text per item, the patient's sentences, and `MouthCopy`; the choice of what matters most.
2. Attachments gain `teeth[]` at upload and later; the note's section gains `dentalRecordIds[]`, the visit read `dentalInNote[]`.
3. Document kind `dental_chart` in A-08's issuing and `packages/print-templates`: marks, legend, written list, readable in grey.
4. Release subject `teeth` in A-11b's release: preview, send, send again, withdraw, versions, `changes[]`, the wait for an account; the push without clinical words.
5. Patient reads: the paper kind `teeth` with `mouth`; an app too old for it gets a row that says to update.

Tests written first: a mouth rebuilt on given days (2); every sentence and note line by table (5, 7, 8); a sent copy holds no note, diagnosis, wrong record, other author or price (13); send, again, withdraw, unsigned, other dentist, no account, recorded after the preview (11, 12); typed note text is never changed (5, 17); print goldens in colour and grey, an issued copy after a later record (6); isolation cases for clinic and account.
Estimated hand-written lines: ~6,000.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
