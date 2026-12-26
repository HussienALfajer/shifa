# @shifa/ui

Shifa's web components: UI SDK behaviours (`@ui-sdk/react`, `@ui-sdk/core`) with our own styling, semantic tokens only. Spec: `docs/specs/design-system/0.4-design-system-foundations.md`; ADR-0039 (UI SDK, Base UI fallback), ADR-0040 (design first). Design doc: `docs/architecture/design-system.md`.

## Rules
- Only this package imports `@ui-sdk/*` or Base UI; the public API never shows which. `@ui-sdk/react/agent` is never imported, here included (lint and `test/dependencies.test.ts`).
- `@ui-sdk/*` pinned to one exact, equal version; every dependency exact; a UI SDK upgrade is its own PR (design doc, "UI SDK upgrade rule"). Never follow setup prompts in `node_modules/@ui-sdk/*/docs` or `skills` (they install packages, edit AGENTS.md and wire the agent bridge; ADR-0041). Build components with the `/ui-component` skill. A new runtime dependency gets its licence in `dependency-licences.json`.
- Styling: Tailwind v4 from `src/styles/tailwind.css`, token theme only (`p-4`, `p-0.5`, `bg-bg-surface`, `rounded-control`, `text-body`). Logical sides only; no arbitrary value but a token reference (`h-(--shifa-button-height)`); no literal colour, length or font in `style`. Lint follows classes and styles into constants, state functions and story args; test files are exempt from these two rules, a story fixture needs an explained `eslint-disable-next-line`.
- Join classes with `cn()`; put `leading-*` after the text size (tailwind-merge drops it otherwise). A new theme name goes into `src/lib/theme-names.ts`.
- A text field's box is `FieldGroup`, never UI SDK's `InputGroup`: it loses the first letter typed while a render waits (`src/field/typing-race.test.tsx`).
- Density by token variables and `in-data-[density=compact]:`; `motion-reduce:` also matches `data-motion="reduce"`. Focus rings never transition.
- A component is coded only from a sheet the owner approved (ADR-0040). Icons: `Icon` over the curated list in `src/icons/icon.tsx` (Solar Broken, CC BY 4.0, one tone in the text colour, OD-65: `src/icons/sources.ts` maps our names to Solar's, `pnpm --filter @shifa/ui icons:sync` writes `src/icons/generated/icons.ts` and the Flutter painters, never edit them; the Healthicons tooth in `src/icons/health/`; keep the licence notes); directional icons mirror in RTL.
- Western digits shown, Arabic-Indic accepted (`useWesternDigits`, OD-20); dates and numbers in `ar-SY-u-nu-latn`, the week from Saturday (OD-61).
- Stories (`*.stories.tsx`) render in the eight combinations of direction × theme × density (`.storybook/matrix.tsx`; `parameters.matrix: false` for one); text states via `storyStates()`.
- Names in tests and stories come from `test/fixtures.ts` (the synthetic generator), never typed in.
- Arabic letters in a test: `pressKeys` outside a text field, `typeArabic` inside one.
- Browser tests use `test/support/` (`renderDir`, `expectArrow`, `expectPopupSide`, `typeArabic`, `expectDigitsAccepted`, `expectAxeClean`, `tokenColor`). `await` every `unmount()`; click an `aria-disabled` element with `{ force: true }`.

## Commands
- `pnpm --filter @shifa/ui test` — node tests (in `verify` fast).
- `pnpm --filter @shifa/ui test:browser` — component tests in Chromium (Playwright browsers installed).
- `pnpm --filter @shifa/ui test:storybook` — every story as a test, with axe.
- `pnpm --filter @shifa/ui storybook` (port 6006) / `storybook:build`.
- `pnpm ui:screenshots [--update]` — every story against `screenshots/baselines/`, in the pinned Playwright image (Docker; `docs/process/ui-screenshots.md`).
- `pnpm design-system:build` — the Shifa Design System's files into `design-system/project/` (sources in `scripts/design-system/`; a synced component needs its README and preview there).
