# @shifa/booking-web

The clinics' public pages on Next.js, one address per clinic, drawn on the server (A-11a-03, ADR-0010). Running, settings, image and speed gate: `docs/process/public-site.md`.

## Layout
- `src/proxy.ts`: every request first. The host names the clinic (`src/lib/site.ts`), the API is asked, and the page is drawn from that answer (`src/lib/handover.ts`). It also sets the policy headers and passes on `/api/public/*`: a photo, a tile, a visit; `src/lib/patient-api.ts` lists the patient's own routes one by one. Nothing else.
- `src/app/s/[address]/`: clinic, doctor, privacy, booking (`[doctor]/book`), «مواعيدي» (`my`). `src/ui/`: the parts drawn on the server; `src/client/`: the booking and «مواعيدي», which run in the browser (A-11a-05). `src/app/delete-account/` with `src/client/use-deletion.ts` and `delete-*.tsx`: «احذف حسابك», at the platform's own name only (A-11b-06); `src/client/restore.tsx` takes an account back, on a clinic's address. `src/lib/say.ts`, `text.ts`, `time.ts`: words and times in the branch's zone.
- `src/lib/start.ts` stops a server whose settings are missing or wrong.

## Rules
- Server components. A client component (`'use client'`) only for what cannot work without a script; the page must read whole with scripts off.
- Import `@shifa/ui/server`, never `@shifa/ui`; only `src/client/` imports `@shifa/ui/booking`, whose weight never reaches the clinic's and doctor's pages (the speed gate). The map (`@shifa/map`) with `import()` on a press.
- Never `NextResponse.rewrite()` to the API: a visitor's body would reach it as another request.
- No tracking. The patient's two `__Host-` cookies are the API's, `HttpOnly`, and pass on the patient's routes only. The device keeps an unfinished booking (`src/client/draft.ts`): read for an hour at most from its start, erased when it is booked, on the way out and by the next visit after that hour. A booking whose answer was lost is asked for by its id before anything new begins (`use-booking.ts`: `settle`). A deletion under way is kept the same way (`shifa.deletion`: its id, the number until it is done; one that waits a day after a clinic's word is kept without the number until it can no longer be confirmed); nothing of a person in an address. No cause why a doctor is missing in any answer. Nothing of a visitor in a log.
- Texts: `publicSite` on the server; `src/client/` takes `text` from `src/client/when.ts` (`@shifa/i18n/browser`: `publicSite` and `publicBooking`). Light theme only.
- Ask the API through `src/lib/reach.ts`, never `fetch`: it asks a GET again when a kept connection breaks, and no other method.
- A lost answer is not a refusal: `call()` says `lost`, and the next try sends the same id.

## Tests
- One build for all files (`test/build.ts`). `test/site.test.ts` reads the pages without scripts on `test/fake-api.ts`; a new state is a clinic of the fake API.
- `booking.test.ts`, `booking-stops.test.ts`, `mine.test.ts`: a phone's Chromium on `test/fake-patient.ts` (one `World` per test: `refuse`, `lose`, `down`), every state with axe. `delete.test.ts` is the platform's page on `test/fake-deletion.ts` (`site.visit(…, { clinic: null })`). `SITE_SHOTS=<folder outside the repository>` keeps a picture of each.
- The real backend and the speed gate: `e2e/tests/public-site-a11.spec.ts`.
