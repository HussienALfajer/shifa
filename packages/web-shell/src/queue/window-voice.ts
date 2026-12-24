// The voice of the reception's second window, the reception's side (slice A-10-04; spec A-10 criteria
// 19, 21, 31): the window on this PC reads nothing by itself, so the board gives it the day it
// holds, what it may play, and takes what it did with the calls to the server. Offline the window
// speaks whatever its switch says, from the calls this device makes; its results stay in the
// browser until the calls themselves were sent (the outbox is empty), then it is asked for them.
import type { CallReport, SoundReport } from '@shifa/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import type { OfflineValue } from '../offline/use-offline.tsx';
import { useShell } from '../providers.tsx';
import { useQueueSignals } from '../realtime/index.ts';
import type { WindowReport } from '../waiting/local-channel.ts';
import {
  CallMemory,
  type HostVoice,
  type ScreenPlace,
  screenFromToday,
} from '../waiting/local-screen.tsx';
import { queueKey, type TodayRead } from './data.ts';

/** A clip stopped as wrong while no signal came is found out at the latest after this. */
const CLIPS_MS = 10 * 60_000;
/** A request's results at most (`VOICE_SOUND_RULES.resultsMax`). */
const RESULTS_MAX = 50;

/** What the window may play: read when it may speak, on another version and on a screens signal. */
function useWindowClips(tenantId: string, branchId: string, packVersion: string | null) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const key = [...queueKey(tenantId), 'window-clips', branchId, packVersion] as const;
  useQueueSignals((signal) => {
    if (signal.kind === 'screens') void queryClient.invalidateQueries({ queryKey: key });
  });
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data } = await shell.api.GET('/queue/voice/clips', {
        params: { query: { branchId } },
      });
      if (!data) throw new Error('GET /queue/voice/clips failed');
      return data;
    },
    enabled: packVersion !== null,
    refetchInterval: CLIPS_MS,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });
}

export interface WindowScreen {
  screen: ReturnType<typeof screenFromToday> | null;
  voice: HostVoice;
  /** What the window said last of its sound: the only word on it without internet. */
  said: SoundReport | null;
}

export function useWindowScreen({
  tenantId,
  branchId,
  place,
  read,
  online,
  offline,
  manage,
}: {
  tenantId: string;
  branchId: string;
  place: ScreenPlace;
  /** The day the board draws. */
  read: TodayRead | undefined;
  /** The last day the server answered: its voice settings are newer than the device's. */
  online: TodayRead | undefined;
  offline: OfflineValue;
  /** Reports the window's results (`queue.manage`). */
  manage: boolean;
}): WindowScreen {
  const { shell } = useShell();
  const [memory] = useState(() => new CallMemory());
  const [said, setSaid] = useState<SoundReport | null>(null);
  const { clinicName, branchName } = place;
  const unsent = useMemo(
    () => new Set(offline.outbox.map((queued) => queued.command.commandId)),
    [offline.outbox],
  );
  // An answer kept from an older version of the server has none.
  const voice = online?.day.voice ?? read?.day.voice;
  const down = !offline.online;
  const screen = useMemo(
    () =>
      read
        ? screenFromToday(
            voice ? { ...read.day, voice } : read.day,
            { clinicName, branchName },
            read.receivedAt,
            { memory, unsent, offline: down },
          )
        : null,
    [read, voice, clinicName, branchName, memory, unsent, down],
  );

  const clips = useWindowClips(tenantId, branchId, voice?.window?.packVersion ?? null);
  const ready = offline.online && offline.outbox.length === 0;
  const onReport = useCallback(
    async ({ results, sound }: WindowReport): Promise<readonly string[]> => {
      setSaid(sound);
      if (!ready) return [];
      const now: CallReport[] = results.slice(0, RESULTS_MAX);
      // The board of a doctor held to their own queue: the server takes none from them.
      if (!manage) return now.map((r) => r.callId);
      try {
        const { response } = await shell.api.POST('/queue/voice/results', {
          body: { branchId, results: now, sound },
        });
        // 400, 403: these will never be taken.
        const answered = [202, 400, 403].includes(response.status);
        return answered ? now.map((r) => r.callId) : [];
      } catch {
        return [];
      }
    },
    [ready, manage, shell.api, branchId],
  );
  const list = clips.data ?? null;
  const host = useMemo<HostVoice>(
    () => ({ clips: list, onReport, ready }),
    [list, onReport, ready],
  );
  return { screen, voice: host, said };
}
