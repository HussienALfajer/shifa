# PDF service (Gotenberg)

Status: current · Spec: [A-08](../specs/clinical/A-08-prescriptions-reports-printing.md) criteria 22, 23, 44 · Decisions: [ADR-0058](../adr/0058-issued-documents-printed-and-kept-from-one-template.md), [ADR-0034](../adr/0034-arabic-output-and-name-search.md) · Slice: [A-08-04](../slices/A-08-04-printing-and-reception-list.md)

Every issued document is kept as an encrypted PDF. Gotenberg turns the page of `@shifa/print-templates` into that PDF; the API encrypts it and keeps it in Garage ([file storage](file-storage.md)). Browsers print without it.

## Run it locally
| Command | What it does |
|---|---|
| `pnpm pdf:up` | First run: writes `infra/pdf/.env` (git-ignored, mode `0600`) with a random password, never printed. Starts Gotenberg on `127.0.0.1:3310` and names the three keys to add to `apps/api/.env`: `PDF_URL`, `PDF_USERNAME`, `PDF_PASSWORD`. |
| `pnpm pdf:down` | Stops it. It holds nothing. |

All three keys or none. Without them the API starts, documents are issued and printed, and their copies wait as `pending`; copies also need the `STORAGE_*` keys. Tests of the templates start their own Gotenberg with Testcontainers; the API's tests use a stand-in.

## When copies stay `pending`
1. The API's log says `no copy made` with the document's id, the number of attempts and the cause (`the PDF service answered 401`, `did not answer`); never a name or a drug.
2. Once the cause is gone, copies follow by themselves: within the hour, or at the clinic's next issue, opening or print. After a restart of the API only the latter: a clinic that does nothing waits until its next act.
3. Rows still owed: `document_pdf` with `file_id is null`; `next_attempt_at` says when.

## Production notes
- **Network:** internal only, no published port and no route out. The proxy forwards nothing to it.
- **Secret:** `PDF_PASSWORD` in the host's secret store.
- **Room:** about 0.5 GB, limited to 1 GB; it makes 2 to 6 PDFs a second (spike S3).

## Changing it
- **Image or flags:** change the tag and digest in `infra/pdf/compose.yml` and `packages/print-templates/test-harness/gotenberg.ts` together (a test compares them; CI pulls the first), use an image at least 24 hours old, then look at the goldens.
- **Goldens:** `packages/print-templates/test/goldens`, one picture per page and case. After an intended change run `pnpm --filter @shifa/print-templates goldens` and look at every changed picture against the approved sheets.
