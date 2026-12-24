# ReportTable

A report's groups with their figures, where an underlined figure opens the rows behind it.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A12SheetComponents`, slice A-12-05), tested in Arabic RTL and English LTR, light and dark.

## When to use
- The table under a report's chart: a name and several figures per row, a total given by the server.
- Not for records to sort, choose or act on (DataTable), nor for people to open (RecordList).

## Look
Small muted headings, the row's name in medium weight with a small line under it, tabular figures. Figures that open rows are brand-coloured and underlined. A warning is written and amber («ناقص 2.00 دولار»). The total stands under a thick line. On a phone every row is a bordered card in two columns that names each figure; «—» is left out.

## Behaviour
More than twelve rows (and a few) wait behind «أظهر الباقي (n)». A table wider than its place scrolls inside itself. It still reads as a table on a phone.

## What you provide (design system)
`caption`, `columns` (the first names the rows), `rows` (`label`, `sub`, `cells` with `text`, `sub`, `tone`, `opens`), `total`, `note`, `cap`. In code a cell takes `onOpen` or its own `content`, a row a `badge`. The table adds nothing up.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-primary-hover`, `shifa-color-border-default`, `shifa-color-border-strong`, `shifa-color-bg-surface-raised`, `shifa-color-status-warning-fg`, `shifa-color-selection-subtle`, `shifa-color-text-muted`, `shifa-size-control-lg`.
