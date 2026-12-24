// @shifa/voice-pack for the API: an uploaded archive read safely and its clips checked. The
// generator (src/generate/) is not exported: it runs by hand on the owner's machine only.
export { type PackClip, type ReadPack, readPack } from './archive.ts';
export { type CheckedClip, ClipChecker } from './check.ts';
export { ArchiveError } from './tar.ts';
