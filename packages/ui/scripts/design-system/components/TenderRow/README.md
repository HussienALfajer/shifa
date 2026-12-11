# TenderRow

One currency in the payment dialog «سطر القبض»: what the patient hands over in that currency.

Coded from the sheet the owner approved on 2026-12-11 (Shifa Screens · Clinic web, page "Proposals", `A06SheetTenderRow`, slice A-06-01; spec A-06 criteria 15, 21), tested in Arabic RTL and English LTR, light and dark, both densities and at 358 px.

## When to use
- The payment dialog: one row per enabled currency, plus a transfer or wallet row.
- Not for the blind count (a grid of NumberInput) or the invoice's own amounts.

## Look
The head: the currency, its receive rate («نقبض 145.25 ل.س لكل دولار») or «عملة الفاتورة», and the equivalent in the invoice currency at the end. The amount field with its unit, then a button per note and «كاملًا 16» in the brand colour. Filled, the row is edged in the brand colour; another rate edges it in warning, with the rate and its required reason under a dashed rule; blocked, the row is raised and only says why in the danger colour. A transfer row adds «رقم العملية أو اسم المحفظة».

## Behaviour
Controlled or not. Each note adds its value; «كاملًا» sets the whole balance in this currency. Arabic-Indic digits are accepted. The equivalent comes from the server's preview; the row computes nothing else.

## What you provide (design system)
`name`, `symbol`, `rateText`, `defaultValue`, `step`, `notes`, `full`, `equivalent`, `blocked`, `override` (`unit`, `defaultRate`, `defaultReason`, `hint`, `error`), `reference`, `error`; in code also `value` with `onValueChange` and the override's callbacks.

## Tokens
`shifa-color-border-default`, `shifa-color-brand-primary`, `shifa-color-status-warning-border`, `shifa-color-status-danger-fg`, `shifa-color-bg-surface-raised`, `shifa-color-selection-subtle`, `shifa-size-control-sm`.
