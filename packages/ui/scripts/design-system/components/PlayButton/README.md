# PlayButton

Listens to one sound or a whole call, and stops it.

Coded from the voice-calling sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A10SheetComponents`, slice A-10-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Beside a phrase, a chime or a sound pack; `size="lg"` for a page's main listening.
- Not for testing a screen's own sound: that is a plain Button, because the sound comes from the screen.

## Look
A bordered button with a triangle, or a square while it sounds. While it sounds its edge is green and a line fills along its foot.

## Behaviour
Press to listen, press again to stop. The line lasts as long as the sound and stands still under reduced motion.

## What you provide (design system)
`playing`, `durationMs`, `size`, `disabled`, `label`, `subject`; in code also `onPlay` and `onStop`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-selection-default`, `shifa-color-border-strong`, `shifa-color-bg-surface`.
