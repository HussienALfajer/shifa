// The money of a plan on the screen (slice B-02-08; design/screens/dental-plans/agree*, account*, stop*):
// the dentist's visit and reception over the plans of `b02-money-server.ts`. Synthetic data only.
import {
  AgreementRequest,
  type SessionView,
  StopChargedRequest,
  StopPreviewRequest,
} from '@shifa/contracts';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import { openPage } from './a05d-support.ts';
import { context } from './a06-support.ts';
import { CHART_PAGE } from './a07-chart-support.ts';
import { nextId } from './b01-teeth-support.ts';
import { DESK_KEYS, deskApi } from './b02-desk-support.ts';
import { FakeMoney } from './b02-money-server.ts';
import { Refused } from './b02-plans-book.ts';
import {
  CANAL,
  FILLING,
  goTo,
  openPlans,
  plannedMouth,
  plansApi,
  TREATMENTS,
  WHITENING,
  withPlan,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

export const MONEY_KEYS = ['billing.view', 'billing.charge', 'billing.void', 'billing.refund'];
export const moneyApi = (id: string, end: string) => `/api/billing/plans/${id}/${end}`;

/** On no tooth, from the clinic's list, and priced in Turkish liras. */
function withWhitening(server: FakeMoney): void {
  const { id, version, name, items } = server.view(server.first);
  server.save(id, {
    ...{ commandId: nextId(), expectVersion: version, name },
    phases: [{ name: null, was: null }],
    items: [
      ...items.map((i) => ({
        ...{ id: i.id, serviceId: i.serviceId, recordIds: i.recordIds, phase: 0 },
        ...{ discount: null, choice: null },
      })),
      {
        ...{ id: nextId(), serviceId: WHITENING.serviceId, recordIds: [], phase: 0, count: 1 },
        ...{ discount: null, choice: null },
      },
    ],
    ...{ totalDiscounts: [], discountReasonCode: null },
  });
}

/** 25, 90 and 120 dollars, every one accepted, by a member who agrees and reduces; `lira`: and 1,600. */
export function accepted({ lira = false } = {}): FakeMoney {
  const only = [FILLING, CANAL, ZIRCONIA];
  const server = new FakeMoney(plannedMouth(), TREATMENTS);
  withPlan(server, { only });
  if (lira) withWhitening(server);
  server.offered();
  const all = lira ? [...only, WHITENING] : only;
  server.answered(Object.fromEntries(all.map((t) => [t.name, 'yes' as const])));
  server.agrees = true;
  server.reduces = true;
  return server;
}
/** An agreement of 235 dollars: 47 down and four of 47, `paid` of it. */
export const agreed = (paid = 0, server = accepted()): FakeMoney =>
  server.billed([FILLING.name, CANAL.name, ZIRCONIA.name], {
    ...{ paid, down: 4700 },
    rows: [
      ['2027-01-03', 4700],
      ['2027-02-03', 4700],
      ['2027-03-03', 4700],
      ['2027-04-03', 4700],
    ],
  });

/** The money's routes over the plans' own. */
export function withMoney(api: FakeApi, server: FakeMoney): FakeApi {
  const said = (answer: () => unknown): Response => {
    try {
      return json(200, answer());
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      return errorAnswer(err.status, err.code, err.extra);
    }
  };
  const routes: Record<string, (id: string, body: unknown) => unknown> = {
    account: (id) => server.accountOf(id),
    agreement: (id, body) => server.agree(id, AgreementRequest.parse(body)),
    'stop/preview': (id, body) => server.stopPreview(id, StopPreviewRequest.parse(body).itemIds),
    stop: (id, body) => server.stopCharged(id, StopChargedRequest.parse(body)),
  };
  const fetch = api.fetch;
  api.fetch = (request) => {
    const { pathname } = new URL(request.url);
    const [, planId = '', end = ''] = /^\/api\/billing\/plans\/([^/]+)\/(.+)$/.exec(pathname) ?? [];
    const route = routes[end];
    if (route) api.answers[pathname] ??= (body) => said(() => route(planId, body));
    const [, invoiceId] = /^\/api\/billing\/invoices\/([^/]+)$/.exec(pathname) ?? [];
    if (invoiceId !== undefined)
      api.answers[pathname] ??= () => json(200, server.invoiceOf(server.billOf(invoiceId)));
    return fetch(request);
  };
  api.answers['/api/billing/context'] = (_, url) =>
    json(200, context(url.searchParams.get('branchId') ?? BRANCH));
  return api;
}
const allowed = (api: FakeApi, keys: readonly string[]): FakeApi => {
  const session = must(api.session, 'a session');
  const permissions = [
    ...new Set([...session.permissions, ...(keys as SessionView['permissions'])]),
  ];
  api.session = { ...session, permissions };
  return api;
};

/** «الخطط» of the dentist's visit. */
export async function openMoney(
  server: FakeMoney,
  api = allowed(withMoney(plansApi(server), server), MONEY_KEYS),
): Promise<FakeApi> {
  return openPlans(server, api);
}
/** The same plan at reception. */
export async function openDeskMoney(server: FakeMoney): Promise<FakeApi> {
  const api = withMoney(deskApi(server, { keys: [...DESK_KEYS, ...MONEY_KEYS] }), server);
  await openPage(api, `${CHART_PAGE}?tab=plans`);
  await flush(100);
  return api;
}
export const toAccount = () => goTo('الحساب');
/** The amounts of a stop are asked for once the ticks rest. */
export const rested = async () => {
  await flush(300);
  await flush(60);
};
/** `path` answers as the server does again. */
export function forget(api: FakeApi, path: string): void {
  api.answers = Object.fromEntries(Object.entries(api.answers).filter(([key]) => key !== path));
}
