# A-11b-04 The patient's account, links and reads (API)

Status: Planned · Tier: T0 (authentication, patient clinical data leaving the clinic, tenancy/RLS, migration, permissions) · Branch: `feat/A-11b-04-account-links-and-reads` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 1–20, 25–31, 34, 37–41, 43–53, 57–60, 62–69, 71–75 in the API · Requirements: PAT-09 to PAT-14, PAT-18, PAT-20 to PAT-23, PAT-25, PAT-26, PAT-29, PLT-07, PLT-08, SCH-19, VOX-26 · Decisions: ADR-0016, ADR-0038, ADR-0063, OD-276, OD-277, OD-281
Needs: A-09-02 to A-09-04, A-10-03, A-11a-02, A-11a-04 and A-11b-03.

## Goal
One phone follows a family's appointments, turns and papers over every clinic, and no answer ever holds a paper of an adult who did not agree.

## Plan
**Part 1: the account.** The app's session and devices, the claim, a new number, deletion with its 14 days and the public page's routes, the oldest version.
**Part 2: links and consent.** Family, charts found, matching, three tries, identity at reception, recovery, consent both ways, 18 years, the clinic's card, merging charts.
**Part 3: the day.** Home, confirm, the live turn with its channel, near, called and leave-now, self check-in and taking it back, the screen's daily code.
**Part 4: the file and the rest.** Papers and files, openings, health answers and their sharing, inbox, search over the published copy, favourites.

New tables: clinic tables with FORCE RLS and isolation cases (links, consents, attempts, sharing); global ones with policies on the person (devices, favourites, consent codes, health answers, deletion). Second policies let a patient read clinic rows only through a link. Permission key: `patients.app_links.manage`.

Tests written first: the matching table (exact, estimated, wrong, three tries, another account, a new account on the same phone); a "child" added to open a parent's chart, and a holder who renames themselves; a phone claim that opens no closed account; the consent's end writes no message for the other account; a cancelled paper's bytes carry the mark; a self-reported «لا يوجد» is not a checked allergy; access for the holder, a child, an adult, on the 18th birthday; consent both ways and its end taking effect on the next request; a code used twice, ended and of another person; a clinic linked after the consent stays closed; reception linking after an identity paper; the recycled number; deletion and restore by a fake clock, checked table by table; one near per distance, called and recalled with its removal; the daily code the next day, in another branch and outside its hours; an arrival taken back before and after the call; live figures within 2 s; a withdrawn paper gone on the next request; note text, staff names and payload fields scanned in every patient answer and push; a self-reported allergy in A-08's check; support sees a count only; a patient on staff routes and the reverse; isolation cases for every table and each wrong person, link and clinic.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-281).

## From A-11b-01
Every row of the [contract](../specs/patient-app/A-11b-screen-contract.md) owned by A-11b-04, and its table of the existing API.

## Stopped at
Not started.

## Notes for the next session
The app of A-11b-02 already asks and understands this, so keep the names or change both sides:
- `GET /public/app-config?platform=android&version=…` with `oldest`, `latest`, `maintenanceUntil`, `supportPhone` as in the contract, and one more optional field, `minSdk`: the lowest Android the newest app runs on, so that an old phone is told so instead of being sent to an update it cannot install.
- Every request carries `x-shifa-app: android/<version>`; 426 `app_too_old` closes the app to its update screen; 401 `session_expired` or `session_ended` erases the store on the phone. A session idle for 90 days ends.

The security review reads the consent and matching parts first. A test clinic without A-10's destinations uses the doctor's name in «تفضّل».
