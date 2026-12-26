# Backlog: interface components, tokens and translations

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · Generated CSS holds resolved colours, so a clinic brand colour set at runtime does not reach the buttons. Emit `var()` references and add light and comfortable blocks. · When clinic brand colours (PLT-41) are built · 0.4-01
- **medium** · owner question · The compact AlertChip shows «بنسلين» with an icon and a colour only, so an allergy and a medicine the patient takes look alike. Show the owner one that keeps the word «حساسية». · When a compact AlertChip is first placed on a screen · A-07-10
- **medium** · On a phone a toast covers the visit's «توقيع» and «التالي» until it closes, and an error toast stays until pressed. Keep the toast region clear of a sticky bottom bar. · When Toast or a sticky bottom bar is next touched · A-07-11
- **low** · A new announcement arriving while someone works is not read out by a screen reader when the banner first appears; the approved sheet says it is read once. · When the announcement banner is next touched · A-02-10
- **low** · `@shifa/ui` has no link that looks like a button; admin web keeps a copy of Button's classes in `admin/button-link.tsx`. · When another screen needs such a link · A-01-10
- **low** · The toaster shows the three newest toasts, so a fourth pushes out an error that should stay until closed. Pin errors. · When a screen can raise several toasts at once · 0.4-06
- **low** · The data table rebuilds its sorting state and `getItemKey` on every render, so each scroll re-measures every row (`getComputedStyle`). Memoise them. · Before a table of thousands of rows · 0.4-07
- **low** · The Spinner's `role="status"` mounts already filled, so some screen readers may not announce the wait. Keep an empty status mounted. · With the first check with NVDA and TalkBack · 0.4-07
- **low** · owner question · Avatar colours repeat the queue status colours (blue, cyan, violet, sand), so an avatar beside a status pill can read as a status. Shift the steps or accept it. · When avatar or queue colours are next redrawn · 0.4-02b
- **low** · owner question · On a phone, tabs that run past the edge give no sign that there are more («عباراتي», «ملف المريض»). Draw a fade or arrows for TabList. · When Tabs are next drawn · A-07-11
- **high** · The clinic's home page is still a placeholder (a line that leads to the menu, the second factor's state and «تسجيل الخروج»): `HomePage` in packages/web-shell/src/pages.tsx. Next: the drawings of spec [A-13](../specs/platform/A-13-clinic-home.md). · Before the first clinic · run-shifa
- **low** · `rounded-card` stands in twelve places (the drawer's currency cards, an appointment's message, a merge's columns, CalendarGrid) but the theme has no `--radius-card`, so those corners are square. Use `rounded-surface`, and let `no-hardcoded-design-values` refuse a radius the theme does not define. · When one of these screens is next touched · backlog-now
- **low** · On a phone (390 px) OtpInput's six boxes (48 px each) are wider than a dialog's inside, so the last one passes its padding (the full export, step 2). Let the boxes shrink. · When OtpInput or a dialog that asks for a code is next touched · backlog-now
- **low** · In dark mode an AlertDialog hardly separates from the dimmed page behind it (about 1.1:1, no border); and it has no look for a question whose safe answer is the main button, so `branch-change/ask-switch.tsx` lays `buttonLinkClass` over it. · When alert-dialog is next touched · A-13-04
