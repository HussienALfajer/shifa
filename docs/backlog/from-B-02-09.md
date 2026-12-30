# Backlog: from B-02-09 (consents, their texts and the locked device, the server)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · The answer to a plan signed at reception asks for a guardian by the app's rule of 18 (`isMinor` in `answers.service.ts`), which takes somebody registered as «17» for an adult; consents use `signsFrom`. The screens of B-02-03 work out the same thing in the browser and must change with it. · Before a clinic records plan answers for children · B-02-09, its review
- **low** · A session that ends while the patient reads (its idle time ran out) leaves the consent «مع المريض» until it is handed over again, attached on paper, refused or cancelled; nothing closes it by itself. · When a clinic leaves some open · B-02-09
- **low** · Cutting the live connections of a handed-over device is best effort: with Centrifugo out of reach the old connection lives until its token ends (five minutes); it carries ids only. · With the next work on realtime · B-02-09, its security review
