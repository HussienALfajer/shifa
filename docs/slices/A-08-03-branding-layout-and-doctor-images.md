# A-08-03 Clinic branding, print layout and the doctor's print profile

Status: Planned · Tier: T0 · Branch: `feat/A-08-03-branding-layout-and-doctor-images` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 28–31, 35 · Requirements: PLT-05, PLT-37, PLT-38 · Decisions: OD-261, OD-262, ADR-0054

## Goal
The owner sets logo, printed name, footer and layout per document kind with branch overrides; each doctor sets title, specialty, licence number, signature, stamp and the default signing choice, per clinic.

## Plan
1. Contracts — `clinical-print-settings` (branding, layout per kind, branch overrides, `version`), `my-print-profile` (texts, which images exist, default choice); the key `clinical.documents.print` in the team contract.
2. Database — `clinic_branding`, `branch_branding`, `print_layout` (versioned rows: an issued document names the version it used), `doctor_print_profile`; file purposes `logo`, `signature`, `stamp` in `upload_session` and `stored_file`. FORCE RLS, isolation cases. The new permission seeded: doctor and assistant on, receptionist off with a per-member toggle (OD-261).
3. API — images are uploaded through A-07-08's protocol, then decoded and re-encoded on the server (type by content, 2 MB, no SVG); a signature is readable by its doctor only, never by the owner or a support session; layout limits (20–60 mm top, 0–40 mm bottom); branding, signature and profile changes audited by id and version.
4. Web — none (A-08-15).
5. Flutter — none.
6. End-to-end — none.

Tests written first: file types by content; a disguised SVG refused; layout limits; an owner, another doctor and support refused the signature; images unusable once the doctor leaves; the permission toggle; isolation cases.
Estimated hand-written lines: ~3,900.

## From A-08-01 (checkpoint 4, 2026-12-23)
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «هوية العيادة والطباعة» read, upload, save; every «طباعتي» row.
- Spec criteria added or amended: 31 (amended), 51, 53.
- Components: none.

## Stopped at
Planned (2026-12-23).

## Evidence
- `verify` (full): —
- Isolation suite: —
- Screenshots / recordings: —
- Reviewer findings fixed: —; deferred to backlog: —

## Notes for the next session
Comes before issuing because a document freezes the layout version and the signing choice. Re-encoding needs an image library in the API: choose it here (size, licence, 24-hour rule) and record it.
