# SoundState

How a waiting-room screen sounds now, in an icon and words.

Coded from the voice-calling sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A10SheetComponents`, slice A-10-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Beside a waiting-room screen's connection: on the screens page and on the queue's strip.
- In code, `SoundResult` is the same chip for what one screen did with one call.
- Not for a screen that is offline: say that with StatusBadge.

## Look
A chip with a loudspeaker. Green: it speaks. Amber: somebody must press the screen. Blue: its sounds are downloading. Neutral: silent on purpose, or unknown.

## Behaviour
Read only. "Heard" means that the device said it played the sound.

## What you provide (design system)
`state`, `percent` with `downloading`, `until` with `quiet` and `muted`, `label` for other words.

## Tokens
`shifa-color-status-success-*`, `shifa-color-status-warning-*`, `shifa-color-status-info-*`, `shifa-color-status-neutral-*`.
