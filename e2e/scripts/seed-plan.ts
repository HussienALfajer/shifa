// The plan of the approved drawings (slice B-02-05), built through the real API: six treatments with a
// price, and a plan of five of them in two phases, a gap filled by a bridge or an implant, offered for
// two months. Synthetic people only.
import type { Page } from '@playwright/test';
import type {
  DentalPlan,
  PatientPlans,
  ReadyTreatments,
  Schedule,
  ServiceRows,
} from '@shifa/contracts';
import { commandId } from '../support/app.ts';
import { expectCall } from '../support/page.ts';
import { damascusDate } from './seed-a04.ts';
import { type DentalWorld, teethOf } from './seed-teeth.ts';

export const [FILLING, CANAL, CROWN, IMPLANT, BRIDGE, CLEANING] = [
  'حشوة ضوئية، سطح واحد',
  'معالجة لبّية لرحى',
  'تاج زيركون',
  'زرعة مع تاجها',
  'جسر زيركون',
  'تنظيف وتقليح',
];
const PRICES: readonly (readonly [name: string, dollars: number])[] = [
  [FILLING, 25],
  [CANAL, 90],
  [CROWN, 120],
  [IMPLANT, 450],
  [BRIDGE, 120],
  [CLEANING, 20],
];

export const itemOf = <T extends { name: string }>(items: readonly T[], name: string): T => {
  const item = items.find((i) => i.name === name);
  if (!item) throw new Error(`no treatment ${name}`);
  return item;
};
const write = (plan: DentalPlan) => ({ commandId: commandId(), expectVersion: plan.version });

/** Offered to the patient whose visit is open. */
export async function offerPlan(
  owner: Page,
  { dentistPage: dentist, branchId }: DentalWorld,
  { patientId, visitId }: { patientId: string; visitId: string },
): Promise<void> {
  const { add } = await teethOf(dentist, patientId, visitId);
  const planned = { status: 'planned' };
  await add('missing', 36);
  await add('filling', 26, { ...planned, surfaces: ['O'], detail: 'composite' });
  await add('root_canal', 46, planned);
  await add('crown', 46, { ...planned, detail: 'zirconia' });
  await add(
    'bridge',
    [
      { tooth: 35, role: 'abutment' },
      { tooth: 36, role: 'pontic' },
      { tooth: 37, role: 'abutment' },
    ],
    { ...planned, detail: 'zirconia' },
  );
  await add('implant', 36, planned);
  const dental = '/billing/services/dental';
  const ready = await expectCall<ReadyTreatments>(owner, 200, 'GET', `${dental}-ready`);
  const { items: services } = await expectCall<ServiceRows>(owner, 201, 'POST', dental, {
    commandId: commandId(),
    picks: PRICES.map(([name, dollars]) => ({
      readyKey: ready.items.find((r) => r.name === name)?.key,
      price: String(dollars * 100),
      currency: 'USD',
    })),
  });
  const path = `/clinical/patients/${patientId}/plans`;
  const { free } = await expectCall<PatientPlans>(
    dentist,
    200,
    'GET',
    `${path}?branchId=${branchId}`,
  );
  const recordsOf = (item: string) => free.find((r) => r.item === item)?.recordIds ?? [];
  const serviceOf = (name: string) => itemOf(services, name).id;
  const made = await expectCall<DentalPlan>(dentist, 201, 'POST', path, {
    ...{ commandId: commandId(), name: 'خطة العلاج', branchId },
    records: (
      [
        ['filling', FILLING],
        ['root_canal', CANAL],
        ['crown', CROWN],
        ['bridge', BRIDGE],
        ['implant', IMPLANT],
      ] as const
    ).map(([item, name]) => ({ recordIds: recordsOf(item), serviceId: serviceOf(name) })),
  });
  const groupId = crypto.randomUUID();
  const saved = await expectCall<DentalPlan>(dentist, 200, 'PUT', `/clinical/plans/${made.id}`, {
    ...write(made),
    name: made.name,
    phases: [
      { was: null, name: null },
      { was: null, name: null },
    ],
    items: made.items.map(({ id, serviceId, recordIds, name }) => ({
      ...{ id, serviceId, recordIds, discount: null },
      phase: name === CANAL || name === FILLING ? 0 : 1,
      choice:
        name === BRIDGE || name === IMPLANT ? { groupId, recommended: name === BRIDGE } : null,
    })),
    ...{ totalDiscounts: [], discountReasonCode: null },
  });
  const { items } = saved.draftOf ?? saved;
  await expectCall<DentalPlan>(dentist, 200, 'POST', `/clinical/plans/${saved.id}/offer`, {
    ...write(saved),
    validUntil: damascusDate(60),
    seen: items.filter((i) => i.state === 'draft').map(({ id, net }) => ({ id, net })),
  });
}

/** The dentist takes numbers today, whatever the hour; from tomorrow on, times. */
export async function numbersToday(owner: Page, { dentist, branchId }: DentalWorld): Promise<void> {
  const path = `/scheduling/schedules/${dentist.id}`;
  const query = `${path}?branchId=${branchId}`;
  const { updatedAt } = await expectCall<Schedule>(owner, 200, 'GET', query);
  const today = (new Date(`${damascusDate()}T00:00:00Z`).getUTCDay() + 1) % 7;
  await expectCall(owner, 200, 'PUT', path, {
    ...{ branchId, stepMinutes: 15, overbookLimit: 2, effectiveUntil: null },
    expectedUpdatedAt: updatedAt,
    shifts: [0, 1, 2, 3, 4, 5, 6].map((weekday) =>
      weekday === today
        ? { weekday, start: '00:00', end: '24:00', mode: 'queue', capacity: 40 }
        : { weekday, start: '09:00', end: '17:00', mode: 'slot', capacity: null },
    ),
  });
}
