# A-11a-02 Doctor verification, the public page and the online rules (API)

Status: Planned · Tier: T0 (public reads, identity papers, tenancy/RLS, migration, permissions) · Branch: `feat/A-11a-02-verification-page-and-rules` (a project thread uses its own)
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
Estimated hand-written lines: ~8,500 (above ADR-0032 as proposed to the owner, OD-279).

## From A-11a-01
Every row of the [contract](../specs/patient-app/A-11a-screen-contract.md) owned by A-11a-02, and its table of the existing API.

## Stopped at
Not started.

## Notes for the next session
A-09, A-10 and A-12 change the schema at the same time: read `main` before generating the migration and generate it again after a merge, never edit the numbers by hand. Counts of online bookings answer 0 until A-11a-04. The bell comes with A-09-04; until then the decision is read on the page.
