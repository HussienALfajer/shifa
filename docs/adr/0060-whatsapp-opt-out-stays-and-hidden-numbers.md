# ADR-0060: A WhatsApp opt-out lasts until the patient asks again; a sender with no visible number proves nothing

Status: Accepted (owner, 2026-12-24, with spec A-09) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Amends: [ADR-0036](0036-whatsapp-gateway-pacing-and-reverse-verification.md)

## Context
ADR-0036 lets any inbound message after an opt-out turn messages on again. A patient who wrote `إيقاف` and later asks the clinic a question would start receiving reminders they refused. Since 2026 WhatsApp also lets people use a username and hide their number, so the lookup from `@lid` to a phone may answer nothing for a person who did everything right.

## Decision
- After an opt-out, only `اشتراك` or a message through the clinic's opt-in link turns messages on again. The first opt-in stays as in ADR-0036: any message.
- A sender whose number cannot be found neither verifies nor opts in (ADR-0036 already fails closed). The asking device is told so and is offered the other way: reception for a patient, the owner's link for staff. Clinic and platform health count such messages.

## Consequences
+ A refusal is respected; a person with a hidden number is not left waiting.
− An opted-out patient who changes their mind must know the word or the link; reception shows both.
− How GOWS reports a hidden number was not seen on real WhatsApp; it is checked before the pilot.

## Alternatives considered
- Any message opts in again: simplest, but ignores what the patient asked.
- Accept the code alone when the number is hidden: rejected, it would prove nothing about the claimed number.

## Sources
[Spec A-09](../specs/messaging/A-09-messaging-and-verification.md) criteria 16 and 27; WAHA [contacts](https://waha.devlike.pro/docs/how-to/contacts/), read 2026-12-24
