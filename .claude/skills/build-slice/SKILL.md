---
name: build-slice
description: Build one approved slice from its file in docs/slices/, or continue one that stopped. Use when asked to build, start or resume a slice (API, UI, component or tooling). Not for drawing screens (/design-slice), small fixes, or a round of the owner's small changes (/tweaks).
argument-hint: "<slice file path>"
---

Build the slice: $ARGUMENTS

**Goal.** Every criterion and contract row in the slice file works and is proven, in one pull request.

1. **Read** the slice file, its spec and the contract rows it names. Work on the slice's branch, cut from `origin/main`.
2. **Tests first, then locked.** Create `.claude/state/building` (the Stop hook then runs no `verify`). Write the planned tests, commit them alone, and list their paths in `.claude/state/locked-tests.txt`. A locked test that must change is never a question to the owner (OD-148): when it fails lint or format only, or asserts behaviour that the spec, an open decision or a confirmed review finding shows is wrong, take its path out of the file, make the smallest change, put it back, and record the change and its reason under "Locked test changes" in the slice file. Never delete, skip or loosen an assertion to make the code pass; if only that would help, the code is wrong.
3. **Build it all**, contracts → database → API → web → Flutter → journeys, without stopping for checks. Generators still run. A contract row that must change is changed in the contract and the drawing too, and reported; the client never works around the API. A UI slice first compares the drawings and contract with the built API, then builds missing components (`/ui-component`), then screens.
4. **Prove it.** Delete `.claude/state/building`, then:
   - the checks of workflow §5: the slice's tests by path, `pnpm format`, typecheck and lint of the changed packages; CI runs the rest;
   - UI: the app against the real backend (`/run-shifa`), pictures compared with the approved drawing, each difference fixed or explained, then the `critic`;
   - the tier's reviewers (workflow §2), once per part when the plan names parts, and the second look at T0 fixes.

   Red then green on the same commit is a bug until its cause is proven: read the log, name the cause, and fix it in this PR if it is yours, otherwise in its own PR the same day. Log it only with the run id and what you ruled out.
5. **Finish** as `CLAUDE.md` says. The slice file gets its status, decisions, evidence and review shas; what is left goes to `docs/backlog/from-<slice-id>.md`; `locked-tests.txt` is emptied. After a component batch, prepare the design-system sync (`docs/process/ui-screenshots.md`); the owner starts it.

**Ending early:** commit the work in progress and write under "Stopped at" what is left and that nothing was checked.
