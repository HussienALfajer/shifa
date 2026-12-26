// Fixtures of the A-03 owner tools (slice A-03-10; drawings `A03Merge`, `A03ReadLog`, `A03Fields`,
// `A03MyPatients` on "Shifa Screens · Clinic web", approved 2026-11-27): the merge preview of two
// charts, a page of the read log, the clinic's field definitions with their limits, and the
// clinic's settings with "my patients only". Typed from the contracts; synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  card,
  chart,
  DOCTOR,
  EDITOR,
  ID,
  OLD_DOCTOR,
  PHONE,
  person,
  phone,
  REEM,
} from './a03-support.ts';
import { type FakeApi, json } from './support.ts';

export type Preview = Schemas['PatientMergePreview'];
export type Definition = Schemas['PatientFieldDefinition'];
export type Definitions = Schemas['PatientFieldDefinitions'];
export type ReadEntry = Schemas['ChartReadEntry'];

export const TWIN = person('female');
export const OTHER_PHONE = phone();
export const OTHER = { id: ID(77), fileNumber: 1077 };
export const ARCHIVED = { id: ID(14), fileNumber: 214 };

const STAMP_KEEP = '2026-11-29T08:00:00.000Z';
const STAMP_OTHER = '2026-11-29T09:00:00.000Z';

/** 1043 kept (the older), 1077 merged into it; `swap` keeps 1077 instead. */
export function preview(swap = false): Preview {
  const a = {
    ...card(43, REEM),
    createdAt: '2026-03-12T09:00:00.000Z',
    branchName: 'فرع الشهباء',
    readCount: 38,
  };
  const b = {
    ...card(77, TWIN, { contactPhone: OTHER_PHONE, birthDateEstimated: true }),
    createdAt: '2026-06-02T09:00:00.000Z',
    branchName: 'فرع الجميلية',
    readCount: 4,
  };
  const keep = swap ? b : a;
  const other = swap ? a : b;
  return {
    keep,
    other,
    differences: [
      {
        field: 'familyName',
        keepValue: swap ? 'الحلبى' : 'الحلبي',
        otherValue: swap ? 'الحلبي' : 'الحلبى',
      },
      {
        field: 'contactPhone',
        keepValue: keep.contactPhone,
        otherValue: other.contactPhone,
      },
      {
        field: 'birthDate',
        keepValue: swap ? '1991-07-01' : '1992-05-14',
        otherValue: swap ? '1992-05-14' : '1991-07-01',
        keepEstimated: swap,
        otherEstimated: !swap,
      },
      {
        field: 'previousFileNumber',
        keepValue: swap ? null : 'A-1180',
        otherValue: swap ? 'A-1180' : null,
      },
    ],
    sameCount: 6,
    fieldsFilled: [
      { key: 'cf_2', label: 'شركة التأمين' },
      { key: 'cf_4', label: 'رقم بطاقة التأمين' },
    ],
    fieldsDropped: [],
    fieldsDroppedHidden: 0,
    doctorsJoined: [{ name: OLD_DOCTOR.display }],
    familyPhone: keep.contactPhone,
    clinicalCounts: { visits: 0, problems: 0, history: 0, attachments: 0, documents: 0 },
    expectedUpdatedAt: swap
      ? { keep: STAMP_OTHER, other: STAMP_KEEP }
      : { keep: STAMP_KEEP, other: STAMP_OTHER },
  };
}

export const MERGE_RESULT = {
  ...chart({ secondPhone: OTHER_PHONE }),
  mergedFileNumbers: [1077],
};

export function readEntry(n: number, extra: Partial<ReadEntry> = {}): ReadEntry {
  return {
    at: new Date(Date.UTC(2026, 10, 27, 18, 0) - n * 3_600_000).toISOString(),
    actorName: n % 2 === 0 ? EDITOR.display : DOCTOR.display,
    roles: [n % 2 === 0 ? 'receptionist' : 'doctor'],
    branchName: 'فرع الشهباء',
    support: false,
    supportAgentName: null,
    sensitiveIncluded: false,
    ...extra,
  };
}

/** A page of the full log: `total` openings, 3 of them by support. */
export function readPage(page: number, total = 127, support = false) {
  const count = support ? 3 : Math.max(0, Math.min(50, total - (page - 1) * 50));
  return {
    reads: Array.from({ length: count }, (_, i) =>
      support
        ? readEntry(i, {
            actorName: null,
            roles: ['owner'],
            branchName: null,
            support: true,
            supportAgentName: 'مريم قدور',
            sensitiveIncluded: true,
          })
        : readEntry((page - 1) * 50 + i, i % 5 === 0 ? { sensitiveIncluded: true } : {}),
    ),
    page,
    pageSize: 50,
    total,
    supportTotal: 3,
  };
}

const NO_RULES = { minLength: null, maxLength: null, min: null, max: null, pattern: null };
const AT = '2026-11-20T09:00:00.000Z';

export function definition(
  extra: Partial<Definition> & { key: string; label: string },
): Definition {
  return {
    labelEn: null,
    type: 'text',
    required: false,
    validation: NO_RULES,
    default: null,
    options: [],
    viewRoles: ['owner', 'doctor', 'receptionist', 'assistant', 'accountant'],
    editRoles: ['owner', 'receptionist'],
    section: 'التأمين',
    order: 0,
    sensitive: false,
    searchable: false,
    print: false,
    chartCount: 0,
    state: 'active',
    archivedAt: null,
    purgeAt: null,
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  };
}

export const REFERRAL = definition({
  key: 'cf_1',
  label: 'جهة الإحالة',
  labelEn: 'Referral source',
  type: 'single_choice',
  section: 'الإحالة',
  required: true,
  chartCount: 186,
  options: [
    { id: ID(61), label: 'طبيب آخر', archived: false, order: 0, chartCount: 41 },
    { id: ID(62), label: 'صيدلية', archived: false, order: 1, chartCount: 12 },
    { id: ID(63), label: 'جريدة', archived: true, order: 2, chartCount: 2 },
  ],
});
export const INSURER = definition({
  key: 'cf_2',
  label: 'شركة التأمين',
  type: 'single_choice',
  print: true,
  chartCount: 184,
  options: [
    { id: ID(64), label: 'شركة أ', archived: false, order: 0, chartCount: 100 },
    { id: ID(65), label: 'شركة ب', archived: false, order: 1, chartCount: 84 },
  ],
});
export const CARD_NUMBER = definition({
  key: 'cf_4',
  label: 'رقم بطاقة التأمين',
  order: 1,
  searchable: true,
  print: true,
  validation: {
    ...NO_RULES,
    minLength: 8,
    maxLength: 12,
    pattern: { preset: 'digits', expression: null },
  },
});
export const EXEMPTION = definition({
  key: 'cf_3',
  label: 'سبب الإعفاء من الرسوم',
  type: 'long_text',
  section: 'الإعفاء',
  sensitive: true,
  viewRoles: ['owner', 'accountant'],
  editRoles: ['owner'],
});
export const OLD_ID = definition({
  key: 'cf_5',
  label: 'رقم الهوية القديم',
  section: 'الهوية',
  state: 'archived',
  chartCount: 52,
  archivedAt: new Date(Date.now() - 23 * 86_400_000).toISOString(),
  purgeAt: new Date(Date.now() + 7 * 86_400_000 - 3_600_000).toISOString(),
});

export function definitions(
  fields: Definition[] = [REFERRAL, INSURER, CARD_NUMBER, EXEMPTION],
  limits: Partial<Definitions['limits']> = {},
): Definitions {
  return {
    fields,
    limits: { used: fields.length, max: 20, searchableUsed: 2, searchableMax: 5, ...limits },
    listUpdatedAt: AT,
  };
}

export function settings(
  my: { value: boolean; source: 'default' | 'organization' | 'platform'; locked: boolean } = {
    value: false,
    source: 'default',
    locked: false,
  },
) {
  return { idleMinutes: 30, source: 'organization', locked: false, myPatientsOnly: my };
}

export const IMPACT = {
  doctorsCovered: 3,
  doctorsTotal: 4,
  ownerDoctors: 1,
  chartsWithoutDoctor: 214,
};

export const okJson = (body: unknown) => () => json(200, body);

/** Records the query string of every request (the fake API keys answers by path only). */
export function queries(api: FakeApi): URLSearchParams[] {
  const seen: URLSearchParams[] = [];
  const fetch = api.fetch;
  api.fetch = (request) => {
    seen.push(new URL(request.url).searchParams);
    return fetch(request);
  };
  return seen;
}

/** The query of the last request whose path ends with `suffix`. */
export function lastQuery(api: FakeApi, seen: URLSearchParams[], suffix: string): URLSearchParams {
  const paths = api.calls.map((c) => c.split(' ')[1] ?? '');
  for (let i = paths.length - 1; i >= 0; i -= 1) {
    if (paths[i]?.endsWith(suffix)) return seen[i] ?? new URLSearchParams();
  }
  throw new Error(`no request to ${suffix}`);
}

export { PHONE };

/** The radio group named `name` (by `aria-label` or the label it points to). */
export function radioGroup(root: ParentNode, name: string): HTMLElement {
  for (const group of root.querySelectorAll<HTMLElement>('[role="radiogroup"]')) {
    const ids = (group.getAttribute('aria-labelledby') ?? '').split(' ').filter(Boolean);
    const named = [
      group.getAttribute('aria-label') ?? '',
      ...ids.map((id) => document.getElementById(id)?.textContent ?? ''),
    ].map((t) => t.replace('*', '').trim());
    if (named.includes(name)) return group;
  }
  throw new Error(`no radio group ${name}`);
}

/** The radio of `group` whose line reads `text`. */
export function radioReading(group: HTMLElement, text: string): HTMLElement {
  for (const radio of group.querySelectorAll<HTMLElement>('[role="radio"]')) {
    if ((radio.closest('label')?.textContent ?? '').includes(text)) return radio;
  }
  throw new Error(`no radio reading ${text}`);
}
