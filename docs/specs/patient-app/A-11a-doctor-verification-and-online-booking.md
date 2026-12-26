# Spec A-11a: doctor verification, public pages and online booking

Status: Approved by the owner 2026-12-24 · Date: 2026-12-24 · Risk tier: T0 (public writes, tenancy/RLS, patient data, identity papers, migrations, permissions) · Owner: product owner
First half of A-11 (OD-278); the second is [A-11b, the patient app](A-11b-patient-app.md). Builds on [A-02](../platform/A-02-settings-entitlements-console.md), [A-03](../patients/A-03-patients.md), [A-04](../scheduling/A-04-appointments.md), [A-05](../scheduling/A-05-queue-and-reception-day.md), [A-06](../billing/A-06-billing-three-currencies.md) and [A-09](../messaging/A-09-messaging-and-verification.md). Domain: [patient-app](../../domain/patient-app.md), [scheduling-queue](../../domain/scheduling-queue.md) §2, [platform](../../domain/platform-and-configuration.md) §2, §6. Decisions: ADR-0010, ADR-0016, ADR-0036, ADR-0047, ADR-0053, ADR-0054, [ADR-0063](../../adr/0063-patient-account-outside-clinics-and-published-directory.md); OD-15, OD-149, OD-278.

## Goal
A patient opens a clinic's link or scans its QR, sees a doctor we have verified, the hours, the fee and the next free time, and books or takes a number in under two minutes without installing anything. The booking lands in the same calendar and queue reception already uses, under rules the clinic set, and can never double-book or block reception. The app (A-11b) books through the same engine.

Requirements: PLT-08 (the online chart), PLT-11, PLT-12, PLT-39; SCH-10 to SCH-13, SCH-17 (app and web sources); PAT-15, PAT-16, PAT-19, PAT-22 (rules), PAT-31, PAT-32, PAT-34; MSG-04 (online bookings). PAT-33 was built in A-05.

## User stories
- Doctor → «توثيق حسابي» → specialty, licence number, three photos → next day «حسابك موثّق».
- Super admin → «توثيق الأطباء» → the licence photo is unclear → returns it with a note → the doctor sends that photo only.
- Owner → «الصفحة العامة» → checks the preview → «انشر» → prints the QR poster for the door.
- Reem, on an iPhone → the clinic's link → د. سامر → «استشارة» → Thursday 10:15 → «لابنتي سلمى» → sends the code by WhatsApp → «تم الحجز».
- Receptionist → bell «حجز جديد من الإنترنت» → the row is already in Thursday's list, marked «ويب».
- Reem → «مواعيدي» on the same phone → moves the appointment to Saturday; three hours before the time only «اتصل بالعيادة» is offered.

## Acceptance criteria
Doctor verification (PLT-11, PLT-12)
1. A member holding the doctor role sends from «حسابي»: name as on the identity paper, specialty (general, dental, orthopedics), licence or syndicate number, optional licence end date, and photos or PDFs (≤ 10 MB each) of the identity paper, the degree and the licence. States: not sent, in review, returned with a note per item, verified, stopped. A returned item is sent again alone.
2. Verification belongs to the person, not the clinic: one approval serves every clinic they work in. A clinic's owner sees the state only, never the papers.
3. The super admin works a queue, oldest first, with the wait shown: opens each paper, approves, returns or stops with a reason. Approval sets the specialty; the doctor cannot change it afterwards. Every opening and decision is audited.
4. A change of name, specialty or licence goes back to review while the page keeps the approved values. A changed branch address or map pin shows at once and joins the queue to be checked. A licence near its end date (30 days) is shown to the doctor and the queue; passing it delists nobody by itself.
5. Papers are encrypted (ADR-0054's method, a platform key), served only to a super admin with TOTP, never to a clinic, a support session or an export. The identity paper is deleted 30 days after the decision; the degree and licence are kept while the doctor is verified and 12 months after.
6. An unverified doctor uses all of Shifa; they are only not public. A-08's printed specialty and number stay the doctor's own statement.

Public page (PLT-39, PAT-16, PAT-31)
7. The owner publishes the clinic in «الصفحة العامة»; nothing is public before. The address is `<name>.<platform domain>`: 3–30 Latin letters, digits or hyphens, unique, not reserved, chosen by the owner once; the super admin may change it, and the old one redirects.
8. A doctor is listed only when all hold: verified, agreed themselves «أظهرني للمرضى», clinic published and not suspended, entitlement `public.booking` (on in all plans), and an active week in the branch. When one ends they leave the page, search and booking within 60 s; booked appointments stay.
9. The page shows photo, title, name, specialty, «موثّق», a text of at most 500 characters without links or numbers, branch, address, map, public phone, hours, the next free time or today's queue («الآن 12 · التالي في الحجز 31»), and the fee. The doctor writes the photo and text; the owner may hide them.
10. **Fee.** The owner picks per doctor: the price of one service in its own currency, or «السعر في العيادة». It follows the price list. Nothing is converted.
11. The branch gets a map pin set by the owner; the map is MapLibre on our own tiles (ADR-0010) and loads only when asked; «الاتجاهات» opens the phone's map app. Without a pin the address stands alone.
12. The page is rendered on the server and readable without scripts; largest paint ≤ 2.5 s on a throttled 3G profile. Published pages are indexed; booking steps are not.
13. A poster with the clinic's QR prints at A4 and A5, and per doctor. The opt-in poster of A-09 stays separate.

Online rules (SCH-10)
14. Per doctor and branch: online booking on or off (off until turned on), the types offered, how far ahead (1–60 days, 30), least notice (0–48 h, 2 h), most online bookings per shift (none, or a number), cancellation deadline (0–72 h, 4 h), and confirmed at once (default) or after approval. A change applies to new bookings only.
15. Public free time is A-04's function under these rules. It answers times or, for a queue shift, whether a place is left, the next number and its expected time; never who booked, why a time is missing, or an overbooking. Today's number can be taken until the shift ends or fills.

Booking (SCH-12, SCH-13, PAT-19, PAT-32)
16. Steps: type → time or number → for whom → proof of the phone → review and confirm. The review names clinic, branch, doctor, person, time, fee, deadline and «احضر قبل 10 دقائق».
17. Choosing a time holds it 5 minutes with a countdown, and until the code expires once the proof starts (15 minutes at most in all). One hold per device. **A hold binds other online patients only: reception may book over it**, and the holder is told «حُجز هذا الوقت للتو» with the nearest free times. Recommended, waiting for the owner: choosing the same time or number again while it is held goes on with the same hold, so its 15 minutes in all do not start anew; once the hold ended or was let go, it does.
18. The phone is proven by A-09's reverse WhatsApp code, purpose `patient_sign_in`. It opens the person's one account (ADR-0063), after they accept the privacy text, whose version is stored. A device already proven skips this step. A person with a hidden number, or without WhatsApp, is given the clinic's phone.
19. For whom: the account holder or a family member: given, father's and family names, sex, birth date or age, relation. No reason for the visit is asked, because it is health data typed on a public page.
20. **Chart.** A person linked to a chart in this clinic books on it. Otherwise confirming creates a chart marked «من الإنترنت» with A-03's duplicate check; reception sees «ملف مشابه» and joins the appointment to the existing chart or keeps the new one. The patient is never told that a similar chart exists.
21. Creation is idempotent by a client id. The database constraints of A-04 decide: of two at once one gets the time, the other 409 `slot_taken`. Staff rights, prices and notes never come from the request. When the answer to a booking is lost, the page and the app say that it is not known, never «لم يُثبَّت», and ask for the booking by its id before a new hold, when the hold ends and when the next try is refused; found, it ends as booked. In the app, recommended, waiting for the owner: only one that is booked or waits for the clinic ends it so; one that was cancelled, declined, not answered or is over does not, and the new booking goes on. What is tried again is always the booking as it was sent, not what was chosen since.
22. **Approval.** A booking to approve reserves its time or number and appears in «طلبات الحجز» with person, doctor, time and earlier no-shows. Reception accepts, or declines with a reason key. Unanswered after 24 h, or 2 h before the time, whichever is first, it is declined by the system with «لم تؤكده العيادة». The patient is told each time.
23. Online bookings carry the source `web` or `app` in the calendar, queue and reports, and a notice through A-09's bell, grouped.
24. **Changing it.** Until the deadline the patient cancels at once, or moves to another free time of the same doctor under the same rules; after it, only the clinic's phone is shown. Reception sees who did it («المريض · ويب»). A-09's «إلغاء» reply stays a request (OD-266), because a text can be misread and a button cannot. Recommended, waiting for the owner: while the clinic is suspended or has left, nothing is changed from here, a cancellation, «تأكيد» and the withdrawal of a move included (409 `call_clinic` with the clinic's phone), because nobody there would read it; deleting the account still cancels what is coming.
25. **Limits.** One active booking per person, doctor and day; 3 per person in a clinic; 10 per account. Starts, holds and searches are limited by device and address, never so that a stranger can block someone's phone.
26. Staff may switch online booking off for a chart («لا يحجز عبر الإنترنت»), audited; the patient is asked to call. Nothing blocks by itself (SCH-27).

After booking
27. The result page gives the appointment, «أضف إلى التقويم», the clinic's WhatsApp opt-in link, and the app. «مواعيدي» lists this account's bookings on that device for 30 days, with sign-out. It holds no medical content.
28. On the day it shows A-05's public view: now, your number, ahead, expected time, delay. A-05's ticket page is unchanged.
29. Confirmation, moves, reminders and delays go through A-09's events.

From the drawings (A-11a-01, approved 2026-12-24): gap answers
30. The clinic page orders its doctors by nearest free time, then by name.
31. For a doctor in two branches the patient chooses the branch before any time is shown.
32. A browser closed while the code is being sent goes on from the same step when it is opened again on that device.
33. «أحتاج وقتًا أكثر» adds 5 minutes to a hold, 15 minutes in all (adds to 17).
34. Whoever books for someone else also gives their own name (adds to 19).
35. A page opened inside Facebook's browser offers «افتح في المتصفح» before the code.
36. The fee shown at booking is kept with the appointment; the final one is the clinic's.
37. A move that needs approval keeps the old time until the clinic accepts, and for good if it declines or does not answer.
38. A patient moves one appointment at most three times.
39. A decline has one of four reasons, worded as the patient reads them; no free text.
40. A similar chart can be joined until the first visit; the new, empty chart is then archived.
41. «طلبات الحجز» shows in the menu when a doctor uses approval or a request waits.
42. Publishing needs one doctor ready to show, a branch address, a public phone and published hours.
43. A stopped page says so and gives the phone; bookings and the address stay.
44. An old address redirects for 12 months (completes 7).
45. Switching online booking off cancels neither bookings nor requests.
46. A doctor who is not listed sees which condition is missing.
47. A doctor has one photo and text for all clinics, and agrees to show clinic by clinic.
48. When two super admins open one request the first decision counts, and the second sees it.
49. Papers are viewed, not downloaded.
50. A wrong branch address goes back to the owner with a note, and the page is not affected.
51. A stopped doctor reads the reason and how to write to us, and sends again only once reopened.
52. A changed privacy text is asked at the next booking.
53. A queue number is cancelled by the patient until it is called; the deadline of 14 is for times (amends 24).
54. In booking, each type shows the price of its own linked service, or «السعر في العيادة» when it has none or the owner chose that for the doctor (completes 10).

Improvements kept
55. A branch may give a nearby landmark, shown under the address.
56. An appointment type may say what to bring; it shows in the review, the result and «مواعيدي».
57. The result and the page can be shared from the phone.
58. A past appointment offers «احجز مرة ثانية».
59. A declined or unanswered request offers the nearest free times.
60. Reception sees a time held online as «يُحجز الآن من الإنترنت», without a person.
61. The owner sees the page's visits, bookings and cancellations since publishing, as counts only.
62. A dark photo or one with several faces is pointed out before it is saved, on the device, and never refused.
63. The super admin is warned when a licence number belongs to another account.

From the contract's review: gap answers
64. An approval always leaves time to answer: with approval, times are offered from 3 hours ahead; a request for a number stays at least 30 minutes, or until 2 hours before its expected time if that is later, and ends with the shift (completes 22).
65. A proven number that has an account asks the holder's birth year on a new device before anything is shown, with A-11b's rule 3: three wrong answers send to reception, and «هذا الرقم جديد لي» starts an empty account.

## Edge cases
- A leave added after booking: the appointment enters «مواعيد تحتاج نقلاً»; nothing is cancelled by itself.
- A doctor stopped by the platform: bookings stay with the clinic, which is told; the page says «الحجز عبر الإنترنت متوقف».
- The same doctor in two clinics: one entry per clinic; times in one are not compared with the other's (A-04).
- A clinic with one doctor: its page is the doctor's page.
- A visitor abroad sees the branch's time with its city named.
- Approval mode on a queue shift: the number is given at once and is not reused when declined.

## Offline
Pages and booking need a connection; a lost one keeps what was typed and retries with the same id. Reception offline does not see new online bookings: its snapshot says when it was taken, and at sync A-05's rules place them. A number is always taken on the server, so no online booking gets a provisional one.

## Permissions
| Key | Grants | Default roles |
|---|---|---|
| `public.page.manage` (new) | publish, address, fee, hide a photo or text, poster | owner |
| `booking.online.manage` (new) | the rules of 14 for every doctor | owner, receptionist; a doctor their own |
| `booking.requests.decide` (new) | 22, 26 and joining a similar chart (20) | owner, receptionist |
| own account | verification, photo, text, «أظهرني للمرضى» | doctor |
| super admin with TOTP | the queue, papers, stops, addresses | platform |
Support sessions read these pages without papers, names in requests, or phones.

## Money, abuse and privacy
- No payment; a fee is information. No doctor pays for a place, and order is never sold.
- The public listing is a published copy with public fields only (ADR-0063): public requests never read a clinic's patients.
- Every new clinic table has FORCE RLS and an isolation case; accounts, holds and verification are global with their own policies. Each states its export (ADR-0062): requests, rules, page settings yes; holds, papers no.
- Never in logs, URLs, signals or audit: names, phones, codes, birth dates, papers. Referrers are cut.
- A public form invites bots: nothing is written to a clinic before a phone is proven.

## Verification contract
| Criteria | Proof |
|---|---|
| 1–6 | API tests: each state, one item sent again, one approval in two clinics, owner and support refused the papers, deletion by a fake clock, audit rows |
| 7–11 | API tests: each condition of 8 removed in turn; reserved and taken addresses, redirect; the fee follows the price list; a text with a link or number refused |
| 12, 13 | Largest paint on throttled 3G in CI, measured by the journey on the real backend instead of Lighthouse (A-11a-03); the page read with scripts off; print goldens |
| 14, 15 | Table tests of every rule at its edges and in the branch's zone; leak test: no cause and no person in any public answer |
| 16–21 | Browser journeys on the real backend with the fake gateway; 50 parallel bookings of one time by web and reception → one wins; reception books over a hold; replay by id; similar chart joined and kept |
| 22–26 | API tests with a fake clock: approve, decline, both expiries; deadline to the minute; each limit; a stranger cannot exhaust another phone |
| 27–29 | Browser tests: another device sees nothing, sign-out, the day's view; the A-09 event for each change |
| Tenancy | Isolation cases; route permission matrix with the new public and patient principals; leak test with synthetic data |
| 30–54 | With the criterion each one adds to: API tests of the contract's rows, and the browser journeys of A-11a-05 |
| 64, 65 | API tests with a fake clock for both ends; no name or booking in any answer before the year matches |
| 55–63 | API and component tests; 61 leaves no trace of a visitor; 62 sends nothing before saving |
| Screens | Design slice: drawings, screen-to-API contract and analysis approved; API slices: each contract row proven by a contract test; UI code slices: browser screenshot compared with the approved drawing; axe and RTL on phone sizes |

## Screens (inventory; drawn before the API, ADR-0047)
Public (phone first, then desktop; light and dark):
- **Clinic page**, **doctor page**: slots, numbers, no time soon, online booking off, page not found, moved address, loading, slow line.
- **Booking**: type, time or number, for whom, code (A-09's states), review; hold ending, time taken, limit reached, asked to call, request waiting, done, error.
- **«مواعيدي»**: list, one appointment, move, cancel, after the deadline, the day's view, signed out, empty. **Privacy text.**
Clinic web (desktop, tablet, phone):
- **«الصفحة العامة»**: before publishing with what is missing, preview, published, address taken, poster.
- **«الحجز عبر الإنترنت»** beside the doctor's week. **«طلبات الحجز»**: list, similar chart, decline, empty.
- Marks for `web`, `app` and similar chart in the calendar, queue, appointment and chart; map pin in the branch form.
- **«توثيق حسابي»** and the doctor's public profile, in «حسابي»: every state of 1.
Admin web: **«توثيق الأطباء»**: queue, one request with its papers, return, stop, changed address; empty.

Drawn in [A-11a-01](../../slices/A-11a-01-design-and-screen-contract.md); routes in the [screen contract](A-11a-screen-contract.md).

## Dependencies
Needs A-09-02 (phone proof) for booking, and A-09-03 and A-09-04 for messages and the bell. Verification, the public page and the rules (1–15) need merged work only, so their slice can run beside A-09. The specialty column and the account of ADR-0063 are used by A-11b.

## Out of scope
Search across clinics on the web (the app has it; add when asked); a reason or photos sent with a booking; ratings (OD-15); payment and deposits online; waitlist and series (SCH-07, SCH-08); custom domains (PAT-35); brand colours of a clinic (PLT-41); medical content on the web; English or Turkish (OD-16).

**Before launch, not before coding:** the platform's domain name with wildcard TLS; the lawyer's reading of the privacy text (OD-01, OD-02).

## Open questions
None.

## Sources
[RN-07 §5, §6], [RN-11 §1], [RN-06 §1, §2], [RN-17 §2]. Next.js 16 is still the supported line, with security releases in November and December 2026 ([upgrade notes](https://krishivlabs.com/blogs/next-js-november-2026-security-release-upgrade-now), from search results, not opened): the slice pins the newest patch.
