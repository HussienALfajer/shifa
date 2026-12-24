# QueueCard

One doctor's queue of today's shift «بطاقة دور الطبيب», on «الدور اليوم».

Coded from the sheet the owner approved on 2026-12-01 (Shifa Screens · Clinic web, page "Proposals", `A05SheetQueueCard`, slice A-05-01), tested in Arabic RTL and English LTR, light and dark, both densities.

## When to use
- «الدور اليوم»: one card per doctor with a shift today, side by side on desktop, stacked on a phone.
- Not for a doctor's own «دوري» page header or the appointments list (RecordList).

## Look
The head: avatar, doctor, shift and its mode, room, waiting count, a state badge («تبدأ 11:00», «انتهت الفترة») and the card menu. The delay line in the warning colour, which also edges the card. «في الغرفة»: the number large in the locked in-room colours, the name and since when, «أُعيد النداء ×2». «التالي: 13» (primary, large) names the number it will call, «إنهاء الحالي» when nobody waits; «إعادة نداء» beside it. A call nobody confirmed (`callNotice`, a CallConfirm; A-10-04) stands between who is in the room and «التالي». The waiting list in the server's order: the number in a waiting pill, the name, file, type and arrival, the marks in words with their colour (emergency with a danger line at the row's start, walk-in, over capacity, late, no-shows, waiting to sync, a wait past 45 minutes), the expected time with «~». The first row is tinted as next. «لم يحضروا بعد» with «حضر», no-shows with «تراجع». The footer: done, no-show, last call. Compact rows are 44 px instead of 48.

## Behaviour
The card shows and reports; every press is the screen's to send. «العلامات الحيوية» stands on a patient with `vitals` (A-07-12, screen `A07Vitals`), for a member who records them, on a read-only card too; `taken` adds «قيست العلامات». «التالي» is busy while the server answers (one press calls one patient). A read-only card (accounting, a support session) has no control; an ended shift keeps only the undo of a no-show. A region named «دور د. …»; each list an ordered list named by its section; a number is an image named «الرقم 13». Tab reaches the card menu, «التالي», «إعادة نداء», each row's menu and «حضر»; the board's F key is announced on «التالي».

## What you provide (design system)
`doctor`, `shift`, `room`, `waitingCount`, `badge` (`label`, `tone`), `delay`, `inRoom` (`number`, `name`, `detail`, `recallCount`, `id` with `vitals`), `roomEmpty`, `callNotice`, `waiting` (`id`, `number`, `name`, `file`, `type`, `arrival`, `eta`, `waitedMinutes`, `marks`, `vitals`), `more`, `waitingEmpty`, `booked` (`id`, `time`, `number`, `name`, `file`, `type`, `noShow`), `bookedTitle`, `done`, `noShow`, `footnote`, `ended`, `readOnly`, `busy`, `shortcut`, `rooms`, `roomValue`. In code, the callbacks `onNext`, `onRecall`, `onEditDelay`, `onArrive`, `onUndoNoShow`, `onRowAction`, `onCardAction`, `onRoomChange`, `onVitals`.

## Tokens
`shifa-card-bg`, `shifa-card-border`, `shifa-color-queue-in-room-bg`, `-fg`, `shifa-color-queue-waiting-bg`, `-fg`, `shifa-color-queue-booked-bg`, `-fg`, `shifa-color-queue-no-show-bg`, `-fg`, `shifa-color-selection-subtle`, `shifa-color-status-warning-bg`, `-border`, `-fg`, `shifa-color-status-danger-border`, `shifa-color-bg-surface-raised`, `shifa-size-row`, `shifa-size-control-sm`, `-md`, `-lg`.
