# A-07-13 UI code 3: the chart's clinical summary, timeline and history editors

Status: Merged ([#307](https://github.com/HussienALfajer/shifa/pull/307)) · Tier: T1 · Branch: `feat/A-07-13-ui-chart-history-timeline`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens chart summary cards, timeline, history editor; criteria 14–16 on screen · Requirements: CLN-01, CLN-02, CLN-03, CLN-12, CLN-13 · Decisions: OD-106, OD-229

## Goal
Every viewer of clinical content sees alert chips on the chart and every clinical header, the cards (alerts, active problems, current medications, last visits) and the timeline with filters; the assistant and doctor keep the history per type with edits and ending; the receptionist sees only «إرفاق ملف».

## Plan
1. Check the drawings and contract rows against A-07-05 (and A-07-04's problems).
2. Web — chart summary cards on A-03's chart, alert chips in clinical headers, timeline with type and doctor filters (attachments join in A-07-14), history editors per type (NKDA, «مضاد تخثر», pregnancy with expected date, «تنبيه», self-reported label, revisions, «لم يعد قائماً»), merged chart link.
3. Flutter — none.
4. End-to-end — journey: assistant records an allergy → chip on the doctor's visit header; receptionist sees no clinical content; screenshots compared with the drawings.

Tests written first: page tests per state (empty, items, ended, no permission, error); the journey.
Estimated hand-written lines: ~3,900; re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «ملف المريض · السجل السريري» (cards, the trend card, the timeline with the row brief, merged, toggle off, reception) and «التاريخ المرضي» (every editor, revisions, end, confirm, reviewed, common allergens).
- Spec criteria on screen: 33, 46, 47, 48, 49, 50, 51.
- Components: AlertChip, VitalTile (A-07-10).

## Stopped at
Done (2026-12-23): every plan step.

## Evidence
- `pnpm verify` after A-07-12 merged: format, lint, typecheck, tests, drift and file length all pass; two instruction files over their size were shortened and that step re-run.
- Isolation suite: n/a (no route, table or permission changed)
- Journeys: `e2e/tests/clinic-web-a07-chart.spec.ts`, 3 passed against the real backend; axe clean in light and dark at 1280, 1024, 768 and 390 px. The booking and account journeys open their tab of the chart by its address.
- Reviewer findings fixed: after a 409, 404 or lost answer the chips and the cards are read again with the history (blocking); a read still on its way no longer lands over a later answer; the stale editor waits for the new words and never shows old ones as new; a 404 says the patient is another doctor's instead of offering a retry; archiving or restoring from the open chart reads its rights again. Contract checks added for the brief, the revisions, the statement and the review.
- Critic: one round; fixed: the trend's size and its out-of-range readings in words, ended items apart from what stands, «الرأس» out of the wording, «راجعتُه اليوم» done in its place, problems and medications before the visits in one column, no title said twice, «تعديل الأدوية» leads to the medicines. Left: tabs give no sign of more on a phone (backlog, A-07-11).
- Locked test changes: none.

## Decisions on screen
- **The tab is in the address** (`?tab=data|clinical|history|appointments|billing`), so a chip, «من الملف» on a visit or a merged chart leads to the right one. A doctor and an assistant open on «السجل السريري», everyone else on «البيانات». «المواعيد» and «الفواتير» stand only for who reads them; the two clinical tabs stand for everyone and say why they are closed.
- **Reads are audited, so each is asked for once:** when its tab is first shown, then only after a write of this screen or by «إعادة المحاولة». Without `clinical.notes.view` nothing clinical is asked for at all.
- **A write's answer goes into the history on screen;** the chips and the cards are read again, the history is not. A stale item (409) or a lost answer reads the history once more and keeps what was typed; saving again sends only what was changed here.
- **A failed read of the alerts is a warning,** never an empty row: no chips would read as no allergy.

## Differences from the drawings
- The chips stand over every tab, not only over the clinical ones, and lead to their item. «لم تُسجَّل الحساسية» leads to the allergy card.
- The merged chart's callout names the file numbers only (the API sends no counts or date); it comes from the rows read so far. A merged chart itself leads to the kept one instead of repeating its record.
- Trend: the pressure is two lines, each with its highest normal; the other vitals have both limits. Up to four vitals are a switch, more are a list. The last reading stands in words, all of them are read by a screen reader.
- «تنبيه» is offered only where it changes something: allergies, chronic diseases, anticoagulants and a pregnancy are chips by themselves (criterion 15). «الشدة» has a fourth choice, «غير محددة».
- «عائلي» and «اجتماعي» share one card and one editor. «الحمل» does not stand on a man's chart unless something was recorded there.
- A chronic disease is searched in the reviewed list by the doctor only (the search is the doctor's in the API); the assistant types it.
- Reception's denied state does not promise attaching until A-07-14 brings it (`useCanAttach` in `clinical/chart/files-slots.tsx`).
- «الفواتير» of a patient a doctor may not see the account of says so instead of an error.
- «آخر الزيارات» is no card of its own: the timeline is that list, and its caption says the last visit's date. `reviewedHistory` of the summary is not shown there; «التاريخ المرضي» says it.
- Active problems carry no «نشطة» badge (the card's title says it) and no doctor, medications no «منذ»: the API sends neither. The doctor filter stands only with more than one doctor.
- One column below 1280 px (the narrow one would shrink the trend's text): problems and medications, the timeline, the trend.
- Items that ended stand under «لم تعد قائمة» in their card. Closed, failed and merged states show one title, the card's own is for screen readers.
- The trend lists its out-of-range readings in words beside the filled dots.

## Notes for the next session
A-07-14 fills `clinical/chart/files-slots.tsx` and adds its tab to `TABS` in `patients/chart/tabs.tsx`. A-07-15 gives the two clinical tabs the device's store; without a connection they show what was loaded and change nothing.
