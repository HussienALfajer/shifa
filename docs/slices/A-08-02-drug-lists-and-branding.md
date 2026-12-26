# A-08-02 Drug lists, clinic drugs, branding and the doctor's images

Status: Done (#316, 2026-12-23) · Tier: T0 · Branch: `claude/project-thread-fhtkh1`
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 1–4, 28–31, 51, 53, 54, 57, 58, 35, 36 · Requirements: CLN-16, CLN-37, PLT-15, PLT-05, PLT-37, PLT-38 · Decisions: OD-10, ADR-0034, A-07 criteria 60, 61, OD-261, OD-262, ADR-0054, OD-264

One session and one pull request, built part by part in this order: each part is its own commits, its tests pass before the next one starts, and the reviewers read the diff part by part (OD-264).

## Part 1: Drug list, clinic drugs and search
**Goal.** The doctor finds a drug by an Arabic or Latin, generic or trade name, from their favourites, recent drugs, the clinic's own and the platform's list (once its reviewed version is enabled), and adds a clinic drug that works from the first day.

- Contracts — `clinical-drugs` (drug with `source` `platform`/`clinic`, strength, form, route, group, trade names, special-prescription mark; search in a POST body; start list; clinic drug create, edit, archive); the clinical lists' keys gain `drugs`, `rx_templates`, `report_wording`.
- Database — the lists' check constraints widened (`clinical_list_review`, `clinical_list_change`); tenant tables `clinic_drug` (never deleted, unique on the normalised name, strength and form while active) and `doctor_drug_favourite`. FORCE RLS, classification, isolation cases. The platform content stays in code (`@shifa/clinical-templates`: `drugs/`, versioned and frozen, ~400 entries in our own wording from the Ministry's tenth edition, each with a group; our group table; platform prescription templates; report wording).
- API — search, start, favourites, clinic drugs (`clinical.setup.manage`, or the doctor who added it), all in `modules/clinical` behind `clinical.notes.write`; the admin routes of A-07-04 serve the three new lists unchanged in shape. Recent drugs are read from issued prescriptions, so they arrive with A-08-03.
- Web — none (A-08-07, A-08-08).

Tests written first: the list's unit tests (unique ids, a group for each entry, published versions frozen); the search golden set in Arabic and Latin; hidden until enabled; 409 `duplicate_drug`; who may edit and archive; route matrix; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة» start list, search, favourites; Shifa's templates; report wording; «أدوية العيادة»; every admin row.
- Spec criteria added or amended: 2, 45 (Shifa's), 42 (dose on a favourite), 54, 57, 58.

Notes: The list stays hidden until a named pharmacist reviews it (OD-10); nobody is named yet. No ATC code may enter the repository (criterion 1).

## Part 2: Clinic branding, print layout and the doctor's print profile
**Goal.** The owner sets logo, printed name, footer and layout per document kind with branch overrides; each doctor sets title, specialty, licence number, signature, stamp and the default signing choice, per clinic.

- Contracts — `clinical-print-settings` (branding, layout per kind, branch overrides, `version`), `my-print-profile` (texts, which images exist, default choice); the key `clinical.documents.print` in the team contract.
- Database — `clinic_branding`, `branch_branding`, `print_layout` (versioned rows: an issued document names the version it used), `doctor_print_profile`; file purposes `logo`, `signature`, `stamp` in `upload_session` and `stored_file`. FORCE RLS, isolation cases. The new permission seeded: doctor and assistant on, receptionist off with a per-member toggle (OD-261).
- API — images are uploaded through A-07-08's protocol, then decoded and re-encoded on the server (type by content, 2 MB, no SVG); a signature is readable by its doctor only, never by the owner or a support session; layout limits (20–60 mm top, 0–40 mm bottom); branding, signature and profile changes audited by id and version.
- Web — none (A-08-08).

Tests written first: file types by content; a disguised SVG refused; layout limits; an owner, another doctor and support refused the signature; images unusable once the doctor leaves; the permission toggle; isolation cases.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «هوية العيادة والطباعة» read, upload, save; every «طباعتي» row.
- Spec criteria added or amended: 31 (amended), 51, 53.

Notes: Comes before issuing because a document freezes the layout version and the signing choice. Re-encoding needs an image library in the API: choose it here (size, licence, 24-hour rule) and record it.

## Size
Estimated hand-written lines: ~7,950 plus ~900 seed lines. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Decided while building
- **The list's size.** 308 medicines in 561 presentations (24 prescription templates, 36 report wordings), in our own words from the Ministry's tenth edition; no ATC code. The spec's "~400 entries" was an estimate.
- **Image library.** `sharp`, already the API's (A-07-08, `files/inspect.ts`), decodes and re-encodes; nothing new installed. Only the JPEG, PNG and WebP decoders are open. What came is never kept: a PNG of at most 1,200 px without metadata is.
- **Cleaning.** The paper's light is measured block by block, so a shadow leaves nothing; ink becomes opaque by how much darker it is than its paper, and the picture is cropped to it. Too weak an ink answers `contrast: faint`, and the doctor decides.
- **`clean` moved** from the upload to the save: both looks are answered once, and the choice can change later without sending the picture again.
- **A signature's route** carries the key every member holds and answers 404 itself, so an owner or a support session cannot tell whether a doctor has one. Its files open by no link (`files/content`).
- **A platform drug's id in a URL.** `PUT` and `DELETE /me/favourite-drugs/platform/:drugId` name the medicine by its slug, as the approved contract has them: it is a public list's key, says nothing of a patient, and our logs keep the route template.
- **A changed layout is a new row**; a save that changes only texts adds none. The page has one version of its own.
- **`GET /clinic/print-settings/logo`** was missing from the contract and is added there, with the other differences.
- The three new lists stay off the admin page until A-08-08 draws them; their routes work.

## Stopped at
Built (2026-12-23). The platform's list stays hidden until a named pharmacist reviews it (OD-10).

## Evidence
- `verify` (fast): passes; `verify` (full): in CI, on the pull request.
- Isolation suite: passes, with a case for each new tenant table.
- Screenshots / recordings: none (no screen).
- `reviewer` and `security-reviewer` (2026-12-23): no path between clinics or members. Fixed, each with a test unless said:
  - Medium: «ألب» found nothing and «ألبي» found other drugs, because «أل» was taken for the article; words are now read as typed first.
  - Medium: a stamp's filled middle was cleaned away with the paper.
  - Medium: a repeated commit of a signature cleaned it again on the main thread; it is now cleaned once, in small steps, and its previews are kept beside the file (no test of the timing).
  - Low: a save touching many branches overflowed the audit row (now rows of ten fields); a stale save read the whole audit log (an index; no test); no limit on searching clinic drugs (no test); a clinic name over 120 letters could not be saved back (200 now; no test); «ملغم», «ميكروغرام» unknown as units; a slightly damaged JPEG refused here and accepted as an attachment (no test).
  - Drug content: modified-release presentations say `MR`; mesalazine and sulfasalazine are related to an aspirin allergy.

## Notes for the next session
- A-08-03: recent drugs and `safety` in the search are still empty; a clinic drug's `useCount` counts nothing yet.
- A-08-04: print a document from its own `layoutVersion` (`print_layout`) and the file ids it froze; `StoredFiles.printed()` answers a logo, a signature or a stamp. The key `clinical.documents.print` is granted and has no route yet.
