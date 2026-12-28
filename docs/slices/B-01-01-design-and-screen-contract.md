# B-01-01 Design slice: the dental chart in the visit, drawn and with its contract

Status: Done (#400, 2026-12-28) · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge after the owner's approval · Branch: `claude/project-thread-wcutts`
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), [B-01b](../specs/dental/B-01b-dental-chart-reading.md) · Requirements: DEN-01 to DEN-15, DEN-24, DEN-25, DEN-49, DEN-57, DEN-62, CLN-33 to CLN-36, PAT-25

## Goal
The owner tries every screen of B-01 as a working prototype and approves it, with a contract the API slices build without asking.

## Plan
1. **Weight first** (B-01a criterion 21): lighten the solid mouth of the S8 prototype, and make the flat mouth from its SVG teeth work with the same records and presses. Measure both the same way, and give the owner a file to open on a real tablet.
2. **Checkpoint 1, recording** (B-01a): the mouth in the visit's frame, the tooth card with the items and details of criterion 10, «تم اليوم», the dialogs, signed, offline, conflict, refused, no permission, the mouth on the patient's chart, the assistant's switch, the entitlement and lists in admin web.
3. **Checkpoint 2, reading and the app** (B-01b): filters and date, tooth history, photo tags, note text, print, explanation, sending; «مخطط أسناني» in the patient app.
4. **Contract:** `docs/specs/dental/B-01-screen-contract.md`.
5. `critic` before each checkpoint, two rounds at most. The last card shows the slice list below, counted again.

## Decisions
- **The drawings are the S8 prototype, carried on**, with the real `@shifa/ui` components and tokens, not boards on the canvas: the solid mouth has to be pressed to be judged, and the canvases belong to the other account. Approved states are copied to `design/screens/` as pictures. To reverse: draw boards from the same states.

## Slices that follow (approved with checkpoint 2)
In this order: they share the schema, the contract and the chart package. The owner kept the seven slices and set five steps (2026-12-28): 02; 03 and 04 side by side; 05; 06; 07 and 08 side by side. After 02 the work stops until he says to go on. Each has its file.

| Slice | What a clinic gets | Tier | Lines |
|---|---|---|---|
| [B-01-02](B-01-02-chart-core.md) API: chart core | records, rules, signing, permission key, entitlement; its PR waits for the owner (permission model) | T0 | 7,000 |
| [B-01-03](B-01-03-weak-connection-and-conflicts.md) API: late sending, conflicts, merge, export, dental lists | nothing lost or overwritten | T0 | 5,000 |
| [B-01-04](B-01-04-mouth-components.md) Components: the mouth, solid and flat, and the tooth card | the drawing itself | T1 | 6,000 |
| [B-01-05](B-01-05-ui-recording.md) Screens: recording in the visit, admin web and team | dentists record | T0 | 7,000 |
| [B-01-06](B-01-06-history-print-and-release.md) API: photo tags, note text, print, release to the app | | T0 | 6,000 |
| [B-01-07](B-01-07-ui-reading-and-explaining.md) Screens: reading, print, explanation, sending | | T1 | 6,000 |
| [B-01-08](B-01-08-ui-patient-app.md) Patient app: «مخطط أسناني» | patients see their mouth | T1 | 4,000 |

## Evidence
- Weight of the solid mouth, same machine without a graphics card, tablet size, processor slowed four times (2026-12-28): a press on a tooth draws 0.43 million triangles in 77 calls, before 2.83 million in 205; opening draws 4.9 million, before 13.6 million; the longest block while opening is 2.4 s, before 3.2 s. The pictures look the same side by side. The shadow is drawn again only when something moves. `test:spike`: 98 passed.
- Checkpoint 1 is built in `spikes/s8-charts/prototype/src/visit/` (`vite build --mode visit` gives one file; fifteen states in its list). A `critic` found 15 problems; all are fixed but those under "Left out of the drawings". `test:spike` 109 passed; `test:session` 19 passed, 1 skipped by its own rule.
- Not checked: a real tablet or a finger on it, a screen reader, contrast by measure, the clinical rules by a dentist.

## Left out of the drawings (checkpoint 1)
- Splints, an extra tooth, sextants, a denture's own teeth and material: wait for a dentist to ask for them.
- The assistant's switch on the team page, the entitlement and the dental lists in admin web: they follow the existing rows of those pages; the contract names them.
- Shown wording: the surface V is «دهليزي»; a tooth that is not there is «غير موجود», extracted is «مقلوع».

## Rules the drawings settled (they go into the contract)
- Each event on a tooth is a record of its own with its own day, author and surfaces. A new caries beside an old one does not change the old one.
- Taking off a record of today gives back what it had ended, with its own day and details.
- «تم اليوم» on a crown over an old crown ends the old one, which stays readable. A choice in a conflict leaves the other version readable.
- Signing waits until everything waiting on the device has been sent.
- Extracting for a patient on an anticoagulant shows the warning inside the question.

## Checkpoint 1: answer
Approved by the owner on 2026-12-28 with both improvements: (1) a milk tooth has a favourites bar of its own, children's items first; (2) on a phone the patient's name and alerts take one line.

## Checkpoint 2: reading, sending and the patient's app
- Built in the same prototype: nineteen clinic states and twelve of the patient's app. `critic` found 20 problems, all fixed but the two gaps below. `test:spike` 128 passed.
- Added beyond the spec, shown to the owner as improvements 3 to 6: (3) signing says which tooth records are not in the note and adds them with one press; (4) a line of the note whose record was changed or taken off is pointed at, never rewritten; (5) before sending again the dentist sees what changed since the copy the patient has; (6) the tooth's number stands beside its name in the app, so that it matches the paper.
- Gaps: an impacted tooth lies under the gum in the flat drawing only, the solid one shows it as come through; the app shows no history of a tooth and no x-ray (spec, out of scope).

## Checkpoint 2: answer
Approved by the owner on 2026-12-28 with improvements 3 to 6 and the slice list. They had asked why some pictures did not look like the approved mouth: one had been taken in the flat mode of weak devices. The solid mouth is the default everywhere in the clinic; pictures shown to the owner are taken on it. Whether the app shows it too is OD-335.

## Review of the contract
`reviewer` at `ee8744dc`: 15 findings, 4 high (an old app would have lost its whole paper list; the print preview open to reception; history not expressible; a visit with only tooth records deletable as empty). All fixed in the contract and the slices.

## Locked test changes
None.

## Stopped at
Done when this merges. Next: B-01-02.
