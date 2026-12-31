# Safety, examination, root canals, surgery and handouts (B-03): approved screens

The approved screens are the states of the working prototype `spikes/s8-charts/prototype`, mode `care`. The machine they were drawn on has no browser, so there are no pictures here; the prototype itself is the board. Invented patients only. The contract is [B-03](../../../docs/specs/dental/B-03-screen-contract.md); who approved what is in [B-03-01](../../../docs/slices/B-03-01-design-and-screen-contract.md).

To see them: `pnpm exec vite build --mode care` in `spikes/s8-charts/prototype`, then open `dist/index.html`; one state opens at `#case=<its name>`. A build slice compares its screens with these states, and the first one that has a browser adds the pictures.

| States | What |
|---|---|
| `asks*` | «أسئلة السلامة» |
| `before*`, `canal-before`, `surgery-before*`, `root-before` | The page before an operation |
| `exam*`, `joint*`, `wear*` | «فحص كامل», jaw joint, tooth wear |
| `chips`, `file*` | The chips; the cards on the patient's file |
| `tests*` | Tests of the nerve |
| `canal*` | The root canal, its sessions, finishing, stopping |
| `mouth-begun*`, `plan-begun*`, `desk-begun*`, `copy-begun` | «بدأ» on the mouth, in the plan, at reception, in the patient's copy |
| `surgery*`, `root*` | The surgery note; a piece of root |
| `give*`, `desk-papers`, `file-papers` | «تعليمات للمريض»; at reception and on the file |
| `rx*` | Dental prescription templates |
| `own-texts*`, `admin-*` | The clinic's texts; the lists in admin web |
| `phone-*` | The handout in the patient app; `-big` is large text |
