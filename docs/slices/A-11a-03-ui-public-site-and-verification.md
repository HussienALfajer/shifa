# A-11a-03 UI code 1: the public site, the page's settings and verification

Status: Done (#349, 2026-12-25) · Tier: T0 (a public site, identity papers on screen) · Branch: `feat/A-11a-03-ui-public-site-and-verification` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 1–15, 30, 31, 42–52, 54–56, 61–64 on screen · Decisions: ADR-0010, ADR-0046, ADR-0047, OD-279
Needs: A-11a-02. Runs beside A-09.

## Goal
A patient with a slow phone reads the clinic's page, the owner publishes it and hangs the poster, a doctor sends their papers and the super admin decides.

## Plan
**Part 1: the site.** `apps/booking-web` on Next.js (newest patch), addresses by host, clinic and doctor pages rendered on the server, map on request, privacy text, redirects; image, CI and the speed gate.
**Part 2: components** in `packages/ui` from `A11SheetComponents` (`/ui-component`): DoctorCard, BookingDays, TimeButton, PaperRow, MapBox.
**Part 3: the clinic.** «الصفحة العامة», the poster (A4, A5, per doctor), «الحجز عبر الإنترنت», the branch's place.
**Part 4: the doctor and admin.** «توثيق حسابي», «ظهوري للمرضى», «توثيق الأطباء», and the change of a clinic's address (drawn here as `A11Address`, approved by the owner 2026-12-24).

Tests written first: the page read with scripts off; largest paint ≤ 2.5 s on throttled 3G; components with axe and RTL; each state against the approved drawing; poster goldens; journeys on the real backend: papers → return → approve → agree → publish → a stranger reads the page.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-279).

## Stopped at
Built (2026-12-24).

## Decisions
All by Claude (delegated). How the site runs is in [public-site](../process/public-site.md).
- **Site:** server components with almost no script; the branch filter is links; a clinic with one doctor opens on that doctor. The proxy asks the API before the page is drawn, and passes on a photo, a tile and a visit by a `fetch` of its own. A stopped page answers 200 with the phone and `noindex`, at a doctor's link too. No service worker. Light theme only. Until A-11a-05 the main button calls the clinic.
- **Speed (criterion 12):** measured by the journey on the real backend with DevTools' Fast 3G and a processor four times slower, instead of Lighthouse, whose score varies between runs.
- **Clinic:** the branch's place is a page of its own. Online booking has no menu item; it opens from the settings. A failed check of an address does not block publishing: the server decides. Switching online booking off is saved at once and drops the other rules typed; the texts stay. What is typed and not saved is kept for each doctor with the version it was typed over, so a colleague's change is never undone. The preview names no invented time and no doctor when none is ready.
- **Poster:** without the «ملصق واتساب» line of the drawing until A-09-05's page exists.
- **Doctor:** a paper goes as soon as it is chosen; the button says what is missing instead of waiting; hints about a photo never block. A returned request shows its papers and offers «عدّل بياناتك». A stopped doctor is told to write to Shifa's team, without a number: the platform's `supportPhone` comes with A-11b-04.
- **Admin:** the side menu of admin web instead of the drawing's top bar; the list is in the address (`?list=`). Several papers go back at once, each with its note. The first paper opens by itself only while the request waits, because each opening is logged; of a request sent anew it is the new paper. With one other account of the same licence, «افتح الحساب الآخر» is the main action.
- MapLibre is left out of the apps' offline files.
- API, small: `ProfileClinic.page` (the doctor's own address there), the clinic's public address read by the super admin, `BOOKING_WEB_URL`.

## Evidence
See the PR for the runs. Page tests `packages/web-shell/test/a11-*` (106), `apps/booking-web` (41: every state read as HTML with no script, the statuses, a raw-socket proof that no visitor's body reaches the API), components with axe and RTL and 27 screenshot baselines, poster goldens, `@shifa/map`.
Journey `e2e/tests/public-site-a11.spec.ts`: papers → return → approve → agree → publish → a stranger reads the page → the address moves → the owner stops it. Largest paint about 0.8 s against 2.5 s.

## Review
`reviewer`, `security-reviewer` and `critic` (2026-12-24).
- **Blocking, fixed with tests:** a queue of another day was shown as today's; a doctor's printed link of a stopped clinic answered 404; an unsaved online rule undid a text saved meanwhile with another doctor.
- **Security, fixed with tests:** Next's rewrite sent a `GET`'s body to the API without its length, so it was read as another visitor's request (request smuggling); the answer named the API's internal address; a server bound to a loopback name, or with an `http` address, now refuses to start.
- **Launch gate, not this slice's:** the public limits are shared by every visitor behind a proxy ([backlog](../backlog/README.md)).
- **Look and words:** neutral wording, full addresses in the list before publishing, all-day hours, figures in line, the resent paper named.

Not changed: see the backlog, "From slice A-11a-03".

## Notes for the next session
A-11a-05 turns the `tel:` button into booking (`src/ui/booking.tsx` holds every use of it) and adds pages that are not indexed. `BookingDays` and `TimeButton` are built and wait for it.
