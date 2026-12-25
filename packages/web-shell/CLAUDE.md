# @shifa/web-shell

What `apps/clinic-web` and `apps/admin-web` share (A-01-06).

## Layout
- `src/client.ts` — `createShellClient()`: the typed client on the app's own `/api`; each 401 `unauthorized` or `session_expired` (not a failed sign-in) emits `session-ended` with its code and the server's `reason` (`idle`, `absolute`, `ended`); other 401 codes answer the request; nothing retries; deadlines: `src/deadline.ts` (OD-242).
- `src/session.ts` — the `['session']` query (a 401 is "signed out", never cached), `watchFocus()`, `signOut()` (announces to the other tabs, `src/tabs.ts`, which ask the server before leaving).
- `src/guard.ts` — `decideRoute()`, the one decision of every route's `beforeLoad` (MFA owed → `/mfa`; clinic web without a clinic → `/choose`); `src/router.tsx` builds the routes and the mid-session rule (401 with a known session → cache cleared → `/sign-in?reason=`).
- The router drops every cached query but the session when the person, session, clinic or branch changes, and goes home; it keeps them through the rotation after the second factor (`isMfaRotation`).
- `src/idle-timer.ts` (pure, fake-clock tests, the server's clock) and `src/use-idle.tsx`: `IdleBoundary` at the root runs it for every page and draws `src/idle-dialog.tsx`; pages read `useIdleView()`.
- `src/auth/` — signed-out screens (A-01-07): `sign-in-notice.tsx` (`?reason=`), `setup-link.tsx` (`/setup`, the token from the fragment, removed at once, sent in bodies only), `mfa.tsx` (challenge or enrolment, then `recovery-codes.tsx`), `lock.ts`, `me.ts` (GET /me).
- `src/chooser/` — `/choose` on clinic web; `use-clinic-switch.ts` (every refusal mapped).
- `src/account/` — My account (A-01-10): `reenrol-dialog.tsx` (OD-98, OD-101), `codes-once.tsx`.
- `src/team/` — `/team`, owner only (A-01-08).
- `src/admin/` — admin web's clinics (A-01-10): `clinics-page.tsx` (`/`), `clinic-page.tsx`, `link-shown.tsx` (the owner's link once; asks before leaving), reads keyed `['platform', …]` in `data.ts`. A-02-08: `*-tab.tsx`, `clinic-data.ts`, `support-handoff.ts`.
- `src/patients/` (A-03-09): terms in hook state only; never re-read a chart (audited).
- `src/clinical/`: `visit/note-saver.ts` alone saves a note; reads audited, a chart's once an opening (`chart/data.ts`). `files/upload-queue.ts` alone sends a file; links in memory only. `device/` (ADR-0057): what waits; its key in memory only. `prescription/draft-saver.ts`, `reports/report-saver.ts` alone save a draft.
- `src/voice/` (A-10-05): `player.ts` says `onEnd` only when heard whole. `src/admin/voice-packs/send-pack.ts` alone sends a pack.
- `src/messaging/` (A-09): the link QR, codes and phones in component state only; `proof.tsx` alone proves a phone.
- `src/online-requests/` (A-11a-05): «طلبات الحجز», the comparison of two charts (read only once it is open: audited) and the marks other screens wear. A card with `approval` never offers «حضر».
- `src/reporting/` (A-12): the server's figures only. `src/clinic-export/`: password and parts in memory only.
- `src/patient-app/` (A-11b-06): `release/` (what the patient sees of a visit, in the visit, the issue dialog and the viewer), `account/` (who follows a chart, consent), `settings/`. `use-write.ts`: a lost answer sends the same command again.
- `src/public-page/`, `src/verification/`, `src/admin/verification/` (A-11a): a paper is viewed, never kept; no name in a URL.
- `src/pages.tsx`; `src/text.ts` — `useText()`, `useErrorText()`. `useSignOut()` for every «خروج».
- Never put a setup token, a TOTP key or URI, or a recovery code in a URL, storage, the query cache or a log.
- Page tests: the shell in happy-dom (`test/render.tsx`, the fake API's `answers` and `bodies` in `test/support.ts`).
- `src/vite/` — `shellViteConfig()` (the `/api` proxy, the `production` export condition), the service worker (app shell only, ADR-0010), `buildForCheck()`.

## Rules
- One origin per app: never call the API on another origin, never add CORS here (backlog: origin allowlist first).
- Product screens here only from an approved drawing (ADR-0040), shared by both apps. Texts come from `@shifa/i18n` (`common`); controls from `@shifa/ui` (a raw `<button>` fails lint here and in apps).
- The service worker never answers `/api`, never stores a response at runtime.
- Tenant queries put `tenantId` first in their key (`['clinic', tenantId, …]`). Nothing but the person's own activity may refresh the session in the background (`refetchOnReconnect: false`).
