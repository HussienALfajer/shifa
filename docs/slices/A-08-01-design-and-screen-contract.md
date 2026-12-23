# A-08-01 Design slice: every A-08 screen, the print sheets and the screen-to-API contract

Status: In progress · Tier: T1 (it fixes the API contract; no product code) · Branch: `docs/A-08-01-design-and-screen-contract` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), section "Screens" (all of it), criteria 1–37 as seen on screen · Requirements: CLN-01, CLN-03, CLN-12, CLN-16 to CLN-23, CLN-27, CLN-37, CLN-38, PLT-05, PLT-15, PLT-32, PLT-37, PLT-38, PLT-47 · Decisions: ADR-0040, ADR-0046, ADR-0047, ADR-0049, ADR-0053, ADR-0056, OD-10, OD-80, OD-260 to OD-262

First slice of A-08: nothing of A-08 is built before its drawings, contract and kept improvements are approved. No product code.

## Goal
The owner tests every A-08 screen in Play, keeps or drops each drawn gap answer and improvement knowing its cost, and approves a written screen-to-API contract that A-08-02 to A-08-09 build and A-08-11 to A-08-16 draw from.

## Plan
**Research first** (ADR-0053): [RN-04 §3], [RN-08 §9, §10], [RN-11], [RN-16 §11], spike S3, then Claude's own where it is thin (prescription writers and their line entry, allergy warnings and override reasons, order sets, sick-leave forms, letterhead settings, print lists at reception), cited in this file.

Every board as in A-07-01: the Shifa Design System found by name, README read first; Shifa Guide rules; real bundle components; `--shifa-*` tokens only; Arabic RTL, light and dark; desktop 1440, tablet 1024, phone 390 where the spec names it; Western digits; synthetic names only; every state reachable from the state panel; checked for literal colours and unknown tokens, then by the `critic` agent, before showing. Page "Proposals" of "Shifa Screens · Clinic web" below the A-07 rows; the admin screen on "Shifa Screens · Admin web".

Scenario: the A-07 clinic «مجمع النجار الطبي», ريم أحمد with her penicillin allergy; paracetamol, then amoxicillin with the warning; the bundle «التهاب بلعوم»; a sick leave cancelled and replaced; reception printing from «أوراق اليوم».

### Checkpoint 1 — the prescription (owner approval)
`A08Prescription` (lines, search, line editor, sources, warning, unchecked, list hidden, stale, offline, issued, cancelled, no permission, error), `A08Issue` (preview, signature and stamp or hand space, medications, refused, printing unavailable), and the print sheets `A08Sheets` (prescription A5 and A4, copy, cancelled, blank sheet).

### Checkpoint 2 — templates, bundles, reports and the chart (owner approval)
`A08Templates` «قوالبي وباقاتي» with the apply dialog, `A08Report` (three types, live preview, date warning, issued, cancelled, replaced) with the three A4 sheets, `A08Documents` (timeline rows, the viewer, reprint, cancel, replace).

### Checkpoint 3 — owner, doctor's settings, reception and super admin (owner approval)
`A08Branding` «هوية العيادة والطباعة», `A08MyPrint` «طباعتي», `A08ClinicDrugs` «أدوية العيادة», `A08Today` «أوراق اليوم», the logo on A-06's prints; admin web `A08ClinicalLists`.

### Analysis (all checkpoints)
1. **Contract** `docs/specs/clinical/A-08-screen-contract.md` in the A-07 form: each screen and state → route, fields, every error and what the screen does, `allowed`, permission, owning slice.
2. **Existing API met by these screens** (A-07 visit, timeline, history, lists and files; A-06 prints; team toggles): anything unprofessional, assigned to an API slice.
3. **Spec gaps** answered on the drawing; **improvements** drawn at once with source, lines and slice; kept ones become criteria from 38.
4. **Missing components** on their own sheets with every state (expected: prescription line, document preview, image upload field, layout sample).

### Checkpoint 4 — re-plan
A-08-02 to A-08-16 re-estimated with the contract and the kept improvements; the owner approves the final count before A-08-02 starts.

Tests written first: none (no code). Proof: the owner's approval of each checkpoint, the contract reviewed against the spec, the re-plan.
Estimated hand-written lines: ~1,900 in the repository.

## Stopped at
Planned (2026-12-23); research and checkpoint 1 next.

## Evidence
- `verify` (full): —
- Screenshots / recordings: —
- Critic findings fixed: —; dropped: —

## Notes for the next session
The drawings live in the owner's account, not in the repository.
