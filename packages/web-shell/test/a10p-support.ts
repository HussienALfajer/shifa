// Fixtures of admin web's «حزم الصوت» (slice A-10-05; drawings `A10VoicePacks`, `A10VoicePacksPhone`,
// approved 2026-12-24): a version being heard, the one clinics run and one the machine refused, and
// a small server of its clips that keeps marks. Typed from the contracts and parsed with them by
// a10v-contract.test.ts. Platform data: words and numbers only.
import {
  type MarkVoiceClipRequest,
  type VoiceClip,
  type VoiceClipFilter,
  type VoiceClipList,
  type VoicePackHead,
  voiceClip,
} from '@shifa/contracts';
import { adminApi } from './admin-support.ts';
import { type FakeApi, json } from './support.ts';

export const PACKS_PAGE = '/voice-packs';
export const PACKS_API = '/api/platform/voice-packs';
export const PACK_ID = '5c1f4c1e-4a43-4f0e-9f61-3c3b1f6f0e01';
const OLD_ID = '5c1f4c1e-4a43-4f0e-9f61-3c3b1f6f0e02';
const FAILED_ID = '5c1f4c1e-4a43-4f0e-9f61-3c3b1f6f0e03';
export const REVIEWER = 'رنا قدسي';

const MARKED_AT = '2026-12-20T10:00:00.000Z';

type Group = VoiceClip['group'];
const TOTALS: Record<Group, number> = { base: 2, destinations: 118, low: 300, high: 699 };

/** The four groups with these still to hear or wrong. */
export const progress = (
  left: Partial<Record<Group, number>> = {},
  wrong: Partial<Record<Group, number>> = {},
): VoicePackHead['progress'] =>
  (['base', 'destinations', 'low', 'high'] as const).map((group) => ({
    group,
    total: TOTALS[group],
    approved: TOTALS[group] - (left[group] ?? 0) - (wrong[group] ?? 0),
    wrong: wrong[group] ?? 0,
  }));

export function pack(extra: Partial<VoicePackHead> = {}): VoicePackHead {
  return {
    id: PACK_ID,
    version: '2026.3',
    state: 'in_review',
    clipCount: 1119,
    bytes: 7_340_032,
    uploadedAt: '2026-12-20T09:00:00.000Z',
    uploadedBy: 'هادي منصور',
    publishedAt: null,
    progress: progress({ low: 2, high: 600 }),
    checks: [],
    screens: 0,
    updatedAt: '2026-12-20T10:00:00.000Z',
    allowed: ['review'],
    ...extra,
  };
}

export const OLD = pack({
  id: OLD_ID,
  version: '2026.2',
  state: 'published',
  publishedAt: '2026-12-10T09:00:00.000Z',
  progress: progress({ high: 400 }),
  screens: 7,
  allowed: ['review'],
});

export const FAILED = pack({
  id: FAILED_ID,
  version: '2026.1',
  state: 'failed',
  checks: [
    { key: 'n.47', problem: 'clipping' },
    { key: 'd.clinic.3', problem: 'silent' },
  ],
  allowed: [],
});

const groupOf = (key: string): Group => {
  if (!key.includes('.')) return 'base';
  if (key.startsWith('d.')) return 'destinations';
  return Number(key.slice(2)) <= 300 ? 'low' : 'high';
};

export function clip(key: string, extra: Partial<VoiceClip> = {}): VoiceClip {
  const hex = Array.from(key, (c) => c.charCodeAt(0).toString(16)).join('');
  return {
    key,
    group: groupOf(key),
    text: voiceClip(key)?.text ?? key,
    sha256: hex.padEnd(64, '0').slice(0, 64),
    ms: 900,
    mark: null,
    usable: false,
    ...extra,
  };
}

export const markedAs = (verdict: 'right' | 'wrong', kept = false): VoiceClip['mark'] => ({
  verdict,
  reviewer: REVIEWER,
  at: MARKED_AT,
  kept,
});

const listOf = (c: VoiceClip): VoiceClipFilter => c.mark?.verdict ?? 'waiting';

export function clipList(clips: VoiceClip[], filter: VoiceClipFilter = 'all'): VoiceClipList {
  const count = (of: VoiceClipFilter) => clips.filter((c) => listOf(c) === of).length;
  return {
    items: clips.filter((c) => filter === 'all' || listOf(c) === filter),
    counts: {
      waiting: count('waiting'),
      wrong: count('wrong'),
      right: count('right'),
      all: clips.length,
    },
    nextCursor: null,
  };
}

/** Three clips that wait, one wrong and one kept from the version before. */
export const CLIPS = () => [
  clip('n.46'),
  clip('n.47'),
  clip('d.clinic.3'),
  clip('n.48', { mark: markedAs('wrong') }),
  clip('chime', { mark: markedAs('right', true), usable: true }),
];

export interface PackServer {
  api: FakeApi;
  packs: VoicePackHead[];
  clips: VoiceClip[];
  /** The body of every mark, by clip, in order. */
  marks: (MarkVoiceClipRequest & { key: string })[];
}

/** An admin with `packs`; the first that may be heard has `clips`. */
export function packServer(packs = [pack(), OLD, FAILED], clips = CLIPS()): PackServer {
  const api = adminApi();
  const server: PackServer = { api, packs, clips, marks: [] };
  const id = packs.find((p) => p.allowed.includes('review'))?.id ?? PACK_ID;
  api.answers[PACKS_API] = () => json(200, { items: server.packs });
  api.answers[`${PACKS_API}/${id}/clips`] = (_body, url) =>
    json(200, clipList(server.clips, (url.searchParams.get('mark') ?? 'all') as VoiceClipFilter));
  for (const { key } of clips) {
    api.answers[`${PACKS_API}/${id}/clips/${key}/audio`] = () =>
      new Response(new Uint8Array([1, 2, 3]));
    api.answers[`${PACKS_API}/${id}/clips/${key}/mark`] = (body) => {
      const sent = body as MarkVoiceClipRequest;
      server.marks.push({ ...sent, key });
      const mark = { verdict: sent.verdict, reviewer: sent.reviewer, at: MARKED_AT, kept: false };
      const marked = { ...clip(key), mark };
      server.clips = server.clips.map((c) => (c.key === key ? marked : c));
      return json(200, { clip: marked, pack: server.packs.find((p) => p.id === id) });
    };
  }
  return server;
}
