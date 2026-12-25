# BookingSteps

Where a patient stands in a booking: a bar for each step and the step in words.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- At the top of every step of a short path that goes one step at a time.
- Not for tabs, nor for progress that has a percentage.

## Look
Four thin bars, the finished ones and this one in the brand colour, and «الخطوة 2 من 4: لمن الموعد» under them.

## Behaviour
None. The words carry the meaning; the bars are hidden from a screen reader.

## What you provide (design system)
`step`, `label`, `total` (4 by default).

## Tokens
`shifa-color-brand-primary`, `shifa-color-border-default`, `shifa-color-text-muted`.
