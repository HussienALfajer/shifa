# HiddenFigure

An amount that nobody beside the screen sees before «إظهار».

Coded from the sheet the owner approved on 2026-12-26 (Shifa Screens · Clinic web, `A13SheetComponents`, slice A-13-03), tested in Arabic RTL and English LTR, light and dark.

## When to use
- Money on a page that stays open in front of others («المقبوض اليوم» on the home page).
- Not in a report, where the person came to read the amounts (FigureTile).

## Look
One line while hidden: the label, «مخفي», what it covers, and a secondary button. Shown, the amount is large and tabular, with its own currencies and what it covers under it. The hidden state shows no dots and no length of the amount.

## Behaviour
One button in every state (show, hide, try again), so the focus stays on it. The component holds no amount: the screen asks the server at the press and drops the amount on «إخفاء», on leaving, when the tab is hidden and after two minutes.

## What you provide (design system)
`label`, `scope`, `value`, `lines`; `state` fixes one of the five states. In code: `state`, `onShow`, `onHide`, `action`.

## Tokens
`shifa-color-bg-surface`, `shifa-color-border-default`, `shifa-color-text-muted`, `shifa-color-status-danger-fg`, `shifa-shape-radius-surface`, `shifa-text-600`.
