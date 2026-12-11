# RateCard

Today's exchange rates «أسعار اليوم»: the full card on «الحسابات» and a one-line strip on «الدور اليوم».

Coded from the sheet the owner approved on 2026-12-11 (Shifa Screens · Clinic web, page "Proposals", `A06SheetRateCard`, slice A-06-01; spec A-06), tested in Arabic RTL and English LTR, light and dark, both densities and at 358 px.

## When to use
- «الحسابات»: the card at the top, for reception, cashiers and accounts (accounts get the edit button).
- «الدور اليوم»: the strip above the queue cards, «التفاصيل» opening the card.
- Not for the rates history or the rate form (DataTable and a form on the rates page).

## Look
The head: «أسعار اليوم», the branch, the base currency, the time, the state as a badge («محدّثة», «السعر قديم», «لا سعر اليوم», «دون اتصال»), «تحويل سريع» and, for accounts, «تعديل الأسعار» («أدخل سعر اليوم» as the primary button when there is none). A message in the state's colour, which also edges the card. A tile per currency: the receive rate large «لكل دولار», «نقبض بـ» and «نعطي الباقي بـ» side by side when they differ (else «سعر واحد للقبض وللباقي»), since when and by whom, a later rate on an info tint, «سعر الفرع» when the branch overrides. A rate that cannot be used today is struck through on a raised tile. The converter: an amount, a currency and its value in the other currencies as pills. The footer: the cross rate and a note. Tiles stack below 384 px.

## Behaviour
It shows and reports only: the screen formats the numbers and computes the conversion (`result`). «تحويل سريع» opens and closes the converter (`aria-expanded`); the result is a polite live `output`. The state is always a word, never colour alone.

## What you provide (design system)
`variant` (`card`, `strip`), `state` (`fresh`, `stale`, `none`, `offline`), `branch`, `base`, `baseUnit`, `asOf`, `rates` (`currency`, `name`, `symbol`, `receive`, `give`, `since`, `next`, `branchRate`, `unusable`), `notice`, `cross`, `footnote`, `stripMeta`, `convert`, `headingLevel`; in code also `onDetails` and `onManage`.

## Tokens
`shifa-card-bg`, `shifa-card-border`, `shifa-shadow-card`, `shifa-color-status-warning-border`, `shifa-color-status-danger-border`, `shifa-color-bg-surface-raised`, `shifa-color-status-info-bg`, `shifa-color-selection-subtle`, `shifa-text-size-heading-md`.
