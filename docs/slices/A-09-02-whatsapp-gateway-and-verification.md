# A-09-02 The WhatsApp gateway, the clinic's number and phone verification (API)

Status: Planned · Tier: T0 (authentication, tenancy/RLS, signed webhook, migration, permissions) · Branch: `feat/A-09-02-whatsapp-gateway-and-verification` (a project thread uses its own)
Spec: [A-09](../specs/messaging/A-09-messaging-and-verification.md), criteria 13–16, 18, 19 (gateway, health), 24–32, 34, 42, 44–46, 48, 49, 57, 58 · Requirements: MSG-07 to MSG-14, MSG-17 to MSG-22, MSG-24, MSG-32, PLT-16, PLT-17 · Decisions: ADR-0016, ADR-0036, ADR-0060, OD-12, OD-45, OD-46, OD-76, OD-88, OD-91, OD-267, OD-269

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

## Stopped at
Not started.

## Notes for the next session
There is no queue yet: what waits at unlinking, an opt-out, the entitlement or a stop is A-09-03's part, and the counts in its rows answer 0 until then. Touches infrastructure and CI: run `pnpm verify:full`. No real WhatsApp in tests. The GOWS licence confirmation is a pilot gate, not this slice's. A proven phone must not become a sign-in method of Better Auth by itself.
