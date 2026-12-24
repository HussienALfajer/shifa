# MessageTaskRow

A message that a member sends by hand or tells by phone.

Coded from the messaging sheet the owner approved on 2026-12-24 (Shifa Screens · Clinic web, `A09SheetComponents`, slice A-09-01), tested in Arabic RTL and English LTR, light and dark.

## When to use
- In the list «رسائل بانتظار الإرسال», soonest appointment first, inside a bordered list with lines between the rows.
- Not for a message that went out by itself: that is MessageState.

## Look
The hour and how far it is, the patient, what it is about and why it did not go out; the actions beside it, or under it below 640 px of its own width.

## Behaviour
«افتح واتساب» asks «هل أُرسلت؟» in place of the buttons, and the focus goes to the answer. A colleague's row says who opened it and when. Offline, in any state, what the server has to hear («تم», «تجاهل», the answers, «أكملها أنا») waits for the network; the call goes on. A patient who stopped the messages is only called.

## What you provide (design system)
`task`, `state`, `offline`, `callHref`, `dismissible`, `disabled`; in code the callbacks `onOpen`, `onDone`, `onNotSent`, `onDismiss`, `onTakeOver`, each drawing its own button.

## Tokens
`shifa-color-selection-subtle` while it asks, `shifa-color-bg-surface-raised` when a colleague has it.
