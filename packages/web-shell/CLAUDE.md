# @shifa/web-shell

What `apps/clinic-web` and `apps/admin-web` share (slice A-01-06), so neither duplicates session code.

## Layout
- `src/client.ts` — `createShellClient()`: the typed client on the app's own `/api`; each 401 `unauthorized` or `session_expired` (not a failed sign-in) emits `session-ended` with its code and the server's `reason` (`idle`, `absolute`, `ended`); other 401 codes answer the request; nothing retries.
- `src/session.ts` — the `['session']` query (a 401 is "signed out", never cached), `watchFocus()`, `signOut()` (announces to the other tabs, `src/tabs.ts`, which ask the server before leaving).
- `src/guard.ts` — `decideRoute()`, the one decision of every route's `beforeLoad` (MFA owed → `/mfa`; clinic web without a clinic → `/choose`); `src/router.tsx` builds the routes and the mid-session rule (401 with a known session → cache cleared → `/sign-in?reason=`).
- The router drops every cached query but the session when the person, session, clinic or branch changes, and goes home; it keeps them through the rotation after the second factor (`isMfaRotation`).
- `src/idle-timer.ts` (pure, fake-clock tests, the server's clock) and `src/use-idle.tsx`: `IdleBoundary` at the root runs it for every page and draws `src/idle-dialog.tsx` (warning, countdown, continue, sign out; the 12-hour limit has `SessionEndsNotice`); pages read `useIdleView()`.
- `src/auth/` — the signed-out screens (A-01-07): `auth-layout.tsx`, `sign-in.tsx`, `sign-in-notice.tsx` (`?reason=`), `setup-link.tsx` (`/setup`, the token from the fragment, removed at once, sent in bodies only), `mfa.tsx` (challenge or enrolment, then `recovery-codes.tsx`), `lock.ts`, `me.ts` (GET /me), `codes-left-notice.tsx`.
- `src/chooser/` — `/choose` on clinic web: clinics, branch step, invitations listed only, no-clinic page; `use-clinic-switch.ts` (POST /me/switch, the session re-read, every refusal mapped).
- `src/account/` — clinic web's My account and the owner's clinic setting (A-01-10): `reenrol-dialog.tsx` moves TOTP to a new phone (OD-98, OD-101); dialogs share `codes-once.tsx`, `totp-key.tsx`.
- `src/team/` — `/team`, owner only (A-01-08): page, one add/edit drawer (asks before closing an unsent link), account actions; reads in `data.ts`; tests: `test/team-support.ts`.
- `src/admin/` — admin web's clinics (A-01-10 checkpoint 3): `clinics-page.tsx` (its home, `/`), `create-clinic-page.tsx` (`/clinics/new`), `clinic-page.tsx` and `owner-card.tsx` (`/clinics/$id`), `link-shown.tsx` (the owner's link once; `useBlocker` asks before leaving uncopied), reads keyed `['platform', …]` in `data.ts`. A-02-08: `*-tab.tsx`, `clinic-data.ts`, `support-handoff.ts`. A-02-09: `flags/`, `announcements/`, `places/`, `a02.tsx`.
- `src/patients/` (A-03-09, A-03-10): terms in hook state only; never re-read a chart (each read is audited).
- `src/offline/` (A-05-13): the reception device offline. `store.ts` (IndexedDB via `idb`, one database per clinic × branch × member; the server's rows are never edited, the outbox is applied on top), `pull.ts`, `outbox.ts` (chunks of 50 under a Web Lock; `sendOrQueue()`), `mint.ts`, `local-day.ts` + `apply.ts` + `place.ts` (the offline day), `twins.ts` (each press's command), `device.ts` + `device-dialog.tsx` (OD-180, OD-181), `use-offline.tsx` (the provider: sync, link, persistence). Only `queue/desk.tsx` mounts it (the board and `/queue/offline`); admin web never does. Tests use `fake-indexeddb`; the store holds patient names and phones of today only and is deleted at sign-out when nothing is pending.
- `src/pages.tsx` — `shellPages`; home, about and admin web are placeholders until A-01-08 and A-01-10 (ADR-0040, ADR-0042). `src/text.ts` — `useText()`, `useErrorText()`. `useSignOut()` for every «خروج».
- Never put a setup token, a TOTP key or URI, or a recovery code in a URL, storage, the query cache or a log.
- Page tests render the real shell in happy-dom (`test/render.tsx`, the fake API's `answers` and `bodies` in `test/support.ts`).
- `src/vite/` — `shellViteConfig()` (the `/api` proxy, the `production` export condition), the hand-written service worker (app shell only, ADR-0010), `buildForCheck()`.

## Rules
- One origin per app: never call the API on another origin, never add CORS here (backlog: origin allowlist first).
- Product screens here only from an approved drawing (ADR-0040), shared by both apps. Texts come from `@shifa/i18n` (`common`); controls from `@shifa/ui` (a raw `<button>` fails lint here and in apps).
- The service worker never answers `/api`, never stores a response at runtime.
- Tenant queries put `tenantId` first in their key (`['clinic', tenantId, …]`). Nothing but the person's own activity may refresh the session in the background (`refetchOnReconnect: false`).
