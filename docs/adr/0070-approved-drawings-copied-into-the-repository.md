# ADR-0070: Approved drawings are copied into the public repository

Status: Accepted (owner, 2026-12-28) · Date: 2026-12-28 · Deciders: product owner (with Claude) · Amends: [ADR-0040](0040-design-first-in-claude-design-code-as-source.md) (privacy of the design artifacts)

## Context
ADR-0040 keeps the design artifacts private to the owner's Claude account and their links out of this public repository. Since 2026-12-27 the owner works from two Claude accounts, one at a time. Canvases, Project memory and Project files belong to one account, and only the repository is seen by both.

## Decision
- The boards of the screen canvases, and the session files a later session needs, are copied into this repository: `design/screens/` and `docs/archive/owner-summaries/`. The owner chose this over a private repository, told that anyone can read them and that history keeps what is deleted.
- The canvas stays the place where screens are drawn and approved. After an approval the design slice brings the copy up to date in its own pull request.
- Links to artifacts are still never committed. A canvas is named by its title.
- The rest of ADR-0040's privacy rule stands: synthetic people only, no secret, no production host, no patient data.
- What concerns both accounts beyond drawings stands in `docs/handover.md`.

## Consequences
+ Either account can read what was approved, whoever owns the canvas.
+ An artifact that is lost or changed no longer takes the record of the approval with it.
− The product's drawings are public, also those of screens that are not built yet.
− The copy can fall behind the canvas; the design slice's last step is the only guard.

## Alternatives considered
- A private repository beside this one: keeps the drawings private, one more repository to attach to both accounts. Offered as the recommendation, not chosen.
- Sharing the canvases only: no copy, but session files stay in one account.
