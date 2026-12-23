# ADR-0057: What a member writes offline is kept on the device under a key the server gives to that member

Status: Accepted (by Claude under the owner's delegation for A-07, 2026-12-23; pending owner confirmation) · Date: 2026-12-23 · Deciders: product owner (with Claude) · Relates to: [ADR-0031](0031-offline-sync-custom-outbox.md) (the offline outbox), [ADR-0054](0054-patient-files-encrypted-in-the-api.md) (keys derived from a root), OD-251, OD-254

## Context
Clinic computers are shared, and the line in Aleppo and Azaz drops often. Spec A-07 (criteria 23, 27, 39, 43, 58) keeps note text, vitals, diagnoses and attached files on the device until the server has them, also after a sign-out if the member chooses so. That is patient data on a shared disk. A-07-14 encrypted the upload queue with a key made in the browser that a page can use but not read out. That key lies in the same browser profile, so whoever uses the profile can open the files (its security review, M3).

## Decision
- **The key comes from the server.** `GET /me/device-key` answers a 256-bit key for the clinic and the member of the session: HKDF-SHA-256 from a key derived from `AUTH_HMAC_KEY` under its own label, with the clinic's and the member's ids. Nothing is stored on the server. It is never logged, the answer is `no-store`, and a support session is refused.
- **The browser holds it in memory only.** The answer carries the raw key; the page imports it at once as an AES-GCM key no script can export and keeps nothing else of it. It is asked for only once a second factor that is owed has passed. The key stays the same for the member: a new password does not change it. After a reload it is asked for again. So what is kept opens only in a session of the same member in the same clinic; without a connection a reloaded page cannot open it, and nobody else can at any time.
- **One database per clinic and member:** `shifa-drafts:<tenant>:<user>` beside `shifa-uploads:<tenant>:<user>`. Each row is sealed with its id bound to it; ids, times and sizes are the only plain values.
- **Rows leave** when the server has them, when the member deletes them (after a second question that names what is lost), or by age: another member's store whose newest row is over 30 days old is deleted unread by whoever opens the app next, and a member's own rows of that age are deleted when they no longer open. A member's own readable rows stay until they are sent or deleted.
- **An offline sign-out is finished later.** The session cookie cannot be removed by the page, so the server still holds a live session. The page remembers the session's id (not a secret) and shows sign-in at once; the first answer that names that session ends it before anybody uses it. The member's other tabs close too. A support session's answer does not clear the mark.

## Consequences
- A copied profile folder or another person at the same browser reads nothing. A member who signs in there sees and sends only their own rows.
- **Rotating `AUTH_HMAC_KEY` makes every kept row unreadable.** It loses only text not yet sent. Rotate when the clinics are online. It does not sign anybody out by itself (sessions are signed with `BETTER_AUTH_SECRET`), and an open page would go on with the old key: end every session as part of the rotation.
- Whoever holds `AUTH_HMAC_KEY` and a copy of the disk can open the rows. It is a platform secret of the first rank already.
- Malicious code running inside the page of a signed-in member can use the key as it can use the session. The defence is the same: no foreign scripts.
- Until the server hears an offline sign-out, the session's cookie stays in that browser. Someone with developer tools could use it once the line is back and before the app is opened, within the idle limit.
- One member's key cannot be changed alone yet: an epoch per member is in the backlog.

## Alternatives considered
- **A key made in the browser** (A-07-14): not bound to the person.
- **A key derived from the password:** the page would keep it or ask again on every reload, and a new password would lose the rows.
- **Memory only:** a reload or a power cut, common here, loses the note.
