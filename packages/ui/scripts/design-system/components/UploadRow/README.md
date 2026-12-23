# UploadRow

One file on its way to a patient's chart: what it is, how far it got, and what can be done about it.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetUpload`; on its screen `A07Attach`, slice A-07-01; spec A-07 criterion 22), tested in Arabic RTL and English LTR, light and dark, both densities and at 358 px.

## When to use
- The files chosen in «إضافة مرفق», and the photo of an expense.
- Not for a file already in the chart (AttachmentThumb).

## Look
A small picture or a file icon, the name left to right with its end always in sight, what the file was and what it became, a bar while it moves, the state in words, and the actions at the end. A refused or failed file has a danger edge, an icon and words; a file waiting on the device a dashed edge. A cut connection turns the bar amber and says where it goes on from.

## Behaviour
`failed` offers «أعد المحاولة»; a ready picture can be turned a quarter; the last button removes the file, or stops it while it uploads. The state is announced once, not each percent.

## What you provide (design system)
`fileName`, `state`, `size`, `resized`, `pages`, `progress`, `message`, `thumbnail`; in code the callbacks `onRetry`, `onRemove` and `onRotate`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-alert-warning-solid`, `shifa-color-status-danger-border`, `shifa-color-status-danger-fg`, `shifa-color-status-success-fg`, `shifa-color-border-strong`, `shifa-color-bg-surface-raised`.
