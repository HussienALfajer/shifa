# ADR-0069: What a member's or a super admin's word opens: one clinic, one named person, and never at once

Status: Proposed · Date: 2026-12-26 · Deciders: product owner (with Claude) · Amends: [ADR-0063](0063-patient-account-outside-clinics-and-published-directory.md) (the reach of a patient's session) and [ADR-0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md) (what reception's confirmation of a phone is worth) · Relates to: OD-86, OD-95, OD-296, OD-305, OD-306, OD-307 in [open decisions](../open-decisions.md)

## Context
The audit of Phase A found two places where a person's word stands for a proof and reached further than the specs say.

- **A phone confirmed at reception.** Where no WhatsApp message arrives, a member confirms that the person with the phone is present (A-09 criterion 28). Criterion 44 lets this serve that clinic. The proof forgot the clinic, so the session it opened was as good as one the phone had proven itself: it offered the charts of every clinic on the number, and it opened an account that was there after a birth year alone.
- **A super admin's help.** The reset of an owner's password, TOTP and sessions named the clinic, not the owner, so in a clinic with two owners it chose one of them. The TOTP of a member who works in two clinics could be reset by nobody, although OD-86 and OD-95 send it to the super admin.

## Decision
**Reception's word on a phone**
- The proof and the session keep the clinic that saw the person (`proven_in`, null when the phone itself sent the code). Until the phone sends a code, such a session reaches that clinic's part of the account and what it booked itself (`online_booking.session_id`): its charts, papers, appointments, visits to the file, notifications and pushes. That holds after the wait too, and in every place that reads an account by clinic: those take the account with its clinic (`PatientReach`), never the account alone.
- What closes access still reaches every clinic: removing a person, taking a consent back, erasing the account.
- Such a session neither gives nor types a consent code and does not change the account's number: 409 `phone_unproven`, with the way out (sign in by WhatsApp).
- It opens a new account, or one that names nobody and is open nowhere, at once. Any other account waits: after the right birth year, an agreed identity paper or «هذا الرقم جديد لي», its phones are told that a new phone asks for it and when it opens (`opening_asked`), and it opens a day later, for one day. Any use of the account in the first day refuses. This is OD-296's rule, always applied, also when no phone has the account open.
- A refusal stands for four weeks: until then a member's word does not begin another wait for that account. The phone's own code and an identity paper are not held up by it.
- What the app asks by itself (the receipt of a push, the inbox it draws it from, a new push address) carries `x-shifa-own-work: 1` and counts as no use. Anyone who sends it holds a session of the account already, and all it does is that a request refuses nobody.
- A code from the phone itself opens the account whole, and ends the sessions that only a reception had opened.
- A booking in another clinic makes its own chart, as every first booking does. Its link carries no key of the number, opens no medical file, and ends when reception joins the chart to one the clinic had, in the merge of two charts too, unless both name the same person or somebody agreed since.
- The device that waits keeps its proof cookie for three days. The app's token follows from the proof and the phone's secret, so the same phone may ask for it again for five minutes after an answer that was lost. A browser may not: a used proof opens nothing there.

**An account that comes back by an identity paper** (amends OD-296)
- It waits the day whenever the account still has its number, not only when a phone has it open. One that lost its number opens at once.
- The medical files of every clinic but the one that read the paper close when it moves, and stay closed, also after a sign-in on the new number, until that clinic links them again or their owner agrees. The appointments stay.

**Deleting an account on the web with a clinic's word**
- The first confirming begins the same day's wait and tells the account's phones (`deletion_asked`); a use refuses it. After it the page asks again. A code from the phone itself deletes as before.
- Only that clinic's appointments are counted and cancelled, and the page says so. In the app the session's own reach decides the same.
- The account's other phones are told of every deletion that begins, before their sessions end.

**A super admin's help**
- Every action on an owner names the membership; the clinic page lists each owner. A deactivated one is refused.
- A member of several clinics gets a TOTP reset by the clinic and the phone they sign in with. The super admin sees no list of members. Nobody of that clinic with an account answers 404.
- Each action needs a reason (`lost_access`, `suspected_misuse`, `other`), ends the person's sessions and is audited with ids and the reason, never the phone. A refused lookup of a member is audited too.
- An owner who has not set up their account is helped by the clinic's active owner, if there is one: 409 `owner_account_exists`.

## Consequences
+ One reception reaches its own clinic's data only, and one mistaken or false confirmation takes nobody's account: its holder has a day to be told.
+ The owner that support helps is the one that was meant, and the audit row says why.
− A person who can prove the number only at reception waits a day for an account they already have. If they go on using it on the first phone that day, the second does not open.
− Nobody is told when no phone has the account open; the wait then only gives time.
− An account being deleted comes back a day later by reception's word: asked for on the last of the fourteen days, that is too late.
− Who cannot send the code never sees more than one clinic in one session; the texts say so and how to go on.
− After a return by a paper, each other clinic opens its files again itself.
− What belongs to no clinic is the account's and shows in a bounded session: the family's names, the health answers typed there, favourites, the list of phones.
− A session opened by a member's word counts as a use, so it can refuse a return by a paper.
− Two charts of different people joined by mistake lose the account's link when one was made online; it is linked again at reception.
− The super admin has to trust that the caller is the person; the text on the page asks for a check first.
− Nullable columns alone, on `patient_sign_in`, `phone_proof`, `patient_session`, `patient_account`, `patient_account_proof` and `online_booking`.
− Rows from before are not bounded: a session opened by a member's word before this change keeps its reach until it ends. Nothing is in production, so there is none; a deployment with such sessions would end them once.

## Alternatives considered
- **Require the WhatsApp code for an account that is there.** Refuses for good the people criterion 27 sends to reception, because WhatsApp hides their number or they have none (A-11b criterion 1).
- **Open at once and only tell the other phones.** The files are read before anybody can answer.
- **Name the member by membership for the TOTP reset too.** The super admin would need to read a clinic's team, which the platform role cannot (ADR-0043).
