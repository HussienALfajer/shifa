// Fixtures of «منتقي التشخيص» and «المشكلات النشطة» (slice A-07-12; drawing `A07DiagnosisPicker`):
// the picker's start with a live or a hidden list, and the diagnoses of a visit. Parsed by
// a07-diagnosis.test.tsx.
import type { Schemas } from '@shifa/api-client-ts';
import { AID } from './a04-support.ts';
import { VISIT_API, VISIT_ID, visit } from './a07-visit-support.ts';

export type Start = Schemas['DiagnosisStart'];
type Named = Schemas['NamedDiagnosis'];
type Item = NonNullable<Named['list']>;
export type Diagnosis = Schemas['Diagnosis'];

export const START_API = '/api/clinical/diagnoses/start';
export const SEARCH_API = '/api/clinical/diagnoses/search';
export const ADD_API = `${VISIT_API}/diagnoses`;
export const ADD = `/clinical/visits/${VISIT_ID}/diagnoses`;
export const FAVOURITES_API = '/api/me/diagnosis-favourites';

export const item = (code: string, nameAr: string, nameEn: string, lateral = false): Item => ({
  codeSystem: 'ICD-10',
  codeVersion: '2019',
  code,
  nameAr,
  nameEn,
  listVersion: '2026.1',
  lateral,
});
export const PHARYNX = item('J02.9', 'التهاب البلعوم الحاد', 'Acute pharyngitis, unspecified');
export const EAR = item('H66.9', 'التهاب الأذن الوسطى الحاد', 'Otitis media, unspecified', true);
export const GASTRITIS = item('K29.7', 'التهاب المعدة', 'Gastritis, unspecified');
export const FREE = 'ألم عضلي بعد جهد';

export const ofList = (list: Item): Named => ({ kind: 'list', list, text: null });
export const ofText = (text: string): Named => ({ kind: 'free_text', list: null, text });

export const PROBLEM: Schemas['Problem'] = {
  id: AID(760),
  diagnosis: { ...ofList(GASTRITIS), laterality: null, certainty: 'confirmed' },
  since: '2026-05-12',
  fromVisitId: AID(761),
  resolved: null,
  version: 1,
};

export function start(state: 'live' | 'hidden' = 'live', extra: Partial<Start> = {}): Start {
  const live = state === 'live';
  return {
    list: {
      state,
      version: live ? '2026.1' : null,
      reviewedByName: live ? 'د. هالة مراد' : null,
      reviewedOn: live ? '2026-12-01' : null,
    },
    problems: [PROBLEM],
    favourites: [{ ...ofList(PHARYNX), id: AID(762) }],
    recent: [ofText(FREE), ofList(EAR)],
    ...extra,
  };
}

export const found = (list: Item, extra: Partial<Schemas['DiagnosisSearchItem']> = {}) => ({
  ...list,
  match: [{ field: 'nameAr' as const, start: 0, end: 6 }],
  favourite: false,
  inVisit: false,
  ...extra,
});

export const diagnosis = (named: Named, extra: Partial<Diagnosis> = {}): Diagnosis => ({
  ...named,
  id: AID(763),
  laterality: null,
  certainty: 'confirmed',
  status: 'active',
  version: 1,
  ...extra,
});

/** One's own draft on which diagnoses are written. */
export const writable = (diagnoses: Diagnosis[] = []) =>
  visit({ diagnoses, allowed: ['edit_note', 'add_diagnosis', 'edit_diagnosis', 'sign'] });
