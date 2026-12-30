# Backlog: from B-02-10 (consents, the patient's page and the texts, the screens)

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **medium** · Nobody has signed on a real tablet, printed a consent or used the page with a screen reader; the journey runs on an emulated iPad. · Before the first clinic gets `pack.dental` · B-02-10
- **low** · The class `rounded-card` does not exist in the design tokens, so about a dozen older cards (`merge-compare.tsx`, `member-drawer.tsx`, `calendar-grid.tsx`, …) have square corners. · With the next work on those screens · B-02-10, critic
- **low** · States nobody saw in a picture, only in tests: the question for an old consent and for a child who turned 18, a signed refusal, the versions of a text, loading and errors, a tablet in landscape, a very long text, a clinic with a logo. · With the next look at these screens · B-02-10, critic
- **low** · Several clinic-wide pages cannot tell that a consent was signed on another device until they are read again: no live signal says it. · If a clinic asks for it · B-02-10
- **medium** · A browser that cannot draw a PDF inside a page downloads it, or opens it in a tab of its own. That tab is closed at the hand-over, but not when the page that opened it was loaded again since, and a download stays on the device. Draw PDFs in the page there (`pdfjs-dist`, a new package). Try it on the clinic's own tablet first. · Before the first clinic gets `pack.dental` · B-02-10, security review; audit of B-02
- **low** · The hand-over does not say that a WhatsApp chat opened from a reminder, or a report saved to the device, is still there for whoever holds it. Ask once to close what was opened outside Shifa. · With the item above · audit of B-02
- **low** · A canal without a treatment of the price list is «معالجة لبّية» on the chart and in the question, and «سحب العصب» in the consent and on the patient's page (`consent-needs.ts`, `BY_ITEM`). · When a dentist reads the ready treatments · B-02-10, critic
- **low** · A signature on the kept paper is a thin line that fills under half of its cell: crop it to the ink and draw it bolder, here and on a plan. · Before the first clinic gets `pack.dental` · B-02-10, critic
- **low** · Offline, a general consent signed in place of a missing text is not recognised for work that was not in the list read before, so the question comes once too often. · If a clinic meets it · B-02-10, reviewer
