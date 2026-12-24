# A-11a-03 UI code 1: the public site, the page's settings and verification

Status: Planned · Tier: T0 (a public site, identity papers on screen) · Branch: `feat/A-11a-03-ui-public-site-and-verification` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 1–15, 30, 31, 42–52, 54–56, 61–64 on screen · Decisions: ADR-0010, ADR-0046, ADR-0047, OD-279
Needs: A-11a-02. Runs beside A-09.

## Goal
A patient with a slow phone reads the clinic's page, the owner publishes it and hangs the poster, a doctor sends their papers and the super admin decides.

## Plan
**Part 1: the site.** `apps/booking-web` on Next.js (newest patch), addresses by host, clinic and doctor pages rendered on the server, map on request, privacy text, redirects; image, CI and the Lighthouse gate.
**Part 2: components** in `packages/ui` from `A11SheetComponents` (`/ui-component`): DoctorCard, BookingDays, TimeButton, PaperRow, MapBox.
**Part 3: the clinic.** «الصفحة العامة», the poster (A4, A5, per doctor), «الحجز عبر الإنترنت», the branch's place.
**Part 4: the doctor and admin.** «توثيق حسابي», «ظهوري للمرضى», «توثيق الأطباء».

Tests written first: the page read with scripts off; largest paint ≤ 2.5 s on throttled 3G; components with axe and RTL; each state against the approved drawing; poster goldens; journeys on the real backend: papers → return → approve → agree → publish → a stranger reads the page.
Estimated hand-written lines: ~9,500 (above ADR-0032 as proposed to the owner, OD-279).

## From A-11a-01
Boards `A11Clinic`, `A11Doctor`, `A11Privacy`, `A11PublicPage`, `A11Poster`, `A11Online`, `A11Pin`, `A11Verify`, `A11Profile`, `A11SheetComponents`, `A11VerifyQueue`, `A11VerifyOne`.

## Stopped at
Not started.

## Notes for the next session
Until A-11a-05 «احجز» shows the clinic's phone, and online rules can be prepared. The change of a clinic's address by the super admin is drawn here and shown to the owner before it is coded. A new app touches build and CI: run `pnpm verify:full`.
