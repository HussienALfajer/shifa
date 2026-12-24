# FigureTile

One figure of a report: its name, the figure, how it moved since the period before, and what it was.

Coded from the sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A12SheetComponents`, slice A-12-05), tested in Arabic RTL and English LTR, light and dark.

## When to use
- The three to six main figures at the top of a report, each opening the rows behind it.
- Not for a card that leads to another page (Card with a link), nor for a vital sign (VitalTile).

## Look
A surface tile: the name muted, the figure large and tabular, the change with a small arrow, then small muted lines. The arrow has no colour, because a rise is not always good. Tiles are at least 240 px wide; on a phone two share a line and the figure takes the body size in bold.

## Behaviour
A tile that opens rows is a button named by all its text; one that does not is plain text with no Tab stop.

## What you provide (design system)
`tiles`: `label`, `value`, `change` (`trend`, `text`), `captions`, `opens`. In code: `FigureTile` with `onOpen`, inside `FigureTiles`. Every word is given ready to read.

## Tokens
`shifa-color-bg-surface`, `shifa-color-border-default`, `shifa-color-border-strong`, `shifa-color-selection-subtle`, `shifa-color-text-muted`, `shifa-shape-radius-surface`, `shifa-width-60`.
