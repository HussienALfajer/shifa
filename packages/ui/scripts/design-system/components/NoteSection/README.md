# NoteSection

One section of a visit's note: its heading, the text, and the ready phrases that go into it.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetUpload`; on its screen `A07Visit`, slice A-07-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- Each section of the visit's note, one under the other; a signed visit with `readOnly`.
- Not for a short note in a form (Textarea).

## Look
A heading, with an asterisk when it is needed to sign, and «نفس الزيارة السابقة» at its end. After a copy, a dashed blue strip says which visit the text came from. Under the text the phrase chips: the doctor's own in the accent colour with their icon and word, then Shifa's. Signed, only the text stays.

## Behaviour
A chip puts its phrase at the caret. The strip leaves once the text is edited, or with «تراجع عن النسخ». The chips are one Tab stop with the arrow keys.

## What you provide (design system)
`title`, `headingLevel`, `required`, `value`, `placeholder`, `hint`, `error`, `maxLength`, `phrases` (`id`, `label`, `mine`, `disabled`), `copyPrevious`, `copyDisabled` (stays in its place, not pressed), `copied` (text), `disabled`, `readOnly`, `emptyText`; in code the callbacks `onValueChange`, `onPhrase`, `onCopyPrevious` and `copied.onUndo`.

## Tokens
`shifa-color-brand-accent`, `shifa-color-brand-accent-soft`, `shifa-color-status-info-*`, `shifa-color-border-default`, `shifa-color-border-strong`, `shifa-size-control-sm`.
