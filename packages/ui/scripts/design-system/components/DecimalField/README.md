# DecimalField

A decimal number typed as text and kept as text: a vital sign, a percentage, a cash unit, an amount.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetDecimal`, slice A-07-01; OD-214), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- Any number with decimal places that a person types: vitals, percentages, cash units, an expense.
- Not for small whole numbers changed by steps (NumberInput) or for codes and phones (Input).

## Look
The box of Input, left to right in Arabic too: the number, then its unit at the far end, or the currency in front of an amount. No steppers. Read-only is raised with a dashed edge; `sm` is 36 px high for dense forms.

## Behaviour
Arabic-Indic digits, «٫» and a comma are read as Western digits and a dot. A place too many, a value out of range or a minus is refused in words under the field, never rounded. An amount with `prefix` is grouped («1,250,000») once the field is left.

## What you provide (design system)
`label`, `defaultValue` (text), `scale`, `min`, `max`, `allowNegative`, `unit` or `prefix`, `size`, `placeholder`, `hint`, `error`, `required`, `disabled`, `readOnly`; in code also `value` with `onValueChange`.

## Tokens
`shifa-input-height`, `shifa-size-control-sm`, `shifa-input-border`, `shifa-color-border-focus`, `shifa-color-status-danger-fg`, `shifa-color-bg-surface-raised`, `shifa-color-text-muted`.
