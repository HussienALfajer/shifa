# ReportChart

A report's figures as bars, for one or two series: by doctor, by branch, by day.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A12SheetComponents`, slice A-12-05), tested in Arabic RTL and English LTR, light and dark. No charting library.

## When to use
- `bars`: a few groups compared, each figure written beside its bar.
- `time`: days or months of a period.
- Not for a single count per day with an average (UsageChart).

## Look
One hue. Of two series the first is outlined and the last filled, so it reads in black and white and by colour-blind eyes. One series is filled and has no legend. Time runs from left to right in both directions; the plot is 150 px high with a half line, the longest bar's figure at its top line, and about five days named under it.

## Behaviour
Pressing a bar with rows opens them. In `time` the line above the plot reads the day under the pointer or the keyboard; one Tab stop, Left and Right move between days, Home and End go to the first and last; pressing a day opens the filled series' rows.

## What you provide (design system)
`aria-label`, `kind`, `series`, `items` (`key`, `label`, `values` with `amount`, `text`, `rows`), `topLabel`, `hint`; in code also `onOpen(key, series)`. `amount` only sets a length.

## Tokens
`shifa-color-brand-primary`, `shifa-color-bg-surface`, `shifa-color-border-strong`, `shifa-color-border-default`, `shifa-color-selection-subtle`, `shifa-color-text-muted`, `shifa-shape-radius-mark`, `shifa-width-37-5`.
