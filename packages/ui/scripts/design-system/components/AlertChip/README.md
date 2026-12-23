# AlertChip

What must be seen first about a patient: allergies, chronic diseases, an anticoagulant, a pregnancy, a flagged note.

Coded from the sheet the owner approved on 2026-12-16 (Shifa Screens · Clinic web, page "Proposals", `A07SheetAlertChip`, slice A-07-01; spec A-07 criterion 15), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- The patient's header on a visit and in the chart, and a warning beside a prescription.
- Not for a record's state (Badge) or a message about the page (Callout).

## Look
A pill with the kind's icon and word, the agent or disease, and a detail after a dot. A severe allergy is the only red; warnings are amber, notes blue. What the patient said and nobody confirmed has a dashed edge and says so. «لا حساسية معروفة» is calm; «لم تُسجَّل الحساسية» is dashed and muted. `compact` keeps the icon and the label.

## Behaviour
With `alerts` it is the patient's list: critical first, four shown, the rest behind «+N» in a popover; a critical alert, an allergy and «لم تُسجَّل الحساسية» are never hidden. A long name wraps, never cut. It cannot be dismissed. In code `onSelect` makes a chip a button that opens the history.

## What you provide (design system)
`kind`, `severity`, `label`, `detail`, `source`, `compact`; or `alerts` with `max` and `compact`. In code the list is `AlertChipList`.

## Tokens
`shifa-color-alert-critical-*`, `shifa-color-alert-warning-*`, `shifa-color-alert-info-*` (locked), `shifa-color-border-strong`, `shifa-size-control-sm`.
