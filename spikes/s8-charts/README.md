# Spike 0.3-S8: charts tried by doctors

Throwaway code for [spec 0.3-S8](../../docs/specs/spikes/0.3-s8-charts.md): one screen for the teeth and the gums, one for the skeleton. Invented patients only; nothing is saved.

| Part | What it is |
|---|---|
| `prototype/src/art/` | The teeth as numbers: 26 teeth of the right side in millimetres (`shapes.ts`), turned into outlines, surfaces and the mirrored left side (`tooth.ts`) |
| `prototype/src/dental/` | What a mouth holds and what may be recorded (`model.ts`), the side view of a tooth on the tools, the bridge |
| `prototype/src/perio/` | The order of the sites and the computed values (`model.ts`), typing an exam (`use-entry.ts`), the words |
| `prototype/src/jaw/` | The solid mouth, drawn with three.js from the same numbers: crowns, roots, gum, bone, marks, the probe, the two poses (open to record, closed to explain) and the two moods (light, dark) |
| `prototype/src/mouth/` | The screen: recording, the gum exam, explaining to the patient, the walk through the screen |
| `prototype/src/skeleton/` | The skeleton chart: the places (`regions.ts`), what is recorded (`model.ts`), the solid (`solid.ts`, `body.ts`, `stage.ts`), the screen, the patient's words (`patient.ts`) |
| `bones/build.py` | Makes the solid skeleton from BodyParts3D (CC BY 4.0, see `prototype/src/skeleton/art/SOURCE.md`) |
| `prototype/test/` | Run by hand: `pnpm --filter @shifa-spike/s8-charts run test:spike` |

Try it: `pnpm --filter @shifa-spike/s8-charts dev`, then http://localhost:5190.
