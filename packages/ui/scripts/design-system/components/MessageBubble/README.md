# MessageBubble

A message as it reaches the patient.

Coded from the messaging sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A09SheetComponents`, slice A-09-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Under a text that is being edited, before sending a message by hand, and for a message that went out.
- Not for a chat: Shifa keeps no conversation.

## Look
A green-tinted bubble with a square corner at the line's start, on a sunken pane; the hour at its foot.

## Behaviour
The text is shown as given, with its line breaks. A sample says that its data is a trial (`note`).

## What you provide (design system)
`text`, `time` once it went out, `note` over the bubble, `loading`.

## Tokens
`shifa-color-status-success-bg`, `shifa-color-bg-surface-raised`.
