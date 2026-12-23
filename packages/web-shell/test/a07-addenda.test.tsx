// Slice A-07-11: writing a «ملحق» (`A07Addendum`; spec A-07 criteria 20, 38) and the ways into a
// visit: «فتح الزيارة» on «دوري» and «زيارة بدون موعد» on a chart. An addendum needs a reason and a
// text, goes again under the same command after a lost answer, and is never lost by a closing press.
import { afterEach, describe, expect, it } from 'vitest';
import { ID, patientsApi } from './a03-support.ts';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import { AID, BRANCH, FOLLOW_UP, TYPES } from './a04-support.ts';
import { IN_ROOM, samerCard } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  MINE_PAGE,
  mine,
  noDialog,
  one,
  openPage,
  routerOf,
  toasts,
} from './a05d-support.ts';
import { answerRecord } from './a07-chart-support.ts';
import {
  ADDENDUM,
  a07Api,
  a07Session,
  callsTo,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const ADDENDA = `/clinical/visits/${VISIT_ID}/addenda`;
const VISITS = '/clinical/visits';
const SAVE = 'أضِف الملحق';

const lastDialog = () => {
  const all = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')];
  return all.at(-1) ?? dialog();
};

afterEach(closePage);

async function openDialog(api = a07Api('other', signedVisit({ own: false }))) {
  await openPage(api, VISIT_PAGE);
  await click(buttonNamed(document, 'إضافة ملحق'));
  await flush(60);
  return api;
}

describe('the addendum dialog', () => {
  it('says whose visit it is, and what is missing', async () => {
    const api = await openDialog();
    expect(dialog().textContent).toContain('يظهر ملحقك باسمك تحت الأصل');
    await click(buttonNamed(dialog(), SAVE));
    expect(dialog().textContent).toContain('اختر سببًا.');
    expect(dialog().textContent).toContain('اكتب نص الملحق.');
    await click(radioNamed(dialog(), 'أخرى'));
    expect(dialog().textContent).toContain('اذكر السبب بكلمات قليلة.');
    expect(bodiesOf(api, ADDENDA)).toHaveLength(0);
  });

  it('is written about a section and shown under the original', async () => {
    const api = await openDialog();
    api.answers[`/api${ADDENDA}`] = () => json(200, ADDENDUM);
    api.answers[VISIT_API] = () => json(200, signedVisit({ own: false, addenda: [ADDENDUM] }));
    await click(radioNamed(dialog(), 'تصحيح'));
    await chooseOption(dialog(), 'على قسم (اختياري)', 'الشكوى الرئيسية');
    await type(field(dialog(), 'نص الملحق'), ADDENDUM.text);
    await click(buttonNamed(dialog(), SAVE));
    await flush(120);
    expect(bodiesOf(api, ADDENDA)).toEqual([
      expect.objectContaining({
        reason: 'correction',
        linkId: 'chief_complaint',
        text: ADDENDUM.text,
      }),
    ]);
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('أُضيف الملحق');
    expect(one('[data-testid="visit-addenda"]').textContent).toContain('الملاحق · 1');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
  });

  it('goes again under the same command after a lost answer, under another once changed', async () => {
    const api = await openDialog();
    api.answers[`/api${ADDENDA}`] = () => errorAnswer(503, 'unavailable');
    await click(radioNamed(dialog(), 'إضافة متأخرة'));
    await type(field(dialog(), 'نص الملحق'), 'أول');
    await click(buttonNamed(dialog(), SAVE));
    await flush(60);
    expect(dialog().textContent).toContain('نصّك ما زال هنا؛ أعد المحاولة');
    await click(buttonNamed(dialog(), SAVE));
    await flush(60);
    await type(field(dialog(), 'نص الملحق'), 'أول وثانٍ');
    await click(buttonNamed(dialog(), SAVE));
    await flush(60);
    const ids = (bodiesOf(api, ADDENDA) as { commandId: string }[]).map((b) => b.commandId);
    expect(ids).toHaveLength(3);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it('asks before a written text is dropped', async () => {
    await openDialog();
    await click(buttonNamed(dialog(), 'إلغاء'));
    await flush(60);
    expect(noDialog()).toBe(true);
    await click(buttonNamed(document, 'إضافة ملحق'));
    await flush(60);
    await type(field(dialog(), 'نص الملحق'), 'أول');
    await click(buttonNamed(dialog(), 'إلغاء'));
    await flush(60);
    expect(lastDialog().textContent).toContain('ترك الملحق دون حفظ؟');
    await click(buttonNamed(lastDialog(), 'رجوع إلى الملحق'));
    await flush(60);
    expect(field(dialog(), 'نص الملحق').value).toBe('أول');
  });

  it('asks before the page is left with a written text', async () => {
    await openDialog();
    await type(field(dialog(), 'نص الملحق'), 'أول');
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(100);
    expect(lastDialog().textContent).toContain('ترك الملحق دون حفظ؟');
    await click(buttonNamed(lastDialog(), 'رجوع إلى الملحق'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe(VISIT_PAGE);
    expect(field(dialog(), 'نص الملحق').value).toBe('أول');
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(100);
    await click(buttonNamed(lastDialog(), 'اترك دون حفظ'));
    await flush(200);
    expect(routerOf().state.location.pathname).toBe('/queue/mine');
  });

  it('is not offered to who may not write one', async () => {
    const shown = signedVisit({ own: false, allowed: [] });
    await openPage(a07Api('assistant', shown), VISIT_PAGE);
    expect(hasButton(document, 'إضافة ملحق')).toBe(false);
    expect(page()).toContain('الملحق للأطباء الذين يرون الملف.');
  });
});

const page = () => one('[data-testid="visit"]').textContent;

describe('«فتح الزيارة» on «دوري»', () => {
  it('is a link to the visit «التالي» opened', async () => {
    const api = a07Api();
    const inRoom = {
      ...IN_ROOM,
      visit: { id: VISIT_ID, state: 'draft' as const, hasVitals: true },
    };
    api.answers['/api/queue/mine'] = () => json(200, mine({ card: samerCard({ inRoom }) }));
    await openPage(api, MINE_PAGE);
    expect(one('[data-testid="my-queue-visit"]').getAttribute('href')).toBe(VISIT_PAGE);
  });

  it('opens one when there is none yet', async () => {
    const api = a07Api();
    api.answers[`/api${VISITS}`] = () => json(200, visit());
    await openPage(api, MINE_PAGE);
    await click(buttonNamed(document, 'فتح الزيارة'));
    await flush(120);
    expect(bodiesOf(api, VISITS)).toEqual([
      expect.objectContaining({
        patientId: IN_ROOM.patient.id,
        appointmentId: IN_ROOM.appointmentId,
        branchId: BRANCH,
      }),
    ]);
    expect(routerOf().state.location.pathname).toBe(VISIT_PAGE);
  });
});

describe('«زيارة بدون موعد» on a chart', () => {
  const chartApi = () => {
    const api = answerRecord(patientsApi('doctor'));
    // The chart's own card of appointments is A-04's: without its key it is not drawn here.
    const session = a07Session('doctor');
    const permissions = session.permissions.filter((key) => key !== 'appointments.view');
    api.session = { ...session, permissions };
    api.answers['/api/scheduling/appointment-types'] = () => json(200, TYPES);
    api.answers[VISIT_API] = () => json(200, visit({ appointment: null }));
    return api;
  };

  it('asks for the type, says when the doctor does not offer it, and opens the visit', async () => {
    const api = chartApi();
    await openPage(api, `/patients/${ID(43)}`);
    await click(buttonNamed(document, 'زيارة بدون موعد'));
    await flush(80);
    await click(buttonNamed(dialog(), 'افتح الزيارة'));
    expect(dialog().textContent).toContain('اختر نوع الزيارة.');
    await chooseOption(dialog(), 'نوع الزيارة', FOLLOW_UP.name);
    api.answers[`/api${VISITS}`] = () =>
      errorAnswer(422, 'validation', { details: [{ path: 'visitTypeId', reason: 'not_offered' }] });
    await click(buttonNamed(dialog(), 'افتح الزيارة'));
    await flush(60);
    expect(dialog().textContent).toContain('لا تقدّم هذا النوع');
    api.answers[`/api${VISITS}`] = () => json(200, visit({ appointment: null }));
    await click(buttonNamed(dialog(), 'افتح الزيارة'));
    await flush(120);
    expect(bodiesOf(api, VISITS)[1]).toMatchObject({
      patientId: ID(43),
      visitTypeId: FOLLOW_UP.id,
      branchId: BRANCH,
    });
    expect(routerOf().state.location.pathname).toBe(VISIT_PAGE);
  });

  it('is not for who could not read the visit back', async () => {
    const api = chartApi();
    const session = a07Session('doctor');
    const permissions = session.permissions.filter(
      (key) => key !== 'appointments.view' && key !== 'clinical.notes.view',
    );
    api.session = { ...session, permissions };
    await openPage(api, `/patients/${ID(43)}`);
    expect(hasButton(document, 'زيارة بدون موعد')).toBe(false);
  });

  it('is not for who writes no notes', async () => {
    const api = chartApi();
    api.session = { ...a07Session('assistant'), id: AID(901) } as typeof api.session;
    await openPage(api, `/patients/${ID(43)}`);
    expect(hasButton(document, 'زيارة بدون موعد')).toBe(false);
  });
});
