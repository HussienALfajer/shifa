# A-11b-04 The patient's account, links and reads (API)

Status: Done (#357, 2026-12-25) · Tier: T0 (authentication, patient clinical data leaving the clinic, tenancy/RLS, migration, permissions) · Branch: `feat/A-11b-04-account-links-and-reads` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), criteria 1–20, 25–31, 34, 37–41, 43–53, 57–60, 62–69, 71–75 in the API · Requirements: PAT-09 to PAT-14, PAT-18, PAT-20 to PAT-23, PAT-25, PAT-26, PAT-29, PLT-07, PLT-08, SCH-19, VOX-26 · Decisions: ADR-0016, ADR-0038, ADR-0063, OD-276, OD-277, OD-281, OD-293, OD-295, OD-296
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

## Built
- **Database.** Global tables on the person: `patient_account_proof`, `patient_consent_code`, `patient_device`, `patient_favourite`, `patient_health`, `patient_identity_claim`, `patient_inbox`, `patient_try`. Clinic tables with FORCE RLS: `app_news`, `chart_link_attempt`, `health_sharing`, `release_opening`, `turn_alert`. `published_doctor` holds only what a clinic's public page shows. A link's consent lives on `chart_link` itself (`why`, `consent_*`, `file_closed_at`), so one row says what an account may read.
- **`patient-app`** (new module): session, devices, recovery, a new number, deletion on the app and the web, family, found charts, consents, health answers and their sharing, papers and files, openings, home, the live turn and its alerts, check-in, inbox, favourites, search, the news sender.
- **In the clinic's modules:** the card of links and identity at reception (`patients.app_links.manage`, `patients.phone.verify`); an arrival taken back; the screen's daily code; `account` and `openedAt` of a release; what a patient says of their health beside the history.
- **Every read of a clinic** goes first through the account's own login (`shifa_patient`) and one open link, then one clinic at a time; a file also needs `access = file`, asked at every request.

## Migrations
| Name | Kind | Rollback |
|---|---|---|
| `20261225045856_a11_patient_app_account` | expand: new tables, new columns with defaults, wider checks | turn the code back; the older API reads none of it; do not drop the tables |
| `20261225045858_a11_patient_app_account_policies` | custom: policies, grants, narrow `SECURITY DEFINER` lookups (ids only) | the same; an older API uses none of them |
| `20261225072834_a11_patient_app_closures` | expand: `chart_link.phone_hmac`, nullable, with a check | turn the code back; the older API leaves it null |
| `20261225072835_a11_patient_app_closures_policies` | custom: its grant, and `clinics_of_account()` for the erasing | the same |

## Decisions made while building
- **The owner of the clinic** may hide what a doctor who left, or lost `clinical.release`, had released; never show or edit (OD-293). `PATIENT_APP_SINCE` is 2026-12-25 unless the environment says another day.
- **The clinic changes a chart's phone:** a link of appointments ends once its own number is no longer one of the chart's two (OD-295). An open file stays, is marked on the card and its holder is told (spec, edge cases).
- **The clinic corrects who the chart is of:** another given name, sex or birth year closes every open file, a consent's too, until it is given again. The spec did not name this case; without it a chart reused for somebody else would show them to the old holder.
- **Merging charts** keeps the narrower access of the two. An ended link stays on the chart where it ended.
- **Nothing the account says opens a file:** a changed name, sex or birth year closes and never opens. One open link per person and clinic.
- **What was closed stays closed:** a link keeps a keyed hash of its account's number, so a file that the clinic closed does not open to that account, or to whoever has the number next, by linking or booking again (OD-295). A consent ends with its giver's own link.
- **Recovery** of an account that is still open on a phone waits a day, tells that phone, and stops when it is used (OD-296).
- **Health answers:** what a member ended comes back only when it is said anew; an adult with an account of their own speaks for themselves; reading an adult's answers by consent is audited in the clinic (`patient.health_read`).
- **A moved appointment** forgets the day it had: an arrival taken back there and the alerts already told.
- **Follow-ups and installments** are told only on the phone of the chart's own number, or of who sees its file.
- **Deletion** cancels only what the account booked, or what is on the charts of its holder and children. Asked twice, it keeps the first day. After it, the account's id is left in the audit, ended links, emptied sharing and bookings, with nothing that names a person. A file that others read by its holder's consent closes.
- **News** is pushed at most once and stays in the inbox. «Near» is said once for each distance and only once the shift runs. A call taken back sends `turn_over`. The inbox goes to every linked account; only the one on the chart's own number replaces a WhatsApp message.
- **Pushes hold** a general title, `event` and record ids; never a person, a clinic's specialty or a paper's kind.
- **The search** reads the published copies alone, is refreshed by a clinic's change and at least every five minutes, and answers 500 doctors at most.
- **The clinics' site** («مواعيدي», A-11a-05) says the new states: a number that was passed, a queue stopped, a doctor away, a clinic that is unavailable, and an account being deleted, which it asks to take back. None of these was drawn: they use the components of `A11My` and wait for the owner's look. «توثيق الرقم» answers an identity code as unknown until A-11b-06 brings its step.
- **Changes to the contract** are in its rows and under "As built by A-11b-04".

## Tests changed that existed before
Each for a rule of this spec, none loosened: `allowed` of an appointment gains `confirm` and `follow` (online booking); a holder's file stays when the phone changes, so those cases use another adult or another given name; an ended link stays on its chart after a merge; the owner is told 404 where the paper is not theirs to take back; the tables of architecture tests, the member's permissions and the merge steps gain the new rows.

## Evidence
- PR 357, merged 2026-12-25. CI on its last head `c2cfe2d9` was green in every job: `verify (full)` over all packages, the three API parts, the node packages, UI, Dart, end-to-end journeys, build and boot, the Android app ([run](https://github.com/HussienALfajer/shifa/actions/runs/51754070312)). The local `verify:full` on the same tree was stopped once CI had passed.
- `reviewer` and `security-reviewer` ran; their findings are fixed, each with a test in `apps/api/test/patient-app` (most in `closures.test.ts`). The fixes themselves, and the new states on the clinics' site, were not reviewed again.
- Not tried: a push to a real phone (it needs the owner's Firebase project) and a real camera on the check-in code.

## Notes for the next session
- **A-11b-05, A-11b-06:** the contracts and the generated Dart client are the source; the push payload is in `apps/api/src/modules/patient-app/` and its test `news.test.ts`.
- **First deployment:** Firebase keys (`FCM_*`), `PATIENT_APP_*`, the `turn` namespace in Centrifugo, and the role `shifa_patient`.
