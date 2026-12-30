# Backlog: from B-02-08 (charging, agreements, stopping and the review list, the screens)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · The teeth of an invoice's line are read from the work as it is now (`teethByLine`), not as it was issued: a bridge with one unit taken back names two teeth on a line of three units, a line of units above an agreement names every tooth of its work, and a voided invoice whose lines were opened again names none. Keep them on `dental_charge` when the line is made. · With the next migration of the dental tables · B-02-08, reviewer and security review
- **low** · The printed page of an invoice does not name the teeth of its lines, which the screen does. · If a clinic asks for it · B-02-08, critic
- **low** · A row «impossible» of the review list does not say why («قُلع السن …، والعلاج محسوب في اتفاق تقسيط»), as its drawing does: the contract has the cause alone. · When the contract of the list is next changed · B-02-08, critic
- **low** · The words a dentist typed for stopping a charged treatment are in `invoice_reduction.csv` of an export made without the clinical right, as they are on the invoice. A usual reason could be kept as a code there and the typed words on the plan alone. · With the owner's answer to OD-346 · audit of B-02, security review
- **low** · «مدفوع مقدمًا» counts by the lines the money was put on, so with one treatment of an agreement done and another not, it can be more than what was paid above the work done (33 dollars where 13 are ahead). The stop itself gives back the right sum. Say it from paid less done, or explain it. · When the account of a plan is next changed · audit of B-02, walk of the demo
