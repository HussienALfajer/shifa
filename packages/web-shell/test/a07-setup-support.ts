// Fixtures of «الإعدادات السريرية» and admin web's «القوائم السريرية» (slice A-07-15; drawings
// `A07ClinicalSettings` and `A07ClinicalLists`). Parsed with the contracts by a07-setup.test.tsx and
// a07-lists.test.tsx. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import { isClassified, VITAL_RANGES_2026_1 } from '@shifa/clinical-templates/vital-ranges';
import {
  RANGED_VITALS,
  type RangedVital,
  VITAL_BANDS,
  VITAL_RULES,
} from '@shifa/clinical-templates/vitals';
import { AID } from './a04-support.ts';
import { DIMA } from './a05-board-support.ts';
import { a05dApi, a05dSession } from './a05d-support.ts';
import { type FakeApi, json } from './support.ts';

export type Settings = Schemas['ClinicalSettings'];
type Range = Settings['ranges'][number];
type Change = Schemas['ClinicalSettingsChange'];

export const SETUP_PAGE = '/settings/clinical';
export const SETUP_API = '/api/clinical/settings';
export const LOG_API = `${SETUP_API}/changes`;
export const ACCEPT_API = `${SETUP_API}/accept-platform-version`;
/** The clinic of the page's session, which every write names. */
export const CLINIC = a05dSession('owner').tenantId;

const ranges = (): Range[] =>
  RANGED_VITALS.flatMap((vital) =>
    VITAL_BANDS.map((band): Range => {
      const own = VITAL_RANGES_2026_1.ranges[band][vital];
      return {
        vital,
        band,
        low: own?.low ?? null,
        high: own?.high ?? null,
        source: own ? 'platform' : isClassified(vital, band) ? 'pending_review' : 'not_classified',
        setByName: null,
        setOn: null,
      };
    }),
  );

/** The clinic's own range in place of the platform's. */
export const withOwn = (vital: RangedVital, low: string, high: string): Range[] =>
  ranges().map((r) =>
    r.vital === vital && r.band === 'adult'
      ? {
          ...r,
          low,
          high,
          source: 'clinic' as const,
          setByName: DIMA.name,
          setOn: '2026-12-16T08:00:00.000Z',
        }
      : r,
  );

export function clinicalSettings(extra: Partial<Settings> = {}): Settings {
  return {
    ranges: ranges(),
    platform: {
      version: '2026.1',
      reviewedByName: null,
      reviewedOn: null,
      newVersion: null,
      hidden: false,
    },
    limits: RANGED_VITALS.map((vital) => ({ vital, ...VITAL_RULES[vital] })),
    unsignedAfterHours: 24,
    version: 3,
    ...extra,
  };
}

/** As the server answers while the platform's ranges are hidden: the clinic's own stay. */
export function hiddenSettings(extra: Partial<Settings> = {}): Settings {
  const shown = clinicalSettings(extra);
  return {
    ...shown,
    platform: { ...shown.platform, hidden: true },
    ranges: shown.ranges.map((r) =>
      r.source === 'platform' ? { ...r, low: null, high: null, source: 'pending_review' } : r,
    ),
  };
}

const NONE = { low: null, high: null, value: null };
export const CHANGES: Change[] = [
  {
    id: AID(750),
    at: '2026-12-16T08:00:00.000Z',
    byName: DIMA.name,
    key: 'range:systolic:adult',
    before: NONE,
    after: { ...NONE, low: '90', high: '129' },
  },
  {
    id: AID(751),
    at: '2026-12-15T08:00:00.000Z',
    byName: null,
    key: 'unsigned_after_hours',
    before: { ...NONE, value: '24' },
    after: { ...NONE, value: '12' },
  },
  {
    id: AID(752),
    at: '2026-12-14T08:00:00.000Z',
    byName: DIMA.name,
    key: 'platform_ranges',
    before: { ...NONE, value: '2026.1' },
    after: { ...NONE, value: '2027.1' },
  },
];

export function setupApi(
  role: 'owner' | 'support' | 'reception' = 'owner',
  shown: Settings = clinicalSettings(),
): FakeApi {
  const base = a05dSession(role);
  const keys = role === 'reception' ? [] : ['clinical.setup.manage'];
  const api = a05dApi(role);
  api.session = { ...base, permissions: [...base.permissions, ...keys] };
  api.answers[SETUP_API] = () => json(200, shown);
  api.answers[LOG_API] = () => json(200, { items: CHANGES, next: null });
  return api;
}
