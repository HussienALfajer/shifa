// The writes of «التاريخ المرضي» (slice A-07-13; the screen contract's rows). Each answer is put
// into the read on screen, so the history is not read again (every read is audited); the chips and
// the cards that show it are. An item changed meanwhile (409) or a lost answer reads it once more.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { historyKey, ONCE, type PatientHistory, recordRead } from '../chart/data.ts';
import { type ClinicalResult, clinicalKey, clinicalResult } from '../data.ts';
import { type HistoryItem, withItem } from './model.ts';

type Fields = Omit<Schemas['ChangeHistoryItemRequest'], 'expectVersion'>;

export function useHistoryWrites({
  tenantId,
  patientId,
  onChanged,
  reread,
}: {
  tenantId: string;
  patientId: string;
  /** What else shows the history is out of date. */
  onChanged: () => void;
  reread: () => Promise<unknown>;
}) {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  type Part = (history: PatientHistory) => PatientHistory;
  const put = async (part: Part) => {
    const queryKey = historyKey(tenantId, patientId);
    // A read still on its way is older than this answer: it must not land over it.
    const reading = queryClient.isFetching({ queryKey, exact: true }) > 0;
    if (reading) await queryClient.cancelQueries({ queryKey, exact: true });
    queryClient.setQueryData<PatientHistory>(queryKey, (old) =>
      old === undefined ? old : part(old),
    );
    if (reading) void reread();
  };
  const settled = async <T>(
    result: ClinicalResult<T>,
    written: (value: T) => Part,
    chips = true,
  ): Promise<ClinicalResult<T>> => {
    if (result.kind === 'ok') {
      await put(written(result.value));
      if (chips) onChanged();
    } else if (result.kind === 'noAnswer' || result.status === 409 || result.status === 404) {
      // Not as shown any more, or perhaps saved without our hearing it: neither are the chips.
      onChanged();
      await reread();
    }
    return result;
  };
  const putItem =
    (item: HistoryItem): Part =>
    (h) => ({
      ...h,
      items: withItem(h.items, item),
      // An allergy ends «لا حساسية معروفة».
      noKnownAllergy: item.type === 'allergy' && item.ended === null ? null : h.noKnownAllergy,
    });
  const chart = { params: { path: { id: patientId } } };
  const of = (item: HistoryItem) => ({ params: { path: { id: item.id } } });
  return {
    add: async (body: Schemas['AddHistoryItemRequest']) =>
      settled(
        await clinicalResult(() =>
          shell.api.POST('/clinical/patients/{id}/history', { ...chart, body }),
        ),
        putItem,
      ),
    change: async (item: HistoryItem, fields: Fields) =>
      settled(
        await clinicalResult(() =>
          shell.api.PATCH('/clinical/history/{id}', {
            ...of(item),
            body: { ...fields, expectVersion: item.version },
          }),
        ),
        putItem,
      ),
    end: async (item: HistoryItem, on: string, reason: string) =>
      settled(
        await clinicalResult(() =>
          shell.api.POST('/clinical/history/{id}/end', {
            ...of(item),
            body: { expectVersion: item.version, on, reason },
          }),
        ),
        putItem,
      ),
    confirm: async (item: HistoryItem) =>
      settled(
        await clinicalResult(() =>
          shell.api.POST('/clinical/history/{id}/confirm', {
            ...of(item),
            body: { expectVersion: item.version },
          }),
        ),
        putItem,
      ),
    noKnownAllergy: async () =>
      settled(
        await clinicalResult(() =>
          shell.api.PUT('/clinical/patients/{id}/history/no-known-allergy', chart),
        ),
        ({ noKnownAllergy }) =>
          (h) => ({ ...h, noKnownAllergy }),
      ),
    reviewed: async () =>
      settled(
        await clinicalResult(() =>
          shell.api.POST('/clinical/patients/{id}/history/reviewed', chart),
        ),
        ({ reviewed }) =>
          (h) => ({ ...h, reviewed }),
        // No chip and no card says when it was reviewed.
        false,
      ),
  };
}
export type HistoryWrites = ReturnType<typeof useHistoryWrites>;

/** What an item was before each change; `version` makes a changed one another read. */
export function useRevisions(tenantId: string, patientId: string, item: HistoryItem) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...historyKey(tenantId, patientId), 'revisions', item.id, item.version],
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/history/{id}/revisions', {
          params: { path: { id: item.id } },
        }),
      ),
    ...ONCE,
  });
}

/** The common agents of the allergy editor: a list of the platform's, no patient's. */
export function useAllergens(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'allergens'],
    queryFn: () => recordRead(() => shell.api.GET('/clinical/lists/allergens')),
    ...ONCE,
    gcTime: 300_000,
    enabled,
  });
}
