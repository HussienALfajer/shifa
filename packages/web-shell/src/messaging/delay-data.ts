// Who would be told of a doctor's delay (slice A-09-06; `POST /queue/{queueId}/delay/audience`, which
// writes nothing): read for the minutes a member settled on, kept no longer than the dialog.
import type { Schemas } from '@shifa/api-client-ts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useShell } from '../providers.tsx';
import { messagingKey, QUIET } from './data.ts';

export type DelayAudience = Schemas['DelayAudience'];

/** While the minutes are being typed or stepped through. */
const SETTLE_MS = 250;

/** `minutes` null: nothing to ask for. */
export function useDelayAudience(tenantId: string, queueId: string, minutes: number | null) {
  const { shell } = useShell();
  const [asked, setAsked] = useState(minutes);
  useEffect(() => {
    const timer = setTimeout(() => {
      setAsked(minutes);
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [minutes]);
  const query = useQuery({
    queryKey: [...messagingKey(tenantId), 'delay-audience', queueId, asked],
    queryFn: async (): Promise<DelayAudience> => {
      const { data } = await shell.api.POST('/queue/{queueId}/delay/audience', {
        params: { path: { queueId } },
        body: { minutes: asked ?? 0 },
      });
      if (!data) throw new Error('POST /queue/:queueId/delay/audience failed');
      return data;
    },
    enabled: asked !== null && tenantId !== '',
    placeholderData: keepPreviousData,
    ...QUIET,
    // Names and a message: gone with the dialog.
    gcTime: 0,
  });
  return {
    data: query.data,
    isPlaceholderData: query.isPlaceholderData || asked !== minutes,
    isError: query.isError,
    /** Nothing answered yet, for any number of minutes. */
    isFirst: query.data === undefined && !query.isError,
  };
}

export type AudienceRead = ReturnType<typeof useDelayAudience>;
