# B-01-06 API: photo tags, note text, print and release to the app

Status: Done · Tier: T0 (clinical content leaves the clinic; migration) · PR: auto-merge · Branch: the thread's
Specs: [B-01b](../specs/dental/B-01b-dental-chart-reading.md), criteria 2–6, 11–13, 15, 17, 18 on the server · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-06 · Requirements: DEN-13, DEN-14, DEN-25, DEN-57, PAT-25
Needs: B-01-03. Runs after B-01-05 (one thread on the contract at a time). Decisions: ADR-0058, ADR-0062, OD-334.

## Goal
A photo belongs to its teeth, the mouth prints as an issued document, and a patient gets a copy of the mouth only when their dentist sends it.

## Plan
1. In `packages/dental-chart`: the note text per item, the patient's sentences, and `MouthCopy`; the choice of what matters most.
2. Attachments gain `teeth[]` at upload and later; the note's section gains `dentalRecords[]` with their versions, the visit read `dentalInNote[]`.
3. Document kind `dental_chart` in A-08's issuing and `packages/print-templates`: marks, legend, written list, readable in grey; never releasable to the app as a document.
4. Release subject `teeth` in A-11b's release, one per chart: preview, send, send again, withdraw, versions, `changes[]`, the wait for an account; the push without clinical words.
5. Patient reads: the paper kind `teeth` with `mouth`, left out of the list for an app version that does not know it.

Tests written first: a mouth rebuilt on given days (2); every sentence and note line by table (5, 7, 8); a sent copy holds no note, diagnosis, wrong record, other author or price (13); send, again, withdraw, unsigned, other dentist, no account, recorded after the preview (11, 12); typed note text is never changed (5, 17); the list for an old and a new app version; reception and tags without `clinical.notes.view`; a send from a later visit replaces the earlier copy; print goldens in colour and grey, an issued copy after a later record (6); isolation cases for clinic and account.
Estimated hand-written lines: ~6,000.
Reviewers: `reviewer`, `security-reviewer`; a fresh agent critiques the plan before the first line.

## Detailed plan
Migration first, then package, contracts, API; the two reviewers at the end.

**Database** (`…_b01_mouth_release`, expand only, no row is rewritten; rollback: before the first mouth is sent or issued, drop the columns and restore the checks, guard and policy; after it the widened schema stays, and only the code goes back: older code does not read these rows)
- `attachment.teeth integer[] not null default '{}'`: at most 52, each an FDI number; UPDATE grant on the column.
- `visit_section.dental_records jsonb` (null: none), an array under 128 KB.
- `clinical_document` and `document_counter`: the kind `dental_chart`.
- `patient_release`: subject `teeth` with a column of its own, `patient_id`, unique in the clinic: one per chart, kept by the database. Code that does not know it sees no summary in it. `patient_release_guard` lets `patient_id` move for a chart merge alone; `patient_release_own_file` (the patient's wall) opens it through an open link to that chart, as the other subjects through theirs; the patient's role reads the column.
- `patient_release_version`: `visit_id` (the visit it was sent from), `mouth jsonb` (the `MouthCopy`) and `sent jsonb` (the records it was made of, for `changes[]`), all or none, never beside a summary's words; under 256 KB each.
- `clinical_command`: kinds `teeth_issue`, `release_teeth`.

**Packages**
- `dental-chart`: `marks.ts` (moved from `mouth`: what the records look like on a tooth), `tell.ts` + `tell-words.ts` (the patient's sentences), `copy.ts` (`mouthCopy`, `sentRecords`, `changesSince`), `note.ts` (`noteLines`, `staleInNote`).
- `tooth-art`: new, the points and paths of the teeth (moved from `mouth/src/art`), so that print draws the same teeth without React.
- `print-templates`: `mouth-page.ts` (sheet) and `mouth-drawing.ts` (SVG as text, patterns that differ without colour).

**API**, module `clinical`: `teeth-print.*` (preview, issue), `teeth-release.*` (preview, send, withdraw, the `teeth` of the visit's release), and changes to attachments, note, visit view, the mouth read, papers.

## Decisions
1. **The release belongs to the chart** (`patient_id`), not to a visit: one row per chart by a unique index. A merge moves it to the kept chart; where that has one of its own, the other's is withdrawn (`because: charts_merged`, by whoever merged) and stays on the merged chart as history.
2. `MouthCopy.teeth[]` lists **every** tooth that stands, in the order of the arches, with empty lists where nothing is recorded, because the app draws the whole mouth from the copy alone; an extra tooth has its own entry (`beside: true`) and no drawing. Each entry also says which mark of the legend it has (`kinds`, `dot`), so the app has no rule of its own.
3. Both previews answer `versions` beside the page or the copy, and the press sends them back: what is compared is what was looked at. The contract's rows say so.
4. `changes[]` compares, by record id, what the patient would read: planned or not, the item, the surfaces of a caries, the reason, "at another dentist". A new detail (the depth, the material) is no change. A plan done is `ended` and `new`. It gains `planned`, so that a planned crown is not named as a crown.
5. Sending an equal copy of the same day again writes no version.
6. Previewing and issuing on paper are a dentist's (verified, `dental`; narrower than the contract's row was, which is changed) with `clinical.notes.view` and `clinical.documents.print` in the branch whose letterhead it has, and `clinical.notes.write` as whoever issues a report; the preview names its signer, so nobody else has one. `pack.dental` is not asked: it guards writing the chart. `Mouth` gains `mayPrint`, so a screen shows no button that would be refused.
7. Any dentist with an own signed visit on the chart may send again or withdraw; the owner withdraws in the stead of the doctor it was sent by (OD-293). `teeth` is null to a member who reads the visit but not the chart («مرضاي فقط»).
8. The kind `teeth` is answered from app version `0.2.0`, which B-01-08 ships; without the header (the booking site) it is not. The same rule holds for the list, the counts on the home screen, a paper by its id (404) and the notice, which goes only to devices that know it.
9. The note's words for items come from `@shifa/i18n` through a function the caller passes; the patient's sentences are the server's (they are written into the copy) and live in the package.
10. `dentalRecords[]` sent with a section replaces what it had. Left out, it is kept while the text only goes on from the old one, and cleared by a copy or a rewrite, so that the note is never said to hold a line it lost. `dentalInNote[]` names the section of each (`linkId`). It is not checked against the chart: it only decides what the dentist's own screen offers.
11. A cancelled `dental_chart` has no replacement: it is issued again from the chart (`replace_not_allowed`).

From the critique of the plan (fresh agent, 15 points; 1, 2, 3 and 7 are in the plan above):
12. **What is sent is what is signed.** Events of a visit that is still a draft (a colleague's, an assistant's) are left out of the copy, of its `versions` and of `changes[]`; a visit signed later is `new` there. The paper shows the mouth as the dentist who prints it sees it, their open draft included: it is printed before signing.
13. While merged charts disagree on a tooth (`settle[]` is not empty), neither a copy nor a paper is made: 409 `teeth_unsettled`. The dentist answers the question first.
14. A typed reason of an extraction reaches the patient word for word (the field says so where it is typed); a typed detail never does.
15. A notice about a mouth is written only for an account with a device that knows the kind; without one it is dropped, and the paper is «جديد» in the list after the update. The count of papers beside an appointment does not include it.
16. Locks of an issue: the chart, its mouth, then the number, as a merge takes them.

From the reviews (at 134b76d, a second look at eebdee0; all fixed; the security review found no way across a wall):
17. What a draft ended stands again in the copy, unless something signed on the tooth since would have ended it too. Where the signed work only makes sense on what the draft did (a bridge over the tooth it took out, a root canal after it called the extraction a mistake), the draft's commands on that tooth count whole, their ends and what they gave back; a mistake that nothing signed turns on does not. The same for the teeth a draft says are there. No words of a draft are ever in the copy. What merged charts disagree on is asked, whatever a draft did between. The copy's `versions` tell a draft's ends apart, so signing it after the preview answers 409 `stale`.
18. A record of a tooth the dentist says is not there (the dentition changed) leaves the copy and is told as `ended`. A record taken off and said again in the same words is no change.
19. An extraction another dentist does keeps its reason: «يُحال إلى طبيب آخر من أجل: قلع. والقلع …». The rule is that an extraction is never told without one.
20. A sender who is no verified dentist any more may only take the mouth back, and is offered only that.
21. A merge that hands a sent mouth to the kept chart writes `clinical.release_changed` under that chart, with the chart it came from.
22. An explicit `copiedFrom: null` takes the mark of a copied section off, whatever its text.

## Locked test changes
No test was locked. Three older tests list what exists and gained the new rows: the conflict of a note (`dentalRecords: []`), the chart's foreign keys, the production paths.

## Evidence
- `packages/dental-chart` 467 tests, and 12,000 random mouths of signed and draft visits (no crash, no half bridge, no draft's record in the copy); contracts 654; the TypeScript client 607 and the Dart one 604; print goldens in colour and grey looked at.
- API: the slice's own tests (release 18, print 7, photos and note 7, patient paper, leaks) and 1,281 older ones around them; the six that failed were two defects and the three lists above, and pass.
- Not seen: any screen. B-01-07 and B-01-08 draw what this answers.

## Stopped at
Built and reviewed. Left over: [from-B-01-06](../backlog/from-B-01-06.md).
