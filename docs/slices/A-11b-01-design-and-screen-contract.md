# A-11b-01 Design slice: every patient app screen, the clinic's side and the screen-to-API contract

Status: Done (#339, 2026-12-24) · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-11b-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-11b](../specs/patient-app/A-11b-patient-app.md), section "Screens" (all of it), criteria 1–35 as seen on screen · Requirements: PAT-01 to PAT-14, PAT-18, PAT-20 to PAT-23, PAT-25 to PAT-27, PAT-29, PAT-30, PLT-07, PLT-08, CLN-13, CLN-20, SCH-19, SCH-24, VOX-26 · Decisions: ADR-0012, ADR-0040, ADR-0046, ADR-0047, ADR-0053, ADR-0056, ADR-0063, OD-264, OD-276, OD-277, OD-281

First slice of A-11b: no screen of it is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-11b screen in Play, keeps or drops each gap answer and improvement knowing its cost, and a written [screen-to-API contract](../specs/patient-app/A-11b-screen-contract.md) follows, which A-11b-03 and A-11b-04 build and A-11b-02, A-11b-05 and A-11b-06 draw from.

## Stopped at
Done. The owner approved every screen on 2026-12-24 with gap answers ف1–ف28, improvements 1–8, all kept, and six slices: criteria 36–75 of the spec. The contract is final. Next: A-11b-02 and A-11b-03, beside A-09.

## What is drawn
A canvas of its own, "Shifa Screens · Patient app": 14 boards with 239 states, copies on a small phone, with text at twice the size and in the dark for the main ones, and the component sheet. "Shifa Screens · Clinic web", page "Proposals", last row under «A-11b»: 8 boards (chart card, release, issue, settings, arrival, identity at the desk, deletion page, waiting-room screen) with tablet and phone copies. Approved boards are copied, not changed.

New components on `A11bSheetComponents` with every state: tab bar, turn card, the whole turn with its progress, appointment card, doctor card, paper row, person switcher and filter chips, option, days and times, code cells, notice, status marks, empty state, loading, switch and checkbox, offline strip, avatar, and 17 more glyphs of Solar Broken. Three type styles for the numbers of a turn (`turn-number`, `call-number`, `call-title`) become tokens in A-11b-02.

| # | Gap | Answer drawn | Criterion |
|---|---|---|---|
| ف1 | The app's sections | Five tabs, the inbox under the bell | 36 |
| ف2 | A person without a chart | Can be booked for | 37 |
| ف3 | How an adult agrees from their own phone | A 6-digit code, 10 minutes, once | 38 |
| ف4 | What the other account sees after a file closes | That it is closed, nothing else | 39 |
| ف5 | Who sets the distance of «اقترب دورك» | The patient, per appointment, remembered | 40 |
| ف6 | Papers of several clinics | One list, newest first | 41 |
| ف7 | When the file locks again | After 5 minutes away | 42 |
| ف8 | What an ended device keeps | Nothing after its next contact | 43 |
| ف9 | Removing someone with an appointment | It stays, and the app says so | 44 |
| ف10 | «إلغاء» pressed by mistake in a notification | 10 seconds with «تراجع» | 45 |
| ف11 | A turn that passed | To reception | 46 |
| ف12 | Self check-in for a family | Choose who arrived; clear causes | 47 |
| ف13 | «لا يوجد» or not answered | Three answers | 48 |
| ف14 | Ending the sharing of health answers | The clinic keeps what it has | 49 |
| ف15 | How far back «من فتح ملفي» goes | 12 months | 50 |
| ف16 | Appointments when the account is deleted | Keep or cancel; past the deadline they stay | 51 |
| ف17 | Signing in while being deleted | Restore is offered | 52 |
| ف18 | A summary for a patient without an account | Waits for the link | 53 |
| ف19 | Editing a sent summary | Replaces it, marked | 54 |
| ف20 | An addendum after the summary | The doctor is reminded | 55 |
| ف21 | A kind switched off | New papers only | 56 |
| ف22 | A booking begun before sign-in; an old app | Kept; stored appointments readable | 57 |
| ف23 | A paper issued for the wrong patient | Withdrawn by itself | 70 |
| ف24 | A family with two phones on the chart | Either phone, with the birth year | 71 |
| ف25 | An adult whose phone differs from the relative's | The code links and opens | 72 |
| ف26 | New tries by a new account | None: counted by chart and phone | 73 |
| ف27 | Opening a closed or lost account | Identity at reception, which sees no account | 74 |
| ف28 | Checking in again after reception undid it | Reception only | 75 |

| # | Improvement (all kept) | Lines | Slices |
|---|---|---|---|
| 1 | Ongoing notification of the live turn | ~150 | 04, 05 |
| 2 | «متى أنطلق؟» | ~60 | 04, 05 |
| 3 | Browse without an account | none worth counting | 05 |
| 4 | The pharmacy view keeps the screen lit | ~30 | 06 |
| 5 | «جرّب إشعارًا» | ~50 | 04, 05 |
| 6 | New device told | ~40 | 04, 05 |
| 7 | Filter the file by kind | ~40 | 04, 06 |
| 8 | QR to install the app on the chart card | ~40 | 06 |

The clinic's side added four answers, criteria 66–69: three ways out after failed tries, the code's column on the screen, taking back a self-recorded arrival, deletion without WhatsApp.

## Re-estimate
Few and large, as the owner asked for A-08 (OD-264); above ADR-0032's budget, built and reviewed part by part.

| Slice | What it does | Tier | Lines |
|---|---|---|---|
| A-11b-02 | The app's shell, encrypted store, components | T1 | ~8,500 |
| A-11b-03 | API 1: what the clinic releases | T0 | ~4,500 |
| A-11b-04 | API 2: account, family, links, consent, reads, turn, inbox, deletion | T0 | ~9,500 |
| A-11b-05 | UI code 1: start, home, family, search, booking, appointments, live turn, inbox, settings | T0 | ~9,500 |
| A-11b-06 | UI code 2: the file, health answers, the clinic's screens, the deletion page, the journeys | T0 | ~9,000 |

**Merged work only, can start now beside A-09:** 02, and 03 (it changes the schema: one migration at a time with A-09-02 and A-11a-02). **Waits:** 04 needs A-09-02 to A-09-04, A-10-03, A-11a-02 and A-11a-04, and 03. 05 needs 02 and 04. 06 runs beside 05 and needs 02 and 04; its clinic release screens need 03 only.

## Evidence
- Owner's approval 2026-12-24 (decision card «أعتمد الكل»): all drawings, gap answers, improvements and slices
- Critic: one round on both canvases; its findings were fixed or answered: a queue number could not be cancelled from the live view, one timeline over all boards, loading and error states, support seeing whose account is linked, consent steps ticked beforehand, a dead end after three failed tries, a QR too small for a wall
- Every state of the app rendered locally at three sizes (normal, small phone, text at twice the size) without overflow, page errors or targets under 44 px; the clinic's boards in every desktop state. Dark was rendered for the main boards only. The canvas viewer itself was not opened from the session
- Reviewer on the contract: 27 findings; all taken. The gravest: a file opened by what the account says of itself; a recycled number opening an account through reception; a message betraying who ended a consent; tries renewed by a new account; a cancelled prescription served as a clean PDF; a patient's «لا يوجد» read as a checked allergy. They added ف23–ف28, seven app states and the board `A11bIdentity`, rendered locally like the rest

## Notes for the next session
The drawings live in the owner's account; people the owner invited from outside can open the Clinic web canvas. All names and numbers are synthetic.
