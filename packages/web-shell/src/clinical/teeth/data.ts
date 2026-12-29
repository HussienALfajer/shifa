// The reads of the dental chart (slice B-01-05; the B-01 contract's `Mouth` and favourites rows).
// The mouth is read once per opening, for each read is audited, and then only when it changed
// elsewhere; what waits to be sent lies over it (`teeth-saver.ts`).
import type { Schemas } from '@shifa/api-client-ts';
import {
  CHILD_FAVOURITES,
  FAVOURITES,
  FAVOURITES_MAX,
  type Item,
  isFavourite,
} from '@shifa/dental-chart';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { clinicalKey } from '../data.ts';
import type { MouthRead } from './server-mouth.ts';

/** `visitId` null: the mouth on the patient's chart, only read. */
export const teethKey = (tenantId: string, visitId: string | null) =>
  [...clinicalKey(tenantId), 'teeth', visitId ?? 'chart'] as const;

/** 403 or 404: not this member's to see. */
export class TeethDenied extends Error {}

export function useMouth(
  { tenantId, patientId, visitId }: { tenantId: string; patientId: string; visitId: string | null },
  enabled: boolean,
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...teethKey(tenantId, visitId), patientId],
    queryFn: async (): Promise<MouthRead> => {
      const { data, response } = await shell.api.GET('/clinical/patients/{id}/teeth', {
        params: { path: { id: patientId }, query: visitId === null ? {} : { visitId } },
      });
      if (response.status === 403 || response.status === 404) throw new TeethDenied();
      if (!data) throw new Error('GET /clinical/patients/:id/teeth failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

type Lists = Schemas['DentalFavourites'];
export type Whose = keyof Lists;
export interface Favourites {
  readonly lists: Lists;
  /** Null: not a dentist's own page, whose favourites these are. */
  readonly toggle: ((whose: Whose, item: Item) => void) | null;
  /** The last change did not reach the server: it holds until the page closes. */
  readonly failed: boolean;
}
const STARTING: Lists = { adult: [...FAVOURITES], child: [...CHILD_FAVOURITES] };

/** One's own favourites, kept for the member; until they came, those everybody starts from. */
export function useFavourites(tenantId: string, enabled: boolean): Favourites {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const key = [...clinicalKey(tenantId), 'dental-favourites'] as const;
  const read = useQuery({
    queryKey: key,
    queryFn: async (): Promise<Lists> => {
      const { data } = await shell.api.GET('/me/dental-favourites');
      if (!data) throw new Error('GET /me/dental-favourites failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const lists = read.data ?? STARTING;
  const [failed, setFailed] = useState(false);
  // One after the other, the last one last: each says the whole of both lists.
  const sending = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const toggle = (whose: Whose, item: Item) => {
    const now = queryClient.getQueryData<Lists>(key) ?? lists;
    const own = now[whose];
    const isThere = own.includes(item);
    if (!isThere && (own.length >= FAVOURITES_MAX || !isFavourite(item, whose === 'child'))) return;
    const next = { ...now, [whose]: isThere ? own.filter((i) => i !== item) : [...own, item] };
    queryClient.setQueryData<Lists>(key, next);
    sending.current = sending.current.then(async () => {
      const done = await shell.api
        .PUT('/me/dental-favourites', { body: next })
        .then(({ response }) => response.ok)
        .catch(() => false);
      if (alive.current) setFailed(!done);
    });
  };
  return { lists, toggle: enabled ? toggle : null, failed };
}
