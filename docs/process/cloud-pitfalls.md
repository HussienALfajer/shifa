# Pitfalls of the cloud machine and the checks

Status: Living · Last updated: 2026-12-28 · Owner: product owner
Sources: slices A-08 to A-13, [verify](verify.md), [cloud sessions](cloud-sessions.md)

Purpose: what cost a session time once and is not visible in the code. Add a line when something costs you an hour; delete it when it is fixed.

## Memory and time
- `pnpm verify` is not needed before a push ([workflow §5](development-workflow.md#5-verification)). If you run it: one at a time, nothing heavy beside it, and with `TURBO_CONCURRENCY=1` when the API and the web shell are both affected (about 35 minutes).
- Exit code 137 is memory. Run the failing part first and alone, for example `pnpm exec turbo run lint typecheck --filter=@shifa/api --concurrency=1`; its result is cached.
- `a07-upload` may time out under load; it passes alone.
- Stop the Gradle daemons before database tests or `pnpm verify`.

## Browser
- `print-templates` fails with "Executable doesn't exist": `mkdir -p ~/.cache && ln -s /opt/pw-browsers ~/.cache/ms-playwright`, or run with `TURBO_ENV_MODE=loose`.
- The container sets `NODE_ENV=development`. With `TURBO_ENV_MODE=loose` the web build then has no service worker and `offline-shell.spec.ts` hangs: build with `env -u NODE_ENV`.
- `offline-shell` or `clinic-web-a05-after-sync` fail after `verify:full`: rebuild with `pnpm exec turbo run build --filter=@shifa/e2e...` and run them again.
- `pnpm ui:screenshots --update` rewrites about 100 baselines with invisible noise. Compare pixels and restore those that did not really change. A new icon really changes `foundations-icon--all.png`. New stories are silently missing without `storybook:build` first.

## Journeys
- One spec: from `e2e/`, `pnpm run e2e <spec> --trace off`. Through `--filter` the name is ignored and everything runs.
- Each spec needs its own number for `seedA05World` and `createRandom`; two on one number fail only in a full run ("setup-link consume answered 409"). Search `e2e/tests` for `2026_12_` first.
- A journey that fails only sometimes was twice a real gap. Repeat it and read the trace before calling it flaky. Known by the clock: `online-booking/reviewed.test.ts`, "too late to answer", in the last three minutes of an hour.

## What fails late
- `pnpm format` does not fix the order of imports: `pnpm exec biome check .` before the push.
- A new table needs a uuid-only primary key, a line in `packages/db/src/schema/export-decisions.ts` and Arabic words in `apps/api/src/modules/exports/`. Run all the tests of `packages/db`.
- A new entitlement, sensitive permission, realtime channel or `/me` field breaks exact-list tests of earlier slices: run `entitlements`, `capabilities`, `team`, `identity` and `clinical` of the API before the push, or CI is the first to say so.
- A new response fixture needs its line in `packages/api_client_dart/test/fixtures_test.dart`. Check a fixture against what the API sends, not only against the schema.
- The secret scan reads every commit of the pull request and flags `key = '<random text>'` in tests: use `'A'.repeat(n)`.
- Test phones come from an unassigned range such as +963930000123.
- A document number after Arabic letters shows reversed unless it is isolated (`bdi`).

## Android build in the cloud
- Maven Central answers 429. A script in `~/.gradle/init.d` that points to `https://maven-central.storage-download.googleapis.com/maven2/` fixes it, on the machine only.
