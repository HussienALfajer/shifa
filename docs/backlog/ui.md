# Backlog: interface components, tokens and translations

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · On a phone a tall Dialog touches the top and bottom edges: max-h-full ignores its 16 px inset (packages/ui/src/dialog/dialog.tsx). Take the inset off the maximum height. · **now** · A-07-14
- **low** · --shifa-width-32, -40 and -72 are used in working hours, voice periods, statements and message rows but no token defines them, so those widths are ignored. Use defined widths, and make a check refuse unknown ones. · **now** · A-11a-03
- **low** · «وافق {by}» in billing.json (drawerSubApproved) fits a man only; write «الموافقة: {by}». · **now** · A-12-06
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
- **high** · owner question · The clinic's home page is still a placeholder («تُرسم الشاشة الرئيسية في شريحة لاحقة», with the raw account id): `HomePage` in packages/web-shell/src/pages.tsx. It needs a drawing the owner approves, then the code. · Before the first clinic · run-shifa
- **low** · On a phone (390 px) a long clinic name in clinic web's header wraps to three lines and is cut (switcher/clinic-switcher.tsx). Keep it on one line that ends in an ellipsis. · When the header or the switcher is next touched · run-shifa
