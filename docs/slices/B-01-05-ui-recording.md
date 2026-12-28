# B-01-05 Screens: recording in the visit, admin web and team

Status: Planned · Tier: T0 (clinical records wait on the device) · PR: auto-merge · Branch: the thread's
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
None yet.

## Locked test changes
None.

## Stopped at
Not started.
