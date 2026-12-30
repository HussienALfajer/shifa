// Slice A-07-12, «العلامات الحيوية» (drawing `A07Vitals`; spec A-07 criteria 2, 8–10, 44, 45): from
// the queue card for who records vitals, and from the visit; marks and BMI while typing, the
// decimal slip, what is refused, a second set and a correction.
import { RecordVitalsRequest, VitalsContext, VitalsSaved } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { LOINC_CREDIT } from '../src/pages.tsx';
import { AID } from './a04-support.ts';
import {
  boardApi,
  buttonNamed,
  cardOf,
  closeBoard,
  hasButton,
  openBoard,
  TODAY,
} from './a05-board-bench.tsx';
import {
  at,
  E_FIRST,
  FIRST,
  FIRST_NAME,
  IN_ROOM,
  IN_ROOM_NAME,
  NOW,
  SAMER,
  samerCard,
  today,
} from './a05-board-support.ts';
import { bodiesOf, closePage, dialog, noDialog, one, openPage, toasts } from './a05d-support.ts';
import { a07Api, callsTo, VISIT_API, VISIT_ID, VISIT_PAGE, visit } from './a07-visit-support.ts';
import {
  CONTEXT_API,
  context,
  fieldOf,
  pressure,
  SET_API,
  SET_ID,
  saved,
  setOf,
  VITALS_API,
} from './a07-vitals-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const RECORD = '/clinical/vitals';
const sent = (api: FakeApi) => bodiesOf(api, RECORD) as Record<string, unknown>[];
const save = async () => {
  await click(buttonNamed(dialog(), 'احفظ'));
  await flush(80);
};
const off = () => buttonNamed(dialog(), 'احفظ').disabled;
const markOf = (vital: string) => one(`[data-testid="vital-${vital}"]`).textContent;

const withVitalsKey = (api: FakeApi) => {
  if (api.session) {
    api.session = {
      ...api.session,
      permissions: [...api.session.permissions, 'clinical.intake.write'],
    };
  }
  api.answers[CONTEXT_API] = () => json(200, context());
  api.answers[VITALS_API] = () => json(200, saved());
  return api;
};

afterEach(async () => {
  await closeBoard();
  await closePage();
});

describe('the answers parse with the contracts', () => {
  it('the context of each age band and a saved set', () => {
    for (const band of ['adult', 'child', 'infant'] as const)
      expect(VitalsContext.safeParse(context(band)).success).toBe(true);
    expect(VitalsSaved.safeParse(saved()).success).toBe(true);
  });
});

describe('from the queue card', () => {
  const label = `العلامات الحيوية: ${FIRST_NAME}`;

  it('shows no button to who records no vitals', async () => {
    await openBoard(boardApi('reception'));
    expect(hasButton(cardOf(SAMER.name), label)).toBe(false);
  });

  it('opens the appointment’s visit with the first set, and the card says so', async () => {
    const bench = boardApi('reception');
    withVitalsKey(bench.api);
    await openBoard(bench);
    const reads = callsTo(bench.api, `GET ${TODAY}`);
    await click(buttonNamed(cardOf(SAMER.name), label));
    await flush(80);
    expect(dialog().textContent).toContain(label);
    expect(dialog().textContent).toContain('عند الحفظ تُفتح زيارة اليوم');
    expect(off()).toBe(true);
    await type(pressure().systolic, '130');
    await type(pressure().diastolic, '85');
    await type(fieldOf('temperature'), '37.9');
    bench.day.answer = () =>
      json(
        200,
        today({
          cards: [
            samerCard({
              waiting: [
                { ...FIRST, visit: { id: VISIT_ID, state: 'draft' as const, hasVitals: true } },
              ],
            }),
          ],
        }),
      );
    await save();
    const [body] = sent(bench.api);
    expect(RecordVitalsRequest.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({
      patientId: FIRST.patient.id,
      appointmentId: E_FIRST,
      values: { systolic: '130', diastolic: '85', temperature: '37.9' },
    });
    expect(body).not.toHaveProperty('visitId');
    // The server's clock, not this device's (the board's `now`).
    expect(Math.abs(Date.parse(body?.['takenAt'] as string) - Date.parse(NOW))).toBeLessThan(5000);
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('حُفظت العلامات الحيوية');
    expect(toasts()).toContain('الحرارة: مرتفع');
    expect(callsTo(bench.api, `GET ${TODAY}`)).toBeGreaterThan(reads);
    expect(cardOf(SAMER.name).textContent).toContain('قيست العلامات');
  });

  it('adds to the visit of a patient who has one, and says that a set is there', async () => {
    const inRoom = {
      ...IN_ROOM,
      visit: { id: VISIT_ID, state: 'draft' as const, hasVitals: true },
    };
    const bench = boardApi('reception', today({ cards: [samerCard({ inRoom })] }));
    withVitalsKey(bench.api);
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), `العلامات الحيوية: ${IN_ROOM_NAME}`));
    await flush(80);
    expect(dialog().textContent).toContain('في هذه الزيارة قياس سابق');
    // The chart's last set may be another visit's: its values are not said to be this one's.
    expect(dialog().textContent).not.toContain('(126/80');
    await type(fieldOf('pulse'), '72');
    await save();
    expect(sent(bench.api)[0]).toMatchObject({ visitId: VISIT_ID, values: { pulse: '72' } });
    expect(sent(bench.api)[0]).not.toHaveProperty('appointmentId');
  });

  it('shows nothing on a patient whose visit is signed', async () => {
    const visit = { id: VISIT_ID, state: 'signed' as const, hasVitals: true };
    const bench = boardApi(
      'reception',
      today({ cards: [samerCard({ inRoom: { ...IN_ROOM, visit } })] }),
    );
    withVitalsKey(bench.api);
    await openBoard(bench);
    expect(hasButton(cardOf(SAMER.name), `العلامات الحيوية: ${IN_ROOM_NAME}`)).toBe(false);
  });
});

describe('in the visit', () => {
  const open = async (
    shown = visit({ vitals: [], allowed: ['add_vitals'] }),
    button = 'سجّل العلامات',
  ) => {
    const api = withVitalsKey(a07Api('doctor', shown));
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, button));
    await flush(80);
    return api;
  };

  it('marks a value by its range while typing, with the last one beside it', async () => {
    await open();
    await type(fieldOf('pulse'), '110');
    expect(markOf('pulse')).toContain('مرتفع');
    expect(markOf('pulse')).toContain('المجال 60–100');
    expect(markOf('pulse')).toContain('سابقًا 78 في 02/11/2026');
    await type(fieldOf('pulse'), '100');
    expect(markOf('pulse')).not.toContain('مرتفع');
    await type(fieldOf('spo2'), '91');
    expect(markOf('spo2')).toContain('منخفض');
    await type(pressure().systolic, '130');
    expect(one('[data-testid="vital-pressure"]').textContent).toContain('الانقباضي مرتفع');
  });

  it('offers the decimal point that was forgotten', async () => {
    await open();
    await type(fieldOf('temperature'), '379');
    expect(markOf('temperature')).toContain('الحرارة بين 25 و45');
    expect(off()).toBe(true);
    await click(buttonNamed(dialog(), 'هل تقصد 37.9؟'));
    expect(fieldOf('temperature').value).toBe('37.9');
    expect(off()).toBe(false);
    // No place to put a point: only the limits are said.
    await type(fieldOf('pulse'), '300');
    expect(markOf('pulse')).toContain('النبض بين 20 و250');
    expect(dialog().textContent).not.toContain('هل تقصد');
    expect(off()).toBe(true);
  });

  it('computes BMI, and says why it cannot', async () => {
    await open();
    const bmi = () => one('[data-testid="vital-bmi"]').textContent;
    expect(bmi()).toContain('يُحسب من الوزن والطول');
    await type(fieldOf('weight'), '64');
    expect(bmi()).toContain('لا يُحسب دون الطول');
    await type(fieldOf('height'), '160');
    expect(bmi()).toContain('25.0');
    expect(bmi()).toContain('مرتفع');
  });

  it('refuses a systolic that is not above the diastolic', async () => {
    const api = await open();
    await type(pressure().systolic, '80');
    await type(pressure().diastolic, '120');
    expect(dialog().textContent).toContain('الانقباضي أعلى من الانبساطي');
    expect(off()).toBe(true);
    expect(sent(api)).toHaveLength(0);
  });

  it('marks nothing for a child without agreed ranges, and gives BMI no category', async () => {
    const api = withVitalsKey(a07Api('doctor', visit({ vitals: [], allowed: ['add_vitals'] })));
    api.answers[CONTEXT_API] = () => json(200, context('child', { previous: [] }));
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'سجّل العلامات'));
    await flush(80);
    expect(dialog().textContent).toContain('لا مجالات معتمدة لهذه الفئة بعد');
    await type(fieldOf('pulse'), '200');
    expect(markOf('pulse')).not.toContain('مرتفع');
    await type(fieldOf('weight'), '21.5');
    await type(fieldOf('height'), '116');
    expect(one('[data-testid="vital-bmi"]').textContent).toContain('16.0');
    expect(one('[data-testid="vital-bmi"]').textContent).toContain('منحنى العمر');
  });

  it('reads the visit once more after a set, and its context once', async () => {
    const api = await open(visit({ allowed: ['add_vitals'] }), 'قياس جديد');
    // This visit's own set, whatever the chart's newest one is.
    expect(dialog().textContent).toContain('10:22 بيد لينا سعيد (130/85 mmHg');
    await type(fieldOf('pulse'), '72');
    await save();
    expect(noDialog()).toBe(true);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
    expect(api.calls.filter((c) => c.startsWith(`GET ${CONTEXT_API}`))).toHaveLength(1);
  });

  it('keeps the values after a lost answer and sends the same save again', async () => {
    const api = await open();
    api.answers[VITALS_API] = () => errorAnswer(503, 'unavailable');
    await type(fieldOf('pulse'), '72');
    await save();
    expect(one('[data-testid="vitals-failed"]').textContent).toContain('القيم باقية في النافذة');
    expect(fieldOf('pulse').value).toBe('72');
    api.answers[VITALS_API] = () => json(200, saved());
    await save();
    const ids = sent(api).map((b) => b['commandId']);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(noDialog()).toBe(true);
  });

  it('a device that went to a patient closes the form; back again, the visit is read again', async () => {
    const api = await open();
    api.answers[VITALS_API] = () => errorAnswer(503, 'unavailable');
    await type(fieldOf('pulse'), '72');
    await save();
    const reads = callsTo(api, `GET ${VISIT_API}`);
    api.answers[VITALS_API] = () => errorAnswer(423, 'with_patient');
    await save();
    await flush(100);
    expect(noDialog()).toBe(true);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(reads + 1);
    const ids = sent(api).map((b) => b['commandId']);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });

  it('a save turned away at the door is not sent again with its old values', async () => {
    const api = await open();
    api.answers[VITALS_API] = () => errorAnswer(429, 'rate_limited');
    await type(fieldOf('pulse'), '172');
    await save();
    api.answers[VITALS_API] = () => json(200, saved());
    await type(fieldOf('pulse'), '72');
    await save();
    expect(sent(api).map((b) => b['values'])).toMatchObject([{ pulse: '172' }, { pulse: '72' }]);
    expect(noDialog()).toBe(true);
  });

  it('values changed after a lost answer correct its set, never a second one', async () => {
    const api = await open();
    api.answers[VITALS_API] = () => errorAnswer(503, 'unavailable');
    await type(fieldOf('pulse'), '72');
    await save();
    await type(fieldOf('pulse'), '82');
    api.answers[VITALS_API] = () => json(200, saved({ id: SET_ID, version: 4 }));
    api.answers[SET_API] = () => json(200, saved({ id: SET_ID, version: 5 }));
    await save();
    const [first, again] = sent(api);
    expect(again?.['commandId']).toBe(first?.['commandId']);
    expect(again).toMatchObject({ values: { pulse: '72' } });
    expect(sent(api)).toHaveLength(2);
    expect(bodiesOf(api, `${RECORD}/${SET_ID}`)[0]).toMatchObject({
      expectVersion: 4,
      values: { pulse: '82' },
    });
    expect(noDialog()).toBe(true);
  });

  it('works without the ranges and the last sets', async () => {
    const api = withVitalsKey(a07Api('doctor', visit({ vitals: [], allowed: ['add_vitals'] })));
    api.answers[CONTEXT_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'سجّل العلامات'));
    await flush(80);
    expect(dialog().textContent).toContain('تعذّر تحميل المجالات');
    await type(fieldOf('temperature'), '38');
    await save();
    expect(sent(api)[0]).toMatchObject({ values: { temperature: '38' } });
  });

  it('says that the visit was signed meanwhile, and reads it', async () => {
    const api = await open();
    api.answers[VITALS_API] = () => errorAnswer(409, 'visit_signed');
    await type(fieldOf('pulse'), '72');
    await save();
    expect(one('[data-testid="vitals-failed"]').textContent).toContain('وُقّعت الزيارة');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('asks before closing over values that are not saved', async () => {
    await open();
    await type(fieldOf('pulse'), '72');
    await click(buttonNamed(dialog(), 'إلغاء'));
    await flush(40);
    expect(document.body.textContent).toContain('إغلاق النافذة دون حفظ القيم؟');
    await click(buttonNamed(document, 'أغلق دون حفظ'));
    await flush(80);
    expect(noDialog()).toBe(true);
  });

  it('shows every set of the visit and corrects one, a value taken out included', async () => {
    const earlier = setOf({
      id: AID(713),
      takenAt: at('10:05'),
      recordedBy: { memberId: AID(714), name: 'هالة مراد' },
      syncedLate: true,
    });
    const shown = visit({ vitals: [setOf(), earlier], allowed: ['add_vitals'] });
    const api = withVitalsKey(a07Api('doctor', shown));
    api.answers[SET_API] = () => json(200, saved({ id: SET_ID, version: 2 }));
    await openPage(api, VISIT_PAGE);
    const card = one('[data-testid="visit-vitals"]').textContent;
    expect(card).toContain('هالة مراد');
    expect(card).toContain('بعد المزامنة');
    await click(buttonNamed(document, 'صحّح قياس 10:22'));
    await flush(80);
    expect(fieldOf('temperature').value).toBe('37.9');
    await type(fieldOf('temperature'), '36.9');
    await type(fieldOf('weight'), '');
    await save();
    expect(bodiesOf(api, `${RECORD}/${SET_ID}`)[0]).toMatchObject({
      expectVersion: 1,
      takenAt: at('10:22'),
      values: { systolic: '130', diastolic: '85', pulse: '88', temperature: '36.9' },
    });
    expect(sent(api)).toHaveLength(0);
  });

  it('offers nothing on a visit that is not a draft of this branch', async () => {
    await openPage(withVitalsKey(a07Api('doctor', visit({ allowed: [] }))), VISIT_PAGE);
    expect(hasButton(document, 'قياس جديد')).toBe(false);
    expect(hasButton(document, 'صحّح قياس 10:22')).toBe(false);
  });
});

describe('the codes of the vitals', () => {
  it('«حول التطبيق» carries the notice the LOINC licence asks for', async () => {
    await openPage(a07Api('doctor'), '/about');
    expect(one('[data-testid="loinc-credit"]').textContent).toContain(LOINC_CREDIT.notice);
  });
});
