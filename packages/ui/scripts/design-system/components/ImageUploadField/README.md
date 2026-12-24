# ImageUploadField

One picture that a paper carries, the clinic's logo or a doctor's signature or stamp: how it looks, and the buttons to choose, change and remove it.

Coded from the sheet the owner approved on 2026-12-23 (Shifa Screens · Clinic web, page "Proposals", `A08SheetComponents`; on its screens `A08Branding` and `A08MyPrint`, slice A-08-01; spec A-08 criteria 29 and 30), tested in Arabic RTL and English LTR, light and dark, both densities and at 358 px.

## When to use
- The logo in «هوية العيادة والطباعة», the signature and the stamp in «طباعتي».
- Not for the files of a chart (UploadRow, AttachmentThumb).

## Look
A bordered card: the picture in a box, on white paper in either theme, then its name, a hint, and the buttons. A refused file turns the edge red, with an icon and words that say what to do.

## Behaviour
Without a picture there is one button; with one, change and remove. The start of an upload is announced once, not each percent. Read only or offline, the picture stays in sight and the buttons are off. A faint picture is allowed: say so beside the field.

## What you provide (design system)
`label`, `hint`, `value`, `state`, `progress`, `error`, `words`; in code the callbacks `onPick` and `onRemove`, and `accept`.

## Tokens
`shifa-color-bg-surface`, `shifa-color-bg-surface-raised`, `shifa-color-scan-bg`, `shifa-color-status-danger-fg`, `shifa-width-24`, `shifa-width-37-5`.
