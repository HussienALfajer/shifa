# ADR-0071: Before a PR a session checks only what it changed; CI checks the rest

Status: Accepted (owner, 2026-12-28) · Date: 2026-12-28 · Deciders: product owner (with Claude) · Amends: [ADR-0033](0033-pre-pr-fast-verify-ci-full-gate.md), [ADR-0055](0055-slice-built-straight-through-checks-at-the-end.md) and [ADR-0056](0056-checking-effort-critic-and-opus-5-6.md) (the local `pnpm verify` before a PR)

## Context
ADR-0033 asked for a green `pnpm verify` before every PR. It takes the packages affected by the change, and a slice that touches the database, the contracts or the permissions affects most of the repository: about 35 minutes on a cloud machine, one heavy step after another. CI then runs the same checks again on many machines. The owner saw that checking took longer than building, and accepted the change on one condition: that CI finds the same errors.

It does. Every step of fast `verify` is also a step of full `verify` (`scripts/lib/verify-steps.mjs`), there without the filter for affected packages and without a cache, and fast leaves out more than full does (the slow benchmarks, the Docker script suites). CI runs all parts of full on every pull request that changes code, and branch protection requires `verify (full)`, for administrators too. The speed targets are asserted at night only (ADR-0068); fast `verify` never ran them.

## Decision
- Before a PR a session runs, once on the final tree: format and import order, typecheck and lint of the packages it changed, and the tests of what it changed. The exact list, with the few cases that need more, is in the [workflow §5](../process/development-workflow.md#5-verification).
- `pnpm verify` over all affected packages is no longer required. The command stays, and the Stop hook of local sessions still uses it.
- It holds for the slices after B-01-02. CI, its required checks and the reviews of each tier are unchanged.

## Consequences
+ About half an hour less for a slice that touches the foundation.
− An error in a package that the session did not change shows only in CI, after the PR is open, and costs another push and another CI run.
− CI is the only full check before a merge: `verify (full)` must stay a required check.

## Alternatives considered
- Keep the local `verify`: finds such an error earlier, at the price of running everything twice.
- No local check at all: every typing error would cost a CI run.
