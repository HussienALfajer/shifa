# VolumeSlider

How loud the calls are, from 10 to 100, or how much one screen differs from the rest.

Coded from the voice-calling sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A10SheetComponents`, slice A-10-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- The general volume, the volume of a time of the day, a screen's correction (`min` -50, `max` 50).
- Not for a number that must be exact: use NumberField.

## Look
A track that fills from the reading start, a round thumb, the number beside it. A correction shows its sign.

## Behaviour
The browser's own range field: the pointer, the arrow keys, Home and End. It moves in tens.

## What you provide (design system)
`label`, `defaultValue`, `min`, `max`, `step`, `disabled`; in code also `value` and `onValueChange`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-border-strong`, `shifa-color-bg-surface`, `shifa-color-border-focus`.
