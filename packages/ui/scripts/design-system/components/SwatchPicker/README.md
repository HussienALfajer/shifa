# SwatchPicker

The colour of an appointment type «اختيار اللون»: one of the eight fixed booking palette colours.

Coded from the sheet the owner approved on 2026-11-30 (Shifa Screens · Clinic web, page "Proposals", `A04SheetSwatchPicker`, slice A-04-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- «أنواع المواعيد»: a type's colour, which its calendar blocks take.
- Not for any other colour: the clinic's theme has its own setting, and no colour outside the palette is offered.

## Look
A label, then the eight swatches in four columns (two when narrower than 400 px), each in its booking colour with its name written on it (فيروزي، أزرق، نيلي، برقوقي، وردي، كهرماني، زيتوني، رمادي) and, at its end, how many types use it; a colour may repeat. 44 px swatches, 32 compact. The chosen swatch has a thick ring in the focus colour and heavier text. Disabled swatches are faded. A hint line under them.

## Behaviour
A radio group named by its label; each swatch a radio named by its colour and count («برقوقي، يستعمله 2»), so the choice never rests on seeing the colour. One Tab stop (the chosen colour, else the first); the arrows of the reading direction move and choose, Space chooses. Disabled (a support session) takes no choice.

## What you provide (design system)
`label`, `hint`, `defaultValue` (`teal`, `blue`, `indigo`, `plum`, `rose`, `amber`, `olive`, `slate`), `counts`, `disabled`. On a board the choice stays local.

In code: `value` (null for none yet) and `onValueChange(hue)`; `BOOKING_HUES` lists the colours in order.

## Tokens
`shifa-color-booking-*-bg`, `-fg`, `-border`, `shifa-color-border-focus`, `shifa-size-target-min`, `shifa-size-control-sm`, `shifa-shape-radius-input`.
