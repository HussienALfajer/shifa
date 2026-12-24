// A pack's archive (spec A-10 criterion 7): `manifest.json` and `clips/<key>.ogg`. Reading it says
// what is wrong with single clips (missing, not the manifest's, too large) and refuses an archive
// that is not a pack at all with ArchiveError.
import { createHash } from 'node:crypto';
import {
  VOICE_CLIPS,
  VOICE_PACK_RULES,
  type VoicePackCheck,
  VoicePackManifest,
} from '@shifa/contracts';
import { ArchiveError, readTar, writeTar } from './tar.ts';

const MANIFEST = 'manifest.json';
const MANIFEST_MAX_BYTES = 512 * 1024;
const clipName = (key: string) => `clips/${key}.ogg`;
export const sha256 = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

export interface PackClip {
  readonly key: string;
  readonly sha256: string;
  readonly ms: number;
  readonly text: string;
  readonly bytes: Buffer;
}

export interface ReadPack {
  readonly manifest: VoicePackManifest;
  /** In listening order; those with a problem are left out. */
  readonly clips: readonly PackClip[];
  readonly problems: readonly VoicePackCheck[];
}

function manifestOf(files: Map<string, Buffer>): VoicePackManifest {
  const file = files.get(MANIFEST);
  if (!file || file.length > MANIFEST_MAX_BYTES) throw new ArchiveError('no manifest');
  let json: unknown;
  try {
    json = JSON.parse(file.toString('utf8'));
  } catch {
    throw new ArchiveError('the manifest is not JSON');
  }
  const parsed = VoicePackManifest.safeParse(json);
  if (!parsed.success) throw new ArchiveError('the manifest is not a voice pack’s');
  return parsed.data;
}

export function readPack(archive: Buffer): ReadPack {
  const files = readTar(archive, { maxFiles: VOICE_CLIPS.length + 1 });
  const manifest = manifestOf(files);
  const said = new Map(manifest.clips.map((clip) => [clip.key, clip]));
  const names = new Set([MANIFEST, ...manifest.clips.map((c) => clipName(c.key))]);
  for (const name of files.keys()) {
    if (!names.has(name)) throw new ArchiveError('a file the manifest does not name');
  }
  const clips: PackClip[] = [];
  const problems: VoicePackCheck[] = [];
  let total = 0;
  for (const { key } of VOICE_CLIPS) {
    const clip = said.get(key);
    const bytes = files.get(clipName(key));
    if (!clip || !bytes) problems.push({ key, problem: 'missing' });
    else if (sha256(bytes) !== clip.sha256) problems.push({ key, problem: 'hash' });
    else if (bytes.length === 0 || bytes.length > VOICE_PACK_RULES.clipMaxBytes)
      problems.push({ key, problem: 'format' });
    else clips.push({ ...clip, bytes });
    total += bytes?.length ?? 0;
  }
  if (total > VOICE_PACK_RULES.maxClipBytes) throw new ArchiveError('more than a screen may store');
  return { manifest, clips, problems };
}

export function writePack(
  head: Pick<VoicePackManifest, 'version' | 'engine' | 'weights'>,
  clips: readonly PackClip[],
): Buffer {
  const manifest: VoicePackManifest = {
    format: 1,
    ...head,
    clips: clips.map(({ key, sha256: hash, ms, text }) => ({ key, sha256: hash, ms, text })),
  };
  return writeTar([
    [MANIFEST, Buffer.from(`${JSON.stringify(VoicePackManifest.parse(manifest), null, 1)}\n`)],
    ...clips.map((clip) => [clipName(clip.key), clip.bytes] as const),
  ]);
}
