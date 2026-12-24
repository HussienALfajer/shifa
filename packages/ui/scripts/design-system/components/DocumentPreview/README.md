# DocumentPreview

The frame of a printed document as it will come out of the printer, made smaller to the width it has.

Coded from the sheet the owner approved on 2026-12-23 (Shifa Screens · Clinic web, page "Proposals", `A08SheetComponents`, slice A-08-01; spec A-08 criterion 17), tested in Arabic RTL and English LTR, light and dark and both densities.

## When to use
- Before a prescription or a report is issued, while its layout is chosen, and in the document viewer.
- Not for a photo or a PDF from outside (the attachment viewer).

## Look
A raised panel with a short caption and the paper in the middle. The paper is white in either theme. Page buttons stand under it when there is more than one page.

## Behaviour
The paper is the template that prints it, at its real size and scaled, so what is seen is what is printed. While it is prepared a skeleton holds its place; a failure says what still works.

## What you provide (design system)
`label`, `caption`, `size`, `page`, `pages`, `blackWhite`, `loading`, `error`, and `text` for a stand-in paper; in code the paper itself as `children` and `onPageChange`.

## Tokens
`shifa-color-bg-surface-raised`, `shifa-color-bg-surface`, `shifa-shadow-dropdown`, `shifa-width-90`.
