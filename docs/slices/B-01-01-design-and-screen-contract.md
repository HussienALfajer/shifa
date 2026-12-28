# B-01-01 Design slice: the dental chart in the visit, drawn and with its contract

Status: In progress · Tier: T1 (it fixes the API contract; no product code) · PR: auto-merge after the owner's approval · Branch: `claude/project-thread-wcutts`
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

## Slices that follow (estimates until the drawings are approved)
| Slice | What a clinic gets | Tier | Lines |
|---|---|---|---|
| B-01-02 API: chart core | records, rules, signing, permission key, entitlement; its PR waits for the owner (permission model) | T0 | 7,000 |
| B-01-03 API: weak connection, conflicts, merge, export, dental lists | nothing lost or overwritten | T0 | 5,000 |
| B-01-04 Components: the mouth, solid and flat, and the tooth card | the drawing itself | T1 | 6,000 |
| B-01-05 Screens: recording in the visit, admin web and team | dentists record | T0 (records wait on the device) | 7,000 |
| B-01-06 API: history, tags, note text, print, release to the app | | T0 | 6,000 |
| B-01-07 Screens: reading, print, explanation, sending | | T1 | 6,000 |
| B-01-08 Patient app: «مخطط أسناني» | patients see their mouth | T1 | 4,000 |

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

## Locked test changes
None.

## Stopped at
Step 2: checkpoint 1 is with the owner for approval; the reading screens and the patient app (step 3) are next.
