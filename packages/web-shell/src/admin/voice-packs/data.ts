// The reads and writes of «حزم الصوت» (slice A-10-05; the screen contract's rows of that name), keyed
// under `['platform', …]` like every admin read. A pack still checked is asked about again every few
// seconds; nothing else is fetched by itself. A mark's answer carries the pack with its new
// progress, so the page never reads a thousand clips again to count them.
import type { Schemas } from '@shifa/api-client-ts';
import type { VoicePacksKey } from '@shifa/i18n';
import { type InfiniteData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useShell } from '../../providers.tsx';

export type VoicePack = Schemas['VoicePackHead'];
export type PackClip = Schemas['VoiceClip'];
export type ClipPage = Schemas['VoiceClipList'];
export type ClipFilter = Schemas['VoiceClipFilter'];
export type Verdict = Schemas['VoiceVerdict'];
export type MarkedClip = Schemas['MarkedVoiceClip'];
export type Api = ReturnType<typeof useShell>['shell']['api'];

export type PacksText = (key: VoicePacksKey, values?: Record<string, unknown>) => string;
export function usePacksText(): PacksText {
  const { t } = useTranslation('voicePacks');
  return (key, values) => t(key, values ?? {});
}

const QUIET = {
  staleTime: 0,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

/** While the machine listens to a pack. */
const CHECK_MS = 3000;

export const packsKey = ['platform', 'voice-packs'] as const;
export const packListKey = [...packsKey, 'all'] as const;
export const clipsKey = (packId: string) => [...packsKey, 'clips', packId] as const;

export function useVoicePacks() {
  const { shell } = useShell();
  return useQuery({
    queryKey: packListKey,
    queryFn: async (): Promise<VoicePack[]> => {
      const { data } = await shell.api.GET('/platform/voice-packs');
      if (!data) throw new Error('GET /platform/voice-packs failed');
      return data.items;
    },
    refetchInterval: ({ state }) =>
      state.data?.some((p) => p.state === 'checking') === true ? CHECK_MS : false,
    ...QUIET,
  });
}

export async function clipPage(
  api: Api,
  id: string,
  mark: ClipFilter,
  cursor: string | null,
): Promise<ClipPage> {
  const { data } = await api.GET('/platform/voice-packs/{id}/clips', {
    params: { path: { id }, query: { mark, ...(cursor === null ? {} : { cursor }) } },
  });
  if (!data) throw new Error('GET /platform/voice-packs/:id/clips failed');
  return data;
}

export type ClipPages = InfiniteData<ClipPage, string | null>;

export function useClips(packId: string, mark: ClipFilter) {
  const { shell } = useShell();
  return useInfiniteQuery({
    queryKey: [...clipsKey(packId), mark],
    queryFn: ({ pageParam }) => clipPage(shell.api, packId, mark, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    ...QUIET,
  });
}

/** Every wrong clip of a pack, for its list. */
export async function wrongClips(api: Api, packId: string): Promise<PackClip[]> {
  const clips: PackClip[] = [];
  let cursor: string | null = null;
  do {
    const page: ClipPage = await clipPage(api, packId, 'wrong', cursor);
    clips.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor !== null);
  return clips;
}

export async function loadPackClip(api: Api, id: string, key: string): Promise<ArrayBuffer> {
  const { data } = await api.GET('/platform/voice-packs/{id}/clips/{key}/audio', {
    params: { path: { id, key } },
    parseAs: 'arrayBuffer',
  });
  if (!data) throw new Error('GET …/audio failed');
  return data;
}

export type WriteOutcome<T> =
  | { kind: 'ok'; value: T }
  /** What is there changed meanwhile: to be read again. */
  | { kind: 'overtaken' }
  | { kind: 'noAnswer' };

async function outcome<T>(
  send: () => Promise<{ data?: T | undefined; response: Response }>,
): Promise<WriteOutcome<T>> {
  try {
    const { data, response } = await send();
    if (data !== undefined) return { kind: 'ok', value: data };
    return { kind: response.status >= 500 ? 'noAnswer' : 'overtaken' };
  } catch {
    return { kind: 'noAnswer' };
  }
}

export const packWrites = (api: Api) => ({
  mark: (
    id: string,
    clip: Pick<PackClip, 'key' | 'sha256'>,
    mark: { verdict: Verdict; playedToEnd: boolean; reviewer: string },
  ): Promise<WriteOutcome<MarkedClip>> =>
    outcome(() =>
      api.PUT('/platform/voice-packs/{id}/clips/{key}/mark', {
        params: { path: { id, key: clip.key } },
        body: { ...mark, sha256: clip.sha256 },
      }),
    ),
  publish: ({ id, updatedAt }: VoicePack): Promise<WriteOutcome<VoicePack>> =>
    outcome(() =>
      api.POST('/platform/voice-packs/{id}/publish', {
        params: { path: { id } },
        body: { expectedUpdatedAt: updatedAt },
      }),
    ),
  restore: ({ id, updatedAt }: VoicePack): Promise<WriteOutcome<VoicePack>> =>
    outcome(() =>
      api.POST('/platform/voice-packs/{id}/restore', {
        params: { path: { id } },
        body: { expectedUpdatedAt: updatedAt },
      }),
    ),
});

/** The list a clip is in by its mark. */
export const listOf = (mark: PackClip['mark']): Exclude<ClipFilter, 'all'> =>
  mark === null ? 'waiting' : mark.verdict;

/**
 * The pages held of one list once a clip has another mark: it leaves the list it is no longer of,
 * changes where it stays, and every list's counts follow. Lists it now joins are read again.
 */
export function markedIn(
  pages: ClipPages,
  filter: ClipFilter,
  before: PackClip['mark'],
  clip: PackClip,
): ClipPages {
  const from = listOf(before);
  const to = listOf(clip.mark);
  const stays = filter === 'all' || filter === to;
  return {
    ...pages,
    pages: pages.pages.map((page) => {
      const counts = { ...page.counts };
      if (from !== to) {
        counts[from] = Math.max(0, counts[from] - 1);
        counts[to] += 1;
      }
      const items = stays
        ? page.items.map((c) => (c.key === clip.key ? clip : c))
        : page.items.filter((c) => c.key !== clip.key);
      return { ...page, counts, items };
    }),
  };
}

/** How many clips a pack still needs before it is published (criterion 10). */
export const neededOf = (pack: VoicePack): number =>
  pack.progress
    .filter((g) => g.group !== 'high')
    .reduce((left, g) => left + g.total - g.approved, 0);

export const wrongOf = (pack: VoicePack): number =>
  pack.progress.reduce((sum, g) => sum + g.wrong, 0);
