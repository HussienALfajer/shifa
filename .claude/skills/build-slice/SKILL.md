---
name: build-slice
description: Build an approved slice test-first, layer by layer, with the layer's own checks after each layer, one verify before the PR, and evidence in the slice file.
argument-hint: "<slice file path>"
disable-model-invocation: true
---

Build the slice: $ARGUMENTS

1. Read the slice file and its spec. Check `git status` and create or switch to the slice branch named in the file. Restate the goal and tier to the owner in one line. A design slice (ADR-0047, ADR-0053) writes no product code: it follows its slice file and skips steps 2 and 3. Research first: read every relevant part of `docs/research/` and do your own thorough research where it is thin, citing sources; then draw with full authority, every spec gap answered and every improvement you recommend drawn at once (each numbered, costed and sourced in the slice file), without asking first; the owner then reviews one screen at a time (the whole screen, the research, gaps, improvements, how to test) and keeps, drops or changes each item on the drawing; apply, re-check, republish, record, next screen; finally the re-plan. In an API slice, every screen-to-API contract row the slice file names gets a contract test; a change forced during the build updates that row and its drawing in the same slice and is reported to the owner.
2. Create `.claude/state/red-phase` (the Stop hook skips `verify` while it exists). Write the failing tests listed in the plan first and run them to see them fail for the right reason. Lint them before locking: `pnpm exec biome check --write <paths>` and `pnpm --dir <package> exec eslint <path>` for each, fixed until both are clean (a locked test that fails lint blocks `verify`). Then list their paths in `.claude/state/locked-tests.txt` (one per line): the edit hook stops you from weakening them by accident. A locked test that must change is the owner's standing decision (OD-148), never a question: when it fails lint or format only, or asserts behaviour the spec, an open decision or a confirmed review finding shows is wrong, take a path out of the file, make the smallest change, put it back, and record each change and its reason under "Locked test changes" in the slice file. Never delete, skip or loosen an assertion to make the code pass; if the only fix would do that, the code is wrong.
3. Delete `.claude/state/red-phase`, then implement one layer at a time (contracts → db → API → web → Flutter → end-to-end). After each layer (OD-195):
   - run its tests by path (`pnpm --filter <package> exec vitest run <files>`) and `pnpm exec turbo run typecheck lint --affected`; fix until green;
   - commit at the green checkpoint (conventional commit, slice ID in the scope);
   - update the "Stopped at" line in the slice file.
4. Before the PR:
   - `pnpm verify` green, once, on the final tree (CI runs the full gate, ADR-0033); journeys run in CI; when the slice adds or changes one, also `pnpm verify:e2e`; red then green on one tree is a flake: log it in the backlog; also `pnpm verify:full` when the slice touches build or boot check, the DB test harness, drift generators, CI or `verify`; for UI, run the app against the real backend in the browser, capture screenshots (Arabic RTL) and compare each with its approved drawing or component sheet in the Shifa design project (ADR-0040): fix a difference or explain it in the slice file; after a component batch passes, sync the real components to the Shifa Design System (`pnpm design-system:build`, then the publish in `docs/process/ui-screenshots.md`; the owner starts it);
   - write the evidence (commands and summary lines) into the slice file;
   - run the `reviewer` agent (and `security-reviewer` for T0) with the branch and slice file; fix real findings, put non-blocking ones in `docs/backlog.md`.
5. Clear `.claude/state/locked-tests.txt`, open the PR (slice and spec linked, evidence, tier), update `docs/roadmap.md`, and report to the owner in Arabic: what changed, evidence, risks, what is left.

Never edit generated files, committed migrations or accepted ADRs; never skip hooks.
