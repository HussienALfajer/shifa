# SetupSteps

What a new clinic still lacks before its first working day, each step with the page that does it.

Coded from the sheet the owner approved on 2026-12-26 (Shifa Screens · Clinic web, `A13SheetComponents`, slice A-13-03), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Once, at the top of the home page of a clinic that is not ready. It goes away with its last step.
- Not for the steps of one form (BookingSteps), nor for things that wait every day (WaitingList).

## Look
A head with the title and how far it got, the done steps in one muted line with a check, then each step left with its number in a ring, its title and a caption.

## Behaviour
The server works the steps out from what the clinic holds: nothing is ticked by hand. It folds to its head with a button that has `aria-expanded`; each step is a link.

## What you provide (design system)
`title`, `summary`, `done`, `steps`: `number`, `title`, `detail`. In code also `folded`, `onFoldedChange`, and `href` or `onOpen` per step.

## Tokens
`shifa-color-bg-surface`, `shifa-color-border-default`, `shifa-color-border-strong`, `shifa-color-status-success-fg`, `shifa-color-text-muted`, `shifa-size-row`, `shifa-shape-radius-surface`.
