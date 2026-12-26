# Backlog: messaging and voice

Status: Living · One line per item: severity · what · when · source. Rules: [README](README.md)

- **low** · owner question · Stopping all sending keeps only the last reason; the audit says a stop happened, not why. Decide whether a history is needed. · When the super admin messaging page is used for real · A-09-02
- **low** · A patient who presses «تأكيد» in the app on an appointment already confirmed leaves no dated record, so an «إلغاء» written before it and heard late (after an outage) still opens a cancel request. Write the press down, and let `confirmedAfter()` read it. · When `my-answers.service.ts` is next touched · second sweep of the audit of phase A
- **low** · Where the WhatsApp gateway writes ban codes 463 and 475 in an ERROR ack was never seen for real; `refusalCode()` looks for its phrase anywhere. · When a real 463 or 475 is captured · 0.3-S5c
- **low** · SILMA's image builds transformers-stream-generator from an sdist with unhashed setuptools despite --require-hashes (spikes/s6-voice/silma/lock.sh). · When the SILMA image is next rebuilt to make a voice pack · 0.3-S6a
- **low** · check-fixtures.ts lets structural fields (name, author, source, version, browser) hold any text without a digit run; a real name could pass into a public fixture. · Before another WhatsApp capture is committed · 0.3-S5c
- **low** · The answers of the WhatsApp state and QR do not name their clinic; the page asks /auth/session after each to be sure. Add clinicId to WhatsAppState and WhatsAppQr and drop the second request. · With the next messaging API change · A-09-05
- **low** · A clinic's phone number may break over two lines in a patient's WhatsApp message; check on a real phone that a number with no-break spaces can still be pressed. · At the next WhatsApp test on a real phone · A-09-05
- **low** · When a patient cancels their own appointment late, or WhatsApp is stopped, reception gets a task to tell the patient about it. · When messaging/engine/appointments.ts is next touched · A-11a-04
- **low** · Reception's «واتساب متوقف» banner changes only at the next read of the list: the signal messaging.whatsapp goes to owners. · When messaging signals are next touched · A-09-06
- **low** · Reception's banner does not say since when and why WhatsApp stopped, and a reply's row on the board has no minutes, as drawn; both need response fields. · With the next change of reception's messages API · A-09-06
