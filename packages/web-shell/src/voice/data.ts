// «الصوت»'s reads and its save (slice A-10-05; the screen contract's rows «الصوت»): keyed under the
// clinic's queue keys, so the router drops them on any switch; never retried or refetched by
// themselves. A save answers the document as it is now, or the one somebody else saved meanwhile
// (409 `stale`), which takes the place of the one held here.
import type { Schemas } from '@shifa/api-client-ts';
import type { SaveQueueVoice, VoiceSettings } from '@shifa/contracts';
import { useQuery } from '@tanstack/react-query';
import { QUIET } from '../appointments/data.ts';
import { useShell } from '../providers.tsx';
import { queueKey } from '../queue/data.ts';

export type QueueVoice = Schemas['QueueVoice'];
export type PlayList = Schemas['PlayList'];
type Api = ReturnType<typeof useShell>['shell']['api'];

export const voiceKey = (tenantId: string, branchId: string) =>
  [...queueKey(tenantId), 'voice', branchId] as const;
const clipsKey = (tenantId: string, branchId: string, version: string) =>
  [...queueKey(tenantId), 'voice-clips', branchId, version] as const;

/** `off`: the clinic's plan does not call by voice (403 `feature_unavailable`). */
export type VoiceRead = { kind: 'voice'; voice: QueueVoice } | { kind: 'off' };

export function useQueueVoice(tenantId: string, branchId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: voiceKey(tenantId, branchId),
    queryFn: async (): Promise<VoiceRead> => {
      const { data, error } = await shell.api.GET('/queue/voice', {
        params: { query: { branchId } },
      });
      if (data) return { kind: 'voice', voice: data };
      if (error.error.code === 'feature_unavailable') return { kind: 'off' };
      throw new Error('GET /queue/voice failed');
    },
    ...QUIET,
  });
}

/** What may be played now; asked for once a pack is published. */
export function useVoiceClips(tenantId: string, branchId: string, version: string | null) {
  const { shell } = useShell();
  return useQuery({
    queryKey: clipsKey(tenantId, branchId, version ?? ''),
    queryFn: async (): Promise<PlayList> => {
      const { data } = await shell.api.GET('/queue/voice/clips', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /queue/voice/clips failed');
      return data;
    },
    enabled: version !== null,
    ...QUIET,
  });
}

/** A usable clip's sound, by its hash: public and cached by the browser for good. */
export async function loadClip(api: Api, sha256: string): Promise<ArrayBuffer> {
  const { data } = await api.GET('/voice/clips/{sha256}', {
    params: { path: { sha256 } },
    parseAs: 'arrayBuffer',
  });
  if (!data) throw new Error('GET /voice/clips failed');
  return data;
}

export type SaveOutcome =
  | { kind: 'saved'; voice: QueueVoice }
  /** Somebody else saved first: the document now. */
  | { kind: 'stale'; settings: VoiceSettings }
  /** A room or a screen went meanwhile, or the pack: to be read again. */
  | { kind: 'refused' }
  | { kind: 'noAnswer' };

export async function saveVoice(api: Api, body: SaveQueueVoice): Promise<SaveOutcome> {
  try {
    const { data, error, response } = await api.PUT('/queue/voice', { body });
    if (data) return { kind: 'saved', voice: data };
    const facts = (error as { error?: Schemas['ErrorBody'] } | undefined)?.error;
    if (response.status >= 500 || facts === undefined) return { kind: 'noAnswer' };
    if (facts.code === 'stale' && facts.voice) return { kind: 'stale', settings: facts.voice };
    return { kind: 'refused' };
  } catch {
    return { kind: 'noAnswer' };
  }
}
