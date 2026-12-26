---
name: run-phase
description: Run a whole phase or spec from its first slice to its audit without the owner starting each step, in Project threads. Use when the owner says to start, run or finish a phase («ابدأ المرحلة B», «أكمل ما بقي من A»). Not for one slice (/build-slice).
argument-hint: "<phase or spec id>"
---

Run: $ARGUMENTS

**Goal.** The phase's specs are built, merged and audited. The owner is asked only what is his to decide, once per spec, and gets one report at the end.

A Project's coordinator starts the threads and may not see this file: its standing orders in the Project instructions say the same in short. A thread that finds itself coordinating follows this.

## Order
1. Read the phase in `docs/roadmap.md`, its specs and slice files, and the open decisions that block it. Phase B does not start before the phase A audit is done and its blockers are fixed.
2. For each spec: `/spec` (one card with every question of the owner's), `/slice-plan`, `/design-slice` (one card per checkpoint), API slices, UI slices. One slice per thread, started with its slice file. The owner sees the final slice list on the last drawings card, or on the spec card when there is no UI.
3. When a PR merges, start the next thread from the new `origin/main`, without asking.
4. In a phase of several specs, audit each spec when its last slice is merged; at the end, audit the phase, then the owner's walkthrough. The next phase starts after both. Audits run in a thread of their own (`/audit-phase`).
5. Report once: what is ready to try and how, the decisions taken, what is weak, what needs the owner.

## Limits
- Nothing is drawn or built before the owner approved its spec. The only output is a PR, and it merges on green CI only: no hook watches a thread.
- A thread stops and reports after three failed attempts at the same problem, or when the plan's usage limit is near: work committed, what was tried, what is missing.
- At most three threads, on independent areas. Schema and API contracts stay in one thread at a time.
- Never start a thread from another thread's unmerged branch: after the squash merge every file of it conflicts.
- PRs merge one at a time. Only the next one in line merges `main` in; the others wait, so CI does not run for nothing.
- Each thread fixes its own red CI and conflicts.
- Drawings always wait for the owner, and so do the PRs of workflow §2 ("What waits for the owner"). Meanwhile go on with work that does not depend on the answer.
- Stop and ask for what the owner decides (`CLAUDE.md`, "Talking to the owner"), and when a T0 review stays red after its two rounds.
