# MapBox

The frame a map stands in: a button until the person asks for it, then the map with its credit.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- On the clinic's and the doctor's public pages, and where the owner puts the branch's pin.
- The address always stands in words beside it.

## Look
A raised box with a thin border; the opened map is half as high again. «© OpenStreetMap» stands at the foot, as its licence asks.

## Behaviour
Nothing is loaded before the button is pressed: many patients pay for each megabyte.

## What you provide (design system)
`label`, `open`, `askLabel`, `note`, `tall`; in code `ask` and the app's own map as `children`.

## Tokens
`shifa-color-bg-surface-raised`, `shifa-color-border-default`.
