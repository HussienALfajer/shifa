# A-10-02 The voice pack: made, checked, reviewed and published

Status: Done (#331, 2026-12-24) · Tier: T0 (migration, platform publishing, public clip route, uploaded files) · Branch: `feat/A-10-02-voice-pack` (built in a project thread, on its own branch)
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
Built (2026-12-24). The real pack is made later on the owner's computer ([how](../process/voice-pack.md)).

## Decisions
All by Claude (delegated).
- **Upload in pieces of 1 MB** (start, chunks, commit) instead of the contract's one request of 20 MB: a request may take 30 s, which a slow line cannot do for 5 MB. The contract's row is changed.
- **Nothing in the archive reaches a disk or an unpacker**: a plain tar with one layout is read in memory; any other name, type, count or size makes it `not_a_pack`. There is no compression, so there is no bomb.
- **Marks belong to a sound (its hash), not to a version**: a corrected version keeps every verdict whose sound did not change.
- **An earlier version returns by «restore» only**; publishing it again answers `stale`. Releases are their own append-only rows, so the version in use is the newest release and a pack's row never changes once checked.
- **The play list's `ETag` is the hash of the list**, not the version: it changes when a clip is stopped or approved after publishing. The `voice` signal means "read again".
- **The chime is made by code**, not by the speech engine: a wrong chime needs a code change.
- `screens` answers 0 until A-10-03; the entitlement `queue.voice` is A-10-03's.

## Database
Migrations `20261224102813_a10_voice_packs` and `20261224102814_a10_voice_pack_policies`: six platform tables without tenant data. `sql/roles.sql` must run first (new NOLOGIN role `shifa_voice`).
Rollback: the tables are new and nothing older reads them; the earlier build runs with them in place. Packs uploaded since stay unused.

## Evidence
| Criterion | Proven by |
|---|---|
| 1, 2 (list) | `packages/contracts/test/voice.test.ts`: the wording of 1 to 999, the 64 phrases, `announcement()` for every kind of call |
| 7, 44 (list) | `packages/voice-pack/test/generate.test.ts`: a fake engine; the wrong clips alone made again; one that never passes named, the rest kept |
| 7, 8 | `packages/voice-pack/test/pack.test.ts`: 17 hostile archives; each problem the machine names; `apps/api/test/voice/uploads.test.ts`: pieces, resume, the same piece twice at once, refusals, a failed version sent again |
| 9, 10, 11, 35, 43 | `apps/api/test/voice/review.test.ts`: marks, publishing refused with one clip missing, a number above 300, marks kept by hash, return |
| 34 | `review.test.ts` and `screens.test.ts`: a stopped clip leaves the play list, its route answers 404, the screens are told |
| 11 (frozen) | `packages/db/test/voice-packs.test.ts`: a checked version, its clips, marks and releases refuse every change, for the owner too |
| 45 | `screens` in every version, 0 until A-10-03 |

- The encoder was run once with real ffmpeg (tones and the chime): the clips pass the check and the same sound gives the same bytes. No speech was generated here.
- Isolation: no tenant table added; privileges, row security and route matrix extended.
- `verify`: format, instructions, scripts, drift, lint and types pass; tests: 2,714 of 2,717 in the API and every other affected package passed in one run, the three left (lists of byte routes, of raw handles and the support matrix) and two time limits in `voice-pack` were fixed and run again alone. The whole gate runs in CI (`verify (full)`).
- Reviews (`reviewer`, `security-reviewer`). Fixed, with tests: the same piece sent twice at once was stored twice; an Opus packet larger than the decoder's buffer left a version in `checking` for good; silence, clipping and loudness had no test of their own; an empty clip answered 500; a clip that is too long was called `format`; a second stop repeated the signal's version; one clip that never passes lost the whole run of the generator; checks of several packs ran at once; a hostile clip filled the log.
- Deferred to [backlog](../backlog/README.md): the clip route's limit behind the proxy (release blocker, with the QR page's), a database read per miss, sounds of failed versions.

### Locked test changes
None were locked (built in a project thread): no earlier assertion was removed. Two lists moved to companion files for the 400-line rule (`table-access.queue.ts`, `openapi.paths.screens.ts`).

## Notes for the next session
- A-10-03 fills `screens` in `pack-store.ts`, puts `queue.voice` in front of `GET /queue/voice/clips`, and hands the play list to the offline snapshot (`playableClips()` of `@shifa/db`).
- A real pack needs the owner's computer to generate it and about 25 minutes of a native speaker's listening. The slice does not wait for it: tests use a small synthetic pack of tones.
