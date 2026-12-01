# CalendarGrid

The appointments calendar «شبكة التقويم»: hours in rows and a column per doctor (a day), per day (a week) or per room; or a month of days.

Coded from the sheet the owner approved on 2026-11-30 (Shifa Screens · Clinic web, page "Proposals", `A04SheetCalendarGrid`, slice A-04-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- «المواعيد»: a branch's day by doctor or room, a doctor's week, the month.
- Not for picking a time in a form (use SlotPicker) or a week of working hours (use WeekStrip).

## Look
A framed surface; a raised head row with each column's avatar, day number in a pill (today in the brand colour) or room icon, its title and a muted line. Hour labels at the start, 64 px an hour (48 compact); outside working hours the grid is darker, working hours are white with half-hour lines. An appointment is a block in its type's booking colour (`--shifa-color-booking-*`): its time, name and, from 45 minutes, its type; «إضافي» with a thick dashed border; a check when confirmed; two at once side by side. A queue shift is one dashed block «12 من 30» with its numbers in order, the count in the warning colour when full. Leave and closures are hatched with a word in a pill; a day off says so; the now line is green with its time. Columns keep 150 px and the grid scrolls sideways. The month: weeks from Saturday, each day with its number, count, marks (leave in the warning colour, closures in info) and a queue's fill bar; days of other months faded.

## Behaviour
A region named by `aria-label`; each column a group named by its title. Each block is a link (`href`) or a button named in reading order («10:15 name، type، حجز إضافي، مؤكد»); a queue is a group named by its count with a button of the same name; a working band is a button «موعد جديد مع … بين 09:00 و13:00» (none when read only). Tab follows time within a column; Up and Down move within a column, the reading direction's arrows to the item nearest in time in the neighbour column. The month is a grid with one Tab stop (today): the arrows move a day, Up and Down a week, Home and End to the week's ends, Enter or Space picks the day. Times are written left to right.

## What you provide (design system)
`aria-label`, `view` (`time`, `month`), `columns` (`id`, `title`, `sub`, `avatarName`, `dayNumber`, `icon`, `today`, `offLabel`, `work`, `shades`, `blocks`, `queues`), `from`, `to`, `now`, `readOnly`, `loading`, `empty` (`title`, `description`, `action` as its label), `weeks`, `weekdays`. On a board a press stays on the board.

In code: `onBook({ columnId, from, to, at })` (`at`: the pressed time, under the pointer or the band's start from the keyboard), `onOpen(id, event?)` (call `event.preventDefault()` on a link to route in the app), `onPickDay(date)`.

## Tokens
`shifa-color-booking-*-bg`, `-fg`, `-border`, `shifa-color-bg-surface`, `shifa-color-bg-surface-raised`, `shifa-color-border-default`, `shifa-color-selection-subtle`, `shifa-color-brand-primary`, `shifa-color-status-warning-fg`, `shifa-space-16`, `shifa-space-12`, `shifa-width-14`, `shifa-width-37-5`, `shifa-card-radius`.
