# Dental plans

Status: Living · Last updated: 2026-12-29 · Owner: product owner
Sources: [B-02a](../specs/dental/B-02a-treatments-and-plans.md), [screen contract](../specs/dental/B-02-screen-contract.md), slice [B-02-02](../slices/B-02-02-plans-core.md)

How treatments, plans, offers and answers are stored, priced and written: `packages/dental-plans` (the rules), the dental details of `service` (module `billing`), six tables and the API's module `dental-plans`. The rules themselves are in the spec.

**Treatments.** A dental treatment is a row of `service` with `dental` (jsonb, shape in the contracts): ready key, what it fits on the chart, teeth, what it is counted by, minutes, lab, kind of consent, English name, the patient's words.
- `service.price_minor` may be null only where `dental` is not (database check). An unpriced service is in no list that charges, books a price or shows one to the public; once priced it never loses its price.
- Shifa's ready list is code (`READY` in the package), not a table: a clinic's copy is its own from the moment it is picked. One unique index keeps a ready treatment picked once.

**What stands in which table.**

| Table | Holds | Changes |
|---|---|---|
| `dental_plan` | patient, branch, dentist, name, `draft`, how many times it was offered (`offered`: the latest offer has that number), `version`, `answers_version`, the stop | yes |
| `dental_plan_item` | one row per treatment that was ever offered: the terms in force (`offer_item_id`), its place, `answer`, `cancelled_at`, `dropped_at`, `done_on` | yes |
| `dental_offer`, `dental_offer_item` | a numbered version: last day, document, discounts and who approved them; the frozen terms of each treatment it asks about | never |
| `dental_answer`, `dental_answer_item` | one act of the patient: when, on which offer, how, who recorded it, guardian, signature file; one value per treatment | never |

`draft` (jsonb) is what is not offered yet: phases, treatments (service, records, count, phase, discount, choice), discounts on totals and an approval above the limit. It holds **no price**: a draft is priced from the branch's list each time it is read, so it cannot show an old one. The treatments keep their id from the draft to the offers.

**Terms, settled and asked.** A treatment is *settled* when its answer is yes: accepted, or done. Settled terms never change; the draft of an offered plan does not hold them, and to change one it is stopped and another is added. An answer that comes while a draft waits changes the draft with it: a yes takes the treatment out, a yes taken back puts it in again. Offering asks about the rest:
- While the offer a treatment stands in is in force, its unit price holds as long as it keeps its service. After that offer's last day it is priced anew (a 11, 12).
- The same service, records, count, price, own discount and choice, with its offer in force: its answer stays. Changed, new, after the last day, or sent with `again` («أعد عرضه على المريض»): the answer is open again. Of a place where one choice is settled nothing else is asked.
- A treatment the new version leaves out is `dropped`: gone from the plan, kept in its offers.
- An expired plan without a draft is offered as it stands, with what nobody answered, at the prices of that day; until then the read says what that would be (`renewal`).
- A refused treatment nobody changed or asks again is not asked: it goes on in the plan at the terms it was refused at.
- `seen[]`, the price the member saw for each treatment that is asked, every choice among them, must equal the server's; otherwise 409 `stale`. So a price changed a moment ago is never offered unseen.

**States** are computed, never stored: from `answer`, `done_on`, `cancelled_at`, the stop, the last day of the offer the treatment stands in, by the branch's day, and the chart. A treatment, first that fits: done · cancelled (taken off, or the plan stopped) · declined · impossible (a planned record of it ended otherwise than by being carried out) · accepted · expired · offered; in a draft: impossible or draft. The plan: the table of a 10; a plan with nothing left that lives (all cancelled or impossible, none done) reads `stopped`. A changed draft of an offered plan never changes the state.

**Held records** (a 5, 10): `heldRecords(plan)` says which records a plan holds now. A record is free for a plan when no *other* plan of the chart holds it. It is asked under the chart's lock by every write that can take one: create, save, offer, and an answer that turns a freed treatment back to accepted or open. Nothing in the database repeats the rule, since expiry frees records without a write.

**Money.** `bigint` minor units through `@shifa/money`. A treatment: unit × count, less its own discount, less its part of the total's. A discount on a currency's total is shared when offered, by net, over what that offer asks and counts: whole units first and the rest by the largest remainder, so the parts add up exactly and none is larger than its treatment. From then on the part belongs to its treatment, as long as its terms stay: a later version starts with no discount on the total, and a new one is shared over what is asked then. So what a refused or accepted treatment had is never given twice. A choice that is not counted gets the same share of its own price, so taking the other choice does not lose the discount. A discount that is an amount belongs to the currency it was given in; when the list moves the treatment to another, or below the discount, it falls away and the member sees the price without it. The clinic's limit is measured as on an invoice (`discountShare`), per currency, on save and on offering; above it the member needs `billing.discount.above_limit` and a reason code, kept in the draft and then with the offer; it stands for a share up to the approved one, whoever saves or offers.

**Writes.** One transaction, in this order: the command (`clinical_command`, kind `dental_plan`), the chart (`holdChart`; read again until the plan is still of that chart, so a merge that was faster is followed), its mouth (`holdMouth`), the plan (`for update`), the billing setup, then the document's number. B-02b adds invoices after the plan, never before. A repeat answers the plan as it is now. Each write moves `version`; an answer moves `answers_version` too, so reception's page is not stale because a dentist saved a draft, while a dentist who edits on an older answer is told.
- An answer also holds the billing setup row (made first where there is none, then `for share`), which switching a currency off locks: so no answer accepts a currency while it goes off, and `currency_in_use` misses none. It counts every yes that is neither done nor taken off, an impossible one too, since an extraction can be undone. A yes to a currency that is off answers 409 `currency_off`; offering one, `service_off`.
- A yes to one of several choices is a no to the others, said in the same answer; two in one request are `one_of_choice`. Taking a treatment off moves `answers_version`, and a yes to what was taken off or is no longer possible answers `stale`: what the patient signed is not what stands. An answer to a treatment whose own offer is over answers `offer_expired`, whichever offer is the latest.
- The signature travels as strokes (points in a box of 600 × 180), is measured and drawn to a PNG on the server, and stored through the module `files` with its own key (purpose `plan_signature`). The object is written first and the answer's transaction claims it; a refused answer removes it. No route reads it back in this slice.

**Who.** Reading: `clinical.notes.view` and the chart visible, one `dental.chart_viewed` row (`part: plans`); amounts only with `billing.view` in the plan's branch. Writing: the plan's dentist, with `clinical.notes.write` and `billing.view` in its branch, verified with specialty `dental`, and `pack.dental`; another dentist takes the plan over first. Without the pack plans are still read and their papers printed; nothing is written, priced for a plan or answered. An answer: `dental.plans.accept` in the plan's branch and the chart visible, «مرضاي فقط» too; who may not read the notes gets `DeskPlan`, whose type has none of the excluded fields.

**The paper** is a document of A-08 of the kind `dental_offer`, issued in the offer's transaction, with its number as the offer's. `Frozen.offer` holds what is printed: phases, treatments with teeth, amounts, last day; what was accepted before is on it and marked. A preview is the same page without a number. Every route of A-08 asks `billing.view` beside its own key, or `dental.plans.view`. It is neither cancelled nor replaced as a paper: a new version or a stop does that. What is printed after its last day, after a newer version or a stop says so across the page (`OFFERS_PORT`, asked when it is printed).

**Merge.** The plans move with the chart (`dental_plan.patient_id`, `from_patient_id`); the rest hangs off them, and the documents move as they do. Records keep their ids, so each stays held by its own plan and `held[]` names both.

**Seams.** `billing` asks for accepted currencies through `PLAN_CURRENCIES_PORT`, as it does for visits, and never imports this module. `charged`, `appointment`, `consent` and `app` are not in the shapes yet, and nothing sets `done_on`: B-02-04, B-02-07 and B-02-09 add them with what fills them.
