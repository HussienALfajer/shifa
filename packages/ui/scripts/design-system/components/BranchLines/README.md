# BranchLines

The day of each branch on one line: two figures and what waits there.

Coded from the home page the owner approved on 2026-12-26 (Shifa Screens · Clinic web, `A13Home`, slice A-13-03), tested in Arabic RTL and English LTR, light and dark.

## When to use
- «الفروع» on the home page of someone who works in several branches: a press goes to that branch.
- Not for comparing branches over a period (ReportTable).

## Look
Quiet heads over the columns, the branch in medium weight. On a phone there are no heads: the branch stands alone on its line and each figure says its name. A branch without a shift today has one muted sentence in place of its figures. Where one branch gives its queue and another its money, each figure says its name on a wide page too, and the heads over them stay empty.

## Behaviour
Each line is one button named by its branch and all its figures. Where nothing may be switched (offline, a support session) the lines are plain rows with no Tab stop.

## What you provide (design system)
`aria-label`, `heads`, `waitingShort`, `lines`: `name`, `figures`, `waiting`, and `labels` where the lines are not of one kind; `still` for plain rows. In code each line takes `onOpen`.

## Tokens
`shifa-color-bg-surface`, `shifa-color-bg-surface-raised`, `shifa-color-border-default`, `shifa-color-border-focus`, `shifa-color-selection-subtle`, `shifa-color-text-muted`, `shifa-size-row`, `shifa-shape-radius-surface`.
