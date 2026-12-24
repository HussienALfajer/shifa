// Fixtures of «قوالبي وباقاتي», «تطبيق باقة» and «أدوية العيادة» (slice A-08-07; drawings `A08Templates`,
// `A08ApplyBundle`, `A08ClinicDrugs`, approved 2026-12-23): one's bundle and a colleague's, what it
// would add to the visit of a07-visit-support.ts, and the clinic's drugs. Typed from the generated
// client and parsed with the contracts by a08-templates-contract.test.ts. Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';
import type { BundlePreview, VisitPlan } from '../src/clinical/templates/data.ts';
import type { PlanBundle } from '../src/clinical/templates/model.ts';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { at, DIMA, SAMER } from './a05-board-support.ts';
import { ofList, PHARYNX } from './a07-diagnosis-support.ts';
import { a07Api, VISIT_API, type Visit } from './a07-visit-support.ts';
import {
  AMOXICILLIN,
  checked,
  content,
  drug,
  line,
  PARACETAMOL,
  prescription,
  rxVisit,
  SEARCH_API,
  SORE_THROAT,
  START_API,
  start,
  TEMPLATES_API,
} from './a08-prescription-support.ts';
import { type FakeApi, json } from './support.ts';

export type ClinicDrug = Schemas['ClinicDrug'];

export const TEMPLATES_PAGE = '/account/templates';
export const BUNDLES_API = '/api/clinical/bundles';
export const PLATFORM_API = '/api/clinical/rx-templates';
export const PREVIEW_API = `${VISIT_API}/bundle-preview`;
export const APPLY_API = `${VISIT_API}/bundles`;
export const BUNDLE_ID = AID(870);
export const APPLIED_ID = AID(880);
export const ADVICE = 'راحة وسوائل دافئة.';

const PART = { diagnosis: AID(871), paracetamol: AID(872), amoxicillin: AID(873) };

export { PART };

export function bundle(extra: Partial<PlanBundle> = {}): PlanBundle {
  return {
    id: BUNDLE_ID,
    name: 'التهاب بلعوم بسيط',
    owner: { name: SAMER.name, active: true },
    own: true,
    shared: false,
    parts: {
      diagnoses: [
        { ...ofList(PHARYNX), id: PART.diagnosis, laterality: null, certainty: 'confirmed' },
      ],
      lines: [
        { ...content(PARACETAMOL), id: PART.paracetamol },
        { ...content(AMOXICILLIN), id: PART.amoxicillin },
      ],
      advice: ADVICE,
      followUp: '1w',
    },
    useCount: 14,
    lastUsedAt: null,
    version: 2,
    allowed: [],
    ...extra,
  };
}
export const SHARED = bundle({
  id: AID(874),
  name: 'ربو خفيف',
  owner: { name: DIMA.name, active: true },
  own: false,
  shared: true,
  useCount: 3,
});

export const PLATFORM: Schemas['PlatformRxTemplate'] = {
  id: 'acute-pharyngitis',
  nameAr: 'التهاب بلعوم حاد',
  lines: [{ drug: PARACETAMOL, dose: must(content(PARACETAMOL).dose), note: null }],
};

export function preview(extra: Partial<BundlePreview> = {}): BundlePreview {
  const { parts, id, name, version } = bundle();
  return {
    bundleId: id,
    name,
    bundleVersion: version,
    visitVersion: 3,
    diagnoses: parts.diagnoses.map((d) => ({ ...d, already: false })),
    lines: parts.lines.map((l) => ({ ...l, already: false, safety: checked(l) })),
    advice: { text: ADVICE, already: false, fits: true },
    followUp: { planned: { interval: '1w', date: '2026-12-08' }, replaces: null },
    prescription: null,
    linesLeft: 20,
    ...extra,
  };
}

/** The visit once the bundle is on it. */
export const withBundle = (extra: Partial<Visit> = {}): Visit =>
  rxVisit({
    version: 4,
    bundles: [
      {
        applicationId: APPLIED_ID,
        name: bundle().name,
        appliedAt: at('10:50'),
        followUp: { interval: '1w', date: '2026-12-08' },
      },
    ],
    ...extra,
  });

export function plan(extra: Partial<VisitPlan> = {}): VisitPlan {
  const shown = withBundle();
  return {
    applicationId: APPLIED_ID,
    version: shown.version,
    updatedAt: shown.updatedAt,
    plan: must(
      shown.sections.find((s) => s.linkId === 'plan'),
      'plan',
    ),
    diagnoses: [],
    prescription: prescription([line(1, PARACETAMOL)]),
    followUp: { interval: '1w', date: '2026-12-08' },
    ...extra,
  };
}

/** The visit, or the templates page, with a bundle of one's own and a colleague's. */
export function bundlesApi(shown: Visit = rxVisit()): FakeApi {
  const api = a07Api('doctor', shown);
  api.answers[START_API] = () => json(200, start());
  api.answers[TEMPLATES_API] = () => json(200, { items: [SORE_THROAT], limit: 100 });
  api.answers[BUNDLES_API] = (body, url) =>
    body === undefined
      ? json(200, {
          items: url.searchParams.get('scope') === 'mine' ? [bundle()] : [SHARED],
          limit: 100,
        })
      : json(200, bundle({ id: AID(875) }));
  api.answers[PLATFORM_API] = () =>
    json(200, { items: [PLATFORM], listState: { state: 'live', version: '2026.1' } });
  api.answers[PREVIEW_API] = () => json(200, preview());
  return api;
}

export const CLINIC_API = '/api/clinical/clinic-drugs';
export const FIND_API = `${CLINIC_API}/search`;
export const clinicDrug = (
  n: number,
  nameLatin: string,
  extra: Partial<Omit<ClinicDrug, 'drug'>> & { drug?: Partial<ClinicDrug['drug']> } = {},
): ClinicDrug => ({
  addedByName: SAMER.name,
  useCount: 4,
  version: 1,
  allowed: ['edit_drug', 'archive_drug'],
  ...extra,
  drug: drug(AID(890 + n), { source: 'clinic', nameLatin, strength: '500 mg', ...extra.drug }),
});
export const DOLO = clinicDrug(1, 'Dolocet', {
  drug: { group: 'paracetamol', tradeNames: ['Dolo'] },
});
export const MIX = clinicDrug(2, 'Mixture', { allowed: [], drug: { strength: null } });
export const OLD = clinicDrug(3, 'Oldamol', { version: 7, drug: { state: 'archived' } });

/** «أدوية العيادة» of three drugs, one of them archived. */
export function clinicDrugsApi(): FakeApi {
  const api = a07Api('doctor');
  api.answers[FIND_API] = (body) => {
    const { query, state } = body as Schemas['ClinicDrugSearchRequest'];
    const items = [DOLO, MIX, OLD].filter(
      ({ drug: d }) =>
        d.state === state &&
        (query === null || (d.nameLatin ?? '').toLowerCase().includes(query.toLowerCase())),
    );
    return json(200, { items, counts: { active: 2, archived: 1 }, next: null });
  };
  api.answers[SEARCH_API] = () =>
    json(200, {
      items: [
        { drug: PARACETAMOL, favourite: false, safety: { state: 'unchecked', cause: 'no_group' } },
      ],
      listState: { state: 'live', version: '2026.1' },
    });
  return api;
}
