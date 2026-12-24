# ADR-0059: One checked voice pack made ahead for all clinics, with ready destinations

Status: Proposed (with spec A-10; accepted when the owner approves the spec) · Date: 2026-12-24 · Deciders: product owner (with Claude) · Amends: [ADR-0020](0020-voice-calling-voice-packs.md), [ADR-0037](0037-voice-silma-self-hosted.md) · Relates to: [ADR-0015](0015-realtime-centrifugo.md), OD-11, OD-270 to OD-272

## Context
ADR-0020 and ADR-0037 make room, doctor and name clips on demand, which needs an 18 GB speech service running beside production, about 17 s of CPU per clip, and a person checking every clip in every clinic. Spike S6 heard no wrong number in 50, but 23 of 100 names with tashkeel. The owner chose numbers and ready destinations only (OD-270), Turkish later (OD-271), and a first review of 1–300 (OD-272).

## Decision
- **No speech generation in production.** A pack (chime, numbers 1–999, about 60 destinations, «انظر إلى الشاشة») is made on the owner's machine with SILMA as ADR-0037 pins it, uploaded in admin web and shared by all clinics.
- **Destinations come from the pack.** A clinic picks one per room. No clinic text, doctor's name or patient's name is spoken in Release 1.
- **A number is never spoken without a destination,** because numbers repeat between doctors: without a phrase the voice says «انظر إلى الشاشة».
- **A person approves each clip before it is heard.** The first pack is published with 1–300 and every destination approved; a number not yet approved plays the chime with the flash. This replaces ADR-0037's sign-off of all 1–999 first.
- **Signals stay minimal.** The `call` signal carries its id only and the screen composes the clips, so ADR-0015's exception for voice payloads is not used.

## Consequences
- Nothing to run, patch or pay for in production, and the same checked sound everywhere.
- A new destination waits for a new pack version.
- Calling by name, or by a clinic's own text, needs a new ADR and a speech service.

## Alternatives considered
- Room and doctor texts made on demand: a permanent service and a check per clinic for a few phrases.
- First names as an option: the voice's weak spot, and the most private part.
- Reviewing all 999 first: about an hour of listening before any clinic hears a call.
