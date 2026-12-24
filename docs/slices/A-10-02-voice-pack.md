# A-10-02 The voice pack: made, checked, reviewed and published

Status: Planned · Tier: T0 (migration, platform publishing, public clip route, uploaded files) · Branch: `feat/A-10-02-voice-pack` (a project thread uses its own)
Spec: [A-10](../specs/scheduling/A-10-voice-calling.md), criteria 1, 2 (the list), 7–11, 34, 35, 44 (the list), 45 · Requirements: VOX-01, VOX-02, VOX-05, VOX-06, VOX-09, VOX-10 · Decisions: ADR-0037, ADR-0059, OD-264, OD-270, OD-272

## Goal
A super admin can upload a pack made on the owner's computer, have it checked, record a listener's verdict per clip, publish it, stop a wrong clip and return to the previous version; a screen can read the play list and its clips.

## Plan
**Part 1: the pack.** The 64 phrases, number wording 1–999 and `announcement()` as pure functions in `@shifa/contracts`; the generator (SILMA behind a provider, run by the owner on a GPU, never in CI or production) with levelling, trimming, checks, manifest and archive; it reads the list of wrong clips.
**Part 2: the platform.**
- Contracts: `voice-pack` as in the [contract](../specs/scheduling/A-10-screen-contract.md).
- Database: packs, clips and marks as platform data (no tenant), classified; a published version cannot change; marks are append-only and the last counts.
- API: upload checked by content, type and size, unpacked safely (paths, count, bytes); checks in the background; clips, mark, publish, restore; the audio of a clip under review; one audit row each.
- Delivery: `GET /voice/clips/:sha256`, `GET /screen/voice/clips`, `GET /queue/voice/clips`, usable clips only.

Tests written first: the wording table 1–999; `announcement()` for every kind; the generator with a fake provider; hostile archives (path, bomb, wrong type); publishing refused with one required clip unmarked; approval above 300; marks kept by hash; a stopped clip leaves the play list and its route answers 404; a published version is frozen in the database.
Estimated hand-written lines: ~5,000 (above ADR-0032 by the owner's choice).

## From A-10-01
Every row of the [contract](../specs/scheduling/A-10-screen-contract.md) owned by A-10-02. The number of screens per version (criterion 45) reads what screens report in A-10-03: until then it answers zero. The clip route is public because the audio is the product's own, with no clinic or patient; the security review confirms it and its rate limit.

## Stopped at
Not started.

## Notes for the next session
A real pack needs the owner's computer to generate it and about 25 minutes of a native speaker's listening. The slice does not wait for it: tests use a small synthetic pack of tones.
