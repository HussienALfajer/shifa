# B-01-08 Patient app: «مخطط أسناني»

Status: Planned · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-01b](../specs/dental/B-01b-dental-chart-reading.md), criteria 13–15, 19 in the app · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-08 · Requirements: PAT-25
Needs: B-01-06. OD-335 decides the look of the drawing; without an answer the approved flat drawing is built.

## Goal
A patient, or a parent for their child, opens «ملفي» and understands their mouth and what is planned.

## Plan
1. The row in «ملفي» with «جديد» and the filter «الأسنان»; the screen with its drawing, the sentence of the pressed tooth and the list.
2. Names of teeth and sides as the patient sees them, with the number; a child's mouth in words to the parent.
3. States: nothing planned, no records, newer copy, withdrawn (the kept copy is erased), offline seen and never seen, loading, error. A kind the app does not know becomes the row «حدّث التطبيق» and never breaks the list; the version that knows `teeth` is the one the server asks for.
4. Kept on the phone as other papers are, behind the same lock and hash.

Tests written first: widget tests and goldens of every drawn state: phone, small phone, twice the text, dark (14); the screen reader gets everything from the list (14); a withdrawn copy is gone from the phone; a tooth's number stands in the list (19); journey from sending to reading.
Estimated hand-written lines: ~4,000.
Reviewers: `reviewer`, `critic`. Not provable here: a real phone and TalkBack.

## Decisions
None yet.

## Locked test changes
None.

## Stopped at
Not started.
