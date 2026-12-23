# A-07-11 UI code 1: the visit, note, signing and addenda

Status: Merged ([#305](https://github.com/HussienALfajer/shifa/pull/305)) · Tier: T0 (clinical record integrity) · Branch: `feat/A-07-11-ui-visit-note-sign-addenda`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens «الزيارة», «ملحق», «عباراتي»; criteria 1–7, 19, 20, 29 on screen · Requirements: CLN-04, CLN-05, CLN-08, CLN-24 to CLN-26 · Decisions: ADR-0046, ADR-0047

## Goal
The doctor opens Reem's visit from «التالي» or the chart, writes the SOAP note with phrases, «عباراتي» and «نفس الزيارة السابقة», sees «يُحفظ…/محفوظ» and the conflict with both texts, signs, and reads a signed visit with its addenda; «زيارة بدون موعد» from the chart.

## Plan
1. Check the A-07-01 drawings and contract rows against the built API (A-07-02, A-07-06, A-07-07); a mismatch is fixed in the API, never in the client.
2. Web — route and screen «الزيارة» (header with alert chips and state, note sections rendered from `@shifa/clinical-templates`, autosave at most 3 s after typing stops, conflict view, sign with refusal states, signed read-only, addendum dialog, «عباراتي» manager), entry from «دوري»'s «التالي» and the chart; `allowed` drives every action; desktop, tablet, phone.
3. Flutter — none.
4. End-to-end — journey: doctor «التالي» → note with a phrase and «نفس الزيارة السابقة» → sign; addendum by a second doctor; screenshots against the real backend compared with the drawings.

Tests written first: page tests per state (saving, saved, conflict, signed, refused, no permission, error), the 3-second debounce, `allowed` hiding actions; the two journeys.
Estimated hand-written lines: ~4,400 (two checkpoints: the note with autosave and conflict, then signing and addenda); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): every «الزيارة» row except vitals, diagnoses, services and follow-up (A-07-12); «الملحق»; «عباراتي».
- Spec criteria on screen: 30, 31, 32, 34, 35, 38, 41, 62.
- Components: NoteSection, AlertChip (A-07-10).

## Built (2026-12-23)
- `/visits/:id` («الزيارة»): the note saved by `src/clinical/visit/note-saver.ts` alone (1.5 s after typing stops, 10 s at the latest, one save at a time, the same command after a lost answer, both texts of a conflict kept), phrases, «نفس الزيارة السابقة», signing, addenda, «التالي» from the visit; «زيارة بدون موعد» on the chart, «فتح الزيارة» on «دوري», «عباراتي» at `/account/phrases`.
- Vitals, diagnoses, services, follow-up and files are read here; A-07-12 and A-07-14 write them.
- API, two gaps found by the screens: `Visit.own` (the note is the reader's own to write) and `SaveNoteResult.version` (the visit's version the save made, so its own signal needs no new audited read).
- `@shifa/ui`: Dialog and AlertDialog ran 16 px off a phone's edge; they now keep the margin. NoteSection takes `copyDisabled`.
- A signed visit takes no words from the screen between the press on «توقيع» and the answer: the note is locked, and signing waits for a text that is being copied.

## Stopped at
In review (2026-12-23).

## Evidence
- `pnpm verify` (2026-12-23): every step green but one test of `@shifa/api` (2,454 passed, 1 failed): `test/contract/hardening.test.ts`, untouched by this slice, went over its 5 s limit while the machine was loaded; run again alone, its file passed (9 of 9). `verify full --part ui`: all green
- Isolation suite: with `verify` (`apps/api`); no new table or route
- Journeys: `e2e/tests/clinic-web-a07-visit.spec.ts`, 4 passed against the real backend; axe clean in light and dark at 1280, 768 and 390 px
- Reviewer findings fixed: signing could lock words not on the screen (while the visit is read, and with a copy on its way); a signature answered after the page was left stayed in the cache; an addendum's text was lost by navigation; timed saves ran without a pause while typing; a visit no longer allowed kept its content on the screen; versions of other devices counted as own; an addendum read the visit twice; a refused copy took other sections' marks; repeated reads after a lost connection merged into one; the opening buttons now need `clinical.notes.view`. Critic: focus on the missing complaint, the reason beside «توقيع», the compact header's type and number, the pressure tile, four texts, copy buttons that stay in place.
- Deferred: sign-out or a clinic switch drops unsaved note text without a question (A-07-15, criteria 27 and 58); two phone layout items (backlog, "From A-07-11")

## Notes for the next session
A-07-12 fills the vitals, diagnoses, services and follow-up cards of `visit/read-cards.tsx` and raises their writes through `useVisitSignals().during`, so their own signals read nothing again. Offline drafting is A-07-15.
