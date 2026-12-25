# DoctorCard

A doctor on the clinic's public page: portrait, name, specialty with «موثّق», branch, the next free time or number, the price and one action.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A11SheetComponents`, slice A-11a-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- On the clinic's page, one for each doctor who agreed to be shown, two in a row on a wide screen.
- As the preview on «الصفحة العامة» and «ظهوري للمرضى».

## Look
A card. The next time stands on a raised tint, its value bolder than its label; the price at the start of the foot and the action at its end.

## Behaviour
It reads without scripts. Leave `nextLabel` and `nextValue` out when online booking is off, and give `loading` while the time is on its way.

## What you provide (design system)
`name`, `specialty`, `verified`, `photo`, `branch`, `nextLabel`, `nextValue`, `loading`, `fee`, `actionLabel`, `actionVariant`, `headingLevel`; in code `next` and `action` (a link drawn with `buttonClasses`).

## Tokens
`shifa-card-bg`, `shifa-card-border`, `shifa-color-bg-surface-raised`.
