# VitalTile

One vital sign of a visit: its value, whether it is out of the usual range, and its last values as a line.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetAlertChip`; on its screen `A07Visit`, slice A-07-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- The vital signs of a visit, in a grid of tiles; the summary of a chart.
- Not for typing a value (DecimalField) or a chart of many days (UsageChart).

## Look
A muted label, the value large and left to right with its unit, and a mark. High and low have an amber edge and a badge with the word and an arrow. «—» stands for not measured. Under them a small line of the last five values, the newest marked, and what it covers.

## Behaviour
No interaction. A screen reader hears the value with its unit, the mark as a word and the numbers of the line.

## What you provide (design system)
`label`, `value` (text or null), `unit`, `mark`, `range`, `trend` (oldest first), `meta`. In code the line alone is `Sparkline`.

## Tokens
`shifa-color-status-warning-border`, `shifa-color-status-warning-bg`, `shifa-color-border-default`, `shifa-color-text-muted`, `shifa-color-brand-primary`.
