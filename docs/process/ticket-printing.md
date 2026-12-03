# Printing queue tickets at reception

Status: Living · Last updated: 2026-12-03 · Owner: product owner
Sources: spec A-05 criteria 14, 15, 40 (SCH-28; OD-166, OD-168), slice [A-05-12](../slices/A-05-12-ui-tickets-screens-doctor-settings.md), [RN-17 §11], spike S3, ADR-0034

How a reception PC prints the queue ticket on a 58 or 80 mm thermal roll, silently where possible. The ticket is printed by the browser from its own page (`printTicket()` in `packages/web-shell/src/tickets/ticket-print.tsx`): an off-screen page with the app's styles, the Vazirmatn font (loaded only there, OFL-1.1, `@fontsource/vazirmatn`) and `@page { size: <80|58>mm <length>mm; margin: 0 }`, where the length is the drawn ticket's (never under 60 mm), the 10 mm tear-off block included. The printer driver shapes the Arabic text, so any roll printer with a Windows driver works [RN-17 §11].

## One-time setup of a reception PC
1. Install the printer's Windows driver and make it the **default printer** of the Windows account reception uses.
2. In the driver's printing preferences, create or pick the paper size of the roll: **80 × 297 mm** (or **58 × 297 mm**), margins 0, and turn on the cutter if it has one. The ticket page asks for the roll's width; a driver paper of another width shrinks or crops it.
3. Set the branch's ticket width in «إعدادات الدور» (58 or 80; default 80) to match the roll.
4. Print a test ticket from «إعدادات الدور» (A-05-15) and check: the number is about 48 pt on 80 mm (40 pt on 58 mm), the QR scans from a phone, the text is Vazirmatn with Western digits, and the tear-off block clears the cutter.

## Silent printing (kiosk printing)
Without further setup Chrome opens its print dialog, already sized to the roll: reception presses «طباعة» (Enter). To print with no dialog, start Chrome (or Edge) for reception with the `--kiosk-printing` switch, which prints at once to the default printer [Chromium command-line switches: `--kiosk-printing`]:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing https://<clinic web>/
```

Put it on the shortcut reception uses (Properties → Target). Every print from that window then goes straight to the default printer, A4 day lists included, so keep the thermal printer the default only on the reception PC that prints tickets. Close every Chrome window before starting it this way: a switch applies only to a new browser process.

## Reprint and offline
- «إعادة طباعة» (the board, the appointment detail, after sync) prints the same ticket marked «نسخة · 10:58» with the same QR link (`GET /queue/entries/:appointmentId/ticket`).
- A ticket made offline prints «مؤقت» in reverse (A-05-13, A-05-16); its QR page says «لم تتم المزامنة بعد» until the device syncs.

## Pilot gate
The owner's real-printer run of both widths (OD-39) before the first pilot: print at 58 and 80 mm, normal, «نسخة» and «مؤقت», scan each QR, and note the printer model and driver paper size here.
