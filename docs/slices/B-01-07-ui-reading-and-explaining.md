# B-01-07 Screens: history, print, explanation and sending

Status: Done · Tier: T1 · PR: auto-merge · Branch: the thread's
Specs: [B-01b](../specs/dental/B-01b-dental-chart-reading.md), criteria 1–12, 16–18 on screen · [contract](../specs/dental/B-01-screen-contract.md), rows owned by B-01-07 · Requirements: DEN-12 to DEN-14, DEN-25, DEN-57
Needs: B-01-05, B-01-06.

## Goal
The dentist sees a tooth's past, writes the note from what was recorded, explains the mouth to the patient on the approved solid mouth, prints it and sends it.

## Plan
1. Filters, «المخطط في تاريخ سابق», the history of a tooth with its photos and its milk tooth; tagging a photo.
2. Note text: preview, add, add what is new; the pointer to a stale line; signing offers what is missing.
3. Print: preview in colour and grey, issue, print again.
4. «شرح للمريض»: choice, whole mouth, each tooth now and after, inside the tooth, child, summary, full screen; the flat stand-in on a weak device.
5. «ما يراه المريض»: preview, send, opened, changed since, send again, withdraw, no account.

Tests written first: journeys: history of tooth 36 across four visits (3), an old day is read only (2), note text beside typed text (5, 16, 17), explanation from choice to summary writes nothing (7–10), sent, changed and sent again (11, 12, 18); axe in light and dark.
Estimated hand-written lines: ~6,000.
Reviewers: `reviewer`, `critic` on screenshots compared with the drawings.

## Decisions
- **The lines go to «الفحص»**, the section of the product's template; the drawings call it «المعاينة والإجراء». The button to add them and the pointer to what no longer holds stand under that section, and the button in the visit's bar too.
- **A deleted line is offered again**; one the dentist rewrote and that still names its tooth is not. The system reads the text for that and never changes it.
- **«أضفها ووقّع» saves, then signs only if its own save is all that changed**; anything else that came meanwhile is asked about again.
- **The history opens in a panel from «تاريخ السن»**, on the tooth's card; under a closed day it ends at that day.
- **An old day names what stood then and was a mistake** («كان عليه سجل أُنهي بعدها لأنه خطأ») instead of drawing it.
- **The room for the patient is a native dialog over the page**, always dark: the visit's keys and bar are out of reach. A child is told of as a son or a daughter below 18, as the server's copy is.
- **On a phone the room's buttons are smaller and the hint goes once a tooth is told**, so that «التالي» is in sight.
- **The print window has the width of the other paper windows** (560), narrower than drawn.
- **The bar of a signed visit keeps who signed and when**, with the state of the sending after it.
- **An existing treatment is told as one**: «موجود» in the history, «علاج سابق: …» in the note. It must not read as found today, or as done by who writes.
- **An impacted tooth lies in the bone and leans on the one in front of it** in the solid mouth that is told; the chart itself draws it in its place, with its sign.
- **A photo tagged or hidden in the patient's files** is read once with the mouth when «الأسنان» is next in front: each reading is audited.
- **The sentences that say what the patient did follow the patient's sex**; titles and buttons do not.
- **The first press on the solid mouth is prepared while the mouth opens**, and the gum is tried by a press in parts: CI measured it at 208 ms of the 200 allowed, with work that B-01-04 had left to the first press. About a fifth less now; the limit is as it was.
- `AlertDialogAction` of `@shifa/ui` takes the variant `secondary`, for «وقّع من دون إضافتها».

## Locked test changes
- `b01-teeth-people.test.tsx`: the assistant's empty card now holds «تاريخ السن»; the question before signing has «وقّع من دون إضافتها» where records are not in the note (`e2e/tests/clinic-web-b01-teeth.spec.ts` likewise).
- `a07-visit.test.tsx`, `a07-device.test.ts`: the conflict's fixture gained `dentalRecords`, which the contract always sends.

## Evidence
- `packages/dental-chart/test/{history,shown,note}.test.ts`; `packages/mouth/test/patient.test.ts` and the told mouth's; `packages/web-shell/test/b01-{reading,note,print,send}.test.tsx`, `a07-note-saver.test.ts`.
- `e2e/tests/clinic-web-b01-reading.spec.ts`, seven journeys on the built app: the filter and an old day, tooth 36 across four visits with its photo, the note and signing, the explanation that writes nothing, printing, sending to a phone, changed, sent again and taken back, a phone's width. axe clean in light and dark on each screen.
- Seen on the running product with the solid mouth, on a laptop and at a phone's width, beside the approved drawings.
- `critic`, one round on the built screens beside the drawings: ten points, eight fixed; the printed mouth's missing dot and a picture on a file's row of the visit went to the [backlog](../backlog/from-B-01-07.md).
- `reviewer` on `a6162ca4`: no blocking finding, one high, four medium, three low. Seven are fixed, each with a test where it can be made to fail without two real tabs: a deleted line hidden by another tooth's same words, a line whose record the server refused, text cut and pasted back, signing past another tab, the photos on the patient's file, the extra audited read, and the reason beside «أضفها ووقّع». The eighth is in the backlog.

## Stopped at
Merged. B-01-08 waits for the owner's word.
