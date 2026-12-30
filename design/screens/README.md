# Approved screen drawings

A copy of the boards of the design canvases, so that both of the owner's Claude accounts have them whoever owns the canvas ([ADR-0070](../../docs/adr/0070-approved-drawings-copied-into-the-repository.md), [handover](../../docs/handover.md)). They are what the owner approved, not the product: where a built screen differs, its slice file says why. Synthetic people only; phone numbers were changed to the synthetic range when the boards were copied.

| Folder | Canvas | State |
|---|---|---|
| `patient-app/` | Shifa Screens · Patient app | Complete, as of 2026-12-24 |
| `clinic-web/` | Shifa Screens · Clinic web | Complete, as of 2026-12-28; `boards.md` lists the boards by page |
| `admin-web/` | Shifa Screens · Admin web | Complete, as of 2026-12-28; `boards.md` lists the boards by page |
| `dental-chart/` | None: pictures of the working prototype of B-01, clinic web and patient app | Complete, as of 2026-12-28; its `README.md` says what each shows |
| `dental-plans/` | None: pictures of the working prototype of B-02, clinic web, admin web and patient app | Complete, as of 2026-12-29; its `README.md` says what each shows |
| `dental-care/` | None: the working prototype of B-03 itself, clinic web, admin web and patient app | Complete, as of 2026-12-31. No pictures: the machine had no browser; its `README.md` says how to open each state |
| `generators/` | Scripts that wrote the boards of A-09, A-11a and A-11b, both apps | History. Their paths point to a machine that is gone; read them for the texts and states |

The Design System, Guide and Components canvases are not copied: `pnpm design-system:build` and `packages/ui` hold the same content.

## Bringing a copy up to date

- A canvas that only the account's owner wrote in: read its files with the artifact tools and save them here.
- A canvas that people outside the organization were invited to is not served in bulk. The owner exports it: Share, Export, More formats, the project's source files (ZIP), and attaches the ZIP to the conversation.
- Keep `*.dc.html`, `canvas.json` and the folders of the specs. Leave out `ds/` (generated), `_runtime/` (not ours) and the `data-dc-design-system-vars` style block that the export puts into each board: it repeats `ds/shifa/tokens.css`. Change phone numbers to the synthetic range; `scripts/test/no-real-phones.test.mjs` checks the ones written with `+` or a leading zero, not those in `wa.me` links.

## Looking at a board

A board needs `ds/shifa/` (from `pnpm design-system:build`) beside it and the canvas runtime, served as `support.js` (`_runtime/support.js` in an export), which is not ours to commit. Without them, read the board: its texts and states are plain HTML and data.
