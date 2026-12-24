# CallFlash

A called number filling the waiting-room display «النداء».

Coded from the sheet the owner approved on 2026-12-01 (Shifa Screens · Clinic web, page "Proposals", `A05SheetTv`, slice A-05-01), tested in Arabic RTL and English LTR.

## When to use
- The waiting-room screen, when the reception or the doctor presses «التالي» or «إعادة نداء».
- Not for a toast in the clinic app.

## Look
Covers the screen for 8 s on the brand colour inside a gold frame: «الرقم», the number at 448 px on 1080p, «← العيادة 3», and the calls queued behind it at the bottom («بعده: 7 ← العيادة 1 · 4 ← العيادة 2»). The frame breathes twice; never under reduced motion. Every size is a count of the TV unit (`tv-720` for 1280×720).

## Behaviour
An alert, so a screen reader says the number and the room at once. Each call has an id and is shown once: the same call again (a reconnect replaying it) is reported done and never shown twice. The screen holds the queue of calls, drops calls older than 60 s, and chimes and speaks them.

## What you provide (design system)
`call` (`id`, `number`, `to`, `recall` for «إعادة نداء» above it; null shows nothing), `queued`, `duration` (milliseconds, default 8000; null keeps it while `call` is given), `sounds` (the moving bars while it is heard), `test` (a sound test: «اختبار», on the surface colour, saying it calls nobody). In code, `onDone(id)`.

## Tokens
`shifa-color-brand-primary`, `shifa-color-brand-on-primary`, `shifa-color-brand-accent` (the frame), `shifa-motion-easing-standard`, `shifa-space-1` (the TV unit).
