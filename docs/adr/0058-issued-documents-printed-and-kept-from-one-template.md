# ADR-0058: Issued documents are printed by the browser and kept as a PDF from one template

Status: Accepted (by Claude under the owner's delegation for A-08, 2026-12-24; pending owner confirmation) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Relates to: [ADR-0034](0034-arabic-output-and-name-search.md) (Gotenberg, Vazirmatn; amended here on page headers), [ADR-0021](0021-supporting-services.md), [ADR-0054](0054-patient-files-encrypted-in-the-api.md) (files encrypted in the API), OD-261, OD-264

## Context
Spec A-08 wants an issued prescription or report printed at once, also while a service is down, and kept as an encrypted PDF that never changes (criteria 22 to 27). A page says «صفحة 1 من 2», and one that goes on says «يتبع في الصفحة 2» under its last drug (criterion 44). ADR-0034 chose CSS page-margin boxes for page numbers; they cannot know which drug ended a page, and Chromium draws them only outside the content area that pre-printed paper reserves for the clinic's own letterhead. The page also carries a signature and a stamp, which nobody but their doctor may open.

## Decision
- **One package, `@shifa/print-templates`,** turns frozen content (`PageData`) into one HTML page. The browser prints that page; the server sends the same page to Gotenberg. It reads no chart and takes no address.
- **Pages are laid out by a small script inside the page,** not by the browser's page breaks: the same constant in both places. A drug line is never split, every page repeats the header and the patient, and the last page holds the signature with at least one line (unless long advice in large text on pre-printed paper leaves no room). A block taller than a page makes its page taller; nothing is cut. This replaces ADR-0034's margin boxes for issued documents.
- **The page's own policy** (`Content-Security-Policy` in the document) allows that script by its hash, the fonts and pictures it carries, and nothing else. All text is escaped.
- **Pictures travel inside the answer** that prints a page, as small PNGs made for their size on paper (`data:` URLs). No route opens a signature or a stamp to anyone but its doctor, and a support session is sent neither. A screen gets the signature and the stamp in a third of the dots and on white: who reads a document may not have the right to print it.
- **The PDF is made after issuing,** by a worker in the API process, one clinic at a time under that clinic's own row-level security. The row that owes a copy is written in the issuing transaction. A process takes it with a two-minute lease; a failure waits 1, 2, 4 … 60 minutes. The clinic's next issue, opening or print also starts the worker. Issuing and printing never wait for it.
- **The copy is always the original.** «نسخة» and «ملغاة» describe a print. A cancelled document's PDF is made when it is asked for, with the mark, and is not kept.
- **Gotenberg 8.40.0,** pinned by digest, on the internal network with no way out: uploaded files only, the Chromium routes alone (the API calls HTML to PDF), basic auth, read-only file system. It stores nothing. Whoever holds the password on that network could ask it for another job's temporary files, so the API alone gets it.
- **A second print is a copy** once ten minutes have passed since the first, or when another member prints (a paper jam is not a copy). A repeated command answers its page within those ten minutes only. What is recorded is that a print was asked for: no browser says whether paper came out.

## Consequences
- With the PDF service down or not set up, doctors issue and print as always, and `storedCopy` stays `pending`.
- A restart loses nothing: owed copies are rows. A clinic that does nothing after a restart gets its copies at its next act.
- The browser's print and the kept PDF can differ by the browser's version only; goldens compare the server's.
- The apps' future content policy must allow `data:` pictures and the print page's script by its hash ([backlog](../backlog.md)).
- Changing a template that has issued documents means a new template version, since a cancelled document is drawn again from its frozen content.

## Alternatives considered
- **CSS margin boxes** (ADR-0034): no «يتبع», and nothing repeats the patient.
- **Printing the server's PDF:** one source, but no print while the service or the line is slow.
- **A queue service for the PDFs:** another service to run for a few documents a minute.
- **Signed links for the pictures,** as attachments have: a link opens a signature outside its page for five minutes.
