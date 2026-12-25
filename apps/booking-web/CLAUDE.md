# @shifa/booking-web

The clinics' public pages on Next.js, one address per clinic, drawn on the server (A-11a-03, ADR-0010). Running, settings, image and speed gate: `docs/process/public-site.md`.

## Layout
- `src/proxy.ts`: every request first. The host names the clinic (`src/lib/site.ts`), the API is asked, and the page is drawn from that answer (`src/lib/handover.ts`). It also sets the policy headers and passes on `/api/public/*`: a photo, a tile, a visit, nothing else.
- `src/app/s/[address]/`: clinic, doctor, privacy. `src/ui/`: their parts. `src/lib/say.ts`, `text.ts`, `time.ts`: words and times in the branch's zone.
- `src/lib/start.ts` stops a server whose settings are missing or wrong.

## Rules
- Server components. A client component (`'use client'`) only for what cannot work without a script; the page must read whole with scripts off.
- Import `@shifa/ui/server`, never `@shifa/ui`: no hook, no UI SDK. The map (`@shifa/map`) with `import()` on a press.
- Never `NextResponse.rewrite()` to the API: a visitor's body would reach it as another request.
- No cookie, no storage, no tracking. No cause why a doctor is missing in any answer. Nothing of a visitor in a log.
- Texts come from the `publicSite` namespace of `@shifa/i18n`; light theme only.

## Tests
- `test/site.test.ts` starts the built site on `test/fake-api.ts` (it builds its own copy); a new state is a clinic of the fake API.
- The real backend and the speed gate: `e2e/tests/public-site-a11.spec.ts`.
