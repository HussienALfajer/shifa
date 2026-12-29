# Spec B-02a: treatments, plans and the priced offer

Status: Approved (owner, 2026-12-29) · Date: 2026-12-29 · Risk tier: T0 (clinical and money data, RLS, permission keys, a patient's answer from outside the clinic) · Owner: product owner
First third of part B-02 of the [phase map](B-00-phase-map.md), cut in three by Claude: this spec offers and has it accepted; [B-02b](B-02b-charging-and-installments.md) charges; [B-02c](B-02c-consents.md) has consents signed. Builds on [B-01a](B-01a-dental-chart-recording.md), [B-01b](B-01b-dental-chart-reading.md), [A-06](../billing/A-06-billing-three-currencies.md) (price list), [A-08](../clinical/A-08-prescriptions-reports-printing.md) (issued documents), [A-11b](../patient-app/A-11b-patient-app.md) (release). Decisions: OD-336 to OD-342, OD-17.

## Goal
The dentist turns what is planned on the chart into an offer with prices. The patient takes it home on paper or in the app, and accepts all of it or a part. Reception sees what to book and what to collect.

Requirements: DEN-28 to DEN-30, DEN-33, BIL-16, PAT-25.

## User stories
- Owner (المالك) → picks «تاج زيركون» from the ready list → types 120 USD → dentists can plan with it.
- Dentist (طبيب الأسنان) → «خطة من المخطط» → five planned treatments with prices → two phases, an implant or a bridge as «بديل».
- Patient (المريض) → opens the plan in «ملفي» → accepts phase one → reception sees it and calls to book.
- Receptionist (الاستقبال) → sees «تاج زيركون · 16 · 120 $» → books it with the right length.

## Acceptance criteria
The treatment list (DEN-33)
1. A dental treatment is a service of A-06's price list with dental details: chart item and material, teeth it fits (front, premolar, molar, milk, any), what it is counted by (tooth, bridge unit, quadrant, arch, mouth, visit), usual minutes, «يحتاج مختبرًا», kind of consent (B-02c), optional English name. There is no second price list.
2. Shifa ships about 50 treatments without prices. The owner picks and prices them, one or many at once; one without a price cannot be planned. No CDT codes.
3. A planned record of the chart suggests the treatments that fit its item, material and tooth. One fit is taken; of several the dentist picks, their last choice first; none says «لا علاج مسعّر لهذا».

The plan
4. A patient may have several plans. Each has a name, a responsible dentist, a branch, phases in order, and treatments. Only a dentist writes one (`dental` specialty, `pack.dental`); another dentist may take it over, audited.
5. «خطة من المخطط» takes the planned records the dentist ticks. An item points to its planned record, never copies it, and one record is in one draft, offered or accepted plan at a time, alternatives of one plan excepted. Treatments that are not on the chart (whitening, orthodontics, x-ray) are added from the list. A plan is written and priced outside a visit too; a new record on the chart needs a draft visit (B-01a 1).
6. A treatment holds its count, unit price, currency and price source (branch or clinic). A bridge is counted by its units.
7. «بديل»: two or three choices in one group; only one can be accepted, and the total counts the recommended one until then.
8. Discounts on a treatment or on a currency's total, by A-06's limits and permission (A-06 12, 36). A discount on the total is spread over the treatments when offered, so each keeps its own final price; the parts add up exactly.
9. Every price stays in its currency; the plan shows one total per currency, never one mixed total. Today's equivalent may be shown, marked «للاطلاع» (OD-337).

Offering and accepting (DEN-29, DEN-30)
10. A treatment is draft, offered, accepted, declined, expired, done, cancelled or «لم يعد ممكنًا». The plan's state follows from them, first line that fits:

| Plan | When | Its chart records |
|---|---|---|
| stopped «متوقفة» | a member stopped it | free for another plan |
| draft «مسودة» | never offered | held |
| accepted «مقبولة», or «مقبولة جزئيًا» when some were not | an accepted one is not done | held if accepted or still offered; the others free |
| offered «معروضة» | none accepted waits, one is still offered | held |
| completed «مكتملة» | all that was accepted is done, nothing offered is left | free |
| declined «مرفوضة», expired «انتهى العرض» | nothing was ever accepted | free |
11. Offering fixes a numbered version with its prices, valid 30 days; the clinic may set another length (1–365). A later change makes a new version. What was accepted stays accepted at its price; the patient is asked only about what is new or changed.
12. An accepted price holds in its currency until the plan is completed or stopped, whatever the price list does. After the offer's last day, what was not accepted needs a new offer at the prices of that day (OD-338).
13. At the clinic a member records what the patient accepts and declines, by treatment, by phase or whole, with the patient's signature on the tablet or by «أكّد المريض شفهيًا». The member, the time and the version are kept. For a patient under 18 the guardian's name and relation too.
14. The offer prints on A4 as an issued document of A-08: phases, teeth by number and name, alternatives, prices and totals per currency, discounts, last day, and room for a signature. It says nothing of diagnoses.
15. If the record behind a treatment ends on the chart (the tooth was extracted), the treatment is marked «لم يعد ممكنًا»; nothing is deleted. If it was not charged it counts no more; if it was, it stays in the account and reception is told, until it is taken off (B-02b 9, 17).

In the patient's app (OD-340)
16. The responsible dentist sends an offered version after a preview. It is a new subject of A-11b's release: same key, withdrawal, versions and audit. The app shows treatments, phases, alternatives, prices, last day, and which are done; only «أُنجز» follows the clinic by itself.
17. The patient accepts or declines each treatment in the app and confirms on a last page with the totals. An answer names the version; on an older, expired, withdrawn or stopped one it is refused with the reason. The app then shows the latest version **sent**; when the clinic has a newer one that was not sent, it says «اطلب العرض الجديد من العيادة» and shows nothing of it. It needs a connection, and a repeat gives one answer.
18. The holder answers for themselves, and a parent for a child under 18. Whoever follows another adult's file reads the plan and cannot answer. A phone known only by reception's word (A-11b 1) cannot answer until it sent a code. With «قفل ملفي الطبي» on, the lock is asked again before confirming.
19. The answer may be changed in the app while the treatment is neither done nor charged; every answer is kept.
20. Accepting in the app charges nothing, books nothing and is not a consent to treatment; the page says all three. Reception finds every answer, a changed one too, under «ردود جديدة من التطبيق» until someone marks it handled; an answer that takes back a booked treatment comes first, with its appointment, which is not cancelled by itself.
21. The push says only that something new is in the file (A-11b 29), without price or treatment.

Reception and booking (OD-339)
22. Reception sees treatment, tooth number, phase, price, state and whether it is booked. It never sees the chart, diagnoses, notes, the reason of an extraction or drafts; the server does not send them.
23. «احجز» on accepted treatments opens A-04's booking with dentist, branch and the sum of the minutes. The treatments show «محجوز» with the day; they are free to book again when the appointment is cancelled, missed or ends without them done. Reminders name no treatment.

Added with the drawings (owner, 2026-12-29)
24. An answer to a treatment is yes, no or not yet («يفكّر فيه»). What is not yet decided stays offered until the last day and keeps its chart record; an answer never needs every treatment.
25. «ردود جديدة من التطبيق» shows the patient's phone beside each answer, so that reception calls without opening the file.

## Edge cases
- Two members change one plan: the later save answers 409 with the current version.
- A treatment is switched off in the list: open plans keep it; new ones do not offer it.
- A branch switches a currency off: refused while an accepted treatment in it is not done, or a plan's invoice in it is not paid, and the screen says which; otherwise it could not be collected.
- The dentist leaves: the plan stays readable, acceptances stand, another dentist takes it over.
- Two charts are merged: plans move to the kept one. A treatment planned in both is shown to the dentist, not joined.
- `pack.dental` is lost: plans stay readable, printable and can be collected; nothing new is written.
- An app too old for plans does not list them and shows the rest of the file.

## Permissions
| Key | Grants | Default |
|---|---|---|
| `clinical.notes.view` (exists) | read plans; prices also need `billing.view` | doctor, assistant |
| `clinical.notes.write` (exists) | write, offer, print, stop what is not charged; dentists only | doctor |
| `billing.void` (exists) | stop what is charged (B-02b 17) | owner, accountant |
| `clinical.release` (exists) | send to the app | doctor |
| `dental.plans.view` (new) | the reduced view of criterion 22, printing the offer | receptionist, owner, accountant |
| `dental.plans.accept` (new) | record the patient's answer | doctor, receptionist, owner |
| `billing.setup.manage` (exists) | treatment list, prices, length of an offer | owner |
The issued offer holds prices, so opening or printing it needs `billing.view` beside A-08's keys, on the timeline and in «أوراق اليوم» too. «مرضاي فقط» applies as to visits. Support reads, marked and audited. The new keys change the permission model: their pull request waits for the owner's click.

## Money, abuse and privacy
Money as A-06: `bigint` minor units, no floats. Every table: `tenant_id`, FORCE RLS, isolation case, a row in the clinic's export. Offered versions and answers are append-only. Signatures are encrypted as A-08's. Treatments, teeth, prices and names never reach logs, URLs, signals, pushes or audit rows. Answers from the app are rate-limited and carry the account, the person and the device. Synthetic data only.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–3 | Table-driven tests of which treatments fit a record; API tests: no price, no plan |
| 4–9 | API tests of plans, takeover, one open plan per record, alternatives; property test: spread discounts add up in each currency |
| 10–13, 15, 24 | Table-driven tests of every state of the table and of which records are free; API tests: price list changed after acceptance, last day, new version keeps answers, extraction of a planned tooth |
| 14 | Print goldens, colour and grey: one page, two pages, two currencies, alternatives |
| 16–21 | API tests of each refusal, another adult, a child turning 18, an unproven phone, a repeat, withdrawal; isolation for clinic and account; widget tests; journey from sending to answer (emulator, local) |
| 22, 23, 25, Permissions | Route matrix; a test that reception's answer holds none of the excluded fields; booking journey |
| Screens | Drawings and contract approved; each contract row has a contract test; built screens compared with the drawings |
| Words | A real dentist reads the treatment list before `pack.dental` is given to any clinic (OD-17) |

## Screens
Clinic web (laptop, 10-inch tablet):
- **«الأسعار والخدمات»**: dental details, picking from Shifa's list, many prices at once; empty, no price, switched off.
- **«الخطط»** beside «الأسنان» in the visit and on the chart: none, several, draft, offered, partly accepted, expired, stopped, read only, no prices, conflict, loading, error, no permission.
- **The plan**: phases, alternatives, discounts, totals; making it from the chart; choosing a treatment.
- **The patient's answer**: by treatment, signature, spoken, guardian. **Print**: preview, issued.
- **Sending** in «ما يراه المريض»: preview, sent, answered, changed since, withdrawn, no account.
- **Reception**: reduced plan, booking, «ردود جديدة من التطبيق» (its count on the home page).

Patient app (phone, small phone, large text, dark): **«خطة العلاج»** in «ملفي»: offered, choosing an alternative, last page, accepted, partly done, expired, newer version, withdrawn, read only for another adult, offline, error.

## Out of scope
Ready-made plans to reuse; reports of acceptance (B-09); sending by WhatsApp; the patient's balance and installments in the app; online payment.

## Decisions taken by Claude
The cut in three. An offer that is valid until a day, with every price in its own currency, stands for the «rate guaranteed until» of BIL-16 and DEN-30: no exchange rate is promised. Alternatives live inside one plan. An assistant writes no plan. The list of treatments is seen only with `pack.dental`, so a dentist's trial comes before it.

## Open questions
None.
