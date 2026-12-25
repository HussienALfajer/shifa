---
paths:
  - "apps/api/**"
---

# API code (NestJS + Fastify)

- No `console.*` (lint enforces it). Log with pino: `request.log` inside a request, the app logger elsewhere. Never log request bodies, query strings, headers, tokens or patient data.
- Errors go through the global filter (`src/platform/errors.ts`): throw Nest `HttpException`s, never write an error response by hand, never put user input in an error message.
- Log any caught error as `{ err: describeError(err) }`. Never log a database error's `message`, `detail`, `hint` or `where`: they can echo values.
- Database access only through `@shifa/db`. Tenant data: `TenantDb.run(scope, fn)` with the `@CurrentScope()` the guard checked (A-01-04), never a tenant from params, body or a built object; link-bound routes use `linkScope()` after finding the link, the public page `publicScope()` after its lookup (`ping()` for health). Identity work uses `createAuthDb()` and super-admin work `createPlatformDb()` (`withPlatformAdmin({ actorId, event, … }, …)`, audited), each one pool per process (ADR-0043). No raw drivers, no second pool of the same kind.
- Every new runtime npm import must also be in `apps/api/package.json` `dependencies` (the bundle resolves externals from there).
- Inject with explicit tokens (`@Inject(Service)`), not by type alone.
- New feature code lives in `src/modules/<context>/` with an `index.ts` public surface; import other modules only through their `index.ts`. `src/platform/` and `src/access/` never import a module. Never disable `shifa/module-boundaries`: the architecture test fails on it.
- Every route handler carries exactly one of `@RequirePermission(key)` (default), `@SignedIn()` (a person's own session or account, never tenant data), `@PlatformAdmin()` (super-admin routes, work through `withPlatformAdmin()`), `@PatientOnly()` (a patient's session, never a member's: read it with `@CurrentPatient()`, find the clinic under `shifa_patient`, then work with `patientScope()`) or `@Public()` from `src/access/index.ts`; the app refuses to start otherwise. `@BeforeMfa()` (with `@SignedIn()` only) marks the few routes reachable before the second factor; every other authenticated route answers 403 `mfa_enrolment_required` / `mfa_challenge_required` until the session has passed MFA where it must (ADR-0045). Read the principal with `@CurrentPrincipal()` and request metadata with `@ClientRequest()`, never `@Req()`. Every route has a row in `test/architecture/route-matrix.expected.ts`. Use `/add-endpoint`.
- Every route handler carries `@Contract(c)` (`src/platform/contract/index.ts`) with a contract from `@shifa/contracts`; the app refuses to start without one or when its method/path differ. Read input only through `@Param()`, `@Query()`, `@Body()`: they hold the validated values. Never validate by hand or answer 400 yourself.
- New permission keys go in the catalogue (`src/access/permissions.ts`, sensitive flag per OD-78) with their default grants in `src/access/roles.ts`. Never grant permissions elsewhere, never read the principal from headers yourself, and never add test permission keys to `src/`.
- Config keys are added to `src/config/env.ts` (Zod) with a test; read `process.env` nowhere else.
