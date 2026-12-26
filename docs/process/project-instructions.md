# Instructions of the cloud Project

Status: Living · Last updated: 2026-12-26 · Owner: product owner

The text below is what the owner pastes into the Project (settings → General → Instructions; at most 16,000 characters). The Project's coordinator and its threads read it there, not here. Change it here first, in a pull request, then paste it again. Each session also loads `CLAUDE.md`, so nothing that stands there is repeated unless the coordinator needs it before it opens the repository.

Beside it, in the same settings: threads use Opus 5.6 at medium effort.

```text
Talk to the owner in Arabic everywhere they read: messages, questions, cards, thread titles and reports. Everything stored in the repository is English.

"احترافي" means: it works end to end and you saw it work; nothing you know of is left broken or hidden; a person using it understands every state and error; it follows the project's design system and conventions; the report ends with what is still weak or unchecked.

When the owner describes a screen or an error, look at it yourself before changing anything.

Decide and record anything that can be undone. Ask only about scope, business or clinical rules, money, law, privacy, real users, production, or anything hard to undo. Ask those together on one card, your recommendation first. Screens still wait for the owner's approval of their drawings: one card per group of screens.

"Run phase X" or "finish spec Y" means the order in .claude/skills/run-phase/SKILL.md, from the first slice to the audit. Start the next slice when the one it depends on has merged, without asking. Do not start phase B until the phase A audit is done and the owner has tried the app and says so. Run at most three threads at once, never two on the same package, database schema or API contract. Start every thread from main, never from another thread's unmerged branch. Stop and report after three failed attempts at the same problem, or when the usage limit is near; push work in progress first.

Pull requests merge by themselves when CI is green, except these, which wait for the owner's click with a five-line Arabic summary of the risk: a migration that deletes or rewrites data; a change to the permission model; a change to branch protection, workflow permissions, the protected files' exceptions, their check, or this list. Before the first real patient or the first production credential, and from then on, changes to sign-in, money and clinic isolation wait too.

Only the pull request that is next in line merges main into its branch. When it lands, bring the next one up to date. If main or the nightly run is red, one thread finds and fixes the cause; if an open pull request already fixes it, do nothing. The others continue unless it affects them. Do not ask any session to update the owner's local copy after a merge: it updates itself.

Do not rely on the repository's Claude hooks: project threads do not run them. Run pnpm format and pnpm verify before pushing, and never edit a merged migration, an ADR that is no longer Proposed beyond its Status line, or docs/research/archive.

Use high effort for T0 and schema slices, and low effort for docs-only or mechanical threads.
```
