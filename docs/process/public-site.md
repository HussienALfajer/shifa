# The clinics' public site

Status: current · Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md) · Decisions: [ADR-0010](../adr/0010-web-apps-stack.md) · Slices: [A-11a-03](../slices/A-11a-03-ui-public-site-and-verification.md), [A-11a-05](../slices/A-11a-05-ui-booking-and-requests.md)

`apps/booking-web` (Next.js) draws each clinic's page at its own address, `https://<clinic>.<site>`, on the server. A visitor gets words and pictures first and almost no script: the map, the share button and the page's own refresh are the only parts that run in the browser there. The booking (`/<doctor>/book`) and «مواعيدي» (`/my`) do run in it (A-11a-05): without scripts they show the clinic's phone.

## How a request is answered
| Asked | Answer |
|---|---|
| A clinic's address, a doctor's under it, `/privacy` | `src/proxy.ts` asks the API first, then the page is drawn from that answer. |
| An address the clinic had before | 308 to the new one, for the 12 months the API keeps it. |
| A stopped page, or a doctor's link under it | 200 with the clinic's phone, `noindex`. The printed link works again when the page does. |
| Unknown, or never published | 404. |
| The API does not answer | 500 with a page that says so. |
| `/api/public/holds*`, `/api/patient/*` | The patient's own routes, one line each in `src/lib/patient-api.ts`, from a clinic's address only. The two `__Host-shifa.*` cookies of the patient pass both ways, no other; a change must come from the same address with at most 8 KB of JSON; the list of appointments is always this clinic's. |
| `/delete-account`, `/privacy` | The platform's own pages, at the site's own name only (404 under a clinic's address): the Play listing names the first (A-11b-06). Its `/api/public/account-deletion*` answers there alone. |
| Other `/api/public/*` | Only a photo, a map tile and the count of a visit. Our own `fetch` with picked headers and no body, never a rewrite: Next's rewrite forwards a `GET`'s body without its length, which the API would read as the next visitor's request. |

## Settings
Read when the server starts, so one image serves every environment.

| Name | Value |
|---|---|
| `BOOKING_WEB_URL` | The site's own origin; clinics are names under it. The API reads the same key for the addresses it shows. Locally `http://localhost:5175`. |
| `SHIFA_API_URL` | The API as this server reaches it. Locally `http://127.0.0.1:3000`. |
| `DEPLOYMENT_ENVIRONMENT` | `staging` or `production` (any name but `development`, `local`, `test` and `ci` counts as a deployment): both addresses must then be named, and the site's must be `https`. |
| `HOSTNAME` | `0.0.0.0` in the image. The server refuses to start on a loopback name: Next would take its own rewrites for another server's and ask itself forever. |

## Run it
- Locally: `pnpm --filter @shifa/booking-web dev`, with the API running. Browsers resolve `<clinic>.localhost:5175` by themselves.
- Tests: `pnpm --filter @shifa/booking-web test` (the built pages on a fake API). The journey on the real backend: `e2e/tests/public-site-a11.spec.ts`.
- Image: after the build, `docker build -f apps/booking-web/Dockerfile -t shifa-site apps/booking-web/.next/standalone`. `pnpm --filter @shifa/booking-web image-check` builds it, runs it with a read-only disk and no rights, and checks what it refuses (`site-image` in `verify full`).

## The speed gate
Criterion 12 (largest paint ≤ 2.5 s on a slow phone) is measured in the journey, not with Lighthouse: Chromium with DevTools' Fast 3G and a processor four times slower reads the page of the real backend, and the run fails above 2,500 ms. The page read with scripts off is a test beside it.

## Before the first clinic publishes
1. **DNS and certificate:** a wildcard name and certificate for `*.<site>`.
2. **The visitor's address.** The API counts its public limits by network. The [edge](edge.md) writes `x-forwarded-for` anew, this server hands it on as it came, and the API believes it from the two only (`API_TRUSTED_PROXIES`). So this server is reached through the edge alone: past it, a visitor writes their own address.
3. The privacy text's legal review and the [map file](map-tiles.md).
