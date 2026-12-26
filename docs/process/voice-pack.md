# The voice pack

Status: current · Spec: [A-10](../specs/scheduling/A-10-voice-calling.md) criteria 7–11, 34, 43, 44 · Decisions: [ADR-0037](../adr/0037-voice-silma-self-hosted.md), [ADR-0059](../adr/0059-voice-pack-made-once-ready-destinations.md) · Slice: [A-10-02](../slices/A-10-02-voice-pack.md)

The sounds every clinic's screens speak: the chime, 64 phrases and the numbers 1 to 999 (1,065 clips). A pack is made on the owner's computer, checked by the server, listened to by a native speaker and published once for all clinics. CI and production never make speech.

## Make a pack
Needs Docker; with an NVIDIA GPU it takes about 10 minutes, without one hours ([S6](../spikes/s6-voice.md)).
1. Build the engine once: `docker build -t shifa-s6-silma spikes/s6-voice/silma` (about 2.7 GB). An image built before 2026-12-24 is built again: older ones ignore the seed, so a pack could not be made twice the same.
2. Run it, on this computer only: `docker run --rm --gpus all -p 127.0.0.1:8088:8088 shifa-s6-silma`.
3. `pnpm voice:pack --version 2026.1` writes `voice-pack-2026.1.tar` in the current folder (4 to 8 MB). It needs `ffmpeg` with libopus; without it add `--container <name>`, a running container that has it.
4. Super admin, «حزم الصوت»: upload the file. The server checks every clip again and names each one that fails.

If some clips never pass, the command names them and still writes the rest: run it again with `--from` that file and a spelling for each. Numbers and phrases already made are not made again.

Never commit a pack to the repository.

## Correct clips
1. Mark the clip «خطأ» on the page. In a published pack it stops on every screen at once: they show the call with the chime.
2. Download the list of wrong clips, then `pnpm voice:pack --version 2026.2 --from voice-pack-2026.1.tar --wrong wrong.txt`. Only the listed clips are made again; the others are copied byte for byte and keep their mark.
3. A word said wrong needs its spelling: `--spellings words.json`, such as `{ "n.7": "الرَّقْمُ سَبْعَة" }`.
4. Upload, listen to what waits, publish. A version number is used once, unless its check failed.

## What the check demands
Applied by `packages/voice-pack/src/check.ts` both when a pack is made and when it is uploaded: every key once and none unknown, the hash of the manifest, one mono Opus stream at 48 kHz, its length, no clipping, no silence, one loudness.

## Production notes
- `packages/db/sql/roles.sql` creates `shifa_voice` (NOLOGIN), which owns the function that tells the screens. Run it before the A-10-02 migrations.
- The proxy must let `PUT /platform/voice-packs/uploads/*` through with a body of 1 MB.
- `GET /voice/clips/:sha256` is public and never changes: the proxy may cache it. Screens stop a clip by their play list, which is never cached.
- Its limit counts per network address: the API must see the real one behind the proxy ([release blockers](../release-blockers.md), with the QR page's).
