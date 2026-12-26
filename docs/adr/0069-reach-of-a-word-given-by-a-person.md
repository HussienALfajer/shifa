# ADR-0069: What a member's or a super admin's word opens: one clinic, one named person, and never at once

Status: Proposed · Date: 2026-12-26 · Deciders: product owner (with Claude) · Amends: [ADR-0063](0063-patient-account-outside-clinics-and-published-directory.md) (the reach of a patient's session) and [ADR-0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md) (what reception's confirmation of a phone is worth) · Relates to: OD-86, OD-95, OD-296 in [open decisions](../open-decisions.md)

## Context
The audit of Phase A found two places where a person's word stands for a proof and reached further than the specs say.

- **A phone confirmed at reception.** Where no WhatsApp message arrives, a member confirms that the person with the phone is present (A-09 criterion 28). Criterion 44 lets this serve that clinic. The proof forgot the clinic, so the session it opened was as good as one the phone had proven itself: it offered the charts of every clinic on the number, and it opened an account that was there after a birth year alone.
- **A super admin's help.** The reset of an owner's password, TOTP and sessions named the clinic, not the owner, so in a clinic with two owners it chose one of them. The TOTP of a member who works in two clinics could be reset by nobody, although OD-86 and OD-95 send it to the super admin.

## Decision
**Reception's word on a phone**
- The proof and the session keep the clinic that saw the person (`proven_in`, null when the phone itself sent the code). Such a session finds and links that clinic's charts alone.
- It opens a new account, or one that names nobody and is open nowhere, at once. Any other account waits: after the right birth year, an agreed identity paper or «هذا الرقم جديد لي», its phones are told (`new_device`), and it opens a day later, for one day. Any use of the account in the first day refuses. This is OD-296's rule, always applied, also when no phone has the account open.
- A code from the phone itself opens the account as before, and ends the sessions that only a reception had opened. The same holds when the account's number is changed by a code; the session that changed it goes on without the bound.
- A booking in another clinic makes its own chart, as every first booking does. Its link carries no key of the number and ends when reception joins the chart to one the clinic had.
- Unchanged: the deletion page with reception's code (A-11b criterion 69), the consent codes, and the return of an account by identity (OD-296).

**A super admin's help**
- Every action on an owner names the membership; the clinic page lists each owner. A deactivated one is refused.
- A member of several clinics gets a TOTP reset by the clinic and the phone they sign in with. The super admin sees no list of members. Nobody of that clinic with an account answers 404.
- Each action needs a reason (`lost_access`, `suspected_misuse`, `other`), ends the person's sessions and is audited with ids and the reason, never the phone.

## Consequences
+ One reception reaches its own clinic's data only, and one mistaken or false confirmation takes nobody's account: its holder has a day to be told.
+ The owner that support helps is the one that was meant, and the audit row says why.
− A person who can prove the number only at reception waits a day for an account they already have. If they go on using it on the first phone that day, the second does not open.
− Nobody is told when no phone has the account open; the wait then only gives time.
− An account being deleted comes back a day later by reception's word: asked for on the last of the fourteen days, that is too late.
− After the day the account shows all its links, other clinics' too, as after OD-296.
− The super admin has to trust that the caller is the person; the text on the page asks for a check first.
− Three nullable columns on `patient_sign_in`, one each on `phone_proof` and `patient_session`.

## Alternatives considered
- **Require the WhatsApp code for an account that is there.** Refuses for good the people criterion 27 sends to reception, because WhatsApp hides their number or they have none (A-11b criterion 1).
- **Open at once and only tell the other phones.** The files are read before anybody can answer.
- **Name the member by membership for the TOTP reset too.** The super admin would need to read a clinic's team, which the platform role cannot (ADR-0043).
