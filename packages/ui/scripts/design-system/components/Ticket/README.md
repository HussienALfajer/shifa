# Ticket

The queue ticket «تذكرة الدور», printed on the thermal roll through the browser.

Coded from the sheet the owner approved on 2026-12-01 (Shifa Screens · Clinic web, page "Proposals", `A05SheetTicket`, slice A-05-01; spec A-05 criterion 14, spike S3), tested in pages of both directions, light and dark.

## When to use
- After «حضر» or a walk-in is added, as the print page and as its preview beside the print button; a reprint after sync is a «نسخة».
- Not for prescriptions or receipts (Gotenberg documents, ADR-0034).

## Look
True scale: printable 72 mm on an 80 mm roll, 48 mm on 58 mm. Top to bottom: clinic and branch, a dashed rule, «مؤقت» reverse-boxed when made offline, «نسخة · 10:58» on a reprint, «رقمك» and the number large, the doctor's name or the room label, «قبلك» and «الوقت المتوقع ~10:40» in two boxes, the QR (30 mm, 26 mm on 58), «امسح الرمز لمتابعة دورك من هاتفك», the print date and time, and the 10 mm tear-off block. Ink on white in both themes, as the printer prints; the print family (Vazirmatn where the print page loads it). No name, phone or file number.

## Behaviour
Always Arabic and right to left. One image named by what it says («تذكرة الدور 14 · العيادة 3 · قبلك 2 · الوقت المتوقع 10:40»); nothing inside takes focus. In code, `ticketPrintCss(width, ticketHeightMm(ticket))` gives the print page `@page { size: 80mm 152mm; margin: 0 }`, the roll's width and the ticket's length; Chrome prints silently with `--kiosk-printing` when the driver's paper size matches.

## What you provide (design system)
`width` (80 or 58), `variant` (`normal`, `provisional`, `copy`), `clinic`, `branch`, `number`, `label`, `ahead`, `eta`, `url` (the public page; without it no QR), `printedAt`, `copyAt`.

## Tokens
`shifa-color-scan-bg`, `shifa-color-scan-fg`, `shifa-color-border-strong`, `shifa-text-family-print`, `shifa-text-size-heading-md`, `shifa-shape-radius-mark`.
