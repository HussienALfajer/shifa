# SignPad

The box a patient signs in with a finger, a pen or a mouse.

Coded from the treatment plans the owner approved on 2026-12-29 (`design/screens/dental-plans`, slice B-02-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Where a person says yes in their own hand: a plan with its prices, a consent before a treatment.
- Not alone: beside it stands a way that needs no drawing (an answer confirmed in words).
- Not for a doctor's signature on documents: that is an image kept in the settings.

## Look
A wide white box with a dashed line to sign on, whose signature it is under it, and a quiet button that clears it.

## Behaviour
One finger draws; a second one draws nothing. It keeps strokes in the box's own units, never a picture. Clear it when what is signed for changes: a signature stands for what the person saw.

## What you provide (design system)
`label` and, for a signed one, `value`; in code also `onValueChange`.

## Tokens
`shifa-color-bg-surface`, `shifa-color-border-strong`, `shifa-color-text-default`, `shifa-color-text-muted`.
