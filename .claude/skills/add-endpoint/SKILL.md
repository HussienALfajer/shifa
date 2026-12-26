---
name: add-endpoint
description: Add an API route in apps/api (controller in a module, access annotation, route matrix row, contract, isolation case). Use whenever a controller handler is added, removed or its access changes. Not for a change inside a service that leaves the route as it is.
argument-hint: "<METHOD /path> <permission key or other access>"
---

Add the endpoint: $ARGUMENTS

`.claude/rules/api.md` holds the rules (access, tenant data, contracts, errors, logging); read it first. This is the order.

1. **Place.** The bounded context in `apps/api/src/modules/<context>/`; a new one gets an `index.ts` and is imported in `AppModule`.
2. **Contract.** Schemas and `defineContract(...)` in `packages/contracts/src/<context>.ts` (`packages/contracts/CLAUDE.md`: named schemas, nullability, string enums), exported from `src/index.ts`.
3. **Handler.** `@Contract(contract)`, exactly one access annotation from `src/access/index.ts` (the rule says which), parameters typed with `RequestParams/Query/Body<typeof contract>`. A new permission key or grant is T0 and waits for the owner (workflow §2). `@Public()` carries no patient data; say why in a comment and in the slice file.
4. **Matrix.** The route's row in `apps/api/test/architecture/route-matrix.expected.ts`: the status class for anonymous and for every role. This row is what reviewers read; a changed grant changes other rows too.
5. **Tenant data.** Only through `TenantDb.run(scope, fn)` with `@CurrentScope()`, and a cross-tenant case: tenant A cannot read or change tenant B's rows through this route. A new tenant table also needs `/rls-policy`.
6. **Generate.** `node scripts/check-drift.mjs --full --fix`; commit `openapi.json` with both regenerated clients.
7. **Prove.** Run the route's tests, the matrix test and the isolation case by path. `pnpm verify` runs once, at the end of the slice. Name the route in the slice file.
