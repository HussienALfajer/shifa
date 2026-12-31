# Roadmap

Status: Living document · Last updated: 2026-12-29 · Owner: product owner

Where the project stands and what comes next, on one page. A slice's status is the Status line of its file in [slices](slices/README.md): `node scripts/roadmap-status.mjs` prints them all, `node scripts/roadmap-status.mjs A-11b` those of one spec. This page changes when a phase, a spec or the order changes, never for a single slice, and stays under 6 KB. History: [archive](archive/roadmap-0-to-a.md), not read by sessions.

## Phases

| Phase | Content | Exit criteria | State |
|---|---|---|---|
| 0 Foundation | Docs, repository and CI, spikes, design system | Checklist green; every spike has a result and an ADR; Storybook with core components tested in CI | Done 2026-11-23. Left over: `/release` (now the end of phase A, OD-74), the sessions of spike S8 (OD-53, OD-330) |
| A Core platform | Super admin, tenancy, patients, scheduling and queue, voice, billing in three currencies, clinical template, prescriptions, reports, messaging, patient app, public pages, offline reception | 10 pilot clinics run a full day without paper; phase audit passed | All twelve specs (A-01 to A-12) built and merged 2026-12-25; [audited](audits/A-2026-12-26.md) 2026-12-26, its findings fixed or in the backlog; accepted by the owner 2026-12-27. Open: `/release` and the first deployment, the [release blockers](release-blockers.md) |
| B Dental | Full dental module ([domain](domain/dental.md)) | Pilot dental clinics use charting, perio, plans and installments daily; advisor sign-off (OD-17) | Started 2026-12-28; [map of its nine parts](specs/dental/B-00-phase-map.md); B-01, the chart in the visit, is built, the patient app's screen too; no real dentist has tried it yet; B-02, treatments, prices and plans: the server of plans, of the app's answers, of booking, of charging and of consents, and the screens of plans in the clinic, at reception and in the app, of charging and of consents, are built; Shifa's consent texts wait for their reviews (OD-343) |
| Pilot gate | Closed pilot with dental and general clinics after A and B | 4 weeks of daily use; findings triaged | Waits for B, OD-01 and OD-03 |
| C Orthopedics | Full orthopedics module, PROM engine, licensed content once signed ([domain](domain/orthopedics.md)) | Advisor sign-off; laterality safety tests green | Not started |
| D Imaging | DICOM archive, viewer, uploads, dental mounts, edge box, capture bridge ([domain](domain/imaging.md)) | Real pan and CBCT upload tested on Aleppo links (OD-18) | Not started |
| Release 1 | A to D complete ([scope](product/scope-release-1.md)) | The [release blockers](release-blockers.md) closed; Ministry of Health path progressed (OD-02); the owner's go | Not started |

## Now
- Phase B, part B-01: the dental chart in the visit ([map](specs/dental/B-00-phase-map.md)). Specs approved 2026-12-28 ([recording](specs/dental/B-01a-dental-chart-recording.md), [reading](specs/dental/B-01b-dental-chart-reading.md)); drawings and contract approved the same day; the seven code slices B-01-02 to B-01-08 follow in five steps; all are merged, the last being [B-01-08](slices/B-01-08-ui-patient-app.md), the patient app. At least one real dentist tries the chart before any clinic uses it (OD-330).
- Part B-02: treatments, prices, plans and consents. Specs, drawings and contract approved 2026-12-29; nine build slices in five steps. [B-02-02](slices/B-02-02-plans-core.md), the server of plans, was the first; the rest runs to its end on the owner's word of 2026-12-30, [B-02-03](slices/B-02-03-ui-plans.md) (the screens of plans), [B-02-04](slices/B-02-04-release-and-reception.md) (the app's API, reception, booking), [B-02-05](slices/B-02-05-ui-sending-and-reception.md) (sending, reception and booking on screen) and [B-02-06](slices/B-02-06-ui-patient-app.md) (the plan in the patient app) with it, then [B-02-07](slices/B-02-07-charging.md) (the server that charges, writes installments, stops and reduces) and [B-02-09](slices/B-02-09-consents-core.md) (the server of consents), and [B-02-08](slices/B-02-08-ui-charging.md) (the screens of charging); [B-02-11](slices/B-02-11-prove-the-number.md) (proving a number inside the patient app) closes a gap of the sixth, and [B-02-10](slices/B-02-10-ui-consents.md) (the screens of consents) is the last. Audited 2026-12-30, findings fixed ([report](audits/B-02-2026-12-30.md)).
- Part B-03: examination, root canals and surgery. Specs approved 2026-12-30 ([safety and examination](specs/dental/B-03a-safety-and-examination.md), [root canal](specs/dental/B-03b-root-canal.md), [surgery and handouts](specs/dental/B-03c-surgery-and-handouts.md)); drawings, [contract](specs/dental/B-03-screen-contract.md) and the list of eleven build slices approved 2026-12-31 ([B-03-01](slices/B-03-01-design-and-screen-contract.md)). The build waits for the owner's word.
- Spike S8 ([spec](specs/spikes/0.3-s8-charts.md)): the prototypes are built; the sessions with dentists have no date and no longer hold phase B back (OD-330), and the skeleton chart is postponed.
- The clinic's home page: [spec A-13](specs/platform/A-13-clinic-home.md) is built (A-13-01 to A-13-04) and [audited](audits/A-13-2026-12-27.md).

## Next three
1. The [release blockers](release-blockers.md) that need no answer from the owner, and the backlog items marked **now** ([backlog](backlog/README.md)).
2. The rest of phase B in the order of its [map](specs/dental/B-00-phase-map.md). At least one real dentist tries the chart before any clinic uses it.
3. `/release` and the first deployment, as soon as OD-01 and OD-03 are answered.

## Waiting for the owner

All rows are in [open decisions](open-decisions.md).

- **Blocks the first deployment:** OD-01 (hosting and the data law), OD-03 (legal entity and accounts).
- **Blocks the launch:** OD-02 (Ministry of Health), OD-13 (how long records are kept), a lawyer for the privacy text, OD-285 (the app's identity and key).
- **Blocks real use:** OD-199 (the count after a send-back), the clinic setting of a second factor for all staff (OD-304, approved, to be built), the pharmacist for the drug list (OD-10) and the advisors (OD-17).
- **Built, to confirm:** support access (OD-124, OD-125, OD-127, OD-128, OD-245, ADR-0050), counts across clinics (OD-129, ADR-0051), sign-in codes and super admins (ADR-0045), file encryption (ADR-0054), what waits on a device (ADR-0057), issued documents (ADR-0058).
- **Rules built one way until answered:** OD-133, OD-147, OD-159, OD-160, OD-191, OD-192, OD-193, OD-203.
- **Later:** OD-04 (licences, phase C), OD-12 (WhatsApp limits, from the pilot), OD-18 (imaging hardware, phase D), OD-21 (the repository's licence).

## After Release 1 (candidates)

Other specialties (paediatrics, OB/GYN first), custom domains, clinic template builder, doctor-specific modules, cross-clinic sharing with consent, telemedicine (audio first), online payments and wallets, public reviews (OD-15), Turkish UI (OD-16), iOS app, medication reminders, lab and radiology orders, inventory, AI (dictation, imaging second opinion), FHIR R4 API.
