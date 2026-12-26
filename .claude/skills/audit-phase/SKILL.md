---
name: audit-phase
description: Audit a finished phase or spec with one read-only reviewer per module, before the next one starts. Use only when the owner asks for an audit or /run-phase reaches it, never on your own idea: it is long and costly. Not for reviewing one slice (the reviewer agents).
argument-hint: "<phase or spec id, e.g. A or B-01>"
---

Audit: $ARGUMENTS

**Goal.** Problems that lie between slices are found and fixed before a clinic meets them.

1. Read the exit criteria in `docs/roadmap.md`, the specs, `docs/architecture/invariants.md`, `REVIEW.md` and the threat model it names. Take the latest `verify (full)` result of CI on `main`; run `pnpm verify:full` only when that commit has none.
2. Split the code by module, for phase A: identity and team, patients, scheduling and queue, billing, clinical and documents, messaging and voice, public site and patient app, reports and export. One read-only `reviewer` per module, plus one `security-reviewer` for tenant isolation and one for patient data across all modules; at most four at once. Each reads the code on `main`, the spec and the invariants, not the slices' history.
3. A second, fresh agent tries to refute each blocking, high or medium finding: reproduce it or drop it. What survives becomes a fix PR, blocking ones first, one PR per module; the rest goes to `docs/backlog/`.
4. Write `docs/audits/<id>-<date>.md`: each exit criterion with its evidence, each finding with what was done about it, and what was not checked.
5. Last, make an Arabic interactive page of the main journeys, one per role (reception, doctor, owner, patient, administration): what to press, what should happen, a box to tick and a place for a note. Give the owner the link with the report. The walkthrough is his acceptance of the phase.
