# Backlog: from B-02-03 (treatments, plans, offer and answer, the screens)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · The notice that a plan changed on another device does not say who changed it: 409 `stale` carries no name. · When the contract of `dental-plans` is next touched · B-02-03
- **low** · The phases of a plan have the names «المرحلة الأولى»… only; the drawings show «العاجل» beside them and no way to write it. · A dentist asks for it · B-02-03
- **low** · The usual days of an offer are read from the preview of its paper, an audited read of the chart; the screen keeps the number for half an hour. An answer that has it already (`billing/context`) would need no such read. · When that contract is next touched · B-02-03
- **low** · Creating a treatment of the clinic's own takes two requests (the service, then its dental details): closing the dialog between them leaves a service without details, which no screen turns into a treatment. `POST /billing/services` could take `dental`. · When that contract is next touched · B-02-03
