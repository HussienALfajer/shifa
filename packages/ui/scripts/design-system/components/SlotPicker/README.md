# SlotPicker

Choosing the time of an appointment «اختيار الوقت»: the free starts of one doctor, type and date, or the queue shifts of that date.

Coded from the sheet the owner approved on 2026-11-30 (Shifa Screens · Clinic web, page "Proposals", `A04SheetSlotPicker`, slice A-04-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- «موعد جديد» and «نقل»: the times a booking may take, laid flat in the form.
- Not for typing any time of day (use TimeInput, whose popup grid this lays flat).

## Look
A head with the label and, at its end, a muted line («20 د · كل 15 د»); «أقرب وقت متاح» as a small button with its note. The times in a grid of 44 px buttons (32 compact) under a muted label per part of the day (صباحاً، بعد الظهر، مساءً), each written left to right. The chosen time is filled in the brand colour, heavier. With «حجز إضافي» the taken times show too, dashed in the warning colour. A time taken meanwhile (409 `slot_taken`) is struck through. In queue mode each shift is a row: a radio ring, its date and hours, a muted line and a fill bar, and at its end «الرقم التالي», the number and «~18:36», or «ممتلئ» in the warning colour. Loading shows skeleton lines; no time that day shows an empty state with the next free day.

## Behaviour
A group named by its label holding one radio group of the same name; each part of the day a named group. Each time is a radio named by its time and state («10:15، حُجز للتو», «09:45، محجوز: حجز إضافي»). One Tab stop (the chosen time, else the first); the arrows of the reading direction move and choose in reading order, Space chooses; a gone time or a full shift is skipped and cannot be chosen. No past time is offered: the caller sends free starts only.

## What you provide (design system)
`mode` (`slots`, `queue`), `label`, `meta`, `slots` (`time`, `state`: `free`, `taken`, `gone`), `shifts` (`id`, `title`, `sub`, `taken`, `capacity`, `next`, `eta`, `overbook`), `defaultValue`, `earliest` (`label`, `note`), `foot`, `loading`, `empty` (`title`, `description`, `action` as its label). On a board the choice stays local.

In code: `value` and `onValueChange(timeOrShiftId)`, `earliest.onClick`, `empty.action.onClick`.

## Tokens
`shifa-size-control-md`, `shifa-size-control-sm`, `shifa-width-19`, `shifa-color-brand-primary`, `shifa-color-brand-on-primary`, `shifa-color-status-warning-bg`, `-fg`, `-border`, `shifa-color-text-disabled`, `shifa-color-selection-default`, `shifa-shape-radius-input`.
