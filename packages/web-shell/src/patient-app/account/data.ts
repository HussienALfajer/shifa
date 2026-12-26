// «حساب المريض» in the chart (slice A-11b-06; the screen contract's `A11bAccount` rows): who follows the
// chart from the app. Under the patients' key, so a corrected birth year or phone reads it again; an
// answer of a write is the whole card.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ClinicalResult } from '../../clinical/data.ts';
import { patientsKey } from '../../patients/data.ts';
import { useShell } from '../../providers.tsx';
import { FRESH } from '../../public-page/data.ts';
import { useWrite } from '../use-write.ts';

export type AppLinks = Schemas['AppLinks'];
export type AppLinkCard = Schemas['AppLinkCard'];
export type AppLink = Schemas['AppLink'];
export type AppLinkAttempt = NonNullable<AppLinkCard['attempt']>;
export type PersonRelation = AppLink['relation'];
export type EndReason = Schemas['EndAppLink']['reason'];

const appLinksKey = (tenantId: string, patientId: string) =>
  [...patientsKey(tenantId), 'app-links', patientId] as const;

export function useAppLinks(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: appLinksKey(tenantId, patientId),
    queryFn: async (): Promise<AppLinks> => {
      const { data } = await shell.api.GET('/patients/{id}/app-links', {
        params: { path: { id: patientId } },
      });
      if (!data) throw new Error('GET /patients/:id/app-links failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    ...FRESH,
  });
}

/** Why a command changed nothing, as the card says it. */
export type AccountRefusal = 'changed' | 'gone' | 'minor' | 'phone' | 'lost' | 'refused';

function refusalOf(result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>): AccountRefusal {
  if (result.kind === 'noAnswer') return 'lost';
  if (result.code === 'stale' || result.status === 404) return 'changed';
  if (result.code === 'attempt_gone') return 'gone';
  if (result.code === 'other_phone') return 'phone';
  return result.code === 'is_minor' ? 'minor' : 'refused';
}

export function useAccountWrites(tenantId: string, patientId: string) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const { busy, send } = useWrite();
  const key = appLinksKey(tenantId, patientId);

  const settle = async (result: ClinicalResult<AppLinks>): Promise<AccountRefusal | null> => {
    if (result.kind === 'ok') {
      queryClient.setQueryData(key, result.value);
      return null;
    }
    // What was pressed may be old: the card is read again before anything is said of it.
    if (result.kind === 'refused') await queryClient.invalidateQueries({ queryKey: key });
    return refusalOf(result);
  };
  const path = (link: AppLink) => ({ params: { path: { id: patientId, linkId: link.id } } });

  return {
    busy: busy !== null,
    consent: async (link: AppLink) =>
      settle(
        await send('consent', [link.id, link.version], (commandId) =>
          shell.api.POST('/patients/{id}/app-links/{linkId}/consent', {
            ...path(link),
            body: { commandId, present: true, agreed: true, expectVersion: link.version },
          }),
        ),
      ),
    stopFile: async (link: AppLink) =>
      settle(
        await send('stop', [link.id, link.version], (commandId) =>
          shell.api.POST('/patients/{id}/app-links/{linkId}/stop-file', {
            ...path(link),
            body: { commandId, expectVersion: link.version },
          }),
        ),
      ),
    end: async (link: AppLink, reason: EndReason) =>
      settle(
        await send('end', [link.id, link.version, reason], (commandId) =>
          shell.api.POST('/patients/{id}/app-links/{linkId}/end', {
            ...path(link),
            body: { commandId, reason, expectVersion: link.version },
          }),
        ),
      ),
    link: async (attempt: AppLinkAttempt, relation: PersonRelation) =>
      settle(
        await send('link', [attempt.id, relation], (commandId) =>
          shell.api.POST('/patients/{id}/app-links', {
            params: { path: { id: patientId } },
            body: { commandId, attemptId: attempt.id, relation, idSeen: true },
          }),
        ),
      ),
  };
}
export type AccountWrites = ReturnType<typeof useAccountWrites>;
