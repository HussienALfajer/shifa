// The read of a patient's treatment plans (slice B-02-03; the B-02 screen contract's «The plan» rows). Each
// answer writes an audit row, so it is read once per opening and after a write that asks for it, never on
// focus and never by polling; what a write answers is put in its place. Ids only in keys.
import type { Schemas } from '@shifa/api-client-ts';
import { fitsRecords } from '@shifa/dental-plans';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useShell } from '../../providers.tsx';
import { ONCE, recordRead } from '../chart/data.ts';
import { clinicalKey } from '../data.ts';
import type { Plan } from './draft.ts';

export type PatientPlans = Schemas['PatientPlans'];
export type Treatment = Schemas['PlanTreatment'];
export type FreeRecord = Schemas['FreeRecord'];

export interface PlansOf {
  readonly tenantId: string;
  readonly patientId: string;
  /** Whose prices a new plan has; null: none is known, and nothing is read. */
  readonly branchId: string | null;
}
const plansKey = ({ tenantId, patientId, branchId }: PlansOf) =>
  [...clinicalKey(tenantId), 'plans', patientId, branchId] as const;

export function usePlansRead(of: PlansOf, enabled: boolean) {
  const { shell } = useShell();
  const { patientId, branchId, tenantId } = of;
  return useQuery({
    queryKey: plansKey(of),
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/plans', {
          params: {
            path: { id: patientId },
            query: branchId === null ? {} : { branchId },
          },
        }),
      ),
    enabled: enabled && tenantId !== '' && branchId !== null,
    ...ONCE,
  });
}

type Api = ReturnType<typeof useShell>['shell']['api'];
/** The clinic's dental treatments with the prices of `branchId`; null: not read. */
export async function treatmentsIn(api: Api, branchId: string): Promise<Treatment[] | null> {
  try {
    const { data } = await api.GET('/clinical/dental-services', {
      params: { query: { branchId } },
    });
    return data?.items ?? null;
  } catch {
    return null;
  }
}
/** `plans` with another list: which of it fits what is planned is worked out as the server does. */
export const pricedIn = (plans: PatientPlans, treatments: Treatment[]): PatientPlans => ({
  ...plans,
  treatments,
  free: plans.free.map((f) => ({
    ...f,
    serviceIds: treatments.filter((t) => fitsRecords(t.dental, unitsOf(f))).map((t) => t.serviceId),
  })),
});
/** The planned teeth of a record, or the area it is on. */
export const unitsOf = ({ teeth, area, item, detail }: FreeRecord) =>
  (teeth.length === 0 ? [null] : teeth).map((tooth) => ({ tooth, area, values: { item, detail } }));

/** Puts what a write answered in the place of the plan; one that was just made stands first. */
export function usePutPlan({ tenantId, patientId, branchId }: PlansOf) {
  const queryClient = useQueryClient();
  return useCallback(
    (plan: Plan) => {
      queryClient.setQueryData<PatientPlans>(plansKey({ tenantId, patientId, branchId }), (old) => {
        if (old === undefined) return old;
        const isThere = old.plans.some((p) => p.id === plan.id);
        const plans = isThere
          ? old.plans.map((p) => (p.id === plan.id ? plan : p))
          : [plan, ...old.plans];
        return { ...old, plans };
      });
    },
    [queryClient, tenantId, patientId, branchId],
  );
}
