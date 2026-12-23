// Slice A-07-13: the editors of «التاريخ المرضي» (`A07History` states `allergy`, `nkaClash`,
// `dupAgent`, `chronic`, `med`, `preg`; spec A-07 criteria 14, 49): one for each type, what each
// refuses, and what was typed staying through every refusal of the server.
import { AddHistoryItemRequest, ChangeHistoryItemRequest } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { radioNamed } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  toasts,
} from './a05d-support.ts';
import {
  ALERTS_API,
  CHRONIC,
  HISTORY,
  HISTORY_API,
  history,
  historyItem,
  itemPath,
  NOTHING,
  openHistory,
  PENICILLIN,
  VITAMIN,
  WARFARIN,
} from './a07-chart-support.ts';
import { found, GASTRITIS, SEARCH_API } from './a07-diagnosis-support.ts';
import { callsTo, choose } from './a07-visit-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const card = (name: string) => one(`[data-testid="history-${name}"]`).textContent;
const add = async (name: string) => {
  await click(buttonNamed(document, name));
  await flush(80);
};
const write = (label: string, value: string) => type(field(dialog(), label), value);
const save = async () => {
  await click(buttonNamed(dialog(), 'احفظ'));
  await flush(120);
};
const pick = async (name: string) => {
  await click(radioNamed(dialog(), name));
};
/** The one body added, which the contract takes. */
const added = (api: FakeApi) => {
  const [body] = bodiesOf(api, HISTORY);
  expect(AddHistoryItemRequest.safeParse(body).error?.issues).toBeUndefined();
  return body;
};
/** The server keeps the addition as `item`. */
const keeps = (api: FakeApi, item: typeof PENICILLIN) => {
  const read = must(api.answers[HISTORY_API], 'the read');
  api.answers[HISTORY_API] = (body, url) =>
    body === undefined ? read(body, url) : json(201, item);
};

describe('an allergy', () => {
  it('from the common agents, with its reaction and severity; the chips are read again', async () => {
    const api = await openHistory(NOTHING);
    await add('حساسية جديدة');
    await write('المادة', 'بن');
    expect(hasButton(dialog(), 'أسبرين')).toBe(false);
    await click(buttonNamed(dialog(), 'بنسلين'));
    expect(field(dialog(), 'المادة').value).toBe('بنسلين');
    await write('التفاعل', 'طفح');
    await pick('شديدة');
    expect(dialog().textContent).toContain('تظهر بالأحمر أول التنبيهات.');
    keeps(api, PENICILLIN);
    await save();
    expect(added(api)).toEqual({
      type: 'allergy',
      agent: 'بنسلين',
      reaction: 'طفح',
      severity: 'severe',
      flagged: false,
    });
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('أُضيف «بنسلين»');
    expect(card('allergy')).toContain('بنسلين · طفحشديدة');
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(2);
    expect(callsTo(api, `GET ${HISTORY_API}`)).toBe(1);
  });

  it('needs its agent; the severity may stay not known', async () => {
    const api = await openHistory(NOTHING);
    await add('حساسية جديدة');
    await save();
    expect(dialog().textContent).toContain('اكتب المادة.');
    expect(bodiesOf(api, HISTORY)).toHaveLength(0);
    await write('المادة', 'لاتكس');
    keeps(api, { ...PENICILLIN, agent: 'لاتكس', severity: null, reaction: null });
    await save();
    expect(added(api)).toEqual({ type: 'allergy', agent: 'لاتكس', flagged: false });
  });

  it('says it ends «لا حساسية معروفة», and does', async () => {
    const api = await openHistory(
      history({ items: [], noKnownAllergy: { since: '2026-10-05', byName: null } }),
    );
    expect(card('allergy')).toContain('سُجّلت 05/10/2026');
    await add('حساسية جديدة');
    expect(dialog().textContent).toContain('الملف يقول «لا حساسية معروفة»:');
    await write('المادة', 'بنسلين');
    keeps(api, PENICILLIN);
    await save();
    expect(card('allergy')).not.toContain('لا حساسية معروفة');
  });

  it('recorded already: said at the field, what was typed kept', async () => {
    const api = await openHistory();
    await add('حساسية جديدة');
    await write('المادة', 'بنسلين');
    await write('التفاعل', 'ضيق نفس');
    api.answers[HISTORY_API] = (body) =>
      body === undefined ? json(200, history()) : errorAnswer(409, 'duplicate_agent');
    await save();
    expect(dialog().textContent).toContain('«بنسلين» في الحساسية من قبل');
    expect(field(dialog(), 'التفاعل').value).toBe('ضيق نفس');
    await write('المادة', 'سلفا');
    expect(dialog().textContent).not.toContain('من قبل');
  });

  it('a lost answer says to look before saving again', async () => {
    const api = await openHistory();
    await add('حساسية جديدة');
    await write('المادة', 'سلفا');
    api.answers[HISTORY_API] = (body) => {
      if (body !== undefined) throw new TypeError('Failed to fetch');
      return json(200, history());
    };
    await save();
    expect(dialog().textContent).toContain('فقد يكون حُفظ');
    expect(field(dialog(), 'المادة').value).toBe('سلفا');
    expect(callsTo(api, `GET ${HISTORY_API}`)).toBe(2);
    // It may have been saved: the chips are asked for again too.
    expect(callsTo(api, `GET ${ALERTS_API}`)).toBe(2);
  });
});

describe('the other types', () => {
  it('a disease from the reviewed list, with its year', async () => {
    const api = await openHistory(NOTHING);
    api.answers[SEARCH_API] = () =>
      json(200, { list: { state: 'live', version: '2026.1' }, items: [found(GASTRITIS)] });
    await add('مرض مزمن جديد');
    await write('المرض', 'معدة');
    await flush(400);
    await click(
      must(
        [...dialog().querySelectorAll('button')].find((b) => b.textContent.includes('K29.7')),
        'the disease',
      ),
    );
    expect(dialog().textContent).toContain('من القائمة');
    await write('منذ سنة (اختياري)', '٢٠١٩');
    keeps(api, CHRONIC);
    await save();
    expect(added(api)).toEqual({
      type: 'chronic',
      code: 'K29.7',
      listVersion: GASTRITIS.listVersion,
      sinceYear: 2019,
      flagged: false,
    });
  });

  it('a disease typed, by an assistant without the search', async () => {
    const api = await openHistory(NOTHING, 'assistant');
    await add('مرض مزمن جديد');
    await write('المرض', 'ربو');
    await flush(400);
    expect(callsTo(api, `POST ${SEARCH_API}`)).toBe(0);
    await write('منذ سنة (اختياري)', '2030');
    await save();
    expect(dialog().textContent).toContain('السنة لا تكون بعد السنة الحالية.');
    await write('منذ سنة (اختياري)', '');
    keeps(api, CHRONIC);
    await save();
    expect(added(api)).toEqual({ type: 'chronic', text: 'ربو', flagged: false });
  });

  it('a medicine; an anticoagulant is a chip without «تنبيه»', async () => {
    const api = await openHistory(NOTHING);
    await add('دواء حالي جديد');
    expect(dialog().textContent).toContain('تنبيه أعلى الشاشات');
    await write('الدواء', 'وارفارين');
    await write('الجرعة', 'حبة مساءً');
    await pick('نعم');
    expect(dialog().textContent).not.toContain('تنبيه أعلى الشاشات');
    keeps(api, WARFARIN);
    await save();
    expect(added(api)).toEqual({
      type: 'medication',
      name: 'وارفارين',
      dose: 'حبة مساءً',
      anticoagulant: true,
      flagged: false,
    });
  });

  it('a social note', async () => {
    const api = await openHistory(NOTHING);
    await add('ملاحظة عائلية أو اجتماعية جديدة');
    await pick('اجتماعي');
    const note = must(dialog().querySelector('textarea'), 'note') as unknown as HTMLInputElement;
    await type(note, 'مدخّن');
    keeps(api, historyItem(9, 'social', { text: 'مدخّن' }));
    await save();
    expect(added(api)).toEqual({ type: 'social', text: 'مدخّن', flagged: false });
    expect(card('notes')).toContain('اجتماعي');
  });

  it('a pregnancy needs its date', async () => {
    const api = await openHistory(NOTHING);
    await add('حمل جديد');
    await save();
    expect(dialog().textContent).toContain('اختر الموعد المتوقع.');
    expect(bodiesOf(api, HISTORY)).toHaveLength(0);
  });
});

describe('a change', () => {
  const path = `/api${itemPath(VITAMIN)}`;
  const edit = async () => {
    const api = await openHistory();
    await choose('خيارات فيتامين د', 'تعديل');
    expect(field(dialog(), 'الدواء').value).toBe('فيتامين د');
    return api;
  };
  const sent = (api: FakeApi) => bodiesOf(api, itemPath(VITAMIN));

  it('sends only what changed; nothing changed closes it', async () => {
    const api = await edit();
    await save();
    expect(noDialog()).toBe(true);
    expect(sent(api)).toHaveLength(0);
    await choose('خيارات فيتامين د', 'تعديل');
    await write('الجرعة', 'حبة أسبوعيًا');
    api.answers[path] = () =>
      json(200, { ...VITAMIN, dose: 'حبة أسبوعيًا', version: 2, revisions: 1 });
    await save();
    expect(sent(api)).toEqual([{ expectVersion: 1, dose: 'حبة أسبوعيًا' }]);
    expect(ChangeHistoryItemRequest.safeParse(sent(api)[0]).success).toBe(true);
    expect(card('medication')).toContain('حبة أسبوعيًا');
  });

  it('changed elsewhere: what it says now is shown, and saving again replaces only that', async () => {
    const api = await edit();
    await write('الجرعة', 'حبة أسبوعيًا');
    const now = { ...VITAMIN, name: 'فيتامين د3', dose: 'قطرات', version: 5 };
    api.answers[path] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-23T08:00:00.000Z', updatedByName: 'لينا سعيد' },
      });
    api.answers[HISTORY_API] = () => json(200, history({ items: [now] }));
    await save();
    expect(dialog().textContent).toContain('عدّل لينا سعيد هذا البند قبلك:');
    expect(dialog().textContent).toContain('فيتامين د3 · قطرات');
    expect(field(dialog(), 'الجرعة').value).toBe('حبة أسبوعيًا');
    api.answers[path] = () => json(200, { ...now, dose: 'حبة أسبوعيًا', version: 6 });
    await save();
    expect(sent(api).at(-1)).toEqual({ expectVersion: 5, dose: 'حبة أسبوعيًا' });
    expect(card('medication')).toContain('فيتامين د3 · حبة أسبوعيًا');
  });

  it('changed elsewhere and not read again: the old words are not given as the new ones', async () => {
    const api = await edit();
    await write('الجرعة', 'حبة أسبوعيًا');
    api.answers[path] = () => errorAnswer(409, 'stale');
    api.answers[HISTORY_API] = () => errorAnswer(503, 'unavailable');
    await save();
    expect(dialog().textContent).toContain('تعذّرت قراءة ما صار عليه');
    expect(dialog().textContent).not.toContain('الآن «');
    expect(field(dialog(), 'الجرعة').value).toBe('حبة أسبوعيًا');
  });

  it('ended elsewhere: it cannot be saved, nor added a second time', async () => {
    const api = await edit();
    await write('الجرعة', 'حبة أسبوعيًا');
    api.answers[path] = () => errorAnswer(409, 'stale');
    const ended = { on: '2026-12-22', reason: 'توقف', byName: null };
    api.answers[HISTORY_API] = () => json(200, history({ items: [{ ...VITAMIN, ended }] }));
    await save();
    expect(dialog().textContent).toContain('لم يعد هذا البند قائمًا');
    expect(buttonNamed(dialog(), 'احفظ').disabled).toBe(true);
  });

  it('an archived chart refuses it in words', async () => {
    const api = await edit();
    await write('الجرعة', 'حبة');
    api.answers[path] = () => errorAnswer(409, 'patient_archived');
    await save();
    expect(dialog().textContent).toContain('هذا الملف مؤرشف أو مدموج');
  });
});
