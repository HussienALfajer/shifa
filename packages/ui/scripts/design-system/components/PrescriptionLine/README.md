# PrescriptionLine

One drug of a prescription as it will be printed, with what was checked about it and the decision an allergy asks for.

Coded from the sheet the owner approved on 2026-12-23 (Shifa Screens · Clinic web, page "Proposals", `A08SheetComponents`; on its screen `A08Prescription`, slice A-08-01; spec A-08 criteria 6, 13, 15), tested in Arabic RTL and English LTR, light and dark, both densities and at 358 px.

## When to use
- The lines of a prescription being written, issued or cancelled, and of a template or a bundle.
- Not for a patient's current medicines (RecordList), nor on paper (the print template).

## Look
A round place number, the name in bold with its strength and form, the instruction as a sentence, then the quantity, the note and the badges. A match with a recorded allergy opens a red box under the line, a related group an amber one; both have an icon and words.

## Behaviour
The first button of the box removes the drug; «أقرّ وأكمل» stays disabled until a reason is picked or written. A decision made shows its reason and can be changed. On a narrow screen the tools go under the words. `readOnly` shows everything and offers nothing.

## What you provide (design system)
`lines`, each with `name`, `strength`, `form`, `instruction`, `missing`, `quantity`, `note`, `badges`, `alert`, `acknowledged`, `reasons`, `move` and `readOnly`; in code one `PrescriptionLine` per drug inside `PrescriptionLineList`, with the callbacks and the editor as `children`.

## Tokens
`shifa-color-alert-critical-*`, `shifa-color-alert-warning-*`, `shifa-color-status-danger-fg`, `shifa-color-selection-subtle`, `shifa-color-bg-surface-raised`, `shifa-color-border-default`.
