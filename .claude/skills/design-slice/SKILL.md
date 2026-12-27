---
name: design-slice
description: Draw every screen of an approved spec in the Shifa design project, with the screen-to-API contract, and get the owner's approval. Use for the first slice of a feature with UI, before its API. Not for coding screens (/build-slice), one component of packages/ui (/ui-component) or a change to a built screen (/tweaks).
argument-hint: "<slice file path>"
---

Design slice: $ARGUMENTS

**Goal.** The owner tries every screen of the spec as a working prototype and approves it, together with a contract the API slices can build without asking. No product code.

## Order
1. **Research.** Read the parts of `docs/research/` that concern these screens (`[RN-xx §n]`), then research yourself where it is thin or old: how leading and local products solve the screen, Arabic and accessibility practice. Cite sources.
2. **Draw everything.** Every screen and state of the spec, plus your answer to each spec gap and each improvement you recommend, at once and without asking first. Mark a proposal so the owner can tell it from the spec. What you recommend against is listed with the reason, not drawn.
3. **Write the contract** in `docs/specs/<area>/<spec-id>-screen-contract.md`, one file per app or screen group:
   - for each screen and state: route, request and response fields, every error and status with what the screen does, permission;
   - every route of the feature, or why no screen uses it; whatever is missing or unprofessional in the existing API, to be fixed there and never in the client;
   - gaps and improvements, numbered, each with its source, what it adds and its estimated lines.
4. **Check.** The boards use the real components and tokens, every state is reachable, and the `critic` agent has seen them (two rounds at most).
5. **One card per checkpoint** to the owner, in Arabic: the links, how to try them, the numbered gaps and improvements with their cost. Everything is kept unless the owner names what to drop or change. Apply that, republish, record the answer; ask again only about what was redrawn. The last card also shows the final slice list (`/slice-plan`), counted with everything kept.
6. **Re-plan.** Kept items become criteria of the spec. Write the slice files; show the owner the list again only if his answer changed it.

## Limits
- At most three checkpoints per spec, for example one per app. The dental chart and the orthopedic chart are each reviewed on their own.
- Only the Shifa Design System (find it by name, read its README first) and the Shifa Guide rules: real components, tokens and type styles, no literal value, no other palette. How the canvases are laid out: `docs/architecture/design-system.md`, "Design workflow".
- A missing component is drawn on its own sheet with every state and on the screens that need it, and approved with them. A missing token is added in `packages/tokens` first.
- Prototypes: interactive in Play, flowing from screen to screen, Arabic RTL, light and dark, the sizes the spec names. Synthetic names from `packages/testing` only.
- Artifact links are private: give them to the owner, never commit them. The approved boards themselves are copied to `design/screens/` (ADR-0070, `design/screens/README.md`).

## Done
The owner's answer is recorded in the slice file, `design/screens/` holds the approved boards, the contract and the spec agree with the approved boards, the next slices have their files. Finish as `CLAUDE.md` says.
