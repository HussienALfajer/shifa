# A-07-12 UI code 2: vitals, diagnoses, services, follow-up and «بانتظار التوقيع»

Status: Merged ([#306](https://github.com/HussienALfajer/shifa/pull/306)) · Tier: T0 (money lines; clinical values) · Branch: `feat/A-07-12-ui-vitals-diagnoses-services`
Spec: [A-07](../specs/clinical/A-07-visit-and-clinical-record.md), screens «العلامات الحيوية», diagnosis picker, services, «موعد متابعة», «بانتظار التوقيع»; criteria 8–13, 17, 18, 21 on screen · Requirements: CLN-06, CLN-07, CLN-09 to CLN-11, CLN-32 · Decisions: OD-214, OD-235

## Goal
The assistant records vitals from the queue card (BMI, «مرتفع»/«منخفض», implausible errors, trend); the doctor picks diagnoses, adds services that reach reception's «بانتظار الدفع اليوم», books a follow-up, and works through «بانتظار التوقيع» with its count on «دوري».

## Plan
1. Check the drawings and contract rows against A-07-03, A-07-04, A-07-06 and A-07-07.
2. Web — vitals dialog with the decimal field (A-07-10) from the queue card and the visit, trend sparkline; diagnosis picker (list hidden state, favourites, recent, free text, laterality, certainty) and active problems with resolve; services block (prices only with `billing.view`) and removal; follow-up through A-04's booking prefilled; «بانتظار التوقيع» list and the «دوري» count; the owner's per-doctor count.
3. Flutter — none.
4. End-to-end — journey: assistant vitals from the queue card → doctor diagnosis and service → reception sees the line in «بانتظار الدفع اليوم» → sign; screenshots compared with the drawings.

Tests written first: page tests per state (implausible, marks by band, hidden list, prices hidden, issued invoice gets a new draft, empty unsigned list); the journey.
Estimated hand-written lines: ~4,300 (two checkpoints: vitals and the picker, then services, follow-up and «بانتظار التوقيع»); re-estimated at A-07-01 checkpoint 4.

## From A-07-01 (checkpoint 4, 2026-12-16)
- Contract rows ([contract](../specs/clinical/A-07-screen-contract.md)): «العلامات الحيوية», «منتقي التشخيص», the visit's services and follow-up rows, «بانتظار التوقيع» with the quick review and the owner's view.
- Spec criteria on screen: 36, 37, 39, 40, 42, 44, 45.
- Components: DecimalField, GroupedPicker, VitalTile (A-07-10).

## Stopped at
Done (2026-12-23): every plan step.

## Evidence
- `pnpm verify` on the final tree (2026-12-23): all green, 23 of 23 tasks; `verify full --part ui`: all green. Earlier runs of the day failed on two messages without an Arabic letter (now joined in code), on memory (each local journey run left its API running, because vite's preview ends the process before our own stop: fixed in `e2e/scripts/backend.ts`) and on one test that did not wait for the phrases
- Isolation suite: with `verify` (`apps/api`); no new table or route
- Journeys: `e2e/tests/clinic-web-a07-care.spec.ts`, 3 passed three times in a row against the real backend; axe clean in light and dark at 1280, 768 and 390 px
- Reviewer findings fixed: the booked follow-up vanished with its card when the visit was read again; a problem picked for the visit lost its side and certainty; `clinical.unsigned` was not heard by «بانتظار التوقيع» and «دوري». Security: toasts that name a patient outlived the session (with the text kept for screen readers); a service pressed again after a lost answer could be taken for the first press.
- Critic: twelve findings, all applied (they are among the differences below).
- Locked test changes: none.

### Found while testing: the first letter typed could be lost, in every text field
The journey once saved a pressure without its second number. UI SDK's `InputGroup` keeps «filled» as React state and sets it in a listener that runs before the field's own; when another render was waiting (a query's answer), React drew the field with its old, empty value between the two. `Input` and `DecimalField` now stand in our own `FieldGroup`, which holds no state. `packages/ui/src/field/typing-race.test.tsx` types through the browser at that moment: with the old group 24 of 60 first letters were lost, with the new one none.

## Differences from the drawings
- Vitals: the two pressure boxes have their own labels, no slash; oxygen without «اختياري»; closing with typed values asks first; earlier sets are listed under the tiles; opened from the queue card and the visit, not from «دوري».
- Queue card: vitals on their own line under a waiting patient; two board columns from 1024 px.
- Visit: the vitals come first on a tablet or a phone; the complaint's mark goes once a diagnosis exists.
- Diagnosis: the chosen one takes the list's place with «تغيير»; the side has a fourth option, «دون جهة»; a row's menu also has «انتهى في هذه الزيارة».
- Services: «أضف خدمة» when there is no usual one. Follow-up: «التاريخ المقترح», counted from today, with the visit's own type.
- «بانتظار التوقيع»: «راجع ووقّع»; signing says what it does above the button, then opens the next draft (its button waits 0.8 s, so a second press signs nothing); empty visits are deleted without a question; «مسودات حديثة»; a line when nothing is late; times in the clinic's zone. The owner's page is linked from the clinic settings until A-07-15.
- Offline, these cards only read (the device's store is A-07-15). The LOINC notice stands on «حول التطبيق».

## Notes for the next session
A-07-13 can use `clinical/vitals/model.ts` (words, units, marks) and `clinical/diagnosis/` (problems, `offerOf`) on the chart. A-07-15 moves the owner's link to the clinical settings and gives these cards the offline store.
