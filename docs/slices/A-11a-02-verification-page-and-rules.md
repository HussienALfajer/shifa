# A-11a-02 Doctor verification, the public page and the online rules (API)

Status: Done (#336, 2026-12-24) · Tier: T0 (public reads, identity papers, tenancy/RLS, migration, permissions) · Branch: `feat/A-11a-02-verification-page-and-rules` (a project thread uses its own)
Spec: [A-11a](../specs/patient-app/A-11a-doctor-verification-and-online-booking.md), criteria 1–11, 13–15, 30, 31, 42–52, 54–56, 61, 63, 64 in the API · Requirements: PLT-08, PLT-11, PLT-12, PLT-39, SCH-10, PAT-16, PAT-31 · Decisions: ADR-0010, ADR-0054, ADR-0062, ADR-0063, OD-15, OD-279
Needs merged work only; runs beside A-09.

## Goal
A super admin verifies a doctor, the owner publishes the clinic, and a stranger reads the page and the free times under the clinic's rules, with nothing private in any answer.

## Plan
**Part 1: verification.** The person's verification, papers in their own encrypted store with the platform key, submit, return, approve, stop, reopen, the licence's end, deletion after the decision, the admin queue with branch places.
**Part 2: the page.** Address, publish, stop, redirects, the fee, hidden photo or text, the doctor's profile and agreement; branch place, landmark and public phone; the published copy with its events and the 60-second limit; the public reads, the map tiles, the privacy text and daily visits.
**Part 3: the rules.** Online rules per doctor and branch, what to bring per type; public types and free time on A-04's function; entitlement `public.booking`.

New tables: clinic tables with FORCE RLS, classification with an export class (ADR-0062) and isolation cases (page settings, online rules, agreement, visits); global tables with their own policies (verification, papers, profile, addresses, the published copy). The public role reads the published copy and calls free time; it has no other right. Permission keys: `public.page.manage`, `booking.online.manage`.

Tests written first: every state and one paper sent again; one approval in two clinics; owner, support and export refused the papers; deletion by a fake clock; each condition of criterion 8 removed in turn, gone within 60 s; reserved, taken and old addresses; a text with a link or number; the fee after a price change; each rule at its edges and in the branch's zone; the leak test of every public answer; the permission matrix with the public principal; isolation cases.
Estimated hand-written lines: ~8,500 (above ADR-0032 by the owner's choice, OD-279).

## From A-11a-01
Every row of the [contract](../specs/patient-app/A-11a-screen-contract.md) owned by A-11a-02, and its table of the existing API.

## Stopped at
Built (2026-12-24), 43 routes. The screens are A-11a-03's, booking itself A-11a-04's.

## Decisions
All by Claude (delegated).
- **Papers have their own store and key slot:** one bucket for the platform, each paper sealed with its own data key under the platform's root keys. No clinic route can name a paper.
- **A paper is opened as pictures only.** Images are made again; a PDF's pages are drawn in a worker with a time and memory limit. The original bytes never reach a browser.
- **How long papers stay:** the identity 30 days after a decision (approval, stop or return); the degree and licence as long as the doctor is verified, and 12 months after a stop or a return the doctor never answers (the spec names no end for that last case; the owner may change it); an upload not finished one day, a finished one not sent 30 days, a replaced one goes at the next hourly run. The key goes first, so a paper is unreadable even if the store fails; every deletion is audited.
- **The published copy** is built again after each change made on these screens, and by any read that finds it older than 45 seconds, so a change made anywhere else (a suspension, an entitlement, a deactivation) is on the page within the 60 s of criterion 8. A copy older than a minute is never answered; there is no timer.
- **The public reads** use one new narrow lookup, from an address to a clinic and its state, and `publicScope()`, a read of that clinic with no member behind it.
- **An approval needs 3 hours** whatever notice the clinic set (gap 26); a queue shift ignores the notice.
- **The end of a licence** warns from 30 days before and never delists a doctor by itself.
- **The privacy text** is version 1, in the code; its legal review is in the [backlog](../backlog/README.md).

## Database
Migrations `20261224152409_a11_public_directory` and `20261224152412_a11_public_directory_policies`, expand only: five clinic tables (FORCE RLS), six global ones with policies of their own (ADR-0063), new columns on `branch` and `appointment_type`, the entitlement `public.booking` on in every plan.
Rollback: the earlier build runs with them in place, as nothing older reads them. Turning `public.booking` off closes a clinic's page at once.

## Evidence
Files are in `apps/api/test/`.
| Criterion | Proven by |
|---|---|
| 1–4, 48, 49, 51 | `doctor-verification/states.test.ts`: every state, one paper sent again, two super admins at once, stop and reopen, the licence's end |
| 2, 3, 5, 48 | `doctor-verification/papers.test.ts`, `deletion.test.ts`, `paper-image.test.ts`: who may open one, sealed bytes, deletion by a fake clock |
| 6, 7, 43, 44 | `public-page/address.test.ts`, `listing.test.ts`: reserved, taken and old addresses, publish and stop |
| 8, 42, 46, 47 | `public-page/listing.test.ts`: each condition removed in turn; `profile.test.ts`: two clinics |
| 9, 45, 61 | `public-page/profile.test.ts`: text, photo made again without its data, hidden by the owner |
| 10, 54–56, 63 | `public-page/address.test.ts` (fee, visits, poster), `online-rules.test.ts` (types, price, what to bring), `states.test.ts` (same licence) |
| 11, 13–15, 30, 31, 64 | `public-page/online-rules.test.ts`, `online-times.test.ts`: each rule at its edges, in the branch's zone |
| 50 | `doctor-verification/places.test.ts`, `public-page/map-tiles.test.ts` |
| 52 | `public-page/public-leaks.test.ts`: every public answer, its headers and the log; `telemetry/verification-leak.test.ts` |
| Isolation | `packages/db/test/public-directory.test.ts`, the isolation cases, the route and support matrices |

- Reviews (`reviewer`, `security-reviewer`). Fixed, with tests:
  - one long text could hold the API for minutes (a slow pattern read before the length was refused);
  - a PDF of 1 KB could take gigabytes of memory: PDFium's own memory is now capped at 256 MB;
  - the identity paper stayed for good when another paper was returned and the doctor never answered;
  - a branch added or restored after publishing skipped the platform's look at its place;
  - an impossible date answered 500; ordinary sentences and «2010-2015» were refused as links or numbers; a photo too large answered another code than the contract's; two branches with their own prices showed the list's; «معاينة أولاد» read as a first visit;
  - the warning of a licence number used twice missed the approved number while a change waited;
  - a stranger's reads now run in read-only transactions; more names of our own servers are reserved.
- Left for the release ([backlog](../backlog/README.md)): the public limits behind the reverse proxy.

### Locked test changes
None were locked (built in a project thread): no earlier assertion was removed. Three paths moved to `openapi.paths.screens.ts` for the 400-line rule.

## Notes for the next session
A-09, A-10 and A-12 change the schema at the same time: read `main` before generating the migration and generate it again after a merge, never edit the numbers by hand. Counts of online bookings answer 0 until A-11a-04. The bell comes with A-09-04; until then the decision is read on the page.
