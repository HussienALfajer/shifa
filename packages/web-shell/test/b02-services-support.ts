// Fixtures of «علاجات الأسنان» in «الأسعار والخدمات» (slice B-02-03; design/screens/dental-plans/list,
// list-pick, list-empty): the clinic of a06-support.ts with the dental chart in its features and seven
// treatments of Shifa's ready list, two of them without a price. Typed from the generated client and
// parsed with the contracts by b02-contract.test.ts.
import type { Schemas } from '@shifa/api-client-ts';
import { PickTreatmentsRequest, SetPricesRequest } from '@shifa/contracts';
import { READY, type ReadyTreatment } from '@shifa/dental-plans';
import { type Service, service, servicePage, setupApi } from './a06-setup-support.ts';
import { must } from './a06-support.ts';
import { type FakeApi, json } from './support.ts';

export const SEARCH = '/billing/services/search';
export const READY_LIST = '/billing/services/dental-ready';
export const PICK = '/billing/services/dental';
export const PRICES = '/billing/services/prices';

type Dental = Schemas['ServiceDental'];
const ready = (key: string): ReadyTreatment =>
  must(
    READY.find((r) => r.key === key),
    key,
  );
export function dentalOf(key: string): Dental {
  const { fits, teeth, per, minutes, lab, consentKind, nameEn, plain } = ready(key);
  return {
    fits: fits.map((f) => ({ item: f.item, details: [...f.details] })),
    teeth: [...teeth],
    ...{ per, minutes, lab, consentKind, nameEn, plain, readyKey: key },
  };
}

/** One of the ready list in the clinic's own, in dollars; null: without a price yet. */
export function treatment(
  n: number,
  key: string,
  dollars: number | null,
  extra: Partial<Service> = {},
): Service {
  return service(20 + n, {
    name: ready(key).name,
    currency: 'USD',
    price: dollars === null ? null : { currency: 'USD', minor: String(dollars * 100) },
    dental: dentalOf(key),
    ...extra,
  });
}

export const FILLING_ONE = treatment(1, 'filling_one', 25);
export const ROOT_MOLAR = treatment(2, 'root_molar', 90);
export const ZIRCONIA = treatment(3, 'crown_zirconia', 120);
export const BRIDGE = treatment(4, 'bridge_zirconia', 120);
export const CLEANING = treatment(5, 'scaling', null);
export const WHITENING = treatment(6, 'whitening_clinic', null);
export const LIST = [FILLING_ONE, ROOT_MOLAR, ZIRCONIA, BRIDGE, CLEANING, WHITENING];

/** The treatments of the list, as an answer of the picker or of many prices has them. */
export function dentalApi(
  list: readonly Service[] = LIST,
  role: Parameters<typeof setupApi>[0] = 'owner',
): FakeApi {
  const api = setupApi(role);
  api.answers['/api/clinic/capabilities'] = () =>
    json(200, { entitlements: { 'pack.dental': true }, limits: [], flags: {} });
  const all = api.answers[`/api${SEARCH}`];
  api.answers[`/api${SEARCH}`] = (body, url) =>
    (body as { dental?: boolean }).dental === true
      ? json(200, servicePage([...list]))
      : must(all)(body, url);
  const taken = new Set(list.map((s) => s.dental?.readyKey));
  api.answers[`/api${READY_LIST}`] = () =>
    json(200, {
      items: READY.map((r) => ({
        ...{ key: r.key, group: r.group, name: r.name, dental: dentalOf(r.key) },
        taken: taken.has(r.key),
      })),
    } satisfies Schemas['ReadyTreatments']);
  api.answers[`/api${PICK}`] = (body) => {
    PickTreatmentsRequest.parse(body);
    return json(201, { items: [CLEANING] });
  };
  api.answers[`/api${PRICES}`] = (body) => {
    SetPricesRequest.parse(body);
    return json(200, { items: [CLEANING] });
  };
  for (const s of list)
    api.answers[`/api/billing/services/${s.id}`] = () =>
      json(200, { ...s, version: s.version + 1, moved: [] });
  return api;
}
