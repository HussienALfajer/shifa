# BookingDays

The days a patient may book: seven in a row, a strip that scrolls sideways on a phone.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- In the booking steps, above the times of the chosen day.
- For staff use SlotPicker and DatePicker.

## Look
The weekday, the number in bold and how many times are free. The chosen day is tinted with a brand border and says «مختار»; a closed day is raised, muted and says why.

## Behaviour
A radio group: one Tab stop, the arrows move and choose in reading order and pass over closed days.

## What you provide (design system)
`days` (`date`, `weekday`, `day`, `free`, `closed`), `value` or `defaultValue`, `label`; in code `onValueChange`.

## Tokens
`shifa-color-selection-strong`, `shifa-color-brand-primary`, `shifa-color-bg-surface-raised`.
