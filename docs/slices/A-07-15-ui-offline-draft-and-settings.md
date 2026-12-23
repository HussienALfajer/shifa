# A-07-15 UI code 5: clinical settings and clinical lists

Status: Merged ([#309](https://github.com/HussienALfajer/shifa/pull/309)) · Tier: T0 (what marks every reading, platform content) · Branch: the thread's
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 9, 21, 56, 60, 61; screens «الإعدادات السريرية» and admin «القوائم السريرية» · Requirements: CLN-32, CLN-37 · Decisions: ADR-0031, OD-17, OD-232, OD-233

Split on 2026-12-23 (Claude, under the owner's delegation for A-07): the offline draft and the sign-out warning are [A-07-16](A-07-16-ui-offline-draft.md), which waits for A-07-13 and A-07-14; the file keeps its name so links hold.

## Goal
The owner sees and sets the ranges that mark a reading and the period of «بانتظار التوقيع», with who changed what; the super admin records a list version's clinical review, enables it for every clinic and can hide it.

## Plan
1. Check the drawings and the contract rows against A-07-03 and A-07-04's admin routes.
2. Web — clinic web `/settings/clinical` (ranges by age band, sample tile, hours, change log, a new platform version); admin web `/clinical-lists` (four tabs, versions, review, diff, browse, enable, hide).
3. Flutter — none.
4. End-to-end — the owner's change marks the next reading; a list is reviewed, enabled and hidden.

## Differences from the drawings
- «الإعدادات السريرية»: children's cells are empty, not the drawing's sample values: no reviewed values exist (OD-247). While the platform hides its ranges the page says so. Each pair of fields is headed «الأدنى» and «الأعلى», the bar leads to the first error, and the sample shows its range. The clinic settings page links here, and the period's card links the drafts waiting per doctor.
- «القوائم السريرية»: admin web keeps its side navigation, which on a phone opens from a menu button on every admin page. A hidden list can be enabled again. The vital ranges are in force before any review (OD-247), which their tab says. Every dialog and answer names its list, as the lists share version numbers.

## Stopped at
Done (2026-12-23): every plan step.

## Evidence
- `verify` (2026-12-23, before main with A-07-14 came in): every step passed but two tests, both fixed and run again: a visit test that waited a fixed time (1 of 1,772 in web-shell), and the route matrix, whose two settings samples lacked `clinicId` (4 of 2,477 in the API). After the merge: types, lint and drift for all, and the clinical page tests. CI's `verify (full)` is the full gate.
- Journeys: `clinic-web-a07-care` 4 of 4 and `admin-console` 4 of 4, with screenshots by phone, tablet and desktop, light and dark.
- Reviewer findings fixed: a second visit offered the last visit's values and could lose typing when the new ones came; the fields stayed open during a save; restoring while the platform hides its ranges promised a range that would not come; a version newer than the page could be accepted unseen; a comparison did not show a change of side; a failed read again was silent. Security: a save opened in one clinic could land in another after a switch in another tab (`clinicId` in both writes, 409); an answer after the session ended was still kept; enabling hidden ranges was described as waiting for owners, though it acts at once.
- Critic: nine of ten findings applied. Kept as drawn: the age bands' order on a phone.
- Locked test changes: none.
- Left for later: [backlog](../backlog.md), «From A-07-15».
