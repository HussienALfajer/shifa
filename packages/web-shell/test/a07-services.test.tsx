// Slice A-07-12, «الخدمات» and «موعد المتابعة» of the visit (drawing `A07Visit`; spec A-07 criteria
// 17, 18): the usual services and the price list, prices only when sent, what a doctor may take
// out, each refusal in words, an add without an answer sent again as itself; the follow-up's day,
// its free time, and A-04's booking opened ready and linked to the visit.
import type { Schemas } from '@shifa/api-client-ts';
import {
  AddVisitServiceRequest,
  CreateAppointmentRequest,
  FreeTime,
  Visit as VisitSchema,
  VisitServiceChoices,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { addDays, instantOf, todayIn } from '../src/appointments/time.ts';
import { dayAfter } from '../src/clinical/visit/follow-up-card.tsx';
import { must } from './a03-support.ts';
import {
  AID,
  BRANCH,
  DOCTORS,
  FOLLOW_UP,
  PATIENT,
  ROOMS,
  SLOT_DOCTOR,
  slotCard,
  ZONE,
} from './a04-support.ts';
import { patientCard } from './a04-views.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import {
  a07Api,
  callsTo,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  type Visit,
  visit,
} from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

type Service = Visit['services'][number];
const EXAM = AID(770);
const DRESSING = AID(771);
const SUTURE = AID(772);
const LINE = AID(773);
const CHOICES_API = `${VISIT_API}/services/choices`;
const ADD_API = `${VISIT_API}/services`;
const ADD = `/clinical/visits/${VISIT_ID}/services`;
const REMOVE_API = `${ADD_API}/${LINE}`;
const FREE_API = '/api/scheduling/free-time';
const TODAY = todayIn(ZONE);

const choices = (
  extra: Partial<Schemas['VisitServiceChoices']> = {},
): Schemas['VisitServiceChoices'] => ({
  items: [
    { serviceId: SUTURE, name: 'خياطة جرح', code: null },
    { serviceId: DRESSING, name: 'ضماد', code: 'D-1' },
    { serviceId: EXAM, name: 'معاينة', code: null },
  ],
  typeServiceId: EXAM,
  frequentIds: [DRESSING, EXAM],
  ...extra,
});
const service = (extra: Partial<Service> = {}): Service => ({
  invoiceLineId: LINE,
  invoiceId: AID(774),
  serviceId: DRESSING,
  name: 'ضماد',
  quantity: 1,
  addedByName: SLOT_DOCTOR.name,
  removable: true,
  ...extra,
});
const RECEPTION = service({
  invoiceLineId: AID(775),
  serviceId: EXAM,
  name: 'معاينة',
  addedByName: null,
  removable: false,
});

const draft = (extra: Partial<Visit> = {}) =>
  visit({ allowed: ['edit_note', 'add_service', 'remove_service', 'sign'], ...extra });

async function openVisit(shown: Visit, offered = choices()): Promise<FakeApi> {
  const api = a07Api('doctor', shown);
  api.answers[CHOICES_API] = () => json(200, offered);
  api.answers[ADD_API] = () => json(200, service());
  api.answers[REMOVE_API] = () => new Response(null, { status: 204 });
  await openPage(api, VISIT_PAGE);
  return api;
}
const card = () => one('[data-testid="visit-services"]');
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(100);
};
const sent = (api: FakeApi) => bodiesOf(api, ADD) as Schemas['AddVisitServiceRequest'][];

describe('the services of the visit', () => {
  it('the fixtures parse with the contracts', () => {
    expect(VisitServiceChoices.safeParse(choices()).success).toBe(true);
    expect(VisitSchema.safeParse(draft({ services: [service(), RECEPTION] })).success).toBe(true);
  });

  it('offers the visit type’s service and the usual ones, each once, and adds one by a press', async () => {
    const api = await openVisit(draft());
    const usual = [...one('[aria-label="خدمات متكررة"]').querySelectorAll('button')].map((b) =>
      b.textContent.trim(),
    );
    expect(usual).toEqual(['معاينة', 'ضماد', 'من قائمة الأسعار']);
    const reads = callsTo(api, `GET ${VISIT_API}`);
    await press('أضف «ضماد»');
    const [body] = sent(api);
    expect(AddVisitServiceRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({ serviceId: DRESSING, quantity: 1 });
    expect(toasts()).toContain('أُضيفت «ضماد»');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads + 1);
  });

  it('adds any other from the price list, its price only when the server sent one', async () => {
    const api = await openVisit(draft());
    await press('من قائمة الأسعار');
    const field = must(card().querySelector<HTMLInputElement>('input'), 'list');
    await click(field);
    await flush(60);
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((o) => o.textContent.trim())).toEqual(['خياطة جرح', 'ضماد', 'معاينة']);
    await click(must(options[0], 'the first'));
    await flush(100);
    expect(sent(api)[0]?.serviceId).toBe(SUTURE);
  });

  it('draws no price without one, and says who sees it', async () => {
    await openVisit(draft({ services: [service(), RECEPTION] }));
    expect(card().textContent).toContain('السعر يظهر لمن يملك صلاحية الفوترة فقط.');
    expect(card().textContent).toContain('من الاستقبال');
  });

  it('draws the prices it was sent', async () => {
    const price = { currency: 'SYP' as const, minor: '15000000' };
    await openVisit(draft({ services: [service({ price })] }));
    expect(card().textContent).toContain('150,000.00');
    expect(card().textContent).toContain('لا يُغيَّر السعر هنا');
  });

  it('takes out what a doctor added, never reception’s', async () => {
    const api = await openVisit(draft({ services: [service(), RECEPTION] }));
    expect(hasButton(card(), 'أزِل «معاينة»')).toBe(false);
    await press('أزِل «ضماد»');
    expect(callsTo(api, `DELETE ${REMOVE_API}`)).toBe(1);
    expect(toasts()).toContain('أُزيلت «ضماد»');
  });

  it.each([
    ['invoice_not_draft', 409, 'صدرت الفاتورة؛ اطلب من الاستقبال.'],
    ['discount_exceeds', 409, 'خصم الفاتورة يصبح أكبر'],
    ['own_line', 403, 'حدّد الاستقبال كلفة هذه الخدمة'],
    ['not_found', 404, 'تغيّرت الزيارة أو الخدمة'],
  ])('a removal refused with %s says why and reads the visit again', async (code, status, said) => {
    const api = await openVisit(draft({ services: [service()] }));
    api.answers[REMOVE_API] = () => errorAnswer(status, code);
    const reads = callsTo(api, `GET ${VISIT_API}`);
    await press('أزِل «ضماد»');
    expect(card().textContent).toContain(said);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads + 1);
  });

  it('a currency without a rate today is said', async () => {
    const api = await openVisit(draft());
    api.answers[ADD_API] = () => errorAnswer(409, 'no_rate_today');
    await press('أضف «ضماد»');
    expect(card().textContent).toContain('لا سعر صرف اليوم');
  });

  it('an add without an answer is sent again as the same command, another as its own', async () => {
    const api = await openVisit(draft());
    api.answers[ADD_API] = () => errorAnswer(503, 'unavailable');
    await press('أضف «ضماد»');
    expect(card().textContent).toContain('لم يصل رد من الخادم');
    api.answers[ADD_API] = () => json(200, service());
    await press('أضف «ضماد»');
    await press('أضف «ضماد»');
    const [first, again, other] = sent(api).map((b) => b.commandId);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  it('a device that went to a patient closes the page; back again, it shows what a lost add did', async () => {
    const api = await openVisit(draft());
    // It arrived, and its answer was lost.
    api.answers[ADD_API] = () => errorAnswer(503, 'unavailable');
    await press('أضف «ضماد»');
    expect(card().textContent).not.toContain(SLOT_DOCTOR.name);
    const reads = callsTo(api, `GET ${VISIT_API}`);
    api.answers[VISIT_API] = () => json(200, draft({ services: [service()] }));
    api.answers[ADD_API] = () => errorAnswer(423, 'with_patient');
    await press('أضف «ضماد»');
    await flush(100);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads + 1);
    expect(hasButton(card(), 'أزِل «ضماد»')).toBe(true);
    // Nothing is sent by itself once it is back.
    expect(new Set(sent(api).map((b) => b.commandId)).size).toBe(1);
    expect(sent(api)).toHaveLength(2);
  });

  it('once the visit shows the lost line, another press adds another', async () => {
    const api = await openVisit(draft());
    api.answers[ADD_API] = () => errorAnswer(503, 'unavailable');
    await press('أضف «ضماد»');
    api.answers[ADD_API] = () => json(200, RECEPTION);
    api.answers[VISIT_API] = () => json(200, draft({ services: [service(), RECEPTION] }));
    await press('أضف «معاينة»');
    await press('أضف «ضماد»');
    const [lost, , after] = sent(api);
    expect(after?.serviceId).toBe(DRESSING);
    expect(after?.commandId).not.toBe(lost?.commandId);
  });

  it('with no usual service says «أضف خدمة»', async () => {
    await openVisit(draft(), choices({ typeServiceId: null, frequentIds: [] }));
    expect(hasButton(card(), 'أضف خدمة')).toBe(true);
  });

  it('reads no list and offers nothing on a signed visit', async () => {
    const api = await openVisit(signedVisit({ services: [service({ removable: false })] }));
    expect(card().textContent).toContain('ضماد');
    expect(card().querySelector('button')).toBeNull();
    expect(callsTo(api, `GET ${CHOICES_API}`)).toBe(0);
  });

  it('an empty price list and a list that did not load are said', async () => {
    await openVisit(draft(), choices({ items: [], typeServiceId: null, frequentIds: [] }));
    expect(card().textContent).toContain('لا خدمات في قائمة الأسعار بعد.');
    await closePage();
    const api = a07Api('doctor', draft());
    api.answers[CHOICES_API] = () => errorAnswer(500, 'internal_error');
    await openPage(api, VISIT_PAGE);
    expect(card().textContent).toContain('تعذّر تحميل قائمة الخدمات.');
  });
});

const IN_2W = dayAfter(TODAY, '2w');
const free = (date: string, extra: Partial<Schemas['FreeTime']> = {}): Schemas['FreeTime'] => {
  const start = instantOf(date, '10:15', ZONE);
  return {
    holds: [],
    timeZone: ZONE,
    days: [
      {
        date,
        shifts: [],
        slots: [{ start, shiftId: '09:00', freeRoomIds: [] }],
        queues: [],
      },
    ],
    nextFreeDate: null,
    earliest: start,
    ...extra,
  };
};
const mine = {
  doctor: { ...SLOT_DOCTOR, active: true },
  visitType: { id: FOLLOW_UP.id, name: FOLLOW_UP.name },
  patient: { ...visit().patient, ...PATIENT },
};

async function openFollow(shown: Visit, answer = free(IN_2W)): Promise<FakeApi> {
  const api = a07Api('doctor', shown);
  api.answers[FREE_API] = () => json(200, answer);
  api.answers['/api/scheduling/doctors'] = () => json(200, DOCTORS);
  api.answers['/api/scheduling/rooms'] = () => json(200, ROOMS);
  api.answers[`/api/patients/${PATIENT.id}/appointments`] = () =>
    json(200, patientCard({ upcoming: [] }));
  api.answers[`${VISIT_API}/follow-up`] = (body) => {
    const { interval, date = IN_2W } = body as { interval: string | null; date?: string };
    return json(200, { plannedFollowUp: interval === null ? null : { interval, date } });
  };
  api.answers['/api/appointments'] = () => json(201, slotCard(1, '10:15'));
  // Choosing another day of a kept follow-up keeps it again.
  api.answers[`${VISIT_API}/follow-up`] = () => json(200, { plannedFollowUp: null });
  await openPage(api, VISIT_PAGE);
  await flush(100);
  return api;
}
const booked = (state: 'booked' | 'cancelled') => ({
  interval: '2w' as const,
  date: IN_2W,
  appointment: { id: AID(780), startsAt: instantOf(IN_2W, '10:15', ZONE), state },
});
const follow = () => one('[data-testid="visit-follow-up"]');
const freeCalls = (api: FakeApi) => api.calls.filter((c) => c.startsWith(`GET ${FREE_API}`)).length;

describe('the follow-up', () => {
  it('counts months to the last day of a shorter one', () => {
    expect(dayAfter('2026-01-31', '1m')).toBe('2026-02-28');
    expect(dayAfter('2026-11-30', '3m')).toBe('2027-02-28');
    expect(dayAfter('2026-12-23', '1w')).toBe('2026-12-30');
    expect(FreeTime.safeParse(free(IN_2W)).success).toBe(true);
  });

  it('shows the day in two weeks and its first free time, and books it linked to the visit', async () => {
    const api = await openFollow(visit({ ...mine, allowed: ['edit_note', 'book_follow_up'] }));
    expect(follow().textContent).toContain('أقرب وقت متاح 10:15');
    expect(follow().textContent).toContain(FOLLOW_UP.name);
    await press('احجز المتابعة', follow());
    await flush(150);
    // The patient is the visit's: not changed here.
    expect(hasButton(dialog(), 'تغيير')).toBe(false);
    const reads = callsTo(api, `GET ${VISIT_API}`);
    api.answers[VISIT_API] = () =>
      json(
        200,
        visit({ ...mine, allowed: ['edit_note', 'book_follow_up'], followUp: booked('booked') }),
      );
    await press('حفظ الموعد', dialog());
    // The visit is read with its follow-up, and what was booked is still there to read.
    expect(follow().textContent).toContain('محجوز');
    expect(hasButton(dialog(), 'تم')).toBe(true);
    const [body] = bodiesOf(api, '/appointments');
    expect(CreateAppointmentRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      patientId: PATIENT.id,
      branchId: BRANCH,
      doctorId: SLOT_DOCTOR.memberId,
      typeId: FOLLOW_UP.id,
      start: instantOf(IN_2W, '10:15', ZONE),
      followUpOfVisitId: VISIT_ID,
    });
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads + 1);
  });

  it('a full day says so and offers the first day with time', async () => {
    const day = addDays(IN_2W, 3);
    const api = await openFollow(
      visit({ ...mine, allowed: ['edit_note', 'book_follow_up'] }),
      free(IN_2W, {
        days: [{ date: IN_2W, shifts: [], slots: [], queues: [] }],
        nextFreeDate: day,
      }),
    );
    expect(follow().textContent).toContain('لا وقت متاح في هذا اليوم');
    api.answers[FREE_API] = () => json(200, free(day));
    const asked = freeCalls(api);
    await press('اختر هذا اليوم', follow());
    expect(freeCalls(api)).toBe(asked + 1);
    expect(follow().textContent).toContain('أقرب وقت متاح 10:15');
  });

  it('works on a signed visit; once booked it only shows; a cancelled one is booked again', async () => {
    const allowed: Visit['allowed'] = ['add_addendum', 'book_follow_up'];
    await openFollow(signedVisit({ ...mine, allowed }));
    expect(hasButton(follow(), 'احجز المتابعة')).toBe(true);
    await closePage();
    await openFollow(signedVisit({ ...mine, allowed, followUp: booked('booked') }));
    expect(follow().textContent).toContain('محجوز');
    expect(hasButton(follow(), 'احجز المتابعة')).toBe(false);
    await closePage();
    await openFollow(signedVisit({ ...mine, allowed, followUp: booked('cancelled') }));
    expect(follow().textContent).toContain('ملغى');
    expect(hasButton(follow(), 'احجز المتابعة')).toBe(true);
  });

  it('asks nothing of the calendar for who may not book', async () => {
    const api = await openFollow(visit({ ...mine, allowed: ['edit_note'] }));
    expect(follow().textContent).toContain('لا موعد متابعة لهذه الزيارة.');
    expect(freeCalls(api)).toBe(0);
  });
});
