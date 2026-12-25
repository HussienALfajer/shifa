# TimeButton

One free time on a patient's page: free, chosen, or taken meanwhile.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- For the nearest times on the doctor's page and the times of a day in the booking steps, in a grid.
- For staff use SlotPicker.

## Look
44 px high. Chosen it is filled in the brand colour; taken meanwhile it is dashed, muted and struck through.

## Behaviour
A link with `href`, a button with `onClick`, a time to read with neither (booking by phone).

## What you provide (design system)
`time`, `state`, `label`, `href`; in code `onClick`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-on-primary`, `shifa-size-control-md`.
