// The curated diagnosis list, versions in code, oldest first (spec A-07 criteria 12, 60; CLN-09,
// CLN-37). A published version is never edited: a change adds one after it. Clinics see a version
// only once the super admin has recorded its clinical review and enabled it.
import type { DiagnosisList } from './define.ts';
import { BODY_2026_1 } from './v2026-1-body.ts';
import { GENERAL_2026_1 } from './v2026-1-general.ts';
import { ORGANS_2026_1 } from './v2026-1-organs.ts';

export type { DiagnosisItem, DiagnosisList } from './define.ts';

const byCode = (a: { code: string }, b: { code: string }) => (a.code < b.code ? -1 : 1);

export const DIAGNOSES_2026_1: DiagnosisList = {
  version: '2026.1',
  codeSystem: 'ICD-10',
  codeVersion: '2019',
  items: [...GENERAL_2026_1, ...ORGANS_2026_1, ...BODY_2026_1].sort(byCode),
};

/** Every published version, oldest first. */
export const PUBLISHED_DIAGNOSES: readonly DiagnosisList[] = [DIAGNOSES_2026_1];
