// Fixtures of «الخطط» (slice B-02-03; design/screens/dental-plans): the visit and the chart of a patient
// whose planned teeth are those of the drawings, the clinic's treatments with their prices, and the
// plans on a server of the tests. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import {
  AnswerPlanRequest,
  MakePlanRequest,
  OfferPlanRequest,
  PlanWriteRequest,
  SavePlanRequest,
  SendPlanRequest,
  StopPlanRequest,
  WithdrawPlanRequest,
} from '@shifa/contracts';
import { READY } from '@shifa/dental-plans';
import { must } from './a03-support.ts';
import { AID, BRANCH } from './a04-support.ts';
import { dialog, hasButton, one, openPage } from './a05d-support.ts';
import { context, ratesNow } from './a06-support.ts';
import { CHART_PAGE, PATIENT, recordApi, SUMMARY_API, summary } from './a07-chart-support.ts';
import { a07Session, VISIT_PAGE, type Visit, visit } from './a07-visit-support.ts';
import { documentApi, documentView, HEAD, printed } from './a08-documents-support.ts';
import { FakeMouth, nextId, pressIn, teethApi, withTeeth } from './b01-teeth-support.ts';
import { FakePlans, Refused } from './b02-plans-server.ts';
import { dentalOf } from './b02-services-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

type Treatment = Schemas['PlanTreatment'];

export const PLANS_API = `/api/clinical/patients/${visit().patient.id}/plans`;
export const CHART_PLANS_API = `/api/clinical/patients/${PATIENT}/plans`;
export const planApi = (id: string, end = '') => `/api/clinical/plans/${id}${end}`;
export const answersApi = (id: string) => `/api/billing/plans/${id}/answers`;
export const PRINTS_API = `/api/clinical/documents/${HEAD.id}/prints`;

export const priced = (
  n: number,
  key: string,
  minor: number,
  currency: 'USD' | 'TRY' | 'SYP' = 'USD',
): Treatment => ({
  serviceId: AID(950 + n),
  name: must(
    READY.find((r) => r.key === key),
    key,
  ).name,
  dental: dentalOf(key),
  price: { currency, minor: String(minor) },
  priceSource: 'clinic',
});
export const FILLING = priced(1, 'filling_one', 2500);
export const CANAL = priced(2, 'root_molar', 9000);
export const ZIRCONIA = priced(3, 'crown_zirconia', 12000);
export const METAL = priced(4, 'crown_metal', 5000);
export const IMPLANT = priced(5, 'implant_crown', 45000);
export const BRIDGE = priced(6, 'bridge_zirconia', 12000);
/** Of a Turkish-lira price: a plan in two currencies has two totals. */
export const WHITENING = priced(7, 'whitening_clinic', 160_000, 'TRY');
export const CLEANING = priced(8, 'scaling', 2000);
export const TREATMENTS = [FILLING, CANAL, ZIRCONIA, METAL, IMPLANT, BRIDGE, WHITENING, CLEANING];

const planned = { status: 'planned' } as const;
/** The mouth of the drawings: 26 and 46 to be treated, 36 to be replaced one way or the other. */
export function plannedMouth(age = 34): FakeMouth {
  return new FakeMouth(age)
    .add('missing', 36)
    .add('filling', 26, { ...planned, surfaces: ['O'], detail: 'composite' })
    .add('root_canal', 46, planned)
    .add('crown', 46, planned)
    .put({
      ...{ kind: 'add', item: 'bridge', ...planned, detail: 'zirconia', groupId: nextId() },
      parts: [
        { recordId: nextId(), tooth: 35, role: 'abutment' },
        { recordId: nextId(), tooth: 36, role: 'pontic' },
        { recordId: nextId(), tooth: 37, role: 'abutment' },
      ],
    } as Parameters<FakeMouth['put']>[0])
    .add('implant', 36, planned);
}

/** A plan of what is planned, by treatment. */
export function withPlan(
  server: FakePlans,
  { name = 'خطة العلاج', only }: { name?: string; only?: readonly Treatment[] } = {},
): FakePlans {
  const chosen = only ?? [FILLING, CANAL, ZIRCONIA];
  const { free } = server.read();
  const records = chosen
    .filter((t) => t.dental.fits.length > 0)
    .map(({ serviceId }) => {
      const record = must(
        free.find((f) => f.serviceIds.includes(serviceId)),
        'a planned record',
      );
      return { recordIds: record.recordIds, serviceId };
    });
  server.make({ commandId: nextId(), name, branchId: BRANCH, records });
  return server;
}
/** The tooth is gone, and with it what was planned on it. */
export function pulled({ mouth }: FakePlans, tooth: number): void {
  const planned = mouth.mouth.records.filter((r) => r.tooth === tooth && r.ended === null);
  mouth.add('extracted', tooth, { ends: planned.map((r) => r.id) });
}
export const plansOn = (mouth = plannedMouth()) => new FakePlans(mouth, TREATMENTS);
/** The two ways to replace 36, one of which the patient takes. */
export function withChoice(server: FakePlans): FakePlans {
  withPlan(server, { only: [IMPLANT, BRIDGE, CANAL] });
  const plan = server.view(server.first);
  const groupId = nextId();
  server.save(plan.id, {
    ...{ commandId: nextId(), expectVersion: plan.version, name: plan.name },
    phases: [{ name: null, was: null }],
    items: plan.items.map(({ id, name, serviceId, recordIds }) => ({
      ...{ id, serviceId, recordIds, phase: 0, discount: null },
      choice: name === CANAL.name ? null : { groupId, recommended: name === IMPLANT.name },
    })),
    ...{ totalDiscounts: [], discountReasonCode: null },
  });
  return server;
}

type Answer = (body: unknown, url: URL) => Response;
/** What the server says, or refuses with. */
const said =
  (answer: (body: unknown, url: URL) => unknown): Answer =>
  (body, url) => {
    try {
      return json(200, answer(body, url));
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      return errorAnswer(err.status, err.code, err.extra);
    }
  };

/** The routes of the plans over `api`, whatever plans there will be. */
export function withPlans(api: FakeApi, server: FakePlans, path = PLANS_API): FakeApi {
  api.answers[path] = said((body) =>
    body === undefined ? server.read() : server.make(MakePlanRequest.parse(body)),
  );
  const routes: Record<string, (id: string, body: unknown, url: URL) => unknown> = {
    '': (id, body) => server.save(id, SavePlanRequest.parse(body) as Schemas['SavePlanRequest']),
    '/draft/discard': (id, body) => server.discard(id, PlanWriteRequest.parse(body)),
    '/take-over': (id, body) => server.takeOver(id, PlanWriteRequest.parse(body)),
    '/offer': (id, body) => server.offer(id, OfferPlanRequest.parse(body)),
    '/stop': (id, body) =>
      server.stop(id, StopPlanRequest.parse(body) as Schemas['StopPlanRequest']),
    '/release/preview': (id) => server.preview(id),
    '/release': (id, body) => server.send(id, SendPlanRequest.parse(body)),
    '/release/withdraw': (id, body) => server.withdraw(id, WithdrawPlanRequest.parse(body)),
    '/paper': (id, _, url) => server.paper(id, url.searchParams.get('day')),
  };
  const fetch = api.fetch;
  api.fetch = (request) => {
    const { pathname } = new URL(request.url);
    const [, kind, id = '', end = ''] =
      /^\/api\/(clinical|billing)\/plans\/([^/]+)(\/.*)?$/.exec(pathname) ?? [];
    if (api.answers[pathname] === undefined && kind === 'billing' && end === '/answers')
      api.answers[pathname] = said((body) => {
        const plan = server.answer(id, AnswerPlanRequest.parse(body));
        // Who does not read the notes gets reception's own view of it.
        return server.atDesk
          ? { plan: null, desk: server.deskView(server.of(id)) }
          : { plan, desk: null };
      });
    const route = kind === 'clinical' ? routes[end] : undefined;
    if (api.answers[pathname] === undefined && route)
      api.answers[pathname] = said((body, url) => route(id, body, url));
    return fetch(request);
  };
  api.answers['/api/billing/context'] = (_, url) =>
    json(200, {
      ...context(url.searchParams.get('branchId') ?? BRANCH),
      discountLimitPct: server.limit,
    });
  api.answers['/api/billing/rates/now'] = () => json(200, { ...ratesNow(), branchId: BRANCH });
  api.answers[PRINTS_API] = () => json(200, printed());
  api.answers[documentApi()] = () => json(200, documentView());
  const base = api.session;
  if (base && server.prices)
    api.session = {
      ...base,
      permissions: [
        ...base.permissions,
        'billing.view',
        ...(server.above ? ['billing.discount.above_limit' as const] : []),
      ],
    };
  return api;
}

/** The visit of the dentist, with the teeth and the plans. */
export function plansApi(server: FakePlans, extra: Partial<Visit> = {}): FakeApi {
  return withPlans(teethApi(server.mouth, extra), server);
}
export const tabNamed = (name: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find(
      (t) => t.textContent.trim() === name,
    ),
    `tab ${name}`,
  );
export async function goTo(name: string): Promise<void> {
  await click(tabNamed(name));
  await flush(100);
}
export async function openPlans(server: FakePlans, api = plansApi(server)): Promise<FakeApi> {
  await openPage(api, VISIT_PAGE);
  await goTo('الخطط');
  return api;
}
/** «ملف المريض», where no visit is open. */
export function chartApi(server: FakePlans): FakeApi {
  server.mouth.writing = null;
  const api = recordApi();
  api.session = a07Session('doctor');
  api.answers['/api/clinic/capabilities'] = () =>
    json(200, { entitlements: { 'pack.dental': server.pack }, limits: [], flags: {} });
  api.answers[SUMMARY_API] = () => json(200, summary({ teeth: 'read' }));
  withTeeth(api, server.mouth, false);
  api.answers[`/api/clinical/patients/${PATIENT}/teeth`] = () =>
    json(200, { ...server.mouth.read(null), patientId: PATIENT });
  return withPlans(api, server, CHART_PLANS_API);
}
export async function openChartPlans(server: FakePlans, api = chartApi(server)): Promise<FakeApi> {
  await openPage(api, `${CHART_PAGE}?tab=plans`);
  await flush(100);
  return api;
}

export const plans = () => one('[data-testid="plans"]');
/** As it is read: a number set apart in its line carries marks that nobody sees. */
export const seen = (text: string) => text.replace(/[\u2066-\u2069]/g, '');
export const words = () => seen(plans().textContent);
export const rows = () => [...plans().querySelectorAll<HTMLElement>('[data-testid="plan-item"]')];
export const row = (name: string) =>
  must(
    rows().find((r) => r.querySelector('b')?.textContent === name),
    `treatment ${name}`,
  );
export const sums = () => seen(one('[data-testid="plan-sums"]').textContent);
export const has = (name: string) => hasButton(plans(), name);
export const press = async (name: string) => {
  await pressIn(plans(), name);
  await flush(80);
};
export const inDialog = async (name: string) => {
  await pressIn(dialog(), name);
  await flush(80);
};
/** An act of the menu of a treatment. */
export async function act(name: string, item: string): Promise<void> {
  await click(must(row(name).querySelector('button[aria-label^="خيارات"]'), `menu of ${name}`));
  await flush(40);
  await click(menuItem(item));
  await flush(80);
}
export const menuItem = (word: string) =>
  must(
    [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (m) => m.textContent.trim() === word,
    ),
    `menu item ${word}`,
  );
/** The choice of a dialog whose words hold `name`. */
export const boxIn = (root: ParentNode, name: string, role = 'checkbox') =>
  must(
    [...root.querySelectorAll<HTMLElement>(`[role="${role}"]`)].find((b) =>
      [b.getAttribute('aria-label'), b.closest('label')?.textContent].some(
        (t) => t?.includes(name) === true,
      ),
    ),
    `${role} ${name}`,
  );
/** A signature on the pad of `root`, long enough unless `short`. */
export async function sign(root: ParentNode, short = false): Promise<void> {
  const pad = must(root.querySelector<SVGElement>('svg[role="img"][aria-label^="توقيع"]'), 'a pad');
  const box = { left: 0, top: 0, width: 600, height: 180, right: 600, bottom: 180, x: 0, y: 0 };
  pad.getBoundingClientRect = () => ({ ...box, toJSON: () => box });
  const move = (kind: string, x: number, y: number) =>
    pad.dispatchEvent(
      new PointerEvent(kind, {
        ...{ clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1, isPrimary: true },
        bubbles: true,
      }),
    );
  move('pointerdown', 100, 90);
  for (let i = 1; i <= (short ? 2 : 20); i += 1)
    move('pointermove', 100 + i * 10, 90 + (i % 4) * 9);
  move('pointerup', short ? 120 : 300, 90);
  await flush(20);
}

export function lastBody(api: FakeApi, path: string): Record<string, unknown> {
  return must((api.bodies[path] ?? []).at(-1), path) as Record<string, unknown>;
}
