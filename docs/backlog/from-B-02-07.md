# Backlog: from B-02-07 (charging, agreements, reductions, the server)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · The A5 page of an invoice does not say its reductions (`InvoicePrint.reduced` carries them): total, paid and balance do not add up on a reprint of a reduced invoice. · With the screens of B-02-08, before a clinic reduces its first invoice · B-02-07
- **low** · A treatment of a plan whose kind is not on the chart can only be marked done by naming it in `charge` of another tooth command; nothing on a screen does. · With the screens of B-02-08 · B-02-07
- **low** · A chair line that a review charged above the clinic's limit asks for its reason again when the invoice is issued, as every line does. · If reception finds it a nuisance · B-02-07
- **low** · An agreement of more than 50 treatments in one currency is refused (`invoice_full`) instead of being split over two invoices. · If a clinic meets it · B-02-07
- **low** · «حسابات تحتاج مراجعة» reads every open row of the branches before it cuts to 200, for who may see which chart is decided in code. · When a clinic leaves hundreds of rows open · B-02-07
- **low** · The plan's account hides an invoice of a branch the member does not read without saying so; its sums still count it. · With the screens of B-02-08, one sentence · B-02-07
- **low** · The solid mouth's budget test (`packages/mouth/test/budget.test.tsx`, a press within 200 ms) takes four times the processor of whatever machine runs it: 102 to 170 ms on one machine, 340 ms once on a CI machine about twice as slow, with no change in the package. It needs a measure of the machine itself, not a higher limit. · At its next failure · B-02-07 (PR 424)
