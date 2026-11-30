# WeekStrip

A doctor's week at a glance «الأسبوع في لمحة», on the working-hours form.

Coded from the sheet the owner approved on 2026-11-30 (Shifa Screens · Clinic web, page "Proposals", `A04SheetWeekStrip`, slice A-04-01, improvement 22), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- «أوقات العمل»: the week being edited beside the doctor's hours in other branches, so an overlap is seen before saving.
- Not for booking or for appointments (use CalendarGrid).

## Look
A title, then seven lanes from Saturday on one axis of the branch's hours (08–24 by default), the day names at the start; in Arabic the axis starts at the right. A shift by time in the brand colour, a shift by queue number dashed in the info colour, the doctor's hours in another branch hatched (read only), a conflict in the danger colour. Hour ticks above every 2 hours (every 4 when compact or narrower than 480 px). A segment outside the axis is cut to it (its words keep its own times). Below, the legend (by time and by queue always, other branch and conflict when present) and the week's days and hours («6 أيام · 32 ساعة في الأسبوع»).

## Behaviour
Read only: nothing inside takes focus. A group named by its title; each lane an image with its whole day in words («الثلاثاء: بالوقت 09:00–13:00، فرع آخر 17:00–20:00», «الجمعة: لا عمل»). The axis is hidden from screen readers; the legend and the sum are read as text. Busy while loading.

## What you provide (design system)
`days` (seven lists of `from`, `to`, `kind`: `slot`, `queue`, `other`, `conflict`), `label`, `hideTitle`, `from`, `to`, `otherLabel` (the other branch's name in the legend), `summary` (replaces the sum; an empty string hides it), `loading`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-primary-soft`, `shifa-color-status-info-bg`, `-border`, `shifa-color-status-danger-bg`, `-border`, `shifa-color-status-neutral-bg`, `shifa-color-border-strong`, `shifa-color-bg-app`, `shifa-width-20`, `shifa-shape-radius-mark`.
