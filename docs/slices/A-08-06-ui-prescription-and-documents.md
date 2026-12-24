# A-08-06 UI code 1: components, the prescription, issue, print and viewer

Status: In progress (parts 1 and 2 built 2026-12-24; part 3 follows A-08-04) · Tier: T0 · Branch: `feat/A-08-06-ui-prescription-and-documents` (a project thread uses its own)
Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md), criteria 4–16, 21–25, 30, 34, 38–43, 49, 50 on screen, 35, 36 · Requirements: CLN-16, PLT-38, CLN-17, CLN-18, CLN-03, CLN-12, CLN-19, CLN-20 · Decisions: ADR-0040, ADR-0046, ADR-0048, ADR-0047, OD-260, OD-262, OD-264

Two pull requests: parts 1 and 2 first (they need slices 02 and 03 only), part 3 once A-08-04 is merged, so that both slices could be built at the same time.

## Part 1: Components approved at A-08-01
**Goal.** The components drawn and approved in the design slice exist in `@shifa/ui`, tested and synced to the Shifa Design System, before the UI code uses them.

- Web — each with `/ui-component` from its approved sheet (RTL, axe, stories, screenshots); PrescriptionLine and DocumentPreview; ImageUploadField is built in A-08-08, where it is first used.

Tests written first: the component tests, stories and screenshots of `/ui-component`.

From A-08-01:
- Components: PrescriptionLine, DocumentPreview (also the layout sample), from `A08SheetComponents`; AlertChip and UploadRow exist (A-07-10).

Notes: The design-system sync closes this part.

## Part 2: The prescription in the visit
**Goal.** The doctor writes a prescription in the visit on desktop, tablet and phone, with the alerts in view.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — the prescription screen: drug search, line editor with the composed instruction, sources, advice, autosave and conflict, warning and acknowledgement, «لم تُفحص تلقائياً», list hidden, read-only states.
- End-to-end — a prescription with an allergy warning; screenshots compared with the drawings.

Tests written first: page tests per state of the drawings; the journey; keyboard and axe.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «الوصفة».
- Spec criteria added or amended: 38–42.
- Components: PrescriptionLine.

Notes: Starts with the contract check. Needs part 1 synced.

## Part 3: Issuing, printing and the document viewer
**Goal.** The doctor issues and prints from one dialog, and anyone allowed opens, reprints, cancels or replaces a document from the chart.

- Contracts — only what the check against the built API finds.
- API — only what the check finds.
- Web — issue dialog with preview, signing choice and medications; browser print through `web-shell/src/print`; document viewer; cancel and replace; timeline rows and the medication link; the question when signing a visit with a draft.
- End-to-end — prescription → issue → print; cancel and replace after signing; screenshots compared with the drawings.

Tests written first: page tests per state; the journeys; the print page test in the form of A-06's.

From A-08-01:
- Contract rows ([contract](../specs/clinical/A-08-screen-contract.md)): «إصدار الوصفة», «المستندات»; the visit's sign answers 409 `draft_prescription`.
- Spec criteria added or amended: 42 (copy lines), 43, 49, 50.
- Components: DocumentPreview.

Notes: Browser print uses `@shifa/print-templates`; no second copy of a template in the client.

## Size
Estimated hand-written lines: ~10,250. Above the 4,000 budget of ADR-0032 by the owner's choice (OD-264); CI warns and does not block.

## Stopped at
Parts 1 and 2 built (2026-12-24). Part 3 waits for A-08-04.

## Decisions in parts 1 and 2
All by Claude (delegated), none against the spec or the drawings.
- `DocumentPreview` is a frame (title, zoom, pages, states); the paper is its `children`, so A-08-04's HTML goes in without another copy of a template. The three-state choices of the sheet are a third small component, `ToggleChip`.
- One save covers the whole draft (`draft-saver.ts`): one request in flight, each on the version last answered, each group of changes under its own idempotency key, tried again after a network error.
- The server's check of a line shows only while the line is the one the server saw; until then «لم تُفحص بعد», never «safe».
- A stale save asks: mine, the saved one, or both (off above 15 medicines). Identical texts adopt the saved version without asking.
- Undo of a removal, a template or a copy holds until the next change.
- The page reads the visit and the prescription, both audited, and re-reads only on a live signal of another member's change, never on focus or by polling.
- Added to the drawing: a unit choice where a form is dosed in more than one unit. A patch is counted as «لصاقة».
- «منسوخ» and «كان مختلفًا» clear once the doctor opens the line.
- The dose is a typed decimal (`DecimalField`) without the drawn steppers: a stepper rounds what is typed to its own step (3 ml became 2.5). The usual amounts stay one press each. Patches need a number too, on the server as well.
- «خروج» with an unsaved draft saves it first, and asks when it cannot (`holdSignOut()`).
- The signing question's buttons keep AlertDialog's order (the least harmful first, and focused), not the drawing's; its way on says «افتح الوصفة» until issuing exists.
- At most eight favourite chips are shown; the search finds the rest.

## Not here yet
- «معاينة وإصدار» is off and says why; issued rows of the visit have no «فتح»; a prescription issued elsewhere shows a short read-only page: part 3.
- The drug names on the visit's card (drawn): the visit's answer has the count only; add them to the contract. Deleting a draft from its own page (contract row «Discard the draft»): it is deleted only when signing.
- «باقة» among the copy sources: A-08-07, on A-08-05's API. A draft kept on the device: A-08-08; until then, leaving with an unsaved draft asks first.

## Evidence
- `verify` (fast, 2026-12-24): every step and package passed but two instruction files a few bytes over their budget (trimmed since) and, under load, one wait of `a07-offline.test.tsx` (as in A-08-03), which passes twice alone. The API's prescription and issuing tests ran by path (20 of 20); its whole suite runs in CI.
- Isolation suite: unchanged (no API or schema change); `verify` (full) in CI.
- Journey `e2e/tests/clinic-web-a08-prescription.spec.ts`: 4 of 4 on the built API (write with an allergy warning, a stale save, the signing question, axe in light and dark at 390, 768 and 1280 px); its screenshots compared with the approved drawings.
- `reviewer`, `security-reviewer`, `critic` (2026-12-24). Fixed, each blocking one with a test in `a08-review.test.tsx` or `a08-draft-saver.test.ts`:
  - Blocking: a typed dose rounded when its field was left; a save repeated after a lost answer took another device's version for its own and could erase it; undo after another device's version erased it; the check could say «no known drug allergy» of a file with one; a reason could be kept for an allergy corrected since it was shown (client half; the server half is in the backlog).
  - «احذف المسودة ووقّع» deleted lines written since the question; clearing the hours removed their field; a patch without a number printed «one»; signing out lost unsaved words; a check could outlive a newer read; fields cut off in the clinic-drug dialog on a phone; a toast over the allergy decision; six wordings.
- Deferred to backlog: the server half of the reason, and a signal that names its prescription.

## Notes for the next session
- Part 3 starts from `prescription/view.tsx` (the disabled button), `visit-card.tsx` (issued rows) and `prescription-page.tsx` (409 `document_issued`).
- **Before issuing is switched on:** the acknowledgement must send the allergies it was given for, and the server answer 409 when they changed (backlog, «From A-08-06»).
- Flush the saver (`draft-saver.ts`) before the preview: the preview reads the saved draft.
