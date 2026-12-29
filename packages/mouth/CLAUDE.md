# @shifa/mouth

The drawing of the dental chart (B-01-04): the solid mouth (three.js, the approved one) and the flat one (SVG), one interface (`src/props.ts`). The rules of the chart are `@shifa/dental-chart`'s; the card, the picker, the legend and the marks are `@shifa/ui`'s.

## Rules
- Both drawings take the same records (`marksOf`, `signsOf`) and give the same presses. A change of what is drawn goes into both, and into the enlarged tooth (`ToothPicture`).
- Nothing is told by its colour alone: a filling is plain, decay spotted, a plan striped or dashed, and the tooth's button says it in words (`toothLabel`).
- The shapes of the teeth are `@shifa/tooth-art`, shared with the paper (`packages/print-templates/src/mouth-drawing.ts`), and what lies on a tooth (`marksOf`) is `@shifa/dental-chart`: a change of the flat drawing goes into the paper too.
- three.js is imported only by `src/solid/mouth-stage.ts` and what it needs; `mouth-solid.tsx` asks for it with `import()`. Its chunk keeps the name `mouth-stage`: the service worker leaves it out by that name (`packages/web-shell/src/vite/service-worker.ts`). `test/loading.test.ts` holds this.
- This package never imports `@shifa/ui`: the marks come in as `pieces`, or the two would depend on each other (the stories of `@shifa/ui` show this one).
- `useDrawing()` chooses. No WebGL, a lost context or a part that did not load: flat. A person's wish (`shifa.mouth.drawing` on the device) wins over "slow" (`shifa.mouth.slow`), never over missing WebGL.
- The sheet is light in both themes (`data-theme="light"`), and so are the marks beside it.
- Plain CSS in `src/mouth.css`, on token variables: nearly every rule is about what lies over a picture.
- `src/told/` is the mouth explained to a patient (`ToldMouth`: solid with a flat stand-in), on a stage of its own (`src/solid/told/`, also behind `import()`); it takes ready words and marks, and writes nothing. `src/patient/still-mouth.tsx` draws what the patient's app shows from the server's copy: no FDI numbers on the drawing, no clinical signs.
- **The still picture** (B-01-08): `src/still/bake.ts` takes the solid mouth apart into parts (jaws, paints, a mask per place), `scripts/still.mjs` writes them to `packages/shifa_ui/assets/mouth/*.bin`, and two renderers put them together the same way: `src/still/draw.ts` here and `lib/src/widgets/mouth/still_jaw.dart` in `shifa_ui`. A change of one goes into the other. After a change of the solid mouth's shapes or materials run `pnpm --filter @shifa/mouth exec node scripts/still.mjs` (a few minutes, Chromium) and look at the goldens; nothing notices by itself that they are old.
- What is made for one mouth (materials, listeners, copies on the graphics card) goes in `end()`. The shapes of the crowns are kept for the next mouth.
- What takes long while a mouth is built `yield`s (`Steps`), so that the page answers. Records can change meanwhile: `mend()` lays again what does not fit.

## Tests
- `pnpm --filter @shifa/mouth test` (node), `test:browser` (Chromium, drawing on the processor: slow, one file at a time; the step `mouth-browser` of `verify`).
- Without a graphics card the solid mouth always reports itself slow. To keep it, set the wish `solid`, or pass `drawing="solid"` and ignore `onFail`.
- See it: `pnpm --filter @shifa/ui storybook`, Components/Mouth.
