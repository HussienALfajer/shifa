# ChartLegend

What the marks and signs on a mouth mean, each beside its word.

Coded from the dental chart the owner approved on 2026-12-28 (`design/screens/dental-chart`, slice B-01-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Under the mouth, with only what is on it now.
- Its pictures alone (`ChartMark`, `ToothSign` in code) on the mouth, on a surface of the tooth card and in the item picker.

## Look
Marks for what is painted on a tooth, signs in a small frame for the rest. Every one has a shape of its own; the planned ones are striped or dashed. The colour is never the only difference.

## Behaviour
A plain list. The pictures are hidden from a screen reader; the word says it.

## What you provide (design system)
`items`, each with a `label` and a `mark` or a `sign`.

## Tokens
`shifa-color-clinical-finding`, `shifa-color-clinical-existing`, `shifa-color-clinical-planned`, `shifa-color-clinical-bg-crown`, `shifa-color-text-default`, `shifa-color-text-muted`.
