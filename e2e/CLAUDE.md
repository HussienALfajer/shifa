# @shifa/e2e

Playwright journeys against the real backend: the built API on a `@shifa/db` harness database, and `vite preview` of the built web apps with `/api` proxied to it.

## Layout
- `support/global-setup.ts` starts `scripts/backend.ts` with plain Node (Playwright's loader cannot) and hands the URLs and seed to the workers by their environment; closing its stdin stops it. Its READY line carries URLs and tokens: stdout stays a pipe.
- `scripts/stack.ts` starts the services, the API and the apps, for `backend.ts` and for `pnpm app:up` (`dev-stack.ts`): change the start-up only there.
- `scripts/seed.ts` makes the super admins, clinics and owners, and says in its comments which journey each belongs to.
- `support/` holds what journeys share; look there before writing a helper: API calls from the page (`page.ts`), entry steps (`screens.ts`), the clock, axe, prints, phones, the patient app's requests.
- Clinic web is on `localhost`, admin web on `127.0.0.1`: the two never share a cookie.

## Rules
- Each journey uses its own clinic, and its own super admin when it needs one. Add them at the end of their lists in `scripts/seed.ts`, with a comment: added earlier, they change the phones of everybody after them.
- Synthetic data only. Never log a setup token, a password or a seed value; never write them to a file. Accepted exceptions, on a throwaway backend: with `E2E_TRACE=1` (CI) a failed journey's trace keeps `page.evaluate` arguments and cookies, uploaded for 7 days; and Playwright writes `test-results/<test>/error-context.md` for every failure with the page's text (a TOTP key, recovery or proof codes, a setup or member link when it fails on those screens; no setting turns this off), uploaded with the traces. Assert on secrets as booleans, and open token links with `openSecretLink()`, never `page.goto`, so no failure message names them.
- `callInPage()` and `expectCall()` never report a body. The database is touched only by `expireSession()`, `rewritePast()` and `support/clock.ts`.
- Inside a spec file journeys run serially and in order (one-time setup links; entry-path's later steps build on its first): one alone with `--grep` fails.
- A spec file never depends on another one: CI runs the files in eight shards, each on its own backend (ADR-0066).
- Service workers are blocked except in `tests/offline-shell.spec.ts`.
- Wherever a journey prints, use `catchPrints()`: `print()` hangs the browser.
- A journey checks what a person sees (headings, `data-testid` hooks); keep the hooks or update it. Sign-in has `sign-in-reason` with `data-reason` and `sign-in-error` with `data-code`; locks carry `data-testid="lock"` with `data-code`.
- WhatsApp, the PDF service and phones that scan are stand-ins here.

## Commands
- `pnpm exec turbo run build --filter=@shifa/e2e...` then `pnpm --filter @shifa/e2e e2e` (Docker; Chromium).
- `E2E_SHOTS=<folder outside the repo; refused inside>` keeps `look()`'s light and dark screens, for comparing with the drawings. CI uploads them where anyone can read them: mask a new secret in `support/look.ts`.
- `E2E_TRACE=1` keeps a trace of each failed journey in `test-results/`.
- The apps by hand on the real backend: `/run-shifa` (`pnpm app:up`; it alone prints its throwaway password and codes).
