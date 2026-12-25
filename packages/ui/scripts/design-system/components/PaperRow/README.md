# PaperRow

One paper of a doctor's verification, its state in words and the one action that state allows.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- On «توثيق حسابي», one for the identity, the degree and the licence.
- For a patient's files use UploadRow.

## Look
A dashed box while empty, an amber box when returned. A picture or a paper icon, the title, one muted line, then a badge and a button; on a phone they go under the words.

## Behaviour
A change of state is announced once. A paper already sent is never shown again: `thumbnail` is only what was chosen on this device.

## What you provide (design system)
`title`, `state`, `detail`, `note`, `thumbnail`, `disabled`, `readOnly`; in code `onPick`.

## Tokens
`shifa-color-status-warning-bg`, `shifa-color-status-warning-border`, `shifa-color-border-strong`.
