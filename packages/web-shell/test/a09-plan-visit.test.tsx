// Slice A-09-06: «التذكير بالأقساط» in the plan and the visit's follow-up kept for reception, as the
// owner approved `A09Plan` and `A09VisitFollowUp` on 2026-12-24 (spec A-09 criteria 9, 39, 47): one
// plan's reminders off and on, the clinic's switch, what each installment says; a follow-up picked is
// kept, taken away, tried again, and the visit is not read again for it.
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import { todayIn } from '../src/appointments/time.ts';
import { reminderNote } from '../src/billing/plan/plan-reminders.tsx';
import { dayAfter } from '../src/clinical/visit/follow-up-card.tsx';
import type { MessagingText } from '../src/messaging/text.ts';
import { BRANCH, DOCTORS, PATIENT, ROOMS, SLOT_DOCTOR, ZONE } from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import { closePage as closeVisit, one, openPage as openVisitPage } from './a05d-support.ts';
import {
  accountApi,
  dialogNamed,
  type Invoice,
  moreAction,
  onPlan,
  openInvoice,
} from './a06-account-support.ts';
import { INVOICE_ID } from './a06-invoice-support.ts';
import { bodiesOf, buttonNamed, closePage, must } from './a06-support.ts';
import {
  a07Api,
  callsTo,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  type Visit,
  visit,
} from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const i18n = createI18n();
const text: MessagingText = (key, values) => i18n.t(key, { ns: 'messaging', ...values });

afterEach(async () => {
  await closePage();
  await closeVisit();
});

describe('«التذكير بالأقساط» (A09Plan)', () => {
  const REMIND = `/api/billing/invoices/${INVOICE_ID}/plan/reminders`;
  const reminded = (on: boolean, clinicOn = true): Invoice => {
    const inv = onPlan();
    return onPlan({ plan: inv.plan && { ...inv.plan, reminders: { on, clinicOn } } });
  };
  const box = () => one('[data-testid="plan-reminders"]', dialogNamed('plan-dialog'));
  const toggle = () => one('[role="switch"]', box());

  async function openPlan(inv: Invoice) {
    const api = accountApi('receptionist', inv);
    await openInvoice(api);
    await moreAction('خطة تقسيط');
    return api;
  }

  it('stops the reminders of this plan, with the plan’s version', async () => {
    const api = await openPlan(reminded(true));
    expect(box().textContent).toContain('تذكر التاريخ دون المبلغ');
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    api.answers[REMIND] = () => json(200, reminded(false));
    await click(toggle());
    await flush(80);
    expect(bodiesOf(api, `/billing/invoices/${INVOICE_ID}/plan/reminders`)[0]).toMatchObject({
      on: false,
      expectVersion: 1,
    });
    expect(toggle().getAttribute('aria-checked')).toBe('false');
    expect(box().textContent).toContain('لا تُرسل تذكيرات لهذه الخطة');
  });

  it('says that the clinic’s switch is off, and changes nothing here', async () => {
    await openPlan(reminded(true, false));
    expect(box().textContent).toContain('متوقف لكل العيادة');
    expect(
      toggle().hasAttribute('disabled') || toggle().getAttribute('aria-disabled') === 'true',
    ).toBe(true);
  });

  it('says when the change was refused', async () => {
    const api = await openPlan(reminded(true));
    api.answers[REMIND] = () => errorAnswer(409, 'stale');
    await click(toggle());
    await flush(80);
    expect(box().querySelector('[role="alert"], [data-slot="callout"]')).not.toBeNull();
    expect(toggle().getAttribute('aria-checked')).toBe('true');
  });

  it('says of each installment what its reminder did', () => {
    const [first] = must(onPlan().plan).installments;
    const inst = must(first);
    const note = (state: 'waiting' | 'manual' | 'maybe' | 'dropped' | 'delivered') =>
      reminderNote(
        text,
        {
          ...inst,
          reminder: { dueOn: '2026-12-22', state, at: '2026-12-22T08:00:00.000Z' },
        },
        ZONE,
      );
    expect(note('waiting')).toBe('يُذكَّر في 22/12/2026');
    expect(note('delivered')).toBe('ذُكّر في 22/12/2026');
    expect(note('manual')).toBe('تذكيره بيد الاستقبال');
    expect(note('maybe')).toBe('ربما وصله التذكير');
    expect(note('dropped')).toBe('دون تذكير');
    expect(reminderNote(text, { ...inst, state: 'paid', reminder: null }, ZONE)).toBe('');
  });
});

describe('the visit’s follow-up is kept for reception (A09VisitFollowUp)', () => {
  const KEEP = `${VISIT_API}/follow-up`;
  const WEEK = dayAfter(todayIn(ZONE), '1w');
  const base: Partial<Visit> = {
    doctor: { ...SLOT_DOCTOR, active: true },
    patient: { ...visit().patient, ...PATIENT },
    branchId: BRANCH,
    allowed: ['edit_note', 'book_follow_up'],
    createdAt: new Date().toISOString(),
  };
  const follow = () => one('[data-testid="visit-follow-up"]');

  async function openVisit(extra: Partial<Visit> = {}) {
    const api = a07Api('doctor', visit({ ...base, ...extra }));
    api.answers['/api/scheduling/doctors'] = () => json(200, DOCTORS);
    api.answers['/api/scheduling/rooms'] = () => json(200, ROOMS);
    api.answers['/api/scheduling/free-time'] = () => errorAnswer(500, 'internal');
    api.answers[`/api/patients/${PATIENT.id}/appointments`] = () =>
      json(200, patientCard({ upcoming: [] }));
    await openVisitPage(api, VISIT_PAGE);
    await flush(100);
    return api;
  }
  async function pick(label: string) {
    const found = [...follow().querySelectorAll<HTMLElement>('[role="radio"], button')].find((r) =>
      (r.closest('label')?.textContent ?? r.textContent).includes(label),
    );
    await click(must(found, label));
    await flush(80);
  }
  const planned = { plannedFollowUp: { interval: '1w' as const, date: WEEK } };

  it('keeps what the doctor picks, without reading the visit again', async () => {
    const api = await openVisit();
    expect(follow().textContent).toContain('لم تُحفظ للاستقبال بعد');
    const reads = callsTo(api, `GET ${VISIT_API}`);
    api.answers[KEEP] = () => json(200, planned);
    await pick('أسبوع');
    expect(bodiesOf(api, `/clinical/visits/${VISIT_ID}/follow-up`)[0]).toMatchObject({
      interval: '1w',
    });
    expect(follow().textContent).toContain('محفوظة للاستقبال');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads);
  });

  it('keeps the day shown when the visit is of an earlier day', async () => {
    const api = await openVisit({ createdAt: '2026-12-01T09:00:00.000Z' });
    api.answers[KEEP] = () => json(200, planned);
    await pick('أسبوع');
    expect(bodiesOf(api, `/clinical/visits/${VISIT_ID}/follow-up`)[0]).toMatchObject({
      interval: 'other',
      date: WEEK,
    });
  });

  it('shows what is kept before what a bundle proposed', async () => {
    const bundles = [
      {
        applicationId: VISIT_ID,
        name: 'حزمة',
        appliedAt: new Date().toISOString(),
        followUp: { interval: '1m' as const, date: dayAfter(todayIn(ZONE), '1m') },
      },
    ];
    await openVisit({ ...planned, bundles });
    const chosen = follow().querySelector('[aria-checked="true"], [aria-pressed="true"]');
    expect(must(chosen, 'a choice').textContent).toContain('أسبوع');
  });

  it('takes away one that was kept', async () => {
    const api = await openVisit(planned);
    expect(follow().textContent).toContain('محفوظة للاستقبال');
    api.answers[KEEP] = () => json(200, { plannedFollowUp: null });
    await click(buttonNamed(follow(), 'ألغِ الحفظ'));
    await flush(80);
    expect(bodiesOf(api, `/clinical/visits/${VISIT_ID}/follow-up`)[0]).toMatchObject({
      interval: null,
    });
    expect(follow().textContent).toContain('لم تُحفظ للاستقبال بعد');
  });

  it('says when it was not kept, and tries the same again', async () => {
    const api = await openVisit();
    api.answers[KEEP] = () => errorAnswer(500, 'internal');
    await click(buttonNamed(follow(), 'احفظها للاستقبال'));
    await flush(80);
    expect(follow().textContent).toContain('لم تُحفظ المتابعة');
    api.answers[KEEP] = () => json(200, planned);
    await click(buttonNamed(follow(), 'إعادة المحاولة'));
    await flush(80);
    const sent = bodiesOf(api, `/clinical/visits/${VISIT_ID}/follow-up`);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(follow().textContent).toContain('محفوظة للاستقبال');
  });
});
