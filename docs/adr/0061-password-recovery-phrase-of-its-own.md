# ADR-0061: Recovering a password is asked for in words of its own

Status: Accepted (Claude under the owner's delegation, 2026-12-24, OD-280; the owner may change the words) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Amends: [ADR-0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md)

## Context
ADR-0036 proves a phone by a code sent from it to the platform's number, after one fixed phrase for every purpose. The security review of A-09-02 found what that leaves open: a stranger who knows a member's number starts «نسيت كلمة المرور», gets a code, and talks the member into sending it "to confirm an appointment". The text the member sends would say only that they verify their number, and the stranger would set the password.

## Decision
- A code for a new password counts only after `أطلب كلمة مرور جديدة لحسابي في شفاء:`. Every other purpose keeps ADR-0036's phrase. A code after the wrong phrase proves nothing and is audited.
- `Proof.phrase` carries the phrase for its purpose; pages and the `wa.me` link use that field and never a phrase of their own.

## Consequences
- Whoever is asked to send the message reads what it does. This lowers the risk and does not remove it: a person can still be persuaded. The second factor stays asked after a reset, and every session ends.
- One more phrase to keep in step between contract and API; both read it from `@shifa/contracts`.

## Alternatives rejected
- **One phrase with the purpose after it:** a victim skims the first words.
- **Asking for the last session's device:** the person who forgot the password may have none.
