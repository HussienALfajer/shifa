// Slice A-07-13: «التاريخ المرضي» (`A07History`; spec A-07 criteria 14, 15, 46, 49–51) as it is read
// and changed in place: the cards, who said what, «لا حساسية معروفة», «راجعتُه اليوم», «أكّده»,
// «تنبيه», «سجل التعديل», «لم يعد قائمًا», read only, without a connection and without an answer.
import { EndHistoryItemRequest } from '@shifa/contracts';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { chart } from './a03-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import {
  AIDE,
  ALERTS_API,
  APPENDIX,
  alerts,
  CHART_PAGE,
  CHIP,
  HISTORY_API,
  history,
  type Item,
  itemPath,
  NONE_KNOWN,
  NOT_RECORDED,
  NOTHING,
  OLD_PILL,
  openHistory,
  PATIENT,
  PENICILLIN,
  REVIEWED,
  REVISIONS,
  recordApi,
  VITAMIN,
  WARFARIN,
} from './a07-chart-support.ts';
import { callsTo, choose } from './a07-visit-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closePage();
  onlineManager.setOnline(true);
});

const card = (name: string) => one(`[data-testid="history-${name}"]`);
const words = (name: string) => card(name).textContent;
const row = (item: Item) => one(`[data-item="${item.id}"]`);
const reviewed = () => one('[data-testid="history-reviewed"]').textContent;
const ENDED = 'لم يعد قائمًا';
const FLAG = 'تنبيه أعلى الشاشات';

describe('the history as read', () => {
  it('a card per type, with who recorded each item and what was said by the patient', async () => {
    await openHistory();
    // «شديدة» once, as a badge.
    expect(words('allergy')).toContain('بنسلين · طفحشديدة');
    expect(words('chronic')).toContain('التهاب المعدة · K29.7 · منذ 2019');
    // The same disease on the chart merged into this one: its second source.
    expect(words('chronic')).toContain('وأيضًا من الملف 1043 في 01/03/2025');
    expect(words('medication')).toContain('مضاد تخثر');
    expect(row(WARFARIN).textContent).toContain('عُدّل مرة');
    expect(row(VITAMIN).textContent).toContain('ذكره المريض 05/10/2026');
    expect(words('surgery')).toContain('استئصال زائدة · 2008');
    expect(words('notes')).toContain('عائلي');
    expect(words('pregnancy')).toContain('الولادة المتوقعة 02/04/2027');
    expect(row(OLD_PILL).textContent).toContain('لم يعد قائمًا منذ 01/06/2026: انتهى العلاج');
    expect(reviewed()).toContain('05/12/2026');
  });

  it('nothing recorded: each card says so, and the allergies were never asked about', async () => {
    await openHistory(NOTHING);
    expect(words('allergy')).toContain('لم يُسأل بعد');
    expect(words('medication')).toContain('لا أدوية مسجّلة.');
    expect(words('pregnancy')).toContain('غير مسجّل.');
    expect(reviewed()).toBe('لم يُراجَع بعد');
  });

  it('what the patient said in the app is told as theirs, and records nothing (A-11b criterion 27)', async () => {
    const at = '2026-12-20T09:00:00.000Z';
    const patientSays = { allergies: 'none', chronic: 'unknown', medicines: null, at } as const;
    const api = recordApi('doctor');
    api.answers[HISTORY_API] = () => json(200, { ...NOTHING, patientSays });
    api.answers[ALERTS_API] = () =>
      json(200, alerts([{ ...NOT_RECORDED, source: 'self_reported' }]));
    await openPage(api, `${CHART_PAGE}?tab=history`);
    expect(words('allergy')).toContain('ذكر المريض: لا يوجد. من تطبيقه في 20/12/2026');
    expect(words('allergy')).toContain('لم يُسأل بعد');
    expect(hasButton(card('allergy'), 'لا حساسية معروفة')).toBe(true);
    expect(words('chronic')).toContain('ذكر المريض: لا يعرف');
    expect(words('medication')).not.toContain('ذكر المريض');
    expect(document.body.textContent).toContain('لم تُسجَّل الحساسية · ذكر المريض: لا يوجد');
  });

  it('a man’s chart has no pregnancy card', async () => {
    const api = recordApi('doctor', { sex: 'male' });
    api.answers[HISTORY_API] = () => json(200, NOTHING);
    await openPage(api, `${CHART_PAGE}?tab=history`);
    expect(document.querySelector('[data-testid="history-pregnancy"]')).toBeNull();
    expect(words('notes')).toContain('لا ملاحظات.');
  });

  it('support reads it and changes nothing', async () => {
    const items = history().items.map((item) => ({ ...item, allowed: [] }));
    await openHistory(history({ items, allowed: [] }), 'support');
    expect(words('allergy')).toContain('بنسلين');
    expect(hasButton(document, 'حساسية جديدة')).toBe(false);
    expect(hasButton(document, 'راجعتُه اليوم')).toBe(false);
    expect(hasButton(document, 'خيارات بنسلين')).toBe(false);
    // What was changed is still there to read.
    expect(hasButton(document, 'خيارات وارفارين')).toBe(true);
  });

  it('without an answer it says so, and tries again', async () => {
    const api = recordApi();
    api.answers[HISTORY_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, `${CHART_PAGE}?tab=history`);
    expect(one('[data-testid="record-failed"]').textContent).toContain('تعذّر تحميل التاريخ');
    api.answers[HISTORY_API] = () => json(200, history());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(60);
    expect(words('allergy')).toContain('بنسلين');
  });

  it('a chart restored while it is open is changed again without opening it anew', async () => {
    const api = recordApi('doctor', {
      state: 'archived',
      archivedAt: '2026-09-02T08:00:00.000Z',
      archivedByName: AIDE,
      allowed: { edit: false, archive: false, restore: true, merge: false, readLog: false },
    });
    api.answers[HISTORY_API] = () => json(200, history({ allowed: [] }));
    api.answers[`/api/patients/${PATIENT}/restore`] = () => json(200, chart());
    await openPage(api, `${CHART_PAGE}?tab=history`);
    expect(hasButton(document, 'حساسية جديدة')).toBe(false);
    api.answers[HISTORY_API] = () => json(200, history());
    await click(buttonNamed(document, 'استعادة الملف'));
    await flush(40);
    await click(buttonNamed(one('[role="alertdialog"]'), 'استعادة الملف'));
    await flush(80);
    expect(hasButton(document, 'حساسية جديدة')).toBe(true);
  });

  it('without a connection it is read only', async () => {
    await openHistory();
    await act(async () => {
      onlineManager.setOnline(false);
      window.dispatchEvent(new Event('offline'));
      await Promise.resolve();
    });
    expect(one('[data-testid="history"]').textContent).toContain('تعديله يحتاج اتصالًا');
    expect(buttonNamed(document, 'حساسية جديدة').disabled).toBe(true);
    expect(buttonNamed(document, 'راجعتُه اليوم').disabled).toBe(true);
    expect(buttonNamed(document, 'أكّد: فيتامين د').disabled).toBe(true);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });
  });
});

describe('changed in place', () => {
  it('«لا حساسية معروفة» is recorded, and the chips are read again but not the history', async () => {
    const api = await openHistory(NOTHING);
    api.answers[`${HISTORY_API}/no-known-allergy`] = () => json(200, NONE_KNOWN);
    await click(buttonNamed(card('allergy'), 'لا حساسية معروفة'));
    await flush(80);
    expect(words('allergy')).toContain(
      `سجّلها ${NONE_KNOWN.noKnownAllergy.byName ?? ''} 23/12/2026`,
    );
    expect(toasts()).toContain('سُجّلت «لا حساسية معروفة»');
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(2);
    expect(callsTo(api, `GET ${HISTORY_API}`)).toBe(1);
  });

  it('an allergy recorded meanwhile refuses it, and is shown', async () => {
    const api = await openHistory(NOTHING);
    api.answers[`${HISTORY_API}/no-known-allergy`] = () => errorAnswer(409, 'allergies_recorded');
    api.answers[HISTORY_API] = () => json(200, history());
    api.answers[ALERTS_API] = () => json(200, alerts([{ ...CHIP, label: 'سلفا' }]));
    await click(buttonNamed(card('allergy'), 'لا حساسية معروفة'));
    await flush(80);
    expect(toasts()).toContain('في الملف حساسية قائمة');
    expect(words('allergy')).toContain('بنسلين');
    // The chips above it never contradict the list.
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(2);
    expect(one('[data-testid="chart-alerts"]').textContent).toContain('سلفا');
  });

  it('a read still on its way does not undo a later answer', async () => {
    const api = await openHistory();
    api.answers[`/api${itemPath(APPENDIX)}`] = () => errorAnswer(409, 'stale');
    let slow: (answer: Response) => void = () => undefined;
    api.answers[HISTORY_API] = () =>
      new Promise<Response>((resolve) => {
        slow = resolve;
      });
    await choose('خيارات استئصال زائدة', FLAG);
    const confirmed = { byName: AIDE, at: '2026-12-23T08:00:00.000Z' };
    const after = { ...VITAMIN, confirmed, version: 2 };
    api.answers[`/api${itemPath(VITAMIN, '/confirm')}`] = () => json(200, after);
    const old = slow;
    api.answers[HISTORY_API] = () => json(200, history({ items: [APPENDIX, after] }));
    await click(buttonNamed(document, 'أكّد: فيتامين د'));
    old(json(200, history()));
    await flush(80);
    expect(row(VITAMIN).textContent).toContain(`أكّده ${AIDE}`);
  });

  it('«راجعتُه اليوم» names who and when', async () => {
    const api = await openHistory();
    api.answers[`${HISTORY_API}/reviewed`] = () => json(200, REVIEWED);
    await click(buttonNamed(document, 'راجعتُه اليوم'));
    await flush(60);
    expect(reviewed()).toBe(`راجعه ${REVIEWED.reviewed.byName ?? ''} 23/12/2026`);
    // Done is said in its place, not asked again.
    expect(hasButton(document, 'راجعتُه اليوم')).toBe(false);
    expect(one('[data-testid="history"]').textContent).toContain('رُوجع اليوم');
    // No chip says it.
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(1);
  });

  it('«أكّده» on what the patient said', async () => {
    const api = await openHistory();
    const confirmed = { byName: 'د. هالة مراد', at: '2026-12-23T08:00:00.000Z' };
    api.answers[`/api${itemPath(VITAMIN, '/confirm')}`] = () =>
      json(200, { ...VITAMIN, confirmed, allowed: ['edit_history', 'end_history'], version: 2 });
    await click(buttonNamed(document, 'أكّد: فيتامين د'));
    await flush(60);
    expect(bodiesOf(api, itemPath(VITAMIN, '/confirm'))).toEqual([{ expectVersion: 1 }]);
    expect(row(VITAMIN).textContent).toContain('أكّده د. هالة مراد 23/12/2026');
    expect(hasButton(document, 'أكّد: فيتامين د')).toBe(false);
  });

  it('«تنبيه أعلى الشاشات» on and off from the menu', async () => {
    const api = await openHistory();
    api.answers[`/api${itemPath(APPENDIX)}`] = () =>
      json(200, { ...APPENDIX, flagged: true, version: 2 });
    await choose('خيارات استئصال زائدة', FLAG);
    expect(bodiesOf(api, itemPath(APPENDIX))).toEqual([{ expectVersion: 1, flagged: true }]);
    expect(row(APPENDIX).textContent).toContain('تنبيه');
    // An allergy is a chip by itself.
    await click(buttonNamed(document, 'خيارات بنسلين'));
    await flush(40);
    expect(document.querySelector('[role="menu"]')?.textContent).not.toContain('تنبيه');
  });

  it('one changed elsewhere is said and read again', async () => {
    const api = await openHistory();
    api.answers[`/api${itemPath(APPENDIX)}`] = () => errorAnswer(409, 'stale');
    await choose('خيارات استئصال زائدة', FLAG);
    expect(toasts()).toContain('تغيّر هذا البند من جهاز آخر');
    expect(callsTo(api, `GET ${HISTORY_API}`)).toBe(2);
  });

  it('«سجل التعديل» is read when asked: what it was, and by whom', async () => {
    const api = await openHistory();
    api.answers[`/api${itemPath(WARFARIN, '/revisions')}`] = () => json(200, REVISIONS);
    await choose('خيارات وارفارين', 'سجل التعديل');
    const [now, before] = [...one('[data-testid="history-revisions"]').children];
    expect(now?.textContent).toContain('الآن وارفارين · حبة مساءً');
    expect(now?.textContent).toContain('عضو سابق 01/11/2026 12:00');
    expect(before?.querySelector('s')?.textContent).toContain('نصف حبة');
    await choose('خيارات وارفارين', 'أخفِ سجل التعديل');
    expect(document.querySelector('[data-testid="history-revisions"]')).toBeNull();
  });
});

describe('«لم يعد قائمًا»', () => {
  const end = `/api${itemPath(PENICILLIN, '/end')}`;

  it('needs a reason, keeps the item with it, and leaves the alerts', async () => {
    const api = await openHistory();
    await choose('خيارات بنسلين', ENDED);
    await click(buttonNamed(dialog(), 'أنهِ البند'));
    expect(dialog().textContent).toContain('اكتب السبب.');
    expect(bodiesOf(api, itemPath(PENICILLIN, '/end'))).toHaveLength(0);
    await type(field(dialog(), 'السبب'), 'تبيّن أنها ليست حساسية');
    api.answers[end] = () =>
      json(200, {
        ...PENICILLIN,
        version: 2,
        allowed: [],
        ended: { on: '2026-12-23', reason: 'تبيّن أنها ليست حساسية', byName: 'د. هالة مراد' },
      });
    await click(buttonNamed(dialog(), 'أنهِ البند'));
    await flush(120);
    const [body] = bodiesOf(api, itemPath(PENICILLIN, '/end'));
    expect(EndHistoryItemRequest.safeParse(body).success).toBe(true);
    expect(noDialog()).toBe(true);
    expect(row(PENICILLIN).textContent).toContain('تبيّن أنها ليست حساسية');
    // Asked and ended is not asked: the card offers the statement again.
    expect(hasButton(card('allergy'), 'لا حساسية معروفة')).toBe(true);
    expect(words('allergy')).toContain('لا حساسية قائمة الآن');
    expect(words('allergy')).not.toContain('لم يُسأل بعد');
    expect(card('allergy').querySelector('h3')?.textContent).toBe('لم تعد قائمة');
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(2);
  });

  it('changed elsewhere: what was typed stays', async () => {
    const api = await openHistory();
    await choose('خيارات بنسلين', ENDED);
    await type(field(dialog(), 'السبب'), 'خطأ في الإدخال');
    api.answers[end] = () => errorAnswer(409, 'stale');
    api.answers[HISTORY_API] = () => json(200, history({ items: [{ ...PENICILLIN, version: 3 }] }));
    await click(buttonNamed(dialog(), 'أنهِ البند'));
    await flush(80);
    expect(dialog().textContent).toContain('غيّره شخص آخر قبلك');
    expect(field(dialog(), 'السبب').value).toBe('خطأ في الإدخال');
    await click(buttonNamed(dialog(), 'أنهِ البند'));
    await flush(60);
    expect(bodiesOf(api, itemPath(PENICILLIN, '/end')).at(-1)).toMatchObject({ expectVersion: 3 });
  });
});
