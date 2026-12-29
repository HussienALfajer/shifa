# Spec A-11b: the patient app

Status: Approved by the owner 2026-12-24 · Date: 2026-12-24 · Risk tier: T0 (authentication, patient clinical data leaving the clinic, tenancy/RLS, migrations, permissions) · Owner: product owner
Second half of A-11 (OD-278), after [A-11a](A-11a-doctor-verification-and-online-booking.md), whose booking engine it uses. Builds also on [A-05](../scheduling/A-05-queue-and-reception-day.md), [A-07](../clinical/A-07-visit-and-clinical-record.md), [A-08](../clinical/A-08-prescriptions-reports-printing.md), [A-09](../messaging/A-09-messaging-and-verification.md) and [A-10](../scheduling/A-10-voice-calling.md). Domain: [patient-app](../../domain/patient-app.md). Decisions: ADR-0012, ADR-0013, ADR-0016, ADR-0017, ADR-0038, ADR-0047, ADR-0054, [ADR-0063](../../adr/0063-patient-account-outside-clinics-and-published-directory.md); OD-14, OD-20, OD-52, OD-265, OD-276, OD-277, OD-278.

## Goal
A patient stays at home until their turn is near. From one phone they book for the family, follow the queue live, are called to the right room, and find the prescription and reports the clinic gave them. What one adult's file holds is not opened to another adult by a shared phone number.

Requirements: PAT-01 to PAT-14, PAT-18, PAT-20 to PAT-23, PAT-25 to PAT-27, PAT-29, PAT-30; PLT-07, PLT-08; CLN-13, CLN-20; SCH-19 (self check-in), SCH-24; MSG-20, MSG-21, MSG-24 to MSG-28, MSG-30, MSG-33 to MSG-36 (app side); VOX-26.

## User stories
- Reem → opens the app → sends the WhatsApp code → «وجدنا ملفين على رقمك» → enters her birth year, then her daughter's → both appear.
- Abu Ahmad, who has no WhatsApp → reception scans the code on his phone → he is in.
- Reem → takes number 31 at home → «أبلغني قبل 5 أدوار» → leaves when the phone rings → «تفضّل إلى العيادة 2».
- Reem → at the pharmacy → opens the prescription full screen.
- Doctor → after signing → «أظهر الملخص للمريض» → checks the text → sends.
- Khaled → manages his old father's file after the father agreed at reception.

## Acceptance criteria
Account (PAT-09, PAT-12, PAT-13)
1. Sign-in proves a +963 or +90 phone by A-09's WhatsApp code or by the claim QR at reception. Reception's word reaches that clinic's part of the account only, on every page, and what the session books itself (8), until the phone sends a code: it then gives and types no consent code and does not change the number (`phone_unproven`). It opens a new or an empty account at once; an account that names somebody, or is open on a phone, opens a day after the answer of criterion 3, for a day: its phones are told that a new phone asks and when it opens, and any use of it in the first day refuses (`stopped`), for four weeks, as when an account moves (ADR-0069, OD-296). What the app does by itself, such as drawing a push, is no use. The app keeps waiting through a restart; a WhatsApp code opens it at once. The privacy text is accepted first and its version kept; a new version asks again.
2. A session is bound to its device, its token kept in the phone's keystore, and ends after 90 days without use. «أجهزتي» lists devices and ends any. A new device proves the phone again.
3. **A number may pass to another person.** Signing in on a new device to an account that exists also asks the holder's birth year. After three wrong answers the account opens only at reception, or the person says «هذا الرقم جديد لي»: an empty account starts, and the old one loses the number and its links until its owner is identified at a clinic. After reception's word alone, each of these answers waits its day first (1).
4. A changed number is proven from the signed-in app, on a phone that proved its own (1). Clinics keep the contact phone they have until reception changes it; the chart shows that it differs.
5. «قفل ملفي الطبي» asks for the phone's own lock or fingerprint before medical pages; it is offered once and stays optional. Medical pages are hidden in the app switcher.
6. The account can be deleted in the app and on a public web page without the app. It asks what to do with coming appointments, signs out everywhere, can be undone for 14 days, then erases the account, family, self-reported data, inbox and devices. Clinics keep their charts, and the page says so.

Family and links to charts (PAT-10, PAT-11, PLT-08; OD-277)
7. One account holds the person and up to 10 family members, each with name, sex, birth date and relation. Every booking, appointment and file page names its person and can switch.
8. Charts whose contact phone is the proven one are offered with the clinic's name and the given name only. The person picks who it is and enters the birth year, which must match (one year either way when the clinic estimated it). Nothing links by itself; three wrong answers send to reception. After reception's word on the phone only that clinic's charts are offered; a booking in another clinic makes its own chart, whose link opens no file and ends when the clinic joins it to one it had, by a merge too, unless both name the same person or somebody agreed since. A link and its end are audited and shown in the chart.
9. **A link opens appointments. The medical file opens** only when the chart is the holder's own (name, sex and birth year agree with the account) or a child under 18.
10. **Another adult's file** opens after that adult agrees: in person at reception, where staff confirm «صاحب الملف حاضر ووافق», or from their own account. The adult can end it in either way at any time, at once.
11. When a child turns 18 the file closes to the parent until the now adult agrees; the appointments stay. The app says it 30 days before.
12. Staff see on the chart «حساب المريض»: who is linked, since when, which access and by whose consent; they may end a link with a reason.

Find and book (PAT-14, PAT-18, PAT-19)
13. Search by specialty, city, area and doctor or clinic name, tolerant of Arabic spelling (ADR-0034), over A-11a's published listing. Order: name match, then nearest free time; the page says so. Favourites are kept in the account.
14. Booking, holds, limits, approval, moving and cancelling are A-11a's (14–26) with the source `app`. A clinic's link or QR opens in the app when it is installed.

The day (PAT-20 to PAT-23, SCH-19, VOX-26)
15. «مواعيدي» lists coming and past appointments of each person, whoever booked them, in every linked clinic, with state, directions, call and calendar.
16. The live view shows now, my number, ahead, expected time and delay, by websocket while open and every 20 s without it. When it cannot refresh it keeps the last figures with their time.
17. **«اقترب دورك»** is sent once when the chosen number of patients is ahead (2, 3, 5 or 10; the clinic's default is 3), also to someone who took a number and has not arrived. It says how many are ahead, never a promise of time.
18. **«تفضّل إلى العيادة 2»** is sent on each call and recall to the patient waiting, with A-10's destination or the doctor's name. It ends after 5 minutes. When the turn passes the app removes it.
19. The reminder has «تأكيد» and «إلغاء» in the notification and in the app; both act at once, cancelling within the clinic's deadline. «تأكيد» also closes an «إلغاء» the patient wrote by WhatsApp before they pressed it; one written after the press, while the phone had no internet, stays for the reception.
20. **Self check-in** is off until the owner turns it on. The waiting-room screen shows a code that changes daily; scanning it from 2 hours before the time marks arrival as «سجّل وصوله بنفسه». Without a screen reception does it.

«ملفي الطبي» (PAT-25 to PAT-27, CLN-20; OD-276)
21. **By itself:** a prescription, sick leave, medical report or referral appears when issued. The doctor can untick «يظهر في تطبيق المريض» at issue or later. The owner can turn a kind off for the clinic.
22. **By the doctor's press only:** the visit summary and each attachment. The summary is prepared from the diagnoses (without those that ended in the visit, OD-320), plan and follow-up of a signed visit; the doctor edits it (≤ 1,000 characters) and sees it as the patient will. The note itself is never shown.
23. What was shown can be withdrawn; the app removes it at its next contact, and the doctor is told whether it had been opened. A cancelled document stays, marked «ملغاة», with its replacement first.
24. Documents issued before the clinic began using the app appear only if the doctor shows them.
25. A document opens as the stored PDF of A-08, checked by its hash. A prescription has a full-screen view for the pharmacy. «مشاركة» uses the phone's share sheet after saying that the paper leaves the app.
26. «من فتح ملفي» lists for each linked clinic the day, the role and the clinic, never a member's name; support openings are named as such (data handling §3).

What the patient tells (PAT-26, CLN-13)
27. Per person: allergies, chronic conditions, current medicines and blood group. They reach a clinic only when the patient agrees, asked at the first booking there and changeable per clinic. In the chart they show as «ذكره المريض» until a doctor confirms (A-07), and count in A-08's allergy check with that mark. Later edits arrive as new items; nothing a clinic confirmed changes.

Inbox and notifications (PAT-29, PAT-30; ADR-0038)
28. Every message to the patient is in the inbox, whatever channel carried it; kept 12 months, read state per account.
29. A notification or inbox line names person, clinic, day and time or number. For a medical item it says «ورقة جديدة من العيادة» and never its kind, the doctor's specialty or its content.
30. Permission is asked after the first booking. The app reports device state and receipts, uses the «مواعيد» channel and clears stale notifications. The battery guide per brand is offered on first run and when push looks blocked; no exemption is requested.

The app (PAT-01 to PAT-08)
31. **Offline:** appointments, the last live view, the inbox and opened documents stay readable in an encrypted store. A cancellation or confirmation made offline shows «بانتظار الاتصال» and is sent on return; past the deadline it is refused and said. Booking needs a connection. Signing out, a removed link and deletion erase their part of the store.
32. On a phone with 2–3 GB of memory: cold start under 2.5 s, lists at 60 frames, APK under 30 MB per ABI.
33. Built from `shifa_ui` and our tokens, light and dark, right to left, Western digits; text up to twice the size, TalkBack labels, and still pictures when the system asks for less motion. Two signature animations at most: booking confirmed, your turn.
34. The server names the oldest supported version; an older app shows «حدّث التطبيق» and keeps its stored appointments readable. A licence page credits the Solar icons.
35. Google Play, and the same signed APK from our site.

From the design slice (gap answers 36–57, improvements 58–65, the clinic's side 66–69, the contract's review 70–75), approved with the drawings:
36. Five tabs: «الرئيسية», «مواعيدي», «بحث», «ملفي», «حسابي»; the inbox is under the bell.
37. A family member without a chart in any clinic can be booked for.
38. An adult agrees from their own phone by a 6-digit code, valid 10 minutes and once. It opens the charts of that adult at that moment; a clinic added later asks again.
39. Once a file closes, the other account sees that it is closed, never who closed it, when or why.
40. The distance of «اقترب دورك» is chosen per appointment (2, 3, 5, 10 or none) and remembered for the next.
41. The file is one list over every clinic, newest first; a paper is «جديد» until opened.
42. With the lock on, the file locks again after 5 minutes away from the app.
43. A device ended from another one erases its store at its next contact.
44. Removing a family member keeps their appointments in the clinic, and says so first.
45. «إلغاء» inside a notification is sent after 10 seconds, with «تراجع» until then.
46. When a turn has passed the app sends the patient to reception; it puts nobody back by itself.
47. At self check-in the patient chooses who arrived when several of the family have an appointment there today; a code that does not fit (another clinic's or an old one), too early, no appointment there today, a request not yet approved and check-in switched off each say so.
48. Each health question takes «نعم», «لا يوجد» or «لا أعرف»; an unanswered one is not «لا يوجد» for the doctor.
49. Ending the sharing of health answers leaves the clinic what it already has.
50. «من فتح ملفي في العيادة» shows the last 12 months.
51. Deleting the account asks whether to keep or cancel coming appointments; those past their deadline stay.
52. Signing in during the 14 days offers to restore the account; cancelled appointments do not return.
53. A summary can be sent before the patient has an account; it shows once a chart is linked.
54. An edited summary replaces the sent one and says «عُدّل» with the day and what changed.
55. An addendum does not change a sent summary; the doctor is reminded to check it.
56. Switching a kind off applies to papers issued from then on.
57. A booking begun before sign-in goes on after it; an app too old to connect still shows its stored appointments.
58. One silent ongoing notification follows the live turn on the lock screen, and can be switched off.
59. «متى أنطلق؟»: from the travel time the patient picks, the app says when to leave and notifies them; no location is asked.
60. Doctors can be searched and read without an account.
61. The pharmacy view keeps the screen lit.
62. «جرّب إشعارًا» sends a test and asks whether it appeared.
63. A sign-in from a new device is told to the others.
64. The file can be filtered by kind of paper.
65. The clinic's «حساب المريض» card shows a QR to install the app.
66. After three failed tries reception can link after seeing an identity paper, correct the birth year, or correct the phone; until linked it sees the last three digits only. A link made there still needs an adult's consent for the file.
67. The waiting-room screen shows the check-in code in a column of its own; no number on the screen becomes smaller, and the code goes when the screen is offline.
68. Reception can take back an arrival the patient recorded, until the call; the number stays.
69. The deletion page works without WhatsApp through reception's code; the member who confirms is not told what it is for. Such a deletion waits a day first, the account's phones told and any use refusing it, then is confirmed on the page again; it counts and cancels that clinic's appointments only, and says so (ADR-0069).
70. A paper the doctor cancels because it was issued for the wrong patient is withdrawn from the app by itself; every other cancelled paper stays marked (narrows 23).
71. A chart is offered to whoever proves its contact phone or its second phone; 8's birth year holds for both (widens 8).
72. An adult's code links their own charts to the relative's account and opens them, also when the two phones differ (completes 10).
73. The three tries of 8 are counted per chart and proven phone; a new account does not renew them (tightens 8).
74. An account closed after three wrong birth years, or one that lost its number, comes back by identity: reception types the name and birth year from the paper, is told only whether they agree, and never sees the account (completes 3). A proven phone alone never opens it. An account that still has its number comes back after a day, its phones told; the files of the other clinics close until each opens them again (ADR-0069).
75. After reception takes back an arrival, only reception can record it again that day.

## Edge cases
- The account's phone is the contact phone of a stranger's chart by a typing error: 8's birth year stops the link; reception corrects the phone.
- Two parents each with an account: both may link the same child; either's booking is seen by both.
- Merged charts: the link follows the kept chart; when both had links with different access, the narrower stays until confirmed again.
- A clinic is suspended or leaves: coming appointments show «العيادة غير متاحة، اتصل بها»; documents already released stay readable while the platform holds them.
- A walk-in whose chart is linked sees the live view without booking.
- A chart whose phone is changed by reception: an open file stays linked, is marked, and its holder is told; a link of appointments alone ends when its own number is no longer on the chart (OD-295).

## Permissions
| Key | Grants | Default roles |
|---|---|---|
| `patients.app_links.manage` (new, sensitive) | see and end links; record an adult's consent | owner, receptionist |
| `clinical.release` (new, sensitive) | show or withdraw a summary, attachment or document; own visits and documents | doctor |
| `clinic.settings.manage` (exists) | kinds shown by themselves, self check-in, default of 17 | owner |
| `patients.phone.verify` (A-09) | the claim at reception | owner, receptionist |
A patient is a separate kind of signed-in person: no clinic permission, no staff route. A member who is also a patient has two separate sessions. Support sessions see that links exist, never whose.

## Money, abuse and privacy
- No payment and no amounts in the app except A-11a's public fee and, once built, the prices of a treatment plan its dentist sent (OD-340, [B-02a](../dental/B-02a-treatments-and-plans.md)).
- A patient reads clinic rows only through a link, one clinic per transaction, under policies that name the charts of that link (ADR-0063); an isolation case for each table and each wrong person, link or clinic.
- Every release, withdrawal, consent, link and document opening is audited by ids.
- Never in push payloads, logs, crash reports, analytics or URLs: names with medical content, document kinds, codes, tokens, birth dates. No third-party analytics or advertising.
- Abuse: guessing charts by birth year (three tries per chart and account, then reception; the answer never says what was wrong), a stranger with a recycled number (3), coerced consent (10 ends at once and quietly: the other account sees only that the file closed).

## Verification contract
| Criteria | Proof |
|---|---|
| 1–6 | API tests on A-09's fakes: both proofs, the recycled number, device end, deletion and undo by a fake clock with what remains checked table by table |
| 7–12 | API tests: matching table (exact, estimated, wrong, three tries); access for holder, child, adult, turning 18; consent both ways and its end taking effect on the next request |
| 13, 14 | The Arabic name corpus finds the same doctor; A-11a's journeys repeated through the app |
| 15–20 | API tests: one «near» per appointment at each distance, called and recalled with TTL and removal; the daily code refused the next day and outside its hours; live view ≤ 2 s |
| 21–27 | API tests per kind and switch, unticked, withdrawn, cancelled, before the start date; hash checked; leak test: note text in no patient answer; self-reported allergy in A-08's check |
| 28–30 | A-09's push suites on the real app in the emulator; a scan of every payload for forbidden fields |
| 31–34 | Integration tests: airplane mode cold start, a queued cancellation inside and past the deadline, erasure after sign-out; goldens in RTL at 3 text sizes, light and dark; start time, jank and APK size recorded in CI |
| 36–75 | With the criterion each one adds to: API tests of the contract's rows, goldens and the journeys of A-11b-05 and A-11b-06 |
| Tenancy | Isolation cases; permission matrix with the patient principal on every existing route |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: goldens and emulator screenshots compared with the approved drawing; Patrol or Maestro journeys against the real backend (sign in → link → take a number → near → called; prescription; father's consent) |

## Screens (inventory; drawn before the API, ADR-0047)
Patient app (Android phone, light and dark; small phone and large text shown for the main ones):
- **Start**: welcome, privacy text, phone, WhatsApp code (A-09's states), claim QR, birth-year question, reception needed, lock.
- **«الرئيسية»**: next appointment, today's live turn, nothing yet, offline.
- **Family**: list, add, charts found, birth year, no match, father's consent waiting, closed at 18.
- **Search** and results, filters, none found; **doctor page**; **booking** (A-11a's states), first permission request.
- **«مواعيدي»**: coming, past, one appointment, move, cancel, waiting for approval, after the deadline; **live view**: far, near, called, passed, delay, not refreshed; self check-in.
- **«ملفي الطبي»**: list by person, document, pharmacy view, summary, attachment, cancelled, withdrawn, closed, empty; **«معلوماتي الصحية»** and sharing per clinic; **«من فتح ملفي»**.
- **Inbox**; **settings**: devices, notifications and battery guide, lock, privacy, licences, delete account; update needed; error.
Public web: delete-account page.
Clinic web (desktop, tablet, phone): «حساب المريض» card and the consent step; the tick at issue; «أظهر الملخص للمريض» with its preview; show and withdraw on attachments and documents; owner's settings of 17, 20 and 21; the check-in code on the waiting-room screen.

Drawn in [A-11b-01](../../slices/A-11b-01-design-and-screen-contract.md); routes in the [screen contract](A-11b-screen-contract.md).

## Dependencies
Needs A-09-02 to A-09-04, A-10-03 (destinations; without it 18 uses the doctor's name), A-11a's account, listing and booking. The app's shell, components and goldens (31–34) need merged work only and can run beside them.

## Out of scope
iOS (its users book on the web); medical content on the web; ratings; payment; medicine reminders, lab results, telemedicine (PAT-28); a chat with the clinic; sharing a file between clinics (PLT-09); Huawei Push Kit; search by location; other countries' numbers; English or Turkish (OD-16).

**Before launch, not before coding:**
- Google asks medical apps to be published by an *organisation* account, with a health declaration, a privacy policy and a web link for deleting an account (6). The owner's account type must be checked (OD-03).
- From 2027 Android phones will ask that APKs outside Play also come from a registered developer: the app is registered in the same account (35).
- Real phones in Aleppo and Azaz for push and the battery guide (OD-52); the lawyer's reading of the privacy text and of age 18.

## Open questions
None. OD-276 and OD-277 were answered by the owner on 2026-12-24 (both recommendations).

## Sources
[RN-07 §5], [RN-10 §5, §6], [RN-19 §B1–§B13], [RN-04 §6, §7]; spikes [S1](../../spikes/s1-offline-sync.md), [S7](../../spikes/s7-push.md). From search results of 2026-12-24, the pages not opened: Google Play [account types](https://support.google.com/googleplay/android-developer/answer/10788890) and [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111); [Android developer verification](https://www.androidauthority.com/android-sideloading-rules-developer-verification-global-3737188/), global from January 2027.
