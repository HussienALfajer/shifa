# A-08-06 UI code 1: components, the prescription, issue, print and viewer

Status: Done (#318, #321, 2026-12-24; parts 1 and 2 in #318, part 3 in #321) · Tier: T0 · Branch: `feat/A-08-06-ui-prescription-and-documents` (a project thread uses its own)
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
Built (2026-12-24).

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

## Decisions in part 3
All by Claude (delegated), none against the spec or the drawings.
- **An acknowledgement names what the doctor saw** (`seen`: the state, and each allergy's id and revision); the server compares it with what it finds now and answers 409 `stale` when they differ, so no reason is kept for a warning nobody read. This was the condition for switching issuing on.
- The signal `clinical.prescription` names its prescription: a second draft of the visit no longer re-reads the first, and the visit's page gathers these signals for five seconds (each read is audited).
- A visit's prescriptions and the chart's timeline carry the names of the drugs (`drugs`), read from the frozen page for an issued one.
- «معاينة وإصدار» saves first and issues exactly the version the dialog was opened over. Nothing is issued before the paper of the choices made is on screen, unless it could not be shown.
- After a lost answer the choices are locked and the same command goes again. A refusal takes a new command.
- The preview, the viewer and the printer show one page: the HTML of `@shifa/print-templates` in a frame that runs its own layout. A page that never says it is laid out is not printed.
- After printing the dialog asks if the paper came out, since no browser says so. Within ten minutes «اطبع ثانية» gives the original again (the server's rule).
- The viewer reads a document once (audited) and puts its own print or cancelling into what it read. Lists behind it are read again after a cancelling only: a print changes none of them.
- The stored PDF's notice shows only when it is more than two minutes late, in the viewer, never in the issue dialog.
- «مريض آخر» cancels without a replacement and sends no note: nothing of another person's sheet is copied or repeated.
- «انسخ أدويتها» holds the lines in memory until the new draft opens. From the chart it tries the patient's open visits in turn, and the server refuses those that are not one's own.
- Leaving the prescription's page reads the visit again, so its card has the new, issued or deleted draft.
- A clinic drug edited after the draft stops a save and an acknowledgement too, as it stops the issue: the draft comes back as another version with the drug as it is now. Every saved line shows the drug by the server's words, so a copied line never keeps an old strength.
- A prescription issued elsewhere from another version answers 409 `document_issued`: the dialog closes and the page opens the one issued. The same version from a second tab still answers its document.
- The cancel dialog names the medicines it would end, as drawn.
- The viewer keeps its actions beside the paper from the tablet's width up.
- Copied lines wait in the query cache, which is emptied when the person, the session or the clinic changes.
- «إصدار فقط» does not name «أوراق اليوم», which A-08-08 builds.
- A paper prints a doctor's title once, also when the team wrote «د.» in the name.

## Not here yet
- Reports, bundles and «باقة» among the copy sources: A-08-07, on A-08-05's API. The viewer, the timeline and its «التقارير» filter take them once `@shifa/print-templates` has their papers.
- The stored PDF (`GET /clinical/documents/:id/file`) and who printed each time (`prints[].byName`, `copy`) have no place in the drawings: the browser prints the same paper, and the viewer gives the number of prints and the last time (backlog).
- The link from «توقيع وختم بالصورة» to «طباعتي» (criterion 30): with that screen, in A-08-08.
- A draft kept on the device: A-08-08; until then, leaving with an unsaved draft asks first.

## Evidence of parts 1 and 2
- `verify` (fast, 2026-12-24): every step and package passed but two instruction files a few bytes over their budget (trimmed since) and, under load, one wait of `a07-offline.test.tsx` (as in A-08-03), which passes twice alone. The API's prescription and issuing tests ran by path (20 of 20); its whole suite runs in CI.
- Isolation suite: unchanged (no API or schema change); `verify` (full) in CI.
- Journey `e2e/tests/clinic-web-a08-prescription.spec.ts`: 4 of 4 on the built API (write with an allergy warning, a stale save, the signing question, axe in light and dark at 390, 768 and 1280 px); its screenshots compared with the approved drawings.
- `reviewer`, `security-reviewer`, `critic` (2026-12-24). Fixed, each blocking one with a test in `a08-review.test.tsx` or `a08-draft-saver.test.ts`:
  - Blocking: a typed dose rounded when its field was left; a save repeated after a lost answer took another device's version for its own and could erase it; undo after another device's version erased it; the check could say «no known drug allergy» of a file with one; a reason could be kept for an allergy corrected since it was shown (client half; the server half is in the backlog).
  - «احذف المسودة ووقّع» deleted lines written since the question; clearing the hours removed their field; a patch without a number printed «one»; signing out lost unsaved words; a check could outlive a newer read; fields cut off in the clinic-drug dialog on a phone; a toast over the allergy decision; six wordings.
- Deferred to backlog: the server half of the reason, and a signal that names its prescription.

## Evidence of part 3
- Web: 141 page tests of A-08 (issue dialog, viewer, cancelling, printed page, visit card, chart, draft saver) and A-07's chart and visit tests; `PrescriptionLine` 22 browser tests; `print-templates` 34.
- API: acknowledgement (`acknowledging.test.ts`), issuing (11), prescriptions and documents (22).
- End-to-end: `clinic-web-a08-prescription.spec.ts`, 6 of 6: write, issue, print as the original, sign, cancel, replace, both in the chart. axe clean in light and dark at 390, 768 and 1280.
- Screenshots compared with `A08Issue`, `A08IssueDialog` and `A08Documents`: the drugs' line in the timeline corrected.
- Reviews (`reviewer`, `security-reviewer`, `critic`). Fixed: a clinic drug whose strength changed could be issued unread after a save or an acknowledgement; copied lines kept an old strength; the preview could take the number of another version issued elsewhere; a reason typed for one warning stayed under the next; a replaced replacement lost its link back; one unreadable document failed the visit and the chart; copied lines outlived a sign-out; a drug's strength and dose ran together in «من الملف»; a replacement's draft read «اقرأ» in a signed visit; the dialog and the viewer at the tablet's width; the medicines named when cancelling; line numbers on the phone. Not changed: the cancel buttons stay active and say what is missing (drawn disabled).

### Locked test changes
All after the first commit of part 3; no assertion was removed or loosened.
- `a08-documents.test.tsx`: number and drugs asserted apart, as drawn (their own line); the cancel dialog names its medicines; a link back added.
- `a08-visit-card.test.tsx`: Latin parts isolated; the return to the visit re-reads it; `allowed` of the draft.
- `issuing.test.ts` (A-08-03): a second tab's issue answers the document from the same version; from another, 409 `document_issued` (security review 2).
- `documents.test.ts`, `prescriptions.test.ts` (A-08-03, A-08-04): `medicationsAdded` holds names; `allowed` beside `drugs`.
- `a07-live`, `a08-live`: signals name their prescription and are gathered for five seconds; `a08-prescription`, `a08-review`: `seen` in the acknowledgement, a clinic drug of its own id.
- The journey's signing step looks for no «وصفة جديدة» instead of no button: «افتح» stays.

## Notes for the next session
- A-08-07 adds its papers to `documentHtml`; `clinical/documents/` (viewer, cancelling, printing) takes a document of any kind.
- `usePrintDocument()` and `PaperPreview` are what «أوراق اليوم» (A-08-08) needs.
