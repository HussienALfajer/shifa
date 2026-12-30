# Phase B map: the dental module in nine parts

Status: Approved (owner, 2026-12-28); started on the owner's word the same day (OD-330) · Date: 2026-12-28 · Owner: product owner
Sources: [dental domain](../../domain/dental.md), [scope](../../product/scope-release-1.md) §3, [billing domain](../../domain/billing-multicurrency.md), specs [A-06](../billing/A-06-billing-three-currencies.md), [A-07](../clinical/A-07-visit-and-clinical-record.md) and [A-08](../clinical/A-08-prescriptions-reports-printing.md), [automated trial of the chart](../../spikes/s8-automated-trial.md), [slice S8b](../../slices/0.3-s8b-charts-session-mode.md), RN-07

What each part of phase B holds and leaves out, their order, what depends on what, and the data they share. It is not a spec: every part still gets its own (`/spec`), then drawings the owner approves, then its slices.

**Started.** The plan was to start after spike S8's sessions with real dentists; none is available, so the owner chose on 2026-12-28 to start without them. At least one real dentist tries the chart before any clinic uses it (OD-330).

## Order

| # | Part | Needs | What a clinic can do after it |
|---|---|---|---|
| B-01 | Dental chart in the visit | phase A | Record the mouth, plan, mark "done today", explain to the patient |
| B-02 | Treatments, prices, plans, consents | B-01 | Give a priced plan, have it accepted, take installments; a done treatment reaches the account without being typed again |
| B-03 | Examination, endodontics, surgery | B-01, B-02 | Document root canals and extractions; safety questions before treatment |
| B-04 | Prosthodontics and lab cases | B-01, B-02 | Follow a crown from preparation to fitting, and what is owed to the lab |
| B-05 | Gums (periodontics) | B-01 | Full gum examination, compared with the last one |
| B-06 | Implants | B-02, B-03, B-04 | Trace every implant by its batch; the patient's implant card |
| B-07 | Orthodontics | B-01, B-02 | Follow a case from first records to retention |
| B-08 | Children, cosmetic, risk and recall | B-01, B-02; best after B-07, so that every kind of recall exists | Call patients back at the right time |
| B-09 | Dental reports | all | See production, plan acceptance, lab debts |

- Parts are built one after another, because they share the chart, the schema and the API contract. The spec of the next part may be prepared while one is built, but is approved only after the part it depends on was tried.
- The gum examination needs only B-01 (charging for gum treatment needs B-02), so B-05 can move to third; root canals, crowns and the trial of an ordinary day then come one part later. B-07 can move before B-06.
- **Stops for trying.** After B-01: the owner tries the chart, and at least one real dentist does before any clinic uses it. After B-04: an ordinary day of a general dentist can be tried from the chair to the cash desk. After B-05: everything the phase's exit criterion names (charting, perio, plans, installments) exists. The criterion itself also needs pilot clinics using it daily and the dental advisor's sign-off (OD-17, no advisor yet).

## Changed from the eight parts proposed on 2026-12-28

1. **Endodontics, surgery, prosthodontics and lab are two parts, not one.** The first two are written by the dentist in the visit; the last two run over weeks, with reception, a supplier and money.
2. **Gums move from third to fifth.** Root canals, extractions, crowns and lab work come first because we expect most general dentists to need them more often. This is an inference (RN-07 §2, also not sourced), not a finding from Syrian clinics.
3. **Consents move from the seventh part to the second.** Extraction, root canal, implant and orthodontics each need one, and all come after B-02. A plan is accepted by signature or by a member's confirmation (DEN-29), so the signature is built once.
4. **The medical questionnaire and the after-treatment handouts come with surgery (B-03)**, their first real use.
5. **Named now, missing from the list before:** tooth diagnosis, examination, notes written from the chart, explaining to the patient, x-ray photos by tooth, printing, work on a weak connection, booking the next visit from the plan.

## The parts

### B-01 Dental chart in the visit
- **In:** the chart approved in spike S8, rebuilt for the product: adult, child and mixed teeth, existing and planned apart (DEN-01 to DEN-11, DEN-15); filters and "chart as of a date" (DEN-12); history and a note per tooth (DEN-13); print (DEN-14); a diagnosis per tooth (DEN-24); visit note text from what was charted (DEN-25); photos tagged with a tooth (DEN-57); short connection loss (DEN-62); the chart appears for dentists only (CLN-33 to CLN-36).
- **From the trial:** "done today" with its date; a note; fracture, root remnant, depth of caries, restoration material, impaction, partly erupted, mobility, veneer, post and core, denture, pulpotomy, steel crown, sealant, fluoride varnish, space maintainer; the points under "Confusing"; a reason beside every extraction in the explanation.
- **Added by the owner (OD-334):** the patient sees the chart in the app when the dentist sends it.
- **Out:** prices and charges. Until B-02 the dentist adds the service to the invoice by hand, as in phase A. The x-ray viewer and mounts (phase D). Voice charting (Later).
- The largest part. Its spec may be cut in two: recording first, then history, print and explanation.

### B-02 Treatments, prices, plans, consents
- **In:** the dental treatment list on top of the price list of A-06, each treatment tied to its sign on the chart (DEN-33); plans with phases, alternatives, discounts, printed quote, acceptance per item (DEN-28 to DEN-30, BIL-16); completing an item makes the chart entry and its charge (DEN-31) and installments (DEN-32), both as the owner answers the charging question below; consents signed on the tablet (DEN-27); booking the next visit from the plan (new).
- **Out:** the doctor's share by production; online payment; lab costs (B-04).

### B-03 Examination, endodontics, surgery
- **In:** full examination, jaw joint and tooth-wear screens (DEN-23, DEN-53); medical questionnaire that raises alerts (DEN-26); canals and nerve tests (DEN-44, DEN-45); extraction and surgery note (DEN-50); handouts offered by treatment (DEN-56); dental prescription templates (CLN-17).
- **Out:** drug interactions; the full jaw-joint protocol (Later). Allergy, blood thinner and pregnancy alerts exist since A-07; until this part, bone drugs (bisphosphonates) are typed as a flagged note.

### B-04 Prosthodontics and lab cases
- **In:** stages of crown, bridge and denture (DEN-51); labs, cases, dates, shade, cost (DEN-35); a warning on a fitting appointment whose case has not arrived, and overdue cases (DEN-36); what is owed and paid to each lab, and the lab cost that A-06 enters by hand taken from the case (DEN-37, DEN-34).
- **Out:** lab price lists, remakes, statements (Later); an account for the lab itself.

### B-05 Gums
- **In:** quick screening (DEN-17); the full examination with furcation, mobility, suppuration, plaque (DEN-18, DEN-19); indices and comparison (DEN-20); a suggested stage and grade the dentist confirms (DEN-21); the patient's report (DEN-22). The gum screen of S8 is its start, once the owner has accepted its last change.
- **Out:** the automatic call for maintenance (B-08).

### B-06 Implants
- **In:** placement with product and batch (DEN-46); stability, grafts, restoration (DEN-47); the patient's implant card and a search by batch (DEN-48).
- **Out:** planning on CBCT (Later); stock.

### B-07 Orthodontics
- **In:** first examination and photo series (DEN-38, DEN-39); a log per visit with "same as last visit" (DEN-40); aligners (DEN-41); retention (DEN-42); tracing of a cephalometric image by hand (DEN-43). Fees use the installments of B-02.
- **Out:** automatic landmarks, 3D scans (Later).

### B-08 Children, cosmetic, risk and recall
- **In:** a child's behaviour score (DEN-49; its chart items are in B-01); shades and before/after sets (DEN-52); caries risk (DEN-55); recall by type and interval, made from completed treatments, with due lists and reminders (DEN-54).
- **Out:** smile design (Later); marketing messages (A-09 has none).

### B-09 Dental reports
- **In:** what A-12 does not have yet: production per dentist, plan acceptance and the way from offered to completed, planned but not booked, lab debts and delays (DEN-60, DEN-61). They use the report frame and export of A-12.
- **Out:** collections, balances, installments, no-shows and the doctor's statement, which A-12 already has.

Outside phase B: DEN-58 (phase D), DEN-16 and DEN-59 (Later).

## Data the parts share

One owner each. Another part links to it and never keeps its own copy.

| Data | Owner | Used by | Rule |
|---|---|---|---|
| Tooth: FDI number, milk or permanent, present or not over time | B-01 | all | One history per patient. A milk tooth's record stays when its successor comes |
| Surface: M, O, D, B, L, V | B-01 | B-03, B-04 | Stored one way; the other names are display only |
| Chart entry: finding, existing, planned, done | B-01 | all | Never overwritten: a change is a new event with author, date and visit. A planned entry that is done becomes the done one, not a second |
| Group: bridge, denture, splint | B-01 | B-04, B-06 | One unit, removed or changed as one |
| Photo or x-ray with its teeth | B-01, on A-07's attachments | B-03 to B-07, phase D | One file, many teeth |
| Treatment and price | A-06, extended in B-02 | B-03 to B-09 | One price list for the clinic, not a second dental one |
| Plan and plan item | B-02 | B-03 to B-09 | An item points to its planned chart entry and keeps the price and currency of its day |
| Charge | A-06's invoice line | B-02 to B-09 | A treatment is never charged twice, however often it is sent |
| Installments | A-06 | B-02, B-07 | No second schedule |
| Signed consent | B-02, on A-08's issued documents | B-03, B-06, B-07 | Never changes; keeps the version of its text |
| Lab case | B-04 | B-06, B-09 | Linked to the plan item and the fitting appointment |
| Detail record: canals, implant, gum examination, orthodontic visit | its part | B-08, B-09 | Hangs on the tooth or the chart entry and the visit |
| Recall | B-08 | B-09 | Made from completed entries, sent through A-09 |

Every part also answers in its spec: clinic isolation; who may read and write; what signing the visit locks and how it is corrected; what happens when two charts of one patient are merged; what the clinic's export holds; what the patient app shows, and only after release; and which clinical words and lists the dental advisor signs (OD-17).

## To settle in the specs

Not asked now. The owner's:
- **B-01:** answered (OD-331 to OD-334): [recording](B-01a-dental-chart-recording.md), [reading](B-01b-dental-chart-reading.md).
- **B-02:** answered (OD-336 to OD-342); written in three: [treatments and plans](B-02a-treatments-and-plans.md), [charging](B-02b-charging-and-installments.md), [consents](B-02c-consents.md).
- **B-03:** answered (OD-348 to OD-353); written in three, approved 2026-12-30 before a dentist had tried B-01 or B-02, which the owner was told: [safety questions and examination](B-03a-safety-and-examination.md), [root canal](B-03b-root-canal.md), [surgery and handouts](B-03c-surgery-and-handouts.md). Drawn and approved 2026-12-31 with the [contract](B-03-screen-contract.md); eleven build slices ([list](../../slices/B-03-01-design-and-screen-contract.md)) wait for the owner's word.
- **B-04:** the doctor's share by production: DEN-34 has it, BIL-32 and A-12 put it later. Recommendation: later.
- **B-06:** what the QR code on the implant card opens, and to whom.
- **B-08:** do recall reminders go by themselves or by staff?
- **After B-05:** does the pilot with dentists start then, or after B-09?

Claude's: whether the turning mouth of S8 is light enough for the clinics' tablets (DEN-02 asks for flat drawings; the owner chose the solid mouth). Measured before B-01's drawings; if it is too heavy, the owner sees the alternative.
