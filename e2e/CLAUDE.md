# @shifa/e2e

Playwright journeys against the real backend: the built API on a `@shifa/db` harness database, and `vite preview` of the built web apps with `/api` proxied to it.

## Layout
- `support/global-setup.ts` starts `scripts/backend.ts` with plain Node (Playwright's loader cannot) and hands the URLs and seed to the workers by their environment; closing its stdin stops it.
- `scripts/backend.ts` — harness container under a DB test slot, Centrifugo, Garage (files), `startApi()` (`apps/api/scripts/api-process.ts`), both previews, then `scripts/seed.ts` (super admins, clinics and owners; synthetic). Its READY line carries URLs and tokens: stdout stays a pipe.
- `support/page.ts` — API calls as a `fetch` run in the page (same origin, the cookie lands in the browser's jar): `callInPage()`, `expectCall()` (a wrong status names the code, never the body); raw database access only in `expireSession()`, `rewritePast()` and `support/clock.ts`.
- `support/screens.ts` — the entry-path steps (setup link, enrolment, sign-in, challenge, `tabTo()`); `support/totp.ts` the journeys' authenticator (an unused 30 s step); `support/axe.ts` axe on a page.
- `support/prints.ts`: `catchPrints()` wherever a journey prints (`print()` hangs).
- `support/phone.ts`: phones that scan and write, on the fake gateways of `scripts/whatsapp.ts`.
- `support/app.ts`: the patient app's requests from a phone of its own (A-11b-06); its screens are tested in `apps/patient-app`. The backend's PDF service is the API tests' stand-in.
- `support/look.ts`: axe in light and dark; `E2E_SHOTS` adds screenshots, secrets masked. `tests/account-clinics.spec.ts` (A-01-10), `admin-clinic-tabs.spec.ts` (A-02-08), `admin-console.spec.ts` (A-02-09): super admins 3, 5, 6.
- `tests/team-branches.spec.ts`: super admin 4.
- `entry-path.spec.ts`: five, shared contexts, in turn: (5) the second super admin enrols, (1)–(4) build on it. `keyboard-axe.spec.ts`: third seeded owner, keyboard only, axe on each. `smoke.spec.ts`: first super admin, first two clinics. Clinic per `clinic-web-*.spec.ts`: `a03` 5th, `a03-owner` 6th, `a04-settings` 8th, then in this order: `a05-board`, `a05-doctor`, `a05-offline`, `a05-after-sync`, `a06-setup`, `a06-pay`, `a06-account`, `a06-drawer`, `a06-offline`, `a07-visit`, `a07-care`, `a07-chart`, `a07-files`, `a07-offline`, `a08-prescription`, `a08-printing`, `a08-bundles`, `a08-reports`, `a12-reports`, `a10-voice`, `a09-messages` (29th; super admin 9), `public-site-a11` (30th; super admin 10), `a10-settings` (super admin 11), `a12-statements`, `a12-export` (33rd; super admin 12), `a09-reception`, `public-booking-a11` (35th; super admin 13), `patient-app-a11` (36th; super admin 14).
- Clinic web: `localhost`, admin: `127.0.0.1`.

## Rules
- Synthetic data only. Never log a setup token, a password or a seed value; never write them to a file. Accepted exceptions, throwaway backend and synthetic data only: with `E2E_TRACE=1` (CI) a failed journey's trace keeps `page.evaluate` arguments and cookies, uploaded for 7 days; and Playwright writes `test-results/<test>/error-context.md` for every failure with the page's text (a TOTP key, recovery or proof codes, a setup or member link when it fails on those screens; no setting turns this off), uploaded with the traces. Assert on secrets as booleans, and open token links with `openSecretLink()`, never `page.goto`, so no failure message names them.
- Journeys run serially and in order (one-time setup links; (d) signs in with (b)'s password): one alone with `--grep` fails.
- Service workers are blocked except in `tests/offline-shell.spec.ts`.
- A journey checks what a person sees (headings, `data-testid` hooks); keep them or update it. Sign-in has `sign-in-reason` with `data-reason` and `sign-in-error` with `data-code`; enrolment opens on «ثبّت تطبيق المصادقة»; locks carry `data-testid="lock"` with `data-code`.

## Commands
- `pnpm exec turbo run build --filter=@shifa/e2e...` then `pnpm --filter @shifa/e2e e2e` (Docker; Chromium: `playwright install chromium`).
- `E2E_SHOTS=<folder outside the repo; refused inside>` keeps `look()`'s screens for the drawings.
- `E2E_TRACE=1` keeps a trace of each failed journey in `test-results/`.
- The apps by hand on the real backend: `tail -f /dev/null | node e2e/scripts/backend.ts`.
