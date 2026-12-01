# A-05-10 Components for the reception day

Status: Planned · Tier: T1 · Branch: `feat/A-05-10-components`
Spec: [A-05](../specs/scheduling/A-05-queue-and-reception-day.md) (the components its screens need) · Decisions: ADR-0039, ADR-0040, ADR-0046, ADR-0047, ADR-0048

On the A-04-06 model: the components the owner approves at [A-05-01](A-05-01-design-and-screen-contract.md), built in one PR in its own worktree beside the API slices once A-05-01 is merged (only `packages/ui` and the design system). The list and the estimate are fixed at A-05-01 checkpoint 3.

## Goal
Every component approved at A-05-01 exists in `packages/ui`, tested, synced to the Shifa Design System and drawn on "Shifa Components", so A-05-11 to A-05-13 only assemble screens.

## Plan
Each with `/ui-component`, from its approved sheet ("Shifa Screens · Clinic web", page "Proposals"); candidates until A-05-01 decides: doctor queue card, queue row marks (emergency, «فوق السعة», late, no-show count), TV number tile and call flash, offline banner, sync result list, pairing code input and display. Every one RTL and LTR, light and dark, both densities, axe, stories, screenshot baselines, bundle entry with README; then the design system sync and a sheet per component on "Shifa Components" (ADR-0048).

Tests written first: component tests from each sheet's states (keyboard and screen reader behaviour included).
Estimated hand-written lines: ~2,200; fixed at A-05-01 checkpoint 3.

## From A-05-01
Components approved at A-05-01: QueueCard (~900), Ticket (~350 with the print stylesheet), TvColumn (~250), CallFlash (~200), PairingCode (~120), and the QrCode change (a print size in millimetres, ~60). Sheets: `A05SheetQueueCard`, `A05SheetTicket`, `A05SheetTv`.
Re-estimate (A-05-01 checkpoint 3, 2026-12-01): ~1,880 + sheets and sync ~400 = **~2,300**.

## Stopped at
Not started.

## Evidence
- `verify` and `verify full --part ui`: —
- Screenshots compared with the sheets: —
- Reviewer findings: —
