# NoticeItem

One notice of the clinic, in the panel the bell opens.

Coded from the messaging sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A09SheetComponents`, slice A-09-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- For something that happened while nobody watched: a cancellation asked, a reply nobody understood, WhatsApp stopped.
- In code, `NoticeBell` is the header's bell with how many are unread.
- Not for the answer to a press: that is Toast or Callout.

## Look
A toned square with an icon, a bold title, a detail, when, and the link to its place. Unread: a quiet tint and a dot.

## Behaviour
Opening its place marks it read. The bell shows no number at 0 and «99+» above 99.

## What you provide (design system)
`tone`, `icon`, `title`, `detail`, `at`, `unread`, `link`.

## Tokens
`shifa-color-selection-subtle`, `shifa-color-brand-primary`, `shifa-color-status-*-bg` and `-fg`.
