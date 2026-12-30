# Backlog: from B-02-07 (charging, agreements, reductions, the server)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · A treatment of a plan whose kind is not on the chart can only be marked done by naming it in `charge` of another tooth command; nothing on a screen does. · When a clinic plans such a treatment · B-02-07
- **low** · A chair line that a review charged above the clinic's limit asks for its reason again when the invoice is issued, as every line does. · If reception finds it a nuisance · B-02-07
- **low** · An agreement of more than 50 treatments in one currency is refused (`invoice_full`) instead of being split over two invoices. · If a clinic meets it · B-02-07
- **low** · «حسابات تحتاج مراجعة» reads every open row of the branches before it cuts to 200, for who may see which chart is decided in code. · When a clinic leaves hundreds of rows open · B-02-07
- **low** · The solid mouth's budget test (`packages/mouth/test/budget.test.tsx`, a press within 200 ms) takes four times the processor of whatever machine runs it: 102 to 170 ms on one machine, 340 ms once on a CI machine about twice as slow, with no change in the package. It needs a measure of the machine itself, not a higher limit. · At its next failure · B-02-07 (PR 424)
- **medium** · Work under an agreement whose very service stands on an issued invoice of the visit, typed there before the agreement was made: both invoices charge it and nothing is listed. The review list needs a row about a line without work. · Before the first clinic uses agreements · audit of B-02
- **low** · Work of a plan that is undone puts back the line it replaced at the list's price: a discount reception had written on that line alone is not remembered (one on a line of several units is, and so is one of work of no plan). · If reception meets it · audit of B-02
- **low** · A review ended by charging another treatment than the choice of the plan the patient took leaves that choice `impossible` and the plan `completed`: the work is not tied to the choice. · If a dentist asks why · audit of B-02
- **low** · Reception issued the visit type's line on a device without a connection after the agreement was made: the invoice arrives with it. The review list says nothing. · With the medium item above · audit of B-02
