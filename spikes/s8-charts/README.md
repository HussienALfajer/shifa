# Spike 0.3-S8: charts tried by doctors

Throwaway code for [spec 0.3-S8](../../docs/specs/spikes/0.3-s8-charts.md): the dental chart and the perio exam, later the skeleton chart. Invented patients only; nothing is saved.

| Part | What it is |
|---|---|
| `prototype/src/art/` | The teeth as numbers: 26 teeth of the right side in millimetres (`shapes.ts`), turned into outlines, surfaces and the mirrored left side (`tooth.ts`) |
| `prototype/src/dental/` | What a mouth holds and what may be recorded (`model.ts`), the whole-mouth chart, the panel of the chosen tooth, the bridge |
| `prototype/src/perio/` | The order of the sites and the computed values (`model.ts`), the grid and the entry screen |
| `prototype/test/` | Run by hand: `pnpm --filter @shifa-spike/s8-charts run test:spike` |

Try it: `pnpm --filter @shifa-spike/s8-charts dev`, then http://localhost:5190.
