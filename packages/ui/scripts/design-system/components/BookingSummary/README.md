# BookingSummary

The time a patient chose, over every step, with how long it is still kept.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- In the booking steps after a time is chosen, until it is confirmed.
- In place of the count give `endsAtTime` where the patient waits for someone else.

## Look
A lightly tinted box: the time in bold, the doctor and type under it, a clock with «محجوز لك 4:35», and «غيّر» at the end. Under a minute the count turns to the warning colour and says «بقي 0:48».

## Behaviour
Counts by itself. A screen reader hears it at five minutes, at one minute and at the end, not each second.

## What you provide (design system)
`title`, `detail`, `secondsLeft` (drawn standing still), `endsAtTime`, `fixed` (no button); in code `endsAt`, `onPhase`, `onChange`.

## Tokens
`shifa-color-selection-subtle`, `shifa-color-status-warning-fg`.
