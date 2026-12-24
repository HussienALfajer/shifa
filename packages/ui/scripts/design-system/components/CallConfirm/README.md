# CallConfirm

No screen said that a call was heard: why, what to do, and the recall.

Coded from the voice-calling sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A10SheetComponents`, slice A-10-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- On the queue card and on the doctor's own queue, only while the call is unconfirmed.
- Not in quiet time, while muted, nor where the voice is off: nothing was to be heard.

## Look
An amber box with a crossed loudspeaker, a bold title, one sentence, and the recall beside it or under it on a narrow card.

## Behaviour
It is announced when it appears and takes no focus. It goes with a late confirmation, a heard recall or the next call.

## What you provide (design system)
`text`, `title`, `recallLabel`, `actionPlace`, `actionSize`; in code `recall` with its `onClick`.

## Tokens
`shifa-color-status-warning-bg`, `shifa-color-status-warning-border`, `shifa-color-status-warning-fg`.
