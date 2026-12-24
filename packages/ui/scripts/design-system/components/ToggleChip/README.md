# ToggleChip

A small rounded choice among a few ready ones, or a quick add of something of one's own.

Coded from the prescription screen the owner approved on 2026-12-23 (Shifa Screens · Clinic web, `A08Prescription` and `A08SheetComponents`, slice A-08-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Ready answers beside a field: a dose, how many times a day, a reason.
- `tone="mine"` with a plus: a doctor's favourite drugs.
- Not for a choice of two or three that always holds (SegmentedControl), nor for a mark that is never pressed (Badge).

## Look
A pill, 36 px high, 44 px under a finger. Pressed: a darker edge, a filled ground and a bolder word. One's own: gold.

## Behaviour
With `pressed` it is a toggle that says its state; without it a plain button. Put a set inside a named group.

## What you provide (design system)
`children`, `pressed`, `tone`, `icon`, `disabled`; in code also `onClick`.

## Tokens
`shifa-color-selection-strong`, `shifa-color-brand-primary`, `shifa-color-brand-accent`, `shifa-color-brand-accent-soft`, `shifa-color-border-strong`.
