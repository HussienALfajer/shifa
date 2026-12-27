# WaitingList

What waits for a person, one row each: its name, a small line, how many, and the page that lists them.

Coded from the sheet the owner approved on 2026-12-26 (Shifa Screens · Clinic web, `A13SheetComponents`, slice A-13-03), tested in Arabic RTL and English LTR, light and dark.

## When to use
- «ينتظرك» on the home page: work of several kinds that is done on other pages.
- A single row to a page nobody opens daily («حول التطبيق» in «حسابي»).
- Not for records of one kind (RecordList or DataTable), nor for one thing gone wrong (Callout).

## Look
One frame, a line between rows: icon, name in medium weight over a muted caption, the count in heading size, a caret. An item of several branches opens in place, and its branches sit under the name on the raised surface. Nothing waiting is one muted line in the same frame (`WaitingNote`).

## Behaviour
A row is a link where it only opens a page, so a new tab works; it is a button where something happens first, such as a change of branch. An item with branches is a button with `aria-expanded`.

## What you provide (design system)
`aria-label`, `items`: `icon`, `name`, `detail`, `count`, `places` (`name`, `count`); `note` in place of the list. In code each row takes `href`, `onOpen` or both.

## Tokens
`shifa-color-bg-surface`, `shifa-color-bg-surface-raised`, `shifa-color-border-default`, `shifa-color-border-focus`, `shifa-color-selection-subtle`, `shifa-color-text-muted`, `shifa-size-row`, `shifa-shape-radius-surface`.
