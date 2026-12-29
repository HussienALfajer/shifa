# B-01-08 Patient app: «مخطط أسناني»

Status: Done · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-01b](../specs/dental/B-01b-dental-chart-reading.md), criteria 13–15, 19 in the app · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-08 · Requirements: PAT-25
Needs: B-01-06. OD-335: the owner chose a still picture of the solid mouth and approved its drawing on 2026-12-29, for the app and for the dentist's preview «ما يراه المريض».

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
- **The still mouth is baked in parts and shipped with the app** (`packages/shifa_ui/assets/mouth`, six files, 5.2 MB): two jaws for each of three dentitions, with a picture of every paint, a missing tooth and the tooth that stands in for another. The phone puts them together, so a mouth needs no picture from the server, no 3D and no connection, and there is no change of the API. The clinic's preview draws the same files; its service worker does not keep them ahead of need.
- **Two renderers, one set of rules**: `packages/mouth/src/still/draw.ts` and `packages/shifa_ui/lib/src/widgets/mouth/still_jaw.dart`. The baked files are checked for their shape and content, not for being fresh: two machines do not draw the same bytes.
- **The jaw keeps its gum ends when the last teeth are gone**, so the dashed place of a missing wisdom tooth lies on gum. In the approved drawing the jaw was shorter there.
- **A milk tooth that stayed, or an adult tooth among milk teeth, is drawn at the size of its place.**
- **A dot says "treated" only where nothing else is told**: a tooth that is painted, planned or decayed has no second mark. "Watched" is a ring in the text colour, not blue: blue is what was treated.
- **The list of papers is read by hand, one row at a time**: a kind the app does not know becomes «حدّث التطبيق», and one broken row does not take the others with it.
- **A kept mouth stays on the screen until the person asks for the newer one**; offline it says that a newer one exists.
- **The number of a tooth stays with its word on one line** (a no-break space).
- **The app is 0.2.0**, the first version the server sends the kind `teeth` to.
- **The tooth beside the row is the Healthicons one** the clinic's web already uses, now generated for Flutter too.

## Locked test changes
- `packages/mouth/test/patient.test.ts` went with the flat arches it tested; `still.test.ts` and `still-mouth.test.tsx` hold the same promises for the still picture.
- `packages/web-shell/test/b01-send.test.tsx`: the tooth is pressed in the list there, because the simulated page draws no picture; the press on the picture moved to the journey `clinic-web-b01-reading.spec.ts`, on the built app.

## Evidence
EVIDENCE

## Stopped at
Merged. B-01 is finished in code.
