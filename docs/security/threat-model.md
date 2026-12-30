# Threat model

Status: Living, one page · Last updated: 2026-12-26 · Owner: product owner

What we protect, from whom, and what we do not defend against. Reviewers read it before a review; a finding names the attacker it helps. What must hold whatever fails is in [invariants](../architecture/invariants.md); how data is handled is in [data handling](../compliance/data-handling.md). This page points to decisions and never replaces them.

## What we protect, most important first
1. **A patient's record and who may see it:** notes, files, prescriptions, the fact that a person visits a clinic.
2. **Its truth:** the right patient, side and tooth; an allergy never shown as clear; a signed note unchanged.
3. **One clinic's data from every other clinic**, and from the platform's staff outside a support grant.
4. **Money and its trail:** no payment taken twice, deleted or hidden.
5. **Accounts and keys:** sessions, authenticator secrets, `AUTH_HMAC_KEY`, `BETTER_AUTH_SECRET`, the file keys, a clinic's WhatsApp link.
6. **The working day:** reception goes on without the server.

## Attackers in scope

| Attacker | Wants or does | Main defence |
|---|---|---|
| Curious member of staff | Opens charts or reports outside their role | Permission matrix on the server, "my patients only", read audit the owner sees |
| Somebody with a staff member's password (reused or phished) | Signs in from anywhere and reads what that role may read | Lock after failed attempts, session list, ended sessions; a second factor is required of owners and the super admin only |
| Dishonest cashier | Hides a shortage, voids after taking cash, dates cash to another drawer through the offline sync | Blind count, approval of differences and of every count with cash synced late, limits on the session, rate and age an offline command may name, voids with a reason, no DELETE privilege |
| Another clinic's member, owner included | Reads or changes rows by id | FORCE RLS, `withTenant()`, isolation suite |
| Somebody at a shared or stolen clinic computer or tablet | Uses the open session, copies the browser profile | Idle limit, MFA for owners, device list, unsent clinical text and dental records under a key held in memory only (ADR-0057). The page kept for the return after an idle sign-out is ids only (A-13-04). Reception's offline day is not encrypted (OD-321), so its invoices come without the teeth of their lines and without the words of who stopped a treatment (OD-346): it is deleted at sign-out, on the next day, and, when the browser was closed instead, at the next load that finds nobody or another person signed in; until that load whoever copies the profile reads it. Kept are unsent changes, conflicts and refusals not yet reviewed when that load found nobody (until the day ends), and money the server refused (name, file number and amounts; deleted after 7 days, at the next sign-in, sign-out or new day's snapshot, so an unused computer keeps it longer; OD-311) |
| Patient holding the clinic's tablet to read and sign a consent | Uses the open session of the member who handed it over: another tab, a typed address, the back button | The session itself is locked by the server: 423 on every route but the page, the session's own state and signing out, open live connections cut, and only the member's password opens it (B-02-09). Every open tab of the app closes at a mark in the browser before it asks the server, so also without a connection, and signing in after it offers neither the phone nor a password field the browser fills (B-02-10). A PDF the browser opened in a tab of its own is closed by the tab that opened it, and so at sign-out. Accepted: such a PDF stays when the page that opened it was loaded again since, a PDF or a report that was downloaded stays on the device, and so does a WhatsApp chat opened from a reminder; the browser's own password menu can still offer a password saved in it, so none is to be saved on a shared tablet; the session's idle time runs on, and wrong passwords typed there count toward the member's sign-in lock (OD-345) |
| Holder of a stolen patient phone | Opens the family's files | App lock, encrypted store, ending the device's session |
| New owner of a recycled phone number | Signs in as the earlier owner, receives their messages | Recovery phrase (ADR-0061), links ended by the clinic, consent per link |
| Relative who shares a phone | Reads an adult's file | The adult's own agreement (OD-277) |
| Anonymous visitor or bot | Fills the calendar, lists phones or doctors, floods verification | Rate limits, a proven phone before a booking, the published copy only (ADR-0063) |
| Holder of a forwarded link, ticket or QR code | Sees more than the link's purpose | Short life, single use, no personal data on the ticket page |
| Platform staff | Looks into a clinic without reason | Time-limited read-only grant with a reason, shown to the owner, audited (ADR-0050) |
| Sender of a crafted file, name or WhatsApp message | Script in a page, a document or a print template | Type checks, escaping, no foreign scripts, the PDF service without network access |
| Supply chain: a package, action or image | Runs code in CI or in the product | Pinned versions and digests, 24-hour age rule, read-only workflow token |
| Text read by Claude (a page, an issue, a dependency) | Makes an agent publish, delete or weaken a check | No real data or production keys in development, protected `main`, CI's checks and the review agents; not a human reading each change (see the accepted risks) |

## Out of scope for Release 1
- Somebody who controls the server, the database superuser or the platform's keys. Backups are encrypted, but a full takeover of the host is not contained.
- Malware or developer tools used by a signed-in person against data they may already see.
- A state-level attacker, and an order by an authority (a legal question: OD-01, [Syrian data law](../compliance/syria-data-law.md)).
- A denial of service larger than the host's own protection; the clinic keeps working offline.
- WhatsApp blocking the unofficial gateway (a business risk, OD-12).

## Risks accepted by the owner

| Risk | Decision |
|---|---|
| Whoever holds a member's setup link learns whether the phone has an account | OD-88, to be looked at again now that phones are verified |
| A cashier can read the drawer's expected cash in the browser's developer tools | OD-224 |
| WebFetch in Claude sessions is outside the network allowlist | OD-25 (synthetic data only) |
| Claude sessions may use every tool, secret files of development included | ADR-0028, ADR-0027 |
| Security-relevant (T0) changes merge without a human reading them, and a pull request brings its own copy of CI's checks; only the short list of workflow §2 waits for the owner | ADR-0067 |
| The repository is public | ADR-0026 |

An unanswered question is not an accepted risk: OD-128, OD-133, OD-147, OD-159, OD-199 and OD-203 are open in [open decisions](../open-decisions.md). A second factor for all staff is approved as a setting of each clinic and not built yet (OD-304).

## Using it
- A change that adds an attacker, a public route, a stored secret, a copy of patient data on a device or an outside service updates this page in the same pull request.
- Before the first production deploy, each row's defence is tested on the staging copy, in the two independent audits ([release blockers](../release-blockers.md)).
