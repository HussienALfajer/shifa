// The clinical screens' reads and writes (slice A-07-11; the screen contract's «الزيارة», «الملحق»
// and «عباراتي» rows). Keyed by the clinic first (`['clinic', tenantId, 'clinical', …]`), so the
// router drops them when the person, clinic or branch changes. Every answer that carries a visit
// writes an audit row, so one is read once per opening and then only when its signal says it
// changed: never on focus, never by polling. Ids only in keys and URLs; clinical text in bodies.
import type { Schemas } from '@shifa/api-client-ts';
import { VISIT_NOTE_URL } from '@shifa/clinical-templates/note';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';

export type Visit = Schemas['Visit'];
export type PatientHead = Schemas['PatientHead'];
export type Addendum = Schemas['Addendum'];
export type AddendumReason = Schemas['AddendumReason'];
export type PhraseBook = Schemas['PhraseBook'];
export type PhraseSection = Schemas['PhraseSection'];
export type DoctorPhrase = Schemas['DoctorPhrase'];
export type PlatformPhrase = Schemas['PlatformPhrase'];
export type ErrorBody = Schemas['ErrorBody'];

const QUIET = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false } as const;

export const clinicalKey = (tenantId: string) => ['clinic', tenantId, 'clinical'] as const;
export const visitKey = (tenantId: string, id: string) =>
  [...clinicalKey(tenantId), 'visit', id] as const;
export const phrasesKey = (tenantId: string) => [...clinicalKey(tenantId), 'phrases'] as const;

/** A doctor who writes notes in this session's clinic (a support session never does). */
export const writesNotes = (session: SessionView | undefined): boolean =>
  session?.support === null &&
  session.permissions.includes('clinical.notes.write') &&
  session.roles.some((r) => r.role === 'doctor');

/** Who opens a visit writes in it and reads it back: a role may hold the one key without the other. */
export const opensVisits = (session: SessionView | undefined): boolean =>
  writesNotes(session) && session?.permissions.includes('clinical.notes.view') === true;

/** 404: none, or one this member does not reach. */
export class VisitMissing extends Error {}
/** 403: the member does not read clinical notes. */
export class VisitDenied extends Error {}

export function useVisit(tenantId: string, id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: visitKey(tenantId, id),
    queryFn: async (): Promise<Visit> => {
      const { data, response } = await shell.api.GET('/clinical/visits/{id}', {
        params: { path: { id } },
      });
      if (response.status === 404 || response.status === 400) throw new VisitMissing();
      if (response.status === 403) throw new VisitDenied();
      if (!data) throw new Error('GET /clinical/visits/:id failed');
      return data;
    },
    enabled: tenantId !== '',
    // Read again at each opening (each is audited), never by itself while open.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    ...QUIET,
  });
}

/** One's own phrases and the platform's, by section of the visit note. */
export function usePhrases(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: phrasesKey(tenantId),
    queryFn: async (): Promise<PhraseBook> => {
      const { data } = await shell.api.GET('/me/phrases', {
        params: { query: { template: VISIT_NOTE_URL } },
      });
      if (!data) throw new Error('GET /me/phrases failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: 60_000,
    ...QUIET,
  });
}

export type ClinicalResult<T> =
  | { kind: 'ok'; value: T }
  | { kind: 'refused'; status: number; code: string; reasons: string[]; error: ErrorBody }
  /** Nothing came back, or the server failed (5xx). */
  | { kind: 'noAnswer' };

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/**
 * A refusal that says nothing about what was sent: too many requests, a session the shell renews or
 * ends, or a device that is in a patient's hands (B-02-09). It is kept, and sent again.
 */
export const saysNothing = (status: number): boolean =>
  status === 429 || status === 401 || status === 423;

/** Whether the server spoke of the command itself: only then is its id used up. */
export const isAnswered = (result: ClinicalResult<unknown>): boolean =>
  result.kind === 'ok' || (result.kind === 'refused' && !saysNothing(result.status));

export async function clinicalResult<T>(
  send: () => Promise<Answer<T>>,
): Promise<ClinicalResult<T>> {
  let answer: Answer<T>;
  try {
    answer = await send();
  } catch {
    return { kind: 'noAnswer' };
  }
  if (answer.response.ok) return { kind: 'ok', value: answer.data as T };
  const error = (answer.error as { error?: ErrorBody } | undefined)?.error;
  if (answer.response.status >= 500 || !error) return { kind: 'noAnswer' };
  return {
    kind: 'refused',
    status: answer.response.status,
    code: error.code,
    reasons: (error.details ?? []).flatMap((d) => (d.reason ? [d.reason] : [])),
    error,
  };
}
