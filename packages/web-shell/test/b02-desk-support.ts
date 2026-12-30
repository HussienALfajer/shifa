// A patient's plans at reception, booking from one, and what patients answered from the app (slice
// B-02-05): the chart as a member without the clinical record opens it, over the plans of
// b02-plans-server.ts. Synthetic data only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { must } from './a03-support.ts';
import { bookApi, CREATE } from './a04-book-support.tsx';
import { AID, BRANCH, DOCTORS, freeTime, slotCard, TYPES } from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import { one, openPage } from './a05d-support.ts';
import { CHART_PAGE, type ChartRole, PATIENT, recordApi } from './a07-chart-support.ts';
import { Refused } from './b02-plans-book.ts';
import type { FakePlans } from './b02-plans-server.ts';
import { withPlans } from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

export const DESK_API = `/api/billing/patients/${PATIENT}/plans`;
export const ANSWERS_API = '/api/billing/plan-answers';
export const ANSWERS_PAGE = '/plan-answers';
export { CREATE };

export const DESK_KEYS = [
  ...['dental.plans.view', 'dental.plans.accept', 'billing.view'],
  ...['appointments.view', 'appointments.manage', 'schedules.manage'],
];
const plus = (session: SessionView | null, keys: readonly string[]): SessionView => {
  const base = must(session, 'a session');
  return { ...base, branchId: BRANCH, permissions: [...new Set([...base.permissions, ...keys])] };
};

/** The chart at reception; `keys`: what the member may. */
export function deskApi(
  server: FakePlans,
  { role = 'receptionist', keys = DESK_KEYS }: { role?: ChartRole; keys?: string[] } = {},
): FakeApi {
  server.atDesk = true;
  server.writes = false;
  const api = withPlans(recordApi(role), server);
  for (const [path, answer] of Object.entries(bookApi().api.answers))
    if (path.startsWith('/api/scheduling/')) api.answers[path] ??= answer;
  // The plan's own dentist has hours, whatever day is asked for.
  api.answers['/api/scheduling/doctors'] = () => {
    const { id: memberId, name } = server.first.dentist;
    const others = DOCTORS.doctors;
    return json(200, { doctors: [...others, { ...must(others[0], 'a doctor'), memberId, name }] });
  };
  api.answers['/api/scheduling/appointment-types'] = () =>
    json(200, { ...TYPES, items: TYPES.items.map((t) => ({ ...t, doctorIds: null })) });
  api.answers['/api/scheduling/free-time'] = (_, url) => {
    const { days, ...rest } = freeTime();
    const on = url.searchParams.get('from') ?? '';
    const moved = (start: string) => `${on}${start.slice(10)}`;
    return json(200, {
      ...rest,
      earliest: rest.earliest && moved(rest.earliest),
      days: days.map((d) => ({
        ...{ ...d, date: on },
        slots: d.slots.map((s) => ({ ...s, start: moved(s.start) })),
      })),
    });
  };
  api.answers[`/api/patients/${PATIENT}/appointments`] = () =>
    json(200, patientCard({ upcoming: [] }));
  api.session = plus(recordApi(role).session, keys);
  api.answers['/api/clinic/capabilities'] = () =>
    json(200, { entitlements: { 'pack.dental': server.pack }, limits: [], flags: {} });
  api.answers[DESK_API] = () => json(200, server.desk());
  api.answers[CREATE] = (body) => {
    try {
      const asked = body as Schemas['CreateAppointmentRequest'];
      return json(201, booked(server, asked));
    } catch (err) {
      if (!(err instanceof Refused)) throw err;
      return errorAnswer(err.status, err.code, err.extra);
    }
  };
  return api;
}

/** Saved for the treatments it names, which are then no longer free. */
function booked(
  server: FakePlans,
  { planItemIds = [], durationMinutes, start }: Schemas['CreateAppointmentRequest'],
): Schemas['AppointmentCard'] {
  const taken = planItemIds.filter((id) => server.booked.has(id));
  if (taken.length > 0) throw new Refused(409, 'item_booked', { itemIds: taken });
  const card = slotCard(1, '10:30', start ? { start } : {});
  const length = durationMinutes ?? card.type.durationMinutes;
  for (const id of planItemIds) server.booked.set(id, { id: card.id, startsAt: card.start });
  return { ...card, end: new Date(Date.parse(card.start) + length * 60_000).toISOString() };
}

export async function openDesk(server: FakePlans, api = deskApi(server)): Promise<FakeApi> {
  await openPage(api, `${CHART_PAGE}?tab=plans`);
  await flush(100);
  return api;
}
export const desk = () => one('[data-testid="plans"]');

// ---- «ردود جديدة من التطبيق» ----

export type Row = Schemas['AppAnswerRow'];
const treatment = (n: number, name: string, teeth: number[]) => ({ id: AID(700 + n), name, teeth });
export const FIVE = [
  ...[treatment(1, 'معالجة لبّية لرحى', [46]), treatment(2, 'حشوة ضوئية', [15])],
  ...[treatment(3, 'تنظيف وتقليح', []), treatment(4, 'تاج زيركون', [46])],
  treatment(5, 'جسر زيركون', [35, 36, 37]),
];
export const [ROOT_ITEM, FILL_ITEM, CLEAN_ITEM, CROWN_ITEM, BRIDGE_ITEM] = FIVE as [
  ...[Row['yes'][number], Row['yes'][number], Row['yes'][number]],
  ...[Row['yes'][number], Row['yes'][number]],
];

export function answerRow(n: number, extra: Partial<Row> = {}): Row {
  return {
    id: AID(720 + n),
    patient: {
      id: AID(740 + n),
      name: `مريضة تجريبية ${'أبتث'[n] ?? ''}`,
      fileNumber: 1070 + n,
      sex: 'female',
    },
    phone: '+963930000123',
    ...{ planId: AID(760 + n), branchId: BRANCH, at: new Date().toISOString(), guardian: null },
    ...{ yes: FIVE, no: [], open: [], asked: 5, whole: true, takesBack: null },
    ...extra,
  };
}

/** The list, from which a followed-up answer leaves. */
export function answersApi(rows: Row[], keys: string[] = DESK_KEYS): FakeApi & { rows: Row[] } {
  const api = Object.assign(recordApi('receptionist'), { rows: [...rows] });
  api.session = plus(api.session, keys);
  api.answers[ANSWERS_API] = () => json(200, { rows: api.rows, count: api.rows.length });
  for (const { id } of rows)
    api.answers[`${ANSWERS_API}/${id}/handled`] = () => {
      api.rows = api.rows.filter((r) => r.id !== id);
      return json(200, { at: new Date().toISOString(), byName: 'لين تجريبية' });
    };
  return api;
}
export async function openAnswers<T extends FakeApi>(api: T): Promise<T> {
  await openPage(api, ANSWERS_PAGE);
  await flush(80);
  return api;
}
export const answerRows = () => [
  ...document.querySelectorAll<HTMLElement>('[data-testid="plan-answer"]'),
];
