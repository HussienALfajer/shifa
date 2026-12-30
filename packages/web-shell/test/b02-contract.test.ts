// Slice B-02-03's contract check: what the fakes answer parses with the contracts, and all that the
// server can name has its words. What the screens send is parsed by the fakes themselves.
import {
  AppAnswers,
  DentalPlan,
  DeskPlans,
  Invoice,
  OfferPreview,
  PatientPlans,
  PlanAccount,
  PlanAgreed,
  PlanCopy,
  PlanRelease,
  PlanStoppedCharged,
  PlanTreatments,
  ReadyTreatments,
  ReviewDone,
  Reviews,
  Service,
  ServiceRows,
  StopPreview,
} from '@shifa/contracts';
import { ITEM_STATES, PLAN_LIMITS, PLAN_STATES } from '@shifa/dental-plans';
import texts from '@shifa/i18n/locales/ar/dentalPlans.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { nextId } from './b01-teeth-support.ts';
import { ANSWERS_API, answerRow, answersApi } from './b02-desk-support.ts';
import { accepted } from './b02-money-support.ts';
import { CANAL, plansOn, withChoice, withPlan } from './b02-plans-support.ts';
import { billOf, doneAs, lira, ROWS, treatment, UNDONE, VENEER_ID } from './b02-reviews-support.ts';
import { dentalApi, LIST, READY_LIST } from './b02-services-support.ts';

const words: Readonly<Record<string, string>> = texts;
const parses = (schema: { safeParse: (value: unknown) => { error?: unknown } }, value: unknown) => {
  expect(schema.safeParse(value).error).toBeUndefined();
};

describe('the fixtures', () => {
  it('the treatments of the price list', async () => {
    for (const service of LIST) parses(Service, service);
    parses(ServiceRows, { items: LIST });
    const answer = await dentalApi().fetch(new Request(`http://shell.test/api${READY_LIST}`));
    parses(ReadyTreatments, await answer.json());
  });

  it('the plans in every state', () => {
    const server = withChoice(plansOn());
    const { id } = server.first;
    parses(PatientPlans, server.read());
    parses(OfferPreview, server.paper(id, null));
    server.offered();
    parses(DentalPlan, server.view(server.first));
    server.answered({ [server.first.items[0]?.line.name ?? '']: 'yes' });
    parses(DentalPlan, server.view(server.first));
    server.prices = false;
    parses(PatientPlans, server.read());
    parses(PatientPlans, withPlan(plansOn()).offered(undefined, { days: 90 }).read());
  });
});

describe('the fixtures of reception and of the app (B-02-05)', () => {
  it('what reception sees, with an answer, a booking and one that was missed', () => {
    const server = withChoice(plansOn())
      .offered()
      .answered({ [CANAL.name]: 'yes' });
    parses(DeskPlans, server.desk());
    server.bookedFor(CANAL.name, '2027-01-12T07:30:00.000Z');
    parses(DeskPlans, server.desk());
    server.missed.set(server.itemOf(CANAL.name), '2027-01-12T07:30:00.000Z');
    server.prices = false;
    parses(DeskPlans, server.desk());
    parses(DeskPlans, plansOn().desk());
  });

  it('what is sent, the patient’s copy of it, and what they answered', async () => {
    const server = withChoice(plansOn()).offered();
    const { id } = server.first;
    parses(PlanCopy, server.preview(id));
    parses(PlanRelease, server.app(server.first));
    server.sentToApp({ openedAt: '2026-12-03T09:00:00.000Z' });
    parses(PlanRelease, server.app(server.first));
    parses(DentalPlan, server.answeredInApp({ [CANAL.name]: 'no' }).view(server.first));
    const api = answersApi([answerRow(1)]);
    const answer = await api.fetch(new Request(`http://shell.test${ANSWERS_API}`));
    parses(AppAnswers, await answer.json());
  });
});

describe('the money of a plan (B-02-08)', () => {
  it('an agreement, the plan’s account and a stop with its reduction', () => {
    const server = accepted({ lira: true });
    const { id } = server.first;
    const { items, version } = server.view(server.first);
    parses(PlanAccount, server.accountOf(id));
    const made = server.agree(id, {
      ...{ commandId: nextId(), expectVersion: version, itemIds: items.map((i) => i.id) },
      perCurrency: [
        ...[
          { currency: 'USD' as const, minor: ['13500', '10000'] },
          { currency: 'TRY' as const, minor: ['60000', '100000'] },
        ].map(({ currency, minor: [downPayment = '', amount = ''] }) => ({
          ...{ currency, downPayment },
          installments: [{ dueDate: '2027-01-03', amount }],
        })),
      ],
    });
    parses(PlanAgreed, made);
    parses(DentalPlan, server.view(server.first));
    parses(DeskPlans, server.desk());
    server.paidOn(must(server.bills[0]), 20000);
    parses(PlanAccount, server.accountOf(id));
    server.done(CANAL.name);
    const seen = server.stopPreview(id, []);
    parses(StopPreview, seen);
    parses(
      PlanStoppedCharged,
      server.stopCharged(id, {
        ...{ commandId: nextId(), itemIds: [], versions: seen.versions },
        ...{ reason: 'سافر المريض', excessAs: 'refund' },
      }),
    );
    for (const bill of server.bills) parses(Invoice, server.invoiceOf(bill));
  });
});

describe('«حسابات تحتاج مراجعة» (B-02-08)', () => {
  it('its rows, its end and the invoice it reduces', () => {
    parses(Reviews, { rows: ROWS, count: ROWS.length });
    parses(Invoice, billOf('125000'));
    const reduced = { commandId: nextId(), how: 'reduce', reason: 'سافرت' } as const;
    for (const excessAs of ['refund', 'credit', null] as const)
      parses(ReviewDone, doneAs({ ...reduced, excessAs }, UNDONE, '125000'));
    parses(PlanTreatments, { items: [treatment(VENEER_ID, 'وجه خزفي', lira('90000'))] });
  });
});

it('every state has its word, and every phase its name', () => {
  for (const state of ITEM_STATES)
    if (state !== 'draft') expect(words[`item_${state}`]).toBeDefined();
  for (const state of PLAN_STATES) expect(words[`plan_${state}`]).toBeDefined();
  for (let i = 0; i < PLAN_LIMITS.phases; i += 1) expect(words[`phase${String(i)}`]).toBeDefined();
});
