// The A-03 reception screens' reads (slice A-03-09; contract rows of `A03Search`, `A03Register`,
// `A03Chart`): keyed by the clinic first (`['clinic', tenantId, 'patients', …]`), so the router
// drops them when the person, clinic or branch changes; never retried or refetched by themselves.
// Names, phones and terms travel in bodies only and never in a key that reaches a log: search
// answers are kept in component state, not in the query cache.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../providers.tsx';
import type { SessionView } from '../session.ts';

export type PatientCard = Schemas['PatientCard'];
export type PatientChart = Schemas['PatientChart'];
export type SearchResult = Schemas['PatientSearchResult'];
export type SearchResults = Schemas['PatientSearchResults'];
export type FamilyMember = Schemas['FamilyMember'];
export type PatientFamily = Schemas['PatientFamily'];
export type Candidate = Schemas['DuplicateCandidate'];
export type FormField = Schemas['PatientFormField'];
export type ChartField = Schemas['PatientChartField'];
export type TreatingDoctor = Schemas['TreatingDoctor'];
export type ChartReadPage = Schemas['ChartReadPage'];
export type RecentPatient = Schemas['RecentPatient'];
export type Relation = Schemas['PatientRelation'];
export type MatchKind = Schemas['PatientMatchKind'];

const QUIET = {
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

export const patientsKey = (tenantId: string) => ['clinic', tenantId, 'patients'] as const;
export const countKey = (tenantId: string) => [...patientsKey(tenantId), 'count'] as const;
export const recentKey = (tenantId: string) => [...patientsKey(tenantId), 'recent'] as const;
export const chartKey = (tenantId: string, id: string) =>
  [...patientsKey(tenantId), 'chart', id] as const;
export const readsKey = (tenantId: string, id: string) =>
  [...patientsKey(tenantId), 'reads', id] as const;

/** The member holds this permission key in the clinic (`permissions[]`, criterion 23). */
export const holds = (session: SessionView | undefined, key: string) =>
  session?.permissions.includes(key) === true;

export function usePatientCount(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: countKey(tenantId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/count');
      if (!data) throw new Error('GET /patients/count failed');
      return data;
    },
    staleTime: 30_000,
    ...QUIET,
  });
}

export function useRecent(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: recentKey(tenantId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/recent');
      if (!data) throw new Error('GET /patients/recent failed');
      return data.items;
    },
    staleTime: 0,
    ...QUIET,
  });
}

export class ChartMissing extends Error {}

/** `GET /patients/:id` writes one `patient.chart_viewed` row: read once per opening. */
export function useChart(tenantId: string, id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: chartKey(tenantId, id),
    queryFn: async () => {
      const { data, response } = await shell.api.GET('/patients/{id}', {
        params: { path: { id } },
      });
      if (response.status === 404) throw new ChartMissing();
      if (!data) throw new Error('GET /patients/:id failed');
      return data;
    },
    // Read again at each opening (each is audited), never in the background while open.
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    ...QUIET,
  });
}

export const READ_CARD_SIZE = 5;

export function useReads(tenantId: string, id: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: readsKey(tenantId, id),
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/{id}/reads', {
        params: { path: { id }, query: { page: 1, pageSize: READ_CARD_SIZE } },
      });
      if (!data) throw new Error('GET /patients/:id/reads failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

export function useDoctors(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...patientsKey(tenantId), 'doctors'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/doctors');
      if (!data) throw new Error('GET /patients/doctors failed');
      return data.doctors;
    },
    enabled,
    staleTime: 60_000,
    ...QUIET,
  });
}

export type FieldDefinition = Schemas['PatientFieldDefinition'];
export type FieldDefinitions = Schemas['PatientFieldDefinitions'];

export const definitionsKey = (tenantId: string) =>
  [...patientsKey(tenantId), 'field-definitions'] as const;
export const impactKey = (tenantId: string) =>
  [...patientsKey(tenantId), 'my-patients-impact'] as const;

/** The owner's view of the clinic's fields with the limits (A-03-10, `A03Fields`). */
export function useFieldDefinitions(tenantId: string, enabled = true) {
  const { shell } = useShell();
  return useQuery({
    queryKey: definitionsKey(tenantId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/fields/definitions');
      if (!data) throw new Error('GET /patients/fields/definitions failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

/** "My patients only" in numbers (A-03-10, `A03MyPatients`, improvement 7). */
export function useMyPatientsImpact(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: impactKey(tenantId),
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/my-patients/impact');
      if (!data) throw new Error('GET /patients/my-patients/impact failed');
      return data;
    },
    enabled,
    staleTime: 0,
    ...QUIET,
  });
}

export function useFormFields(tenantId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...patientsKey(tenantId), 'form-fields'],
    queryFn: async () => {
      const { data } = await shell.api.GET('/patients/fields');
      if (!data) throw new Error('GET /patients/fields failed');
      return data.fields;
    },
    staleTime: 60_000,
    ...QUIET,
  });
}
