# MessageState

What became of one message: ticks beside a word, or a badge.

Coded from the messaging sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A09SheetComponents`, slice A-09-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Beside a message in a patient's chart, in an appointment and in a list of what was sent.
- Not for a task that waits for a member: that is MessageTaskRow.

## Look
One tick: sent. Two: delivered. Two blue ones: read. A badge for the rest: waiting, not sent, maybe sent, no longer needed, sent by hand, told by phone.

## Behaviour
Read only. "Maybe sent" means that WhatsApp did not answer: nobody sends it again without looking.

## What you provide (design system)
`state`, `reason` under it, `label` for other words.

## Tokens
`shifa-color-status-info-fg` for the read ticks, and the badge's own.
