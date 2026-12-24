# Receipt

The printed receipt «الإيصال», and with the same lines the part payment, refund, deposit, invoice and Z report.

Coded from the sheet the owner approved on 2026-12-11 (Shifa Screens · Clinic web, page "Proposals", `A06SheetReceipt`, slice A-06-01; spec A-06 criteria 25, 31), tested in pages of both directions, light and dark.

## When to use
- After «قبض وطباعة الإيصال», a refund or a deposit: the print page and its preview beside the print button; a reprint carries «نسخة».
- The invoice on A5 with its plan; the Z report on 80 mm or A4 after the close.
- Not for the queue ticket (Ticket) or prescriptions (Gotenberg documents, ADR-0034).

## Look
True scale: printable 72 mm on an 80 mm roll, 48 mm on 58 mm; A5 148 mm and A4 210 mm. Top to bottom: the clinic's logo when it has one (48 px high, in black; sheet `A08Receipts`), clinic and branch, «نسخة · طُبعت 11:20» and «دون اتصال · سعر آخر مزامنة 09:05» reverse-boxed, the title with the number, then label and value rows (totals larger), details indented under a row, section heads, dashed rules, tables with ruled cells, and the centred notes (the rates and their time at the foot). On 58 mm a value that does not fit beside its label goes under it. A roll ends with the 10 mm tear-off block. Ink on white in both themes, in the print family.

## Behaviour
Always Arabic and right to left. One document named by its title; nothing inside takes focus. Tables carry a caption and row headers for screen readers. In code, `receiptPrintCss(width, ticketHeightMm(receipt))` gives the print page's `@page` rule: the roll's width and the receipt's length, or A5 and A4 by name.

## What you provide (design system)
`width` (80, 58, `a5`, `a4`), `logo` (a `data:` URL, optional), `clinic`, `branch`, `title`, `number`, `copyAt`, `offlineRatesAt`, `lines` (`row`, `detail`, `section`, `rule`, `note`, `table`).

## Tokens
`shifa-color-scan-bg`, `shifa-color-scan-fg`, `shifa-color-border-strong`, `shifa-text-family-print`, `shifa-text-size-caption`, `shifa-text-size-data`.
