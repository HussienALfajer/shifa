# TvColumn

One room on the waiting-room display «عمود الشاشة».

Coded from the sheet the owner approved on 2026-12-01 (Shifa Screens · Clinic web, page "Proposals", `A05SheetTv`, slice A-05-01), tested in Arabic RTL and English LTR.

## When to use
- The waiting-room screen: one column per room with a shift now, four at most per page (more page every 10 s).
- Not inside the clinic app's own screens (QueueCard).

## Look
Always dark, read from across the hall (contrast 7:1 or more). The room large, the doctor under it (absent when the branch shows rooms only), «الآن» with the number at 184 px on 1080p, «التالي» with the next three numbers, the delay badge in the warning colour, «ينتظر 3» at the foot. Before the shift: a dash in the muted colour and «تبدأ 11:00». Every size is a count of the TV unit: `tv-720` on the screen makes the whole picture two thirds for 1280×720.

## Behaviour
Read only: a region named by the room, its numbers read as text; nothing inside takes focus.

## What you provide (design system)
`room`, `doctor`, `now` (null: a dash), `nowLabel`, `next`, `delay`, `waiting`, `quiet`.

## Tokens
`shifa-color-bg-surface`, `shifa-color-border-default`, `shifa-color-text-default`, `shifa-color-text-muted`, `shifa-color-status-warning-bg`, `-border`, `-fg`, `shifa-space-1` (the TV unit).
