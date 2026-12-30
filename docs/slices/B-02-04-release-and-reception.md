# B-02-04 API: the plan in the app, reception and booking

Status: In review · Tier: T0 (answers from outside the clinic, patient data) · PR: auto-merge · Branch: the thread's
Specs: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), criteria 16–23, 25 · [contract](../specs/dental/B-02-screen-contract.md), rows owned by B-02-04 · Requirements: DEN-30, PAT-25
Needs: B-02-02.

## Goal
A plan reaches the patient's app, their answer comes back safely, and reception sees and books it.

## Plan
1. Release of an offered version: preview, send, withdraw, a newer offer not sent; `Paper` kind `plan`, only for an app that knows it.
2. `POST /patient/papers/:id/answers`: who may, proven phone, lock, one answer for a repeat, each refusal; rate limit.
3. `DeskPlan` as a type of its own; answers from the app with the phone, `takesBack` first, handled.
4. Booking: `planItemIds[]` on an appointment, freed when it is cancelled, missed or ends undone.

Tests written first: every refusal of criterion 17 and 18; a child turning 18; a repeat; two phones at once; reception's answer holds none of the excluded fields; push without a clinical word; isolation for clinic and account.
Estimated hand-written lines: ~5,500.
Reviewers: `reviewer`, `security-reviewer`.

## Decisions
Taken without asking, on the owner's word of 2026-12-30 (full delegation for the rest of B-02); each can be changed later.

**What the patient reads**
- **The app shows the offer that was sent**, in its frozen terms, with what was settled or refused before it and today's states. A newer offer that was not sent only closes the answer (`newer_not_sent`); neither its number nor its price is told.
- **The plan's state** is the first that fits: stopped, `newer_not_sent`, completed, open, expired, answered. A plan of an archived chart reads as stopped. An impossible treatment reads as taken off, without the reason.
- **What cannot be answered** says the reader's own reason first (another adult, a parent needed, an unproven phone), then the plan's. The preview and the paper use one copy.
- **`mark` of a paper** is only for whoever may answer it. `mark` of a treatment compares with the last offer that was shown before, in the unbroken run of shown ones: after taking the plan back, a new sending starts afresh.
- **Taking back** needs neither the pack nor an active chart, so nothing stays in an app because a subscription ended. An offer past its last day is not sent (409 `offer_expired`).

**Who answers**
- **For a child, only the adult holder who added the child as theirs** (relation «ابن/ابنة»); another relation answers 403 `guardian_needed`. The answer names them as father or mother by their own record. From the child's eighteenth birthday the file closes, as in A-11b.
- **`lockProven`**: null while «قفل ملفي الطبي» is off, true once it was passed again, false is refused. The server cannot check the phone's lock; what the phone said is kept with the answer.
- **An answer from the app works without the pack:** what was sent stays answerable until it is taken back or its last day, as reception's list stays readable. New offers and sending need the pack.
- **Something taken off by the clinic** answers 409 `stale`, as at the clinic; only a treatment that was done answers `item_done`.
- **While the clinic is suspended** nobody could read an answer: `whyNot` says `call_clinic`, and the route answers 409 `call_clinic` with the phone, as A-11a does for appointments.
- **The same words again are not kept** (a first «not yet» to an offer is: it is an answer), and a plan takes 50 answers from the app in 24 hours (then 429), counted in the database: only patients can write here without a member seeing it.
- **`recorded_by`** of such an answer is the id that stands for nobody; the audit row has no actor and holds ids only.

**Reception**
- **One row per plan**, merged from every answer nobody followed up, the last word on each treatment. «تمت متابعته» closes the answers up to the one that was read; a later one stays. Who and when stand in the row itself, which is written once, so there is no second audit row. A later answer at the clinic does not change what the row says; `takesBack` looks at the treatment as it is now.
- **Order:** what takes back a booked treatment first, the nearest appointment first; then the oldest answer. «مرضاي فقط» applies. A support session reads no name, phone or guardian. The list names treatments, so it writes a read row for each patient in it (`dental.chart_viewed`, `part: plan_answers`), once a day for a member (or a support grant), because the page asks again by itself. No live signal: the page asks again.
- **The home page's line** is a field of its own (`planAnswers`), for the owner and reception, so an older page stays as it was.

**Booking**
- **Whether a treatment is booked is read from the appointment,** never stored: cancelled, missed, or ended without it done frees it; `missedAt` says so until it is booked again.
- **Who books from a plan:** who may book at all, and holds `dental.plans.view` or `dental.plans.accept` in the plan's branch (a dentist holds the second alone). No permission key is new.
- **An own length** belongs to the appointment (`duration_minutes`), only when it is booked from a plan; free time, moving it, «يحتاج إلى نقل» and the queue's expected times follow it. A number in a queue keeps it without a slot.
- **Added to the contract:** `guardian_needed` and `call_clinic` for a reader, `plan_stopped` on preview and sending.

**Migrations.** Both expand, nothing is deleted or rewritten: `20261230005659_b02_plan_release_and_desk` (two tables, the subject `plan` and `offer_id` of a release, `appointment.duration_minutes`, the way `app` of an answer) and `20261230005704_b02_plan_release_and_desk_policies` (FORCE RLS, grants, guards). Going back: the code of before runs on the changed schema; its rollback note stands in the second file's header.

## Locked test changes
Five files were locked before the code; `plan-answers.test.ts` grew past the length a file may have, so «who may» moved, as it was, to `plan-answerers.test.ts`. Changed where they were wrong by the contract:
- `plan-answers.test.ts`: a treatment the clinic took off expected `item_done`; the rule of B-02-02 is `stale`, and `item_done` is now tested on one that was done. After a stop `answersVersion` is 2, because a stop moves it. A child of seven has no wisdom tooth: its plan is on first molars.
- `release.test.ts`: a patient without an account expected `shown`; A-11b's state is `waiting_account`.
- `desk.test.ts`: the state is `part`, not `partly`; the clinic needed a higher limit of branches; the support session's answer is now checked as 200 without name and phone, where any 403 passed before.
- `release.test.ts`, `plan-answers.test.ts`, `plan-paper.test.ts`: the search for a tooth number could match an id, so it now skips a number inside one. In three files the discount's kind is `percent`, within the clinic's limit.

Older tests that follow the contract: `offers.test.ts` (`send` is allowed after an offer), `background.test.ts` (reception's list is asked again by itself), and the lists of routes, tables and paths.

## Stopped at
Built and reviewed. Next: B-02-05 (screens, once B-02-03 is in too), B-02-06 (the patient app) and B-02-07 (charging); hints for the first two stand in their files, what was left in `docs/backlog/from-B-02-04.md`.

## Evidence
- Tests on a real database: this slice's 71; the older API suites it touches (appointments, queue, home, chart, patient app, messages, exports, architecture); database 1,421; TypeScript client 634, Dart client 631; patient app 433.
- `reviewer` at `4e0bc5c6`: 6 findings, none blocking. `security-reviewer` at `4e0bc5c6`: 4 findings, no way across clinics, accounts or permissions; one high: a patient could write answers without end. All fixed in `6d3b28e4`, each with a test.
- Second look at `6d3b28e4` by `reviewer`: 9 of the 10 closed; 2 medium and 3 low, all taken: an answer that writes nothing still shows the plan, so it is a reading; a first «not yet» is kept; reception's list reads answers and words at once; the reading is written with the copy it is of; the search for a tooth number in three tests.
- Second look by `security-reviewer` at `4e0bc5c6..7b0f10b8`: all four closed, none above low. Taken: the lookups by plan use its index, and reception's list reads only the last word on each treatment. An older one, reading a paper without a limit, is in the backlog.
- Not checked: a load of many clinics; a real phone (B-02-06); no screen shows any of it yet.
