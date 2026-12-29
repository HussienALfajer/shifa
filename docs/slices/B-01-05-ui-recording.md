# B-01-05 Screens: recording in the visit, admin web and team

Status: Built, in review · Tier: T0 (clinical records wait on the device) · PR: auto-merge · Branch: the thread's
Specs: [B-01a](../specs/dental/B-01a-dental-chart-recording.md), all criteria on screen · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-05 · Requirements: DEN-01 to DEN-11, DEN-15, DEN-24, DEN-62
Needs: B-01-03, B-01-04. Decision: ADR-0057.

## Goal
A dentist records the mouth in the visit as in the approved drawings, on a laptop or a tablet, and a cut connection loses nothing.

## Plan
1. «الأسنان» in the visit: choice, card, layers, several teeth, details, «تم اليوم», undo, notes, diagnosis, favourites for adults and for milk teeth; the dialogs (what ends, reason of an extraction with the anticoagulant warning, bridge and denture, wrong record).
2. On the device: a new row kind of A-07's encrypted store and queue (`packages/web-shell/src/clinical/device/`), the count of what waits, the conflict dialog, signing held until nothing waits, the sign-out warning.
3. The mouth on the patient's chart, read only; other specialty, no permission, entitlement off, loading, error.
4. The assistant's switch on the team page; admin web: the entitlement and the diagnosis list, in the rows those pages have.
5. Demo data: one dental clinic with synthetic mouths. The drawings' preview bar is not part of the product.

Tests written first: the ten tasks of S8 and «تم اليوم» as journeys (8–12, 18); network cut, reload, reconnect (19); two browsers on one tooth (20); an extraction of a patient on an anticoagulant; a milk tooth's favourites and the phone's one line (22, 23); axe in light and dark.
Estimated hand-written lines: ~7,000.
Reviewers: `reviewer`, `security-reviewer`; `critic` on screenshots compared with the drawings. Not provable here: a real cheap tablet (21); the owner tries it.

## Decisions
- **`teeth` on the visit and on the chart's summary** (contract and API, additive): the tab is shown or not without reading the mouth, because that read is audited.
- **Both panels stay mounted**, the note's and the teeth's, so neither loses what is begun. The dentist's draft opens on «الأسنان».
- **A diagnosis is typed with what it concerns** («يخص»: pulp, apex, caries, gum; pulp first), because the server needs its kind and the list stays hidden until a dentist reviews it (OD-17).
- **The neck of a tooth (V) is drawn where a record has it and not offered**, as in the drawings.
- **An assistant has the favourites everybody starts from** and cannot change them: `/me/dental-favourites` is for `clinical.notes.write`.
- **The patient's file keeps «الأسنان» mounted once opened**, so going between tabs does not audit another view.
- **The visit page sticks its head and its bar** (`sticks` on the app frame): they were meant to, and did not on any page.
- Left out because later slices own them: filters, date, history of a tooth, print, films, words into the note, «شرح للمريض», sending (B-01-06 to B-01-08).

## Locked test changes
- `b01-teeth-device.test.ts`: the helper `clinic()` gives no answer for the teeth while offline, as a real line does.
- `b01-teeth-support.ts`: types; the fake server fills `after` and `ends`; `commandOf` moved to `b01-teeth-command.ts`.
- The diagnosis field is found as an input that is no radio, and the reason of an extraction as a pressed button, as the drawings have it.
- `b01-teeth-visit.test.tsx` was cut in two (`b01-teeth-people.test.tsx`) for the lines limit; no test was dropped.

## Evidence
- `apps/api/test/clinical/teeth-shown.test.ts`; `packages/web-shell/test/b01-teeth-*` (saver, device, visit, people, together, contract).
- `e2e/tests/clinic-web-b01-teeth.spec.ts`, eleven journeys: the tasks of S8, a child, «تم اليوم», an extraction with an anticoagulant, the network cut and the page lost, two browsers on one tooth, the assistant, a phone, the file, signing, the solid mouth, team and admin web. axe clean in light and dark on each screen.
- Speed (criterion 21), the built app, processor slowed four times, no graphics card: the flat mouth is there 0.2 s after the page, and a press is on the screen in 0.11 to 0.18 s (once 0.24). The solid one took 5.5 s without a graphics card, after which the page turned to the flat one by itself and remembered it.
- Not provable here: a real tablet, and how fast the solid mouth is on a real graphics card. The owner tries it.

## Stopped at
In review.
