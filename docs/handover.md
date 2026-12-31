# Handover between the two Claude accounts

Status: Living · Last updated: 2026-12-31 · Owner: product owner
Sources: the owner's messages of 2026-12-23 to 2026-12-27, [roadmap](roadmap.md), [cloud sessions](process/cloud-sessions.md)

The owner works on Shifa from two Claude accounts, one at a time. Conversations, Project memory and Project files stay in the account that made them, so what the other account must know stands here. Read this page first in every new session; it holds only what the roadmap, the slice files and the open decisions do not. It is public: no personal detail, no artifact link, no patient data.

## Switching

**Leaving an account** (the owner says «سأنتقل إلى الحساب الآخر»):
1. Every running thread stops at a safe point, pushes its branch and writes "Stopped at" in its slice file. Nothing stays only in a container, in Project memory or in Project files.
2. "Now", "Open branches" and "Words of the owner" below are brought up to date, in a docs-only pull request. The account is free once it has merged.
3. The owner gets three lines: what was pushed, what waits for him, that he can go on in the other account.

**Arriving in an account** (the owner says «أكمل شفا من ملف الحالة»):
1. Read this page and the [roadmap](roadmap.md) on `origin/main`, then the open pull requests and the branches below.
2. Where Project memory disagrees with this page, the newer date wins; correct the older one.
3. If a branch got a commit in the last hour, the other account may still be at work: ask before touching it.
4. Go on from "Now". A branch left by the other account is continued by its name, never started again.

One account works at a time: two would edit the same files, and take the same decision and migration numbers.

## Now

- Phase A was accepted by the owner on 2026-12-27, without a full trial of his own: Claude walked 34 of the 38 journeys of the walkthrough. Not walked: the full booking with a WhatsApp proof, moving and cancelling under «مواعيدي», the app's first sign-in, a booking in the app.
- Spike S8 ([slice S8b](slices/0.3-s8b-charts-session-mode.md)): the teeth, gum and skeleton charts, the session mode and its guide are approved. The owner runs sessions with 3 dentists and 2 orthopedic surgeons (codes D1 to D3, S1 and S2, never names) and pastes each result into the conversation of the account he is in. That session saves the result, without names, in the S8c slice file the same day. After the fifth: the report of S8c.
- The owner asked for an easier dental chart and chose to change the prototype before the sessions (2026-12-28). He accepted the changed teeth part and asked for the same on the gum part, which is changed too and waits for him ([slice S8b](slices/0.3-s8b-charts-session-mode.md)); the sessions with the dentists wait until he says it is good. A session file saved before that day is the old version.
- On 2026-12-28 the owner said that work goes on with the teeth, that the skeleton chart is postponed, and its sessions with the orthopedic surgeons (S1, S2) with it, and that he has no dentists available at the moment. So no S8 session is running and S8c has no result yet; who tries the dental chart is still open.
- The same day he asked for a trial of the dental and gum charts by AI agents playing dentists. It is done ([result](spikes/s8-automated-trial.md)): 60 of 60 tasks right, and 14 faults, two of which change a record without the doctor asking. It does not count as a session with a dentist. He then chose to have all 14 fixed, which is done in the prototype; the confusing points and the missing records it lists are untouched and wait for the specs of phase B or his word.
- **Phase B has started** (owner, 2026-12-28, OD-330), by its [map](specs/dental/B-00-phase-map.md) and without waiting for the S8 sessions, because no dentist is available. Condition: at least one real dentist tries the chart before any clinic uses it. Now: the spec of B-01, the dental chart in the visit, drafted in two halves ([recording](specs/dental/B-01a-dental-chart-recording.md), [reading](specs/dental/B-01b-dental-chart-reading.md)); his four questions are answered (OD-331 to OD-334), and he approved both specs the same day; the drawings and the slice list are approved too ([B-01-01](slices/B-01-01-design-and-screen-contract.md), [pictures](../design/screens/dental-chart/README.md)). Next: the code, seven slices in five steps (owner, 2026-12-28): [B-01-02](slices/B-01-02-chart-core.md); then B-01-03 and B-01-04 side by side; then B-01-05; then B-01-06; then B-01-07 and B-01-08 side by side. The first step is merged (#403, 2026-12-29). The second started on his word the same day: [B-01-03](slices/B-01-03-weak-connection-and-conflicts.md) is merged (#407), [B-01-04](slices/B-01-04-mouth-components.md) is merged (#408). The third started on his word the same day: [B-01-05](slices/B-01-05-ui-recording.md) is merged with this line. The fourth started on his word the same day: [B-01-06](slices/B-01-06-history-print-and-release.md) is merged with this line. The fifth started on his word the same day, with one slice only: [B-01-07](slices/B-01-07-ui-reading-and-explaining.md) is merged with this line. The last one, [B-01-08](slices/B-01-08-ui-patient-app.md), started on his word the same day and is merged with this line: he chose a still picture of the solid mouth for the app (OD-335). So the code of B-01 is finished. Owed before any clinic uses it: a try by a real dentist, on a real tablet, and the app on a real phone. Phase C: its chart is postponed, and its specs wait for his word.
- **B-02, treatments, prices, plans and consents** (started 2026-12-29 on the owner's word, beside B-01-08): his seven answers are OD-336 to OD-342; the spec is written in three parts ([plans](specs/dental/B-02a-treatments-and-plans.md), [charging](specs/dental/B-02b-charging-and-installments.md), [consents](specs/dental/B-02c-consents.md)), approved the same day. The drawings are made in three groups ([B-02-01](slices/B-02-01-design-and-screen-contract.md), [pictures](../design/screens/dental-plans/README.md), [contract](specs/dental/B-02-screen-contract.md)): he approved all of them and the list of nine build slices on 2026-12-29. The first of five steps, [B-02-02](slices/B-02-02-plans-core.md) (the server of treatments, prices, plans, offers and answers), is merged (#418). On 2026-12-30 he gave full delegation for all that is left of B-02, without questions, slice after slice. The second step is done: [B-02-03](slices/B-02-03-ui-plans.md) (the clinic prices its treatments; the dentist writes, offers and prints a plan and records the answer), merged with this line, and [B-02-04](slices/B-02-04-release-and-reception.md) (the server that sends a plan to the app, takes the answer, and lets reception see and book it), merged (#419). The third step: [B-02-06](slices/B-02-06-ui-patient-app.md) (the plan in the patient app, version 0.3.0) is merged with this line, and so is [B-02-05](slices/B-02-05-ui-sending-and-reception.md) (the clinic sends a plan to the app; reception reads it, books from it and follows up the answers); [B-02-07](slices/B-02-07-charging.md) (the server that charges what is done, writes agreements, stops a charged plan and lists what needs a review) is merged with this line. [B-02-09](slices/B-02-09-consents-core.md) (the server of consents: signing on a device locked for the patient, on paper, refusals, the clinic's texts and Shifa's six hidden drafts) is merged with this line. [B-02-08](slices/B-02-08-ui-charging.md) (the screens of charging: what is done today, installments, the plan's account, stopping, «حسابات تحتاج مراجعة») is merged with this line. [B-02-11](slices/B-02-11-prove-the-number.md) (a patient proves their number inside the app and then answers the plan) is merged with this line. The last one, [B-02-10](slices/B-02-10-ui-consents.md) (the screens of consents: signing on the clinic's tablet, on paper, the question at «تم اليوم», the clinic's texts and Shifa's six in admin web), is merged with this line, so the code of B-02 is finished. Its [audit](audits/B-02-2026-12-30.md) is done (2026-12-30): what was wrong lay between the slices, and is fixed (#429 and the pull request of the audit). Owed before any clinic uses it: a dentist and a lawyer review Shifa's six consent texts (OD-343; until then clinics see none of them and write their own), a try on a real tablet and printer, and the plan and the number's proof on a real phone. Next: the spec of the part after it on the [map](specs/dental/B-00-phase-map.md), on his word. The rules Claude chose: OD-344 for the money of a stop, OD-345 for consents, OD-346 for the tooth on an invoice, OD-347 for a proven number and who answers a plan.
- **B-03, examination, root canals and surgery** (started 2026-12-30 on the owner's word): its spec is written in three parts ([safety and examination](specs/dental/B-03a-safety-and-examination.md), [root canal](specs/dental/B-03b-root-canal.md), [surgery and handouts](specs/dental/B-03c-surgery-and-handouts.md)), approved the same day with the recommended answer to all six questions (OD-348 to OD-353), knowing that no dentist has tried B-01 or B-02 yet. The drawings were made in three groups ([B-03-01](slices/B-03-01-design-and-screen-contract.md), [states](../design/screens/dental-care/README.md), [contract](specs/dental/B-03-screen-contract.md)): he approved all of them, their additions and the list of eleven build slices on 2026-12-31. The same night he asked to finish the drawings and stop, and to start nothing else: **the build of B-03 waits for his word.** It begins with [B-03-02](slices/B-03-02-safety-core.md). He was told that nobody has seen the screens in a picture: the machine had no browser, and CI's browser checked sizes, overlaps and contrast alone. Shifa's questions, sentences beside a risk, handouts and prescription templates stay hidden from clinics until a dentist, and for the medicines a doctor or a pharmacist, has reviewed them.
- Since 2026-12-30 the work on Shifa runs in the task threads of a channel the owner opened for it, not in the threads of the older project. Such a thread starts on a blank machine: no packages, no browser, no Docker, and the repository's hooks do not run. He allowed the project's packages and Flutter to be installed there (2026-12-31). A browser cannot be had there: screens are seen in CI alone.
- The [release blockers](release-blockers.md) and the backlog are not to be worked on now: on 2026-12-26 the owner limited the work to what completes phase A.

## Open branches

| Branch | What | State |
|---|---|---|
| `claude/project-thread-7nsvfw` | Production database, its roles and backups | Unfinished draft, stopped at the owner's request, no PR; do not delete. Its new commands never ran to the end. What is left: `docs/slices/0.5-02-production-backups-and-database-roles.md` on that branch |

## Words of the owner

They stand until he changes them. The merge rules are in the [Project instructions](process/project-instructions.md).

- 2026-12-23: finished work is merged at once and its branch deleted; piled-up pull requests slow everything.
- 2026-12-24 and later: full delegation. Decide what can be undone, start what can run side by side, report it.
- Drawings are shown to him before code, always. Show a screen with a full and simple explanation, for someone who is not a dentist (2026-12-27).
- 2026-12-26: the shortening of the checks is done; do not propose it again.
- 2026-12-28: he reopened it himself. From the slices after B-01-02 on, a session checks only what it changed and CI checks the rest ([ADR-0071](adr/0071-only-the-change-is-checked-before-a-pr.md)). The other account must paste the [Project instructions](process/project-instructions.md) again.
- 2026-12-28: the patient app is there for patients to see everything that concerns them, and to book. A new clinical part plans its view in the app, sent by the doctor.
- 2026-12-28: pictures of a screen shown to the owner are taken on the design they approved, never on a fallback mode.
- A-08 was cut to eight slices at his request (OD-264): prefer fewer, larger slices when he asks for speed.

## Design canvases

Approved drawings live in Claude artifacts, found by title with the artifact list ("shared with me" in the account that does not own them). Their links are never committed. A copy of the approved boards is in [design/screens](../design/screens/README.md) (ADR-0070). The Arabic summaries the owner approved specs from, and the guide of the S8 sessions, are in `archive/owner-summaries/`.

| Title | Holds |
|---|---|
| Shifa Design System | Tokens, fonts and components, synced from code |
| Shifa Guide | The rules, drawn |
| Shifa Components | One sheet per component |
| Shifa Screens · Clinic web | Clinic web, the waiting-room display and the public site; boards are named by spec (`A07…` to `A13…`) |
| Shifa Screens · Admin web | Super admin |
| Shifa Screens · Patient app | The Flutter app (`A11b…`) |

- To read a board: list the artifact's files, then read `project/<Name>.dc.html`. To add boards: publish in patch mode, and read `project/canvas.json` again just before; keep every key and never move another board.
- In the account that does not own a canvas, check that it can be edited before drawing on it. If it cannot, draw the new spec on a new canvas and share it back.
