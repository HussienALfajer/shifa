# A-09-02 The WhatsApp gateway, the clinic's number and phone verification (API)

Status: Done (#334, 2026-12-24) · Tier: T0 (authentication, tenancy/RLS, signed webhook, migration, permissions) · Branch: `feat/A-09-02-whatsapp-gateway-and-verification` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 13–16, 18, 19 (gateway, health), 24–32, 34, 42, 44–46, 48, 49, 57, 58 · Requirements: MSG-07 to MSG-14, MSG-17 to MSG-22, MSG-24, MSG-32, PLT-16, PLT-17 · Decisions: ADR-0016, ADR-0036, ADR-0060, ADR-0061, OD-12, OD-45, OD-46, OD-76, OD-88, OD-91, OD-267, OD-269, OD-280

## Goal
An owner links the clinic's number, a patient who writes to it is opted in, and a person proves a phone without SMS: staff recover a password, verify their own number and answer invitations; reception verifies a patient.

## Plan
**Part 1: the gateway.** `infra/whatsapp` (WAHA GOWS pinned by digest, a container for the platform and one for clinics, own databases, private network, hardening), the client behind `sendWhatsApp`, the webhook (container, HMAC, freshness, Host, replay; raw body never stored first), the pure parsers with S5's fixtures and the fake driven through its state machine, `@lid` lookup, allowlist outside production.
**Part 2: the clinic's number.** Link, QR, risk acceptance, states, health every 5 minutes, breaker and resume, opt-in and out, hidden numbers, the opt-in link and its QR on papers, the test message's opt-in; entitlement `messaging.whatsapp`; the platform's number, clinic health, attention list, stops.
**Part 3: verification.** The `member` realtime channel and the token without a branch. One service with three purposes; password reset; own phone; invitations by id; the reception claim. Limits by device and address, never by number.

New tables with FORCE RLS, classification (also A-12's export classes, ADR-0062) and isolation cases: session, risk acceptance, opt-in, inbound times. Global behind the auth role: phone proofs, purged 24 hours after expiry. Permission keys: `messages.view`, `messages.send`, `messages.setup.manage`, `patients.phone.verify`.

Tests written first: forged, stale, replayed and foreign-session webhooks; ordering of `session.status`; 463, 475, a standing warning after resume; opt-out then an ordinary message; the QR never logged and never to support; phrase, digits, expiry, device, sender, reuse; limits that cannot lock a victim; the same answer and time for unknown numbers; owner refused; sessions ended, TOTP still asked; claim by permission; leak test; permission matrix; new invitation policies; the test message answers only the owner's own phone; the claim's read audited; isolation cases.
Estimated hand-written lines: ~9,500 (above ADR-0032 by the owner's choice, OD-269).

## From A-09-01
Every row of the [contract](../specs/messaging/A-09-screen-contract.md) owned by A-09-02, and its table of the existing API. Backlog items to close here: the S5 reviews (breaker on a standing warning, event ordering, replay window, resume per clinic, runtime hardening, roles across containers, lockout and abuse controls, plain numbers, database gone, LIDs in logs) and A-01-04 M1 (member adds).

## Decided while building
- **WhatsApp state is one row per clinic** (`whatsapp_session`), changed only by newer events. Events older than ten minutes are refused, a seen one is dropped by its hash, kept a day.
- **A pause outlives the link:** unlinking or linking again does not end it, a later refusal only lengthens it, and a warning that still stands after the owner resumed does not pause again.
- **The gateway answers nothing it need not:** with it down, linking and testing answer 503. Unlinking goes through: the row says so at once, and the session left behind is owed a removal, which the health check or its next event carries out. Nothing it still sends counts, except a patient's opt-out. The health check waits longer between runs while the database or the gateway is away.
- **A code** is stored as an HMAC, unique, and matched only with the sender's own number. Limits: 5 an hour by device, 10 by signed-in person, 30 by network for people who are not signed in, 20 messages by sender; nothing is counted against the number typed.
- **A new password has a phrase of its own** ([ADR-0061](../adr/0061-password-recovery-phrase-of-its-own.md)), after the security review.
- **A verified phone is written in the clinic's own table** (`verified_phone`: phone, time, claim), beside the global claim that says where and by whom. The same command repeated writes nothing twice and makes a lost write good; another clinic gets 409.
- **An opt-out and an opt-in each keep their own time,** so messages that arrive out of order end in the right state.
- **Opt-ins are counted by active chart,** so «148 من 312» compares like with like.
- **A member with a role in the whole clinic whose branch is archived** gets only their own channel from `GET /realtime/token` (it was 404).
- **Member adds, new links and phone edits** together: 30 an hour per clinic (A-01-04 M1), then 429 and a line in the log. Showing it to the super admin is in the backlog.
- **`optIn` on papers** is stored nowhere: it is worked out when the paper is asked for. The offline snapshot and the web's papers carry null until A-09-06 draws it.
- **A claim's charts** carry the birth date and whether it is estimated, as other lists do, not a computed age (contract row updated).
- **«linking»** is seen only when WhatsApp asks for a passkey after the scan; the usual scan goes straight to «linked».

## Migrations
- `20261224130344_a09_messaging_and_verification` (expand, generated): the messaging and verification tables and `user.phone_verified_at`.
- `20261224130346_a09_messaging_policies` (expand, custom): row security, grants, the health check's list, the plans' `messaging.whatsapp`; it also lets the super admin's messaging actions read a clinic's add-ons and overrides.
- Rollback: as in the second file's header; the tables go with a later contract migration.

## Locked test changes
The tests were locked after `8b56caa`. Changed since, without weakening an expectation:
- Format and lint only: files split or renamed to stay under 400 lines, imports ordered.
- After the reviews: the password phrase of its own (`password-reset`, `proof-code`); an audited used code; a claim repeated by another clinic is refused; opt-in counts are of charts; `not_included` offers `unlink`; the opt-in poster is closed to support. New cases for every finding fixed.
- Earlier slices' tests, for what this one adds: the `messaging.whatsapp` feature in the catalogue, capabilities and subscription; the two permissions on a member's card; the `member` channel on the realtime token; `phoneVerifiedAt` on `/me`; `canAnswer` and `expired` on an invitation, and 409 `phone_unverified` instead of 404 when its unverified holder answers by id (a stranger still gets 404).

## Evidence
- Reviews (2026-12-24): `reviewer` 3 blocking and 14 other findings, `security-reviewer` none high, 2 medium and 9 low. A second security pass over the fixes found two low ones, both fixed. All blocking and medium ones and most others are fixed; the rest are in the backlog.
- Slice tests, `pnpm verify:full` and CI: results in the PR.

## Stopped at
Built. No screen uses it yet (A-09-05, A-09-06), and no real number was linked: the first real link is the owner's, with a number kept for tests ([guide](../process/whatsapp-gateway.md)).

## Notes for the next session
There is no queue yet: what waits at unlinking, an opt-out, the entitlement or a stop is A-09-03's part, and the counts in its rows answer 0 until then. Touches infrastructure and CI: run `pnpm verify:full`. No real WhatsApp in tests. The GOWS licence confirmation is a pilot gate, not this slice's. A proven phone must not become a sign-in method of Better Auth by itself.
- **A-09-04:** `OptIn.phoneVerifiedAt` reads `verified_phone` of the clinic.
- **A-11:** a phone verified at reception (`phone_claim.verified_in`) opens charts of that clinic only.
