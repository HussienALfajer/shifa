# @shifa/api

NestJS 12 on Fastify, one modular monolith (ADR-0003). The rules for its code (access, tenant data, contracts, errors, logging) are in `.claude/rules/api.md`; a new route: `/add-endpoint`.

## Layout
- `src/main.ts` boots; `src/app.ts` holds the adapter (body limit 1 MB, timeout 30 s, X-Forwarded-For believed only from `API_TRUSTED_PROXIES`: `docs/process/edge.md`), the global filter and hooks. Tests use the same `createAdapter()` and `configureApp()`.
- `src/config/env.ts`: every setting, listed in `.env.example`. An error names the key, never its value.
- `src/access/`: permission catalogue, roles and grants, the access annotations and `AccessGuard`.
- `src/platform/`: what modules share (database, contracts, errors, logging, the request guard); `src/telemetry/`: allowlists in `scrub.ts`, errors through `reportError()`.
- `src/modules/<context>/`: one folder per bounded context.

## Traps
- The app stops at the start, on purpose, on a handler without exactly one access annotation, an unknown permission key, a missing or mismatched contract, an unnamed schema, an undeclared path parameter, `@Req`, `@RawBody`, `@Version` or a duplicate operationId. Fix the route, never the check.
- Order of answers: anonymous → 401 (`session_expired` when it lapsed); the MFA gate or a missing key → 403; then validation → 400 `validation_failed` with `details: [{ path, code }]`.
- A suspended clinic gets 403 everywhere except on routes with `@OpenWhenSuspended()` (exports).
- Identity (ADR-0044): Better Auth through `auth.api.*` on `createAuthDb()`; sessions use the injected `CLOCK`. `platform/request-guard.ts` refuses cross-site and non-JSON unsafe requests.
- Which tables a module may read is pinned in `test/architecture/table-access.test.ts`.
- Decorators need metadata, which Node's type stripping drops: tsdown bundles `src/` and `@shifa/*`, and npm packages stay external, so each must be in this package's `dependencies` (hence `pg`).

## Tests
- `pnpm --filter @shifa/api test` (Docker for the `db` project); `build`, then `boot-check` (also in `verify:full`). Locally: `pnpm start`.
- `test/access/probe.ts` has test keys, grants and a header `AuthPort` (`buildTestApp({ auth, grants, permissions })`). A test-only route takes `testContract()` (`test/support.ts`).
- `test/architecture/route-matrix.expected.ts` is the reviewed route × role matrix.
