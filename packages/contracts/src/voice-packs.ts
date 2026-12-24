// «حزم الصوت» and the clips the screens play (spec A-10 criteria 7–11, 34, 35, 43–45; slice
// A-10-02; the screen contract's rows). A pack is made once for every clinic on the owner's
// machine, uploaded here, checked by machine, heard clip by clip by a native speaker, and
// published. It is platform data: no clinic, no patient.
// * Its archive is a plain tar: `manifest.json` (`VoicePackManifest`), then `clips/<key>.ogg`, each
//   Ogg Opus, mono. It is sent in chunks, as a clinic's file is (files.ts): a slow line needs longer
//   than one request may take.
// * A mark belongs to a clip's key and hash, so a corrected version keeps the review of every clip
//   that did not change. The last mark counts.
// * A published version never changes. A clip marked «خطأ» leaves the play list at once.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { FILE_RULES, Upload, UploadChunkParams, UploadOffset, UploadParams } from './files.ts';
import { VOICE_CLIP_GROUPS, voiceClip } from './voice-phrases.ts';

const Stamp = z.iso.datetime();
const Sha256 = z.string().regex(/^[0-9a-f]{64}$/);
const count = z.int().min(0);

export const VOICE_PACK_RULES = {
  /** Of the archive. */
  maxBytes: 20 * 1024 * 1024,
  /** Of all clips: what a screen downloads (criterion 12). */
  maxClipBytes: 8 * 1024 * 1024,
  /** Of one clip. */
  clipMaxBytes: 64 * 1024,
  chunkBytes: FILE_RULES.chunkBytes,
  uploadHours: 24,
  reviewerMax: 120,
  clipsPage: 100,
} as const;

/** The media type of every clip. */
export const VOICE_CLIP_TYPE = 'audio/ogg';

const ClipKey = z
  .string()
  .max(40)
  .refine((key) => voiceClip(key) !== undefined);

export const VoicePackVersion = z
  .string()
  .regex(/^20\d{2}\.[1-9]\d{0,2}$/)
  .meta({ id: 'VoicePackVersion', description: 'The year and the pack’s number in it: 2026.1.' });

const engineWord = z.string().regex(/^[\w .:/@+-]{1,120}$/);

export const VoicePackManifestClip = z
  .strictObject({
    key: ClipKey,
    sha256: Sha256,
    ms: z.int().min(1).max(60_000),
    text: z.string().max(120),
  })
  .meta({ id: 'VoicePackManifestClip' });

/** `manifest.json` (criterion 7): what the archive holds and what made it. */
export const VoicePackManifest = z
  .strictObject({
    format: z.literal(1),
    version: VoicePackVersion,
    engine: engineWord,
    weights: engineWord,
    clips: z
      .array(VoicePackManifestClip)
      .refine((clips) => new Set(clips.map((c) => c.key)).size === clips.length)
      // The words are ours: a pack that says others is not one of these.
      .refine((clips) => clips.every((c) => voiceClip(c.key)?.text === c.text)),
  })
  .meta({ id: 'VoicePackManifest' });
export type VoicePackManifest = z.infer<typeof VoicePackManifest>;

export const VoicePackState = z
  .enum(['checking', 'failed', 'in_review', 'ready', 'published', 'superseded'])
  .meta({ id: 'VoicePackState' });
export type VoicePackState = z.infer<typeof VoicePackState>;

/** `hash`: not the manifest's; `length`: not its `ms`, or no length for such a clip. */
export const VoiceClipProblem = z
  .enum(['missing', 'hash', 'format', 'length', 'clipping', 'silent', 'loudness'])
  .meta({ id: 'VoiceClipProblem' });
export type VoiceClipProblem = z.infer<typeof VoiceClipProblem>;

export const VoicePackCheck = z
  .object({ key: z.string(), problem: VoiceClipProblem })
  .meta({ id: 'VoicePackCheck' });
export type VoicePackCheck = z.infer<typeof VoicePackCheck>;

export const VoiceClipGroup = z.enum(VOICE_CLIP_GROUPS).meta({ id: 'VoiceClipGroup' });
export type VoiceClipGroup = z.infer<typeof VoiceClipGroup>;

export const VoicePackProgress = z
  .object({ group: VoiceClipGroup, total: count, approved: count, wrong: count })
  .meta({ id: 'VoicePackProgress' });
export type VoicePackProgress = z.infer<typeof VoicePackProgress>;

export const VoicePackAction = z
  .enum(['review', 'publish', 'restore'])
  .meta({ id: 'VoicePackAction' });
export type VoicePackAction = z.infer<typeof VoicePackAction>;

export const VoicePackHead = z
  .object({
    id: z.uuid(),
    version: z.string(),
    state: VoicePackState,
    clipCount: count,
    /** Of its clips. */
    bytes: count,
    uploadedAt: Stamp,
    uploadedBy: z.string(),
    /** Its last publishing or return. */
    publishedAt: Stamp.nullable(),
    /** The four groups, in the order they are listened to. */
    progress: z.array(VoicePackProgress),
    /** What the machine found: empty unless `failed`. */
    checks: z.array(VoicePackCheck),
    /** How many screens run it (criterion 45). */
    screens: count,
    /** The last change of the pack, its marks or what is published: sent back to publish. */
    updatedAt: Stamp,
    allowed: z.array(VoicePackAction),
  })
  .meta({ id: 'VoicePackHead' });
export type VoicePackHead = z.infer<typeof VoicePackHead>;

export const VoicePackList = z
  .object({ items: z.array(VoicePackHead) })
  .meta({ id: 'VoicePackList' });
export type VoicePackList = z.infer<typeof VoicePackList>;

export const VoiceVerdict = z.enum(['right', 'wrong']).meta({ id: 'VoiceVerdict' });
export type VoiceVerdict = z.infer<typeof VoiceVerdict>;

export const VoiceClipMark = z
  .object({
    verdict: VoiceVerdict,
    reviewer: z.string(),
    at: Stamp,
    /** Given in another version with the same sound. */
    kept: z.boolean(),
  })
  .meta({ id: 'VoiceClipMark' });

export const VoiceClip = z
  .object({
    key: z.string(),
    group: VoiceClipGroup,
    text: z.string(),
    sha256: Sha256,
    ms: z.int().min(1),
    mark: VoiceClipMark.nullable(),
    /** Clinics hear it once its pack is published. */
    usable: z.boolean(),
  })
  .meta({ id: 'VoiceClip' });
export type VoiceClip = z.infer<typeof VoiceClip>;

export const VoiceClipFilter = z
  .enum(['waiting', 'wrong', 'right', 'all'])
  .meta({ id: 'VoiceClipFilter' });
export type VoiceClipFilter = z.infer<typeof VoiceClipFilter>;

export const VoiceClipCounts = z
  .object({ waiting: count, wrong: count, right: count, all: count })
  .meta({ id: 'VoiceClipCounts' });

export const VoiceClipList = z
  .object({
    items: z.array(VoiceClip),
    counts: VoiceClipCounts,
    /** The key to go on after; null on the last page. */
    nextCursor: z.string().nullable(),
  })
  .meta({ id: 'VoiceClipList' });
export type VoiceClipList = z.infer<typeof VoiceClipList>;

/** The clip as marked, and its pack with the new progress. */
export const MarkedVoiceClip = z
  .object({ clip: VoiceClip, pack: VoicePackHead })
  .meta({ id: 'MarkedVoiceClip' });
export type MarkedVoiceClip = z.infer<typeof MarkedVoiceClip>;

export const PlayListClip = z
  .object({ sha256: Sha256, ms: z.int().min(1) })
  .meta({ id: 'PlayListClip' });
/** By the clip's key. */
export const PlayListClips = z.record(z.string(), PlayListClip).meta({ id: 'PlayListClips' });
/** What a screen may play now: the published version's usable clips by key. */
export const PlayList = z
  .object({ packVersion: z.string(), clips: PlayListClips })
  .meta({ id: 'PlayList' });
export type PlayList = z.infer<typeof PlayList>;

export const StartVoicePackRequest = z
  .strictObject({
    size: z.int().min(1).max(VOICE_PACK_RULES.maxBytes),
    /** SHA-256 of the archive: the commit compares it. */
    sha256: Sha256,
  })
  .meta({ id: 'StartVoicePackRequest' });
export type StartVoicePackRequest = z.infer<typeof StartVoicePackRequest>;

export const MarkVoiceClipRequest = z
  .strictObject({
    verdict: VoiceVerdict,
    /** The sound that was heard. */
    sha256: Sha256,
    /** «صحيح» needs it. */
    playedToEnd: z.boolean(),
    reviewer: z
      .string()
      .trim()
      .min(1)
      .max(VOICE_PACK_RULES.reviewerMax)
      .refine((t) => !t.includes('\u0000')),
  })
  .meta({ id: 'MarkVoiceClipRequest' });
export type MarkVoiceClipRequest = z.infer<typeof MarkVoiceClipRequest>;

export const VoicePackChangeRequest = z
  .strictObject({ expectedUpdatedAt: Stamp })
  .meta({ id: 'VoicePackChangeRequest' });
export type VoicePackChangeRequest = z.infer<typeof VoicePackChangeRequest>;

export const VoicePackParams = z.object({ id: z.uuid() }).meta({ id: 'VoicePackParams' });
export const VoicePackClipParams = z
  .object({ id: z.uuid(), key: ClipKey })
  .meta({ id: 'VoicePackClipParams' });
export const VoiceClipParams = z.object({ sha256: Sha256 }).meta({ id: 'VoiceClipParams' });
export const VoiceClipsQuery = z
  .object({ mark: VoiceClipFilter.default('all'), cursor: ClipKey.optional() })
  .meta({ id: 'VoiceClipsQuery' });
export type VoiceClipsQuery = z.infer<typeof VoiceClipsQuery>;
export const QueueVoiceClipsQuery = z
  .object({ branchId: z.uuid() })
  .meta({ id: 'QueueVoiceClipsQuery' });

export const platformVoicePacks = defineContract({
  operationId: 'platformVoicePacks',
  method: 'GET',
  path: '/platform/voice-packs',
  summary: 'The versions of the voice pack, newest first, with checks and progress',
  responses: { 200: VoicePackList },
});

export const platformVoicePackUpload = defineContract({
  operationId: 'platformVoicePackUpload',
  method: 'POST',
  path: '/platform/voice-packs/uploads',
  summary: 'Start sending a pack’s archive; one not finished by the same person ends',
  request: { body: StartVoicePackRequest },
  responses: { 200: Upload },
});

export const platformVoicePackChunk = defineContract({
  operationId: 'platformVoicePackChunk',
  method: 'PUT',
  path: '/platform/voice-packs/uploads/:uploadId/chunks/:offset',
  summary: 'Send the chunk that starts at `offset`',
  // 400 `validation_failed` (`chunk_size`); 409 `offset_mismatch` with the `offset` to go on from.
  request: { params: UploadChunkParams, binary: { maxBytes: VOICE_PACK_RULES.chunkBytes } },
  responses: { 200: UploadOffset, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformVoicePackCommit = defineContract({
  operationId: 'platformVoicePackCommit',
  method: 'POST',
  path: '/platform/voice-packs/uploads/:uploadId/commit',
  summary: 'Make the pack of the archive sent; its sounds are checked in the background',
  // 400 `checksum_mismatch`, `not_a_pack` (the upload is over); 409 `offset_mismatch` while bytes
  // are missing, `version_taken`.
  request: { params: UploadParams },
  responses: { 202: VoicePackHead, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformVoicePackClips = defineContract({
  operationId: 'platformVoicePackClips',
  method: 'GET',
  path: '/platform/voice-packs/:id/clips',
  summary: 'A pack’s clips in listening order, by their mark',
  request: { params: VoicePackParams, query: VoiceClipsQuery },
  responses: { 200: VoiceClipList, 404: ErrorEnvelope },
});

export const platformVoicePackClipAudio = defineContract({
  operationId: 'platformVoicePackClipAudio',
  method: 'GET',
  path: '/platform/voice-packs/:id/clips/:key/audio',
  summary: 'The sound of a clip under review',
  request: { params: VoicePackClipParams },
  produces: [VOICE_CLIP_TYPE],
  responses: { 200: null, 404: ErrorEnvelope },
});

export const platformVoicePackClipMark = defineContract({
  operationId: 'platformVoicePackClipMark',
  method: 'PUT',
  path: '/platform/voice-packs/:id/clips/:key/mark',
  summary: 'Record what the listener heard; «خطأ» on a published clip stops it everywhere',
  // 409 `not_played` («صحيح» without hearing it to its end), `stale` (another sound now),
  // `not_ready` (the pack is still checked, or failed).
  request: { params: VoicePackClipParams, body: MarkVoiceClipRequest },
  responses: { 200: MarkedVoiceClip, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformVoicePackPublish = defineContract({
  operationId: 'platformVoicePackPublish',
  method: 'POST',
  path: '/platform/voice-packs/:id/publish',
  summary: 'Give a reviewed version to every clinic',
  // 409 `not_ready` with the `missing` count, `stale`.
  request: { params: VoicePackParams, body: VoicePackChangeRequest },
  responses: { 200: VoicePackHead, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const platformVoicePackRestore = defineContract({
  operationId: 'platformVoicePackRestore',
  method: 'POST',
  path: '/platform/voice-packs/:id/restore',
  summary: 'Return every clinic to a version published before',
  // 409 `not_restorable` (never published, or the one in use), `stale`.
  request: { params: VoicePackParams, body: VoicePackChangeRequest },
  responses: { 200: VoicePackHead, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const voiceClipAudio = defineContract({
  operationId: 'voiceClipAudio',
  method: 'GET',
  path: '/voice/clips/:sha256',
  summary: 'The sound of a usable clip, kept by the device for good',
  // Public: the product's own recordings, with no clinic or patient. 404 when no published
  // version holds it or it was stopped; 429 `rate_limited` with Retry-After.
  public: true,
  request: { params: VoiceClipParams },
  produces: [VOICE_CLIP_TYPE],
  responses: { 200: null, 404: ErrorEnvelope, 429: ErrorEnvelope },
});

export const screenVoiceClips = defineContract({
  operationId: 'screenVoiceClips',
  method: 'GET',
  path: '/screen/voice/clips',
  summary: 'What the paired screen may play: the published version’s usable clips',
  // With an `ETag` of what it holds; 304 without a body to the same `If-None-Match`.
  public: true,
  responses: { 200: PlayList, 304: null, 401: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueVoiceClips = defineContract({
  operationId: 'queueVoiceClips',
  method: 'GET',
  path: '/queue/voice/clips',
  summary: 'The same list for «استمع» and the reception’s window',
  // 409 `no_pack`: nothing is published yet.
  request: { query: QueueVoiceClipsQuery },
  responses: {
    200: PlayList,
    304: null,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
  },
});
