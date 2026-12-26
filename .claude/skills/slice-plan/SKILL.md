---
name: slice-plan
description: Turn an approved spec into slice files with a layered, test-first plan, or re-plan after the drawings are approved. Use after /spec and at the end of /design-slice. Not for a small fix or a docs change, which need no slice.
argument-hint: "<spec path>"
---

Plan slices for the approved spec: $ARGUMENTS

**Goal.** The owner sees a short list of slices, each a part he can accept, and any session can build one from its file alone.

1. Read the spec, its domain doc and ADRs, the slice files this spec already has, and the code the change touches.
2. **Cut by feature part**, not only by backend and frontend: usually 5,000 to 8,000 hand-written lines. Above 8,000 the plan names the parts, and each reviewer runs once per part. Schema and API-contract changes never run in parallel.
3. **Order for a feature with UI:** the design slice (`/design-slice`), then API slices, then UI slices. Before the drawings are approved, plan the design slice fully and the rest as estimates.
   - An API slice names the contract rows it delivers and proves each with a contract test.
   - A UI slice names its screens and the missing components it builds first.
   - A slice of components only starts with the sheet the owner approves (ADR-0040).
4. **One file per slice** from `docs/slices/_template.md`, named `<phase>-<nn>-<title>.md`: goal, tier (workflow §2; say so when the PR will wait for the owner), branch, spec and requirement IDs, the work by layer, the tests written first with the criterion each proves, the line estimate. List the work in order, without build checkpoints. Aim under 10 KB; what outlives the slice belongs in the spec.
5. For a T0 slice, a fresh agent critiques the plan before it is built.

Show the owner the list in Arabic: what he gets from each slice, the order, the total. Wait for approval. Inside `/run-phase` the list has no card of its own: the owner approves it on the last drawings card, or on the spec card when there is no UI.
