# @shifa/web-shell

What `apps/clinic-web` and `apps/admin-web` share: the client, session, routing guard, idle lock, offline parts and every screen (`src/<area>/`; admin web's are in `src/admin/`).

## Session and routing
- `src/client.ts`, `createShellClient()`, is the only way to the app's own `/api`. A 401 `unauthorized` or `session_expired` (not a failed sign-in) emits `session-ended`; other 401 codes answer the request; nothing retries; deadlines are in `src/deadline.ts` (OD-242).
- `decideRoute()` in `src/guard.ts` is the one decision of every route's `beforeLoad`. Do not decide in a page.
- The router drops every cached query but the session when the person, session or clinic changes, and goes home; it keeps them through the rotation after the second factor (`isMfaRotation`). When only the branch changes the page stays and is mounted afresh (`src/branch-change/`).
- A new clinic page needs its row in `branch-change/clinic-routes.ts`: who opens it, and whether it goes with its branch. A page with a question at leaving also calls `useUnsaved()`.
- `IdleBoundary` at the root runs the idle timer for every page, on the server's clock; pages read `useIdleView()`.
- What a page reads again by itself carries `BACKGROUND` (`src/background.ts`), as the home page (`src/home/`) and the menu's counts do: it must not keep a session alive. To open a page in another branch: `useGoing()` (`home/go.ts`), which sets `branch-change/onward.ts`; never switch and navigate by hand.
- Nothing but the person's own activity may refresh the session in the background (`refetchOnReconnect: false`).
- «خروج» always goes through `useSignOut()`, which tells the other tabs.

## Rules
- One origin per app: never call the API on another origin, never add CORS here.
- Product screens only from an approved drawing (ADR-0040). Texts from `@shifa/i18n` through `useText()` and `useErrorText()`; controls from `@shifa/ui` (a raw `<button>` fails lint here and in apps).
- Tenant queries put `tenantId` first in their key (`['clinic', tenantId, …]`), super-admin reads start with `['platform', …]`.
- The service worker holds the app shell only (ADR-0010): it never answers `/api` and never stores a response at runtime.

## Secrets and patient data
- Never put a setup token, a TOTP key or URI, a recovery code, a WhatsApp link QR, a proof code, a phone being proven or linked, an export's password or parts, or a file link in a URL, storage, the query cache or a log: component state only. The setup token comes from the fragment, is removed at once and is sent in bodies only.
- Search terms for patients stay in hook state only.
- A chart read is audited: read it once per opening (`clinical/chart/data.ts`), never again to refresh; the same for comparing charts in `online-requests/`.
- What waits on a device is encrypted, its key in memory only (ADR-0057, `clinical/device/`). A verification paper is never kept.

## One writer each
- `clinical/visit/note-saver.ts` saves a note, `draft-saver.ts` and `report-saver.ts` a draft, `clinical/files/upload-queue.ts` sends a file, `voice/send-pack.ts` a pack, `messaging/proof.tsx` proves a phone, `clinical/teeth/teeth-saver.ts` records on the teeth. Do not write a second path beside them.
- After a lost answer the same command is sent again with the same id (`patient-app/use-write.ts`).
- `reporting/` shows the server's figures and computes none.
- `voice/player.ts` says `onEnd` only when a clip was heard whole.

## Tests
- The shell in happy-dom: `test/render.tsx`, with the fake API's `answers` and `bodies` in `test/support.ts`; the idle timer with a fake clock.
- `src/vite/`: `shellViteConfig()` (the `/api` proxy, the `production` export condition), `buildForCheck()` and `security-headers.ts`, the policy of both apps: what it forbids (inline scripts, other origins) fails in the journeys and behind the edge, not on the dev server (`docs/process/edge.md`).
