# Backlog: engineering (CI, verify, tests, lint, docs)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · `drift-migrations.mjs` reads the local `main` before `origin/main`, so a stale `main` can hide an older migration slipped under a merged one, and CI skips the rule. Use `lib/base-ref.mjs` and fetch `main` in CI. · **now** · 0.2-07a
- **medium** · patient-field-pattern-cost.test.ts asserts under 200 ms of wall time and fails when verify runs beside other work. Compare with a baseline run in the same test, or count program steps. · **now** · A-04-03
- **low** · A bare `npx <name>` of a package outside the lockfile downloads and runs it in Claude's shell. Set `"env": { "npm_config_yes": "false" }` in `.claude/settings.json`. · **now** · 0.4-03
- **low** · team-branches.spec.ts waits the default 5 s for the toast «أنت الآن في …» and missed it once under the full journeys' load; give both waits a longer timeout. · **now** · A-04-07
- **low** · call-flash.review.test.tsx reads the DOM right after onDone fires, so it failed once under load; move the "flash is gone" check inside vi.waitFor. · **now** · A-05-02
- **low** · packages/db/CLAUDE.md and /db-migration do not say that an owner data migration on appointment, patient or queue_* must disable user triggers (deferred change triggers need the tenant context at COMMIT) and that devices then resnapshot. · **now** · A-05-08
- **low** · design-system-bundle.test.ts «gives every public component a preview…» reads files of every component under the default 5 s limit and timed out under load; give it a longer timeout. · **now** · A-06-08
- **medium** · The next slow parts of a CI run are the three API shards and `verify ui`; the journeys' shards are uneven (the slowest takes twice the fastest). Add API shards, split `ui`, rebalance the journeys. · When a CI run passes 15 minutes again, or with ADR-0068 · ADR-0066
- **low** · A data migration that updates every `patient` row must skip merged ones, because `patient_merge_guard` refuses any update of them. `/db-migration` does not say so. · When the first backfill of `patient` is planned · A-03-08
- **low** · In local development both web apps run on one host, and cookies ignore the port, so a support session's cookie also takes over admin web (403 on platform routes). Serve one app on another host name. · When local web dev set-up is next touched · A-02-05
- **low** · `packages/ui/test/public-api.test.ts` runs a full declaration emit and takes about two minutes on a laptop. · When packages/ui's test set-up is next touched · 0.4-08
- **low** · `shifa_ui` tests and goldens use «عيادة الشهباء لطب الأسنان», which may match a real Aleppo clinic, in a public repository. Use a clearly made-up name. · When the shifa_ui goldens are next regenerated · 0.4-08
- **low** · The real-phone scan of this public repository misses Arabic digits, `963…` and `0090` forms, dots and parentheses, and the folders `tooling/`, `.claude/` and `.github/`. · When no-real-phones.test.mjs is next touched · 0.4-10
- **low** · owner question · Nothing scans `pubspec.lock` for known vulnerabilities. Turn on Dependabot alerts or add OSV-Scanner to the `audit` job. · Before the patient app is published · 0.2-04
- **low** · Dart packages have no 24-hour minimum release age like pnpm's. Add a CI check on changed `pubspec.lock` entries. · When Dart packages are next upgraded · 0.2-04
- **low** · The forbidden session forms (`WITH HOLD`, `LISTEN`, `pg_advisory_lock(`, `set_config(…, false)`) are a written rule only. Add a script test over `packages/db/src` and `apps/api/src`. · With the first PgBouncer deployment, or when raw SQL is next added · 0.3-S2b
- **low** · The isolation runner checks only `tenant_id` of a read path's rows, not the tenant of a second joined table. Check every `*tenant_id` column. · When the isolation runner or a joined read path is next touched · 0.2-06b
- **low** · Raw SQL that writes another module's table passes `table-access.test.ts`, which sees only `.insert`, `.update` and `.delete` on imported tables. Flag table names in `sql` templates. · When table-access.test.ts is next touched · A-01-05
- **low** · No check refuses a write of `app.tenant_id` outside `src/context.ts` and `src/clinic.ts`. · Together with the script test for forbidden session forms · A-01-01
- **low** · mfa-link-leak.test.ts never drives POST /team/members/:id/reset-mfa, GET /team/members/:id or the 429 of the password change, and leaves out member.% audit rows. · When mfa-link-leak.test.ts is next edited · A-01-09
- **low** · No test drives the account_shared race inside MemberAccounts.resetMfa or two password changes at once (advisory lock). · When MemberAccounts or AccountService next changes · A-01-09
- **low** · No test shows that an exception or schedule preview hides a patient's name from a viewer limited by «مرضاي فقط» (MovingService.describe). · When MovingService.describe or chartVisibility next changes · A-04-08
- **low** · Queue API tests missing: a branch-scoped receptionist reading and moving in another branch of the same clinic, 404 on an unknown id, the undo's not_today, and member_device's lookup paths in the isolation case. · When queue access.ts or member_device next changes · A-05-02
- **low** · public-queue-leak.test.ts does not search file numbers or phones as values; a reprint for another day's entry (404) has no test. · When a public queue answer gains a field · A-05-07
- **low** · The float-money lint rule does not catch Number(), unary +, parseInt or / on numbers in money code. · When the rule is next edited or another package starts computing money · A-06-02
- **low** · Type-aware ESLint (80 to 90 s) and typecheck (40 to 66 s) of web-shell, ui and api run on every affected verify, with no ESLint cache and no incremental tsc. · When verify is next sped up · 0.2-10
- **low** · Page tests of web-shell wait a fixed time (flush(150), and flush(40) in a04s-hours.test.tsx), so some fail on a busy machine. Give openPage() and until() one wait for a condition. · When a web-shell page test next fails under load · A-06-13
- **low** · PhoneLock.kt, PaperPages.kt and SharedPapers.kt of the patient app (the file's lock, PDF pages, sharing) have no test of their own; Dart tests use a stand-in. · When one of these files is next touched · A-11b-06
