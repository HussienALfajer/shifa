# ADR-0053: A design slice researches first, then draws every gap and improvement at once for the owner to keep or drop

Status: Accepted (owner, 2026-11-30, OD-156); "one screen at a time" superseded by [ADR-0067](0067-real-gates-larger-slices-and-one-card-approval.md) (one card per checkpoint) · Date: 2026-11-30 · Deciders: product owner (with Claude) · Amends: [ADR-0047](0047-screens-drawn-before-the-api-with-a-contract.md) (how the design slice's analysis is made and shown)

## Context
ADR-0047 has a design slice draw every screen of a spec before the API, then list spec gaps and costed improvements for the owner to accept one by one; only accepted improvements are drawn. A-04-01 (appointments, checkpoint 1) showed two weaknesses:
- **The first drawings were not researched.** The calendar was drawn from the spec, the slice plan, the A-03 frame and general calendar practice. The repository's own research was read only when the owner asked where the design came from; it then changed the screen: the secretary's daily list is the Syrian clinic's control point and became the default view [RN-11 §2, §3], booking by chair [RN-07 §1], a printed day sheet for outages [RN-11 §3, RN-06 §6], and later WhatsApp confirmation [RN-11 §1, §5] and an overbooking cap [RN-06 §1, §4]. Every one of these was a redraw after a question.
- **Asking before drawing doubled each round.** Each screen went: explain, ask about gaps and improvements, wait, draw, publish, ask again. The owner decided better on the drawing than on a table.

The owner also reviewed checkpoint 1 one screen at a time (as in A-03-01): for each screen, an explanation of the whole screen, its spec gaps, its improvements, how to test it, then the owner's changes. That worked and is kept.

## Decision
- **Research comes before any drawing, and it is thorough.** For each screen (or the whole checkpoint), the design slice first reads every relevant part of the repository's research (`docs/research/README.md`, cited `[RN-xx §section]`), then does its own comprehensive research where the repository's is thin, dated or silent: how leading and local products solve the same screen, accessibility and RTL practice, evidence on the workflow. New research is cited with its sources in the slice file (and, if substantial, added to `docs/research/` as a new numbered note). What the research could not settle is said plainly.
- **Claude draws with full authority.** Within the Shifa Design System and the Shifa Guide, the drawings are professional, creative and fitted to Syrian clinics as the research shows them; Claude does not ask before choosing a layout, a view or a flow.
- **Every spec gap and every improvement is drawn at once.** The first drawing of a screen already contains Claude's proposed answer to each spec gap and every improvement it recommends, each reachable in Play (a state or a view), and each listed in the slice file with its number, source, what it adds (API, component, screens), its estimated lines and the slice that carries it. Claude does not ask before drawing them. A proposal Claude recommends against is listed with the reason, not drawn.
- **The owner keeps or drops on the drawing.** The owner tests the screen and answers per item: keep, drop or change. Dropped items are removed from the drawing and listed as declined; changes are redrawn. Only kept items go into the spec (numbered criteria), the contract and the re-plan. Scope stays in the owner's hands: nothing is built that the owner did not keep.
- **Review one screen at a time.** For each screen Claude presents, in Arabic: the whole screen (purpose, parts, every state), what the research says (confirms, adds), its spec gaps with the drawn answer, its improvements with costs, any new component, and how to test it in Play; then applies the owner's changes, re-checks, republishes and records the decisions before the next screen.
- Everything else in ADR-0047 stands: the contract table, missing components on their sheets, the re-plan with the final slice count, API slices delivering the contract, UI code slices last.

## Consequences
+ The first drawing the owner sees is already informed by the research and complete, so rounds are spent on decisions, not on discovering what was missing.
+ Decisions are taken on something the owner can try, which is how they were taken best in A-04-01.
− More drawing work before the owner speaks, some of it dropped.
− A screen's first drawing is busier; each drawn proposal must be marked so the owner can tell spec from proposal.
− Research takes time and tokens at the start of every design slice.

## Alternatives considered
- Keep ADR-0047's "accept, then draw": the owner decides from tables and waits for each redraw. Rejected by the owner.
- Draw every imaginable improvement (rejected in ADR-0047 for scope growth): still rejected; only improvements Claude recommends, each with its cost and source, are drawn, and only kept ones enter scope.
