// The consents of a patient and the clinic's texts (slice B-02-10; the B-02 screen contract's `consents`,
// `view*` and `texts*` rows). Each read is audited, so one is made once per opening and after a write that
// changed it; what a screen shows of a signature made elsewhere is read when its place is opened again.
import type { Schemas } from '@shifa/api-client-ts';
import { useQuery } from '@tanstack/react-query';
import { useShell } from '../../providers.tsx';
import { ONCE, recordRead } from '../chart/data.ts';
import { clinicalKey } from '../data.ts';

export type Consent = Schemas['Consent'];
export type ConsentNeed = Schemas['ConsentNeed'];
export type PatientConsents = Schemas['PatientConsents'];
export type StartConsent = Omit<Schemas['StartConsentRequest'], 'commandId'>;
export type ConsentTexts = Schemas['ConsentTexts'];
export type KindTexts = ConsentTexts['kinds'][number];

export const consentsKey = (tenantId: string, patientId: string) =>
  [...clinicalKey(tenantId), 'consents', patientId] as const;
export const consentTextsKey = (tenantId: string) =>
  [...clinicalKey(tenantId), 'consent-texts'] as const;

export function useConsentsRead(tenantId: string, patientId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: consentsKey(tenantId, patientId),
    queryFn: () =>
      recordRead(() =>
        shell.api.GET('/clinical/patients/{id}/consents', {
          params: { path: { id: patientId } },
        }),
      ),
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

export function useConsentRead(tenantId: string, id: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'consent', id] as const,
    queryFn: () =>
      recordRead(() => shell.api.GET('/clinical/consents/{id}', { params: { path: { id } } })),
    enabled: tenantId !== '',
    ...ONCE,
  });
}

export function useConsentTexts(tenantId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: consentTextsKey(tenantId),
    queryFn: () => recordRead(() => shell.api.GET('/clinical/consent-texts')),
    enabled: enabled && tenantId !== '',
    ...ONCE,
  });
}

/** The clinic's text of a kind that a new consent has; null: none, or it was archived. */
export const currentOf = (of: KindTexts | undefined) => of?.versions.find((v) => v.current) ?? null;
