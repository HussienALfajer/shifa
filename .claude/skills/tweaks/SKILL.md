---
name: tweaks
description: A round of small changes the owner sends while trying the app. Each change is applied at once with no checks; the checks, the review and the PR come once, when the owner is done (ADR-0056). Use when the owner says they will test and send changes, or sends several small visual or wording changes in a row («سأجرّب وأرسل تعديلات», «تعديلات صغيرة»).
argument-hint: "[what the owner is trying]"
---

Tweak round: $ARGUMENTS

1. **Start.** Work on a branch, never `main`: a new `fix/<name>` from `origin/main`. When the changes belong to a slice whose PR is still open, use the slice's branch and first turn that PR's auto-merge off (`gh pr merge <number> --disable-auto`, or the GitHub tools in a cloud session), so it cannot merge half-way through the round; step 5 turns it back on, unless the PR waits for the owner (workflow §2). Create `.claude/state/building`: the Stop hook then runs no `verify` between changes. Start the app with `/run-shifa` if it is not running, and tell the owner how to sign in with a synthetic account.
2. **Each change the owner sends.** Make that change and nothing else. Run no test, typecheck, lint, `verify` or commit, and no critic. For a visible change, take a screenshot after it (Arabic RTL) and show it. When the owner describes what they see, look at the screen yourself before changing anything. A request with no way to judge it («حسّنه»): say in one line what you will change and why, do it, show the screenshot.
3. **Not a tweak.** A new endpoint or a change to a screen-to-API contract row, a migration, a permission, money, anything T0, a new component, or a round grown past about 200 changed lines in total (`git diff --stat`) is a slice: say so and leave it out of the round. The owner's request is itself the word to depart from an approved drawing: do not ask again, mark the line in the list, and update the drawing in step 5 (ADR-0040). A change under `packages/ui/src` is applied like any other; its stories and screenshot baselines (`/ui-component`) are done in step 5.
4. **Keep the list.** End every reply with the round's changes so far, one line each, then one line telling the owner that checks are off until they say the round is done.
5. **When the owner is done**, asks for the PR, or moves on to other work:
   - delete `.claude/state/building`;
   - update each drawing the round departed from, and the stories and baselines of each `packages/ui` component it touched;
   - visible changes: take fresh screenshots of every screen the round touched (earlier ones are stale) and run the `critic` agent once with them and the round's list. Fix its real findings about what the round changed and show the owner the result; a finding about the rest of the screen goes in the report as weak;
   - run the tests of the touched files by path, once; fix and re-run only what failed;
   - `pnpm format`, typecheck and lint of the changed packages once, after the last fix (workflow §5); CI runs the rest;
   - `reviewer` when behaviour changed (not for wording, spacing or colour): give it the branch, the round's list in place of a slice file and spec, and what was checked; a fix it causes gets its own tests once more;
   - finish as `CLAUDE.md` says ("Done"): the round's list goes in the PR description.
6. **Ending early.** Commit the work in progress as `wip(tweaks): unchecked` and do not push it: a pushed commit joins a PR that merges on green CI without the critic or the reviewer. Say that nothing was checked, and delete `.claude/state/building` so the next session's Stop hook works again.
