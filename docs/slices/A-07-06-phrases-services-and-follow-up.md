# A-07-06 Phrases, «نفس الزيارة السابقة», services and follow-up

Status: Merged ([#301](https://github.com/HussienALfajer/shifa/pull/301)) · Tier: T0 (money: lines on invoices) · Branch: `feat/A-07-06-phrases-services-and-follow-up`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), criteria 6, 17, 18, 28, 29 · Requirements: CLN-07, CLN-37 · Decisions: OD-187, OD-235

## Goal
The doctor fills sections fast from platform phrases, «عباراتي» and the last signed visit; adds services that land on the appointment's draft invoice for reception; and books a follow-up in one tap.

## Plan
1. Contracts — phrases (platform seed with review metadata, doctor's own), last-visit section copy, visit services (no price without `billing.view`), follow-up prefill and link.
2. Database — `clinical_phrase` (platform, per section) and `doctor_phrase` (tenant, member, section); `visit_service` linking a visit to A-06 invoice lines; `visit.follow_up_appointment_id`. FORCE RLS, isolation cases.
3. API — phrases CRUD for the doctor; `GET …/last-visit/:linkId` (the chart's last signed visit by any doctor); services through A-06's invoice core: add to the appointment's draft (created if none; a new draft for the same patient and visit when issued; no-appointment visits get a draft too), remove a line the doctor added while its invoice is a draft, the price from the price list only; follow-up prefill (doctor, branch, type, today + interval) for A-04's booking and record the booked appointment.
4. Web — none.
5. Flutter — none.
6. End-to-end — none.

Tests written first: API tests of phrases, last signed visit copy (drafts ignored), services onto the draft, a new draft when issued, removal while draft and refusal after issue, prices hidden without `billing.view`, the doctor never sets a price, follow-up prefill and link; A-06's money invariants unchanged; route matrix; isolation cases; audit rows.
Estimated hand-written lines: ~3,900 (plus ~300 lines of phrase seed); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): `GET /clinical/phrases`, every «عباراتي» row under `/me/phrases` (new, edit, move, reorder, delete with restore, hide a platform phrase, `used`), `GET /clinical/visits/:id/previous-section/:linkId` and `copiedFrom`, `POST`/`DELETE /clinical/visits/:id/services` with 409 `invoice_not_draft`, the follow-up booking with `followUpOfVisitId`; the platform phrases list registers its versions on A-07-04's routes.
- Security: «عباراتي» is the one person-level table (gap 11): outside tenant RLS, keyed by the person, readable and writable only by them, holding only text they typed; the plan names the guard and a test that no other person and no tenant-scoped query reaches it (security-reviewer).
- Existing API: A-06's `InvoiceLine.source` gains `visit` and `addedByMemberId`; A-04's `POST /appointments` gains `followUpOfVisitId`.
- Spec criteria added: 34 (copy forward per section), 36 (services by the doctor), 41 («عباراتي» across clinics, limits, hide, use count).

## As built (2026-12-23)
- **A visit's services are the invoice's lines.** No `visit_service` table: `invoice.visit_id` says whose visit a draft is and `invoice_line.added_by_member_id` who added the line, so a service cannot be on the visit and missing from the bill. A service goes to the appointment's (or visit's) open draft, or a new one is opened; after an issued invoice the next service opens a new draft for the same visit.
- **Money stays A-06's.** The price, branch override and rate come from the price list through the same helpers as reception's invoice (`billing/invoice-drafts.ts`); the doctor sends a service and a quantity, never a price or a discount. Prices are absent without `billing.view`. A void with reopen joins a draft already open instead of making a second; the discount becomes one amount, what each invoice took off its own lines, so none is lost and no percentage reaches the other's services. An approval above the limit covers what was approved: when the doctor's add or removal makes the discount more money or a larger share it is cleared, and reception cannot issue until it is approved again.
- **A cancelled or missed appointment** charges no consultation; its visit's draft holds only what the doctor adds.
- **Signals:** opening, saving, issuing or voiding an invoice tells the visit's open screens too (billing's `VISIT_INVOICES_PORT`, provided by the clinical module). The signal carries the visit's version unchanged.
- **Removing:** the member who added the line, while the invoice is a draft. Reception's lines are refused (`forbidden`), so is the doctor's own once it carries a lab cost (`own_line`); an issued invoice is 409 `invoice_not_draft`.
- **«نفس الزيارة السابقة»** offers the chart's last signed visit in a branch the member reads visits in, never the chief complaint, and is audited as a read of that visit. The save names the source visit in `copiedFrom`; the server keeps the mark only when the text is that section word for word, and the first edit clears it. A member who does not read the source's branch sees the text with no mark.
- **Follow-up:** `POST /appointments` with `followUpOfVisitId`. Appointments asks a port that clinical fills, inside the booking's own transaction, so a booking and its link are written together or not at all. The interval is worked out from the two days. The table is `visit_follow_up`, append-only, one row a booking; the visit shows the last.
- **«عباراتي»** belong to the person, not to a clinic: the tables have no `tenant_id`, their row policy keys on the person, and only the phrases service reaches them. At most 50 in a section; a deleted one can be restored for 10 seconds and is then purged by the person's next write.
- **Platform phrases `2026.1`** (60) are Shifa's own wording, hidden until the super admin records a clinical review and enables them.
- A visit counts as not empty once its doctor added a service or booked its follow-up.
- Migrations: `20261223053017_a07_visit_services` (tables, columns), `20261223053019_a07_visit_services_policies` (row security, grants).
- Contract rows as built: see "As built, A-07-06" in the [contract](../specs/clinical/A-07-screen-contract.md).

## Stopped at
Merged ([#301](https://github.com/HussienALfajer/shifa/pull/301)), 2026-12-23.

## Evidence
- `pnpm verify` (affected packages, 2026-12-23): all green; after it only `packages/ui/.storybook/preview.tsx` changed, checked by its typecheck, lint and Storybook run (520 stories).
- Every wait in a story's play function now lasts up to 5 s (was 1 s): `menu.stories.tsx` › Sheet timed out once on CI in #300.
- Isolation suite: passes, with a case for the follow-ups and the person-level phrase tables proven for another person, no person, another clinic and the auth role.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-23): one blocking finding, found by both and fixed with tests: a service added after an approved 100% discount was free and issued without a new approval (`services-invoices.test.ts`). Fixed too, each with a test: the voided invoice's discount lost on joining a draft, a 500 when a void met a doctor's add, a consultation charged on a cancelled appointment, no signal to the visit when reception changed its services, a copy's mark naming a visit in a branch the reader does not read, a visit with only a follow-up leaving its author.

## Notes for the next session
- A-07-07: signing fills `visit.signed_at`; a check already ties it to the state. Deleting an empty visit must deal with `invoice.visit_id` (a draft reception opened for it) and `visit_follow_up`; a booked follow-up makes a visit not empty.
- UI (A-07-11, A-07-12): send `copiedFrom: null` once a copied text is edited (else 400 `not_copied`); refetch on `clinical.visit` even at the same version; warn that a phrase follows the doctor to every clinic, so it must hold nothing of a patient; show the chips from `GET /me/phrases`; the services picker reads `GET /clinical/visits/:id/services/choices`, not the billing routes.
