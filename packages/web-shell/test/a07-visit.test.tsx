// Slice A-07-11: «الزيارة» (`A07Visit`; spec A-07 criteria 1–7, 19, 29–35): one's own draft with
// what the chart says beside it, the note saved by itself with its state in words, phrases and the
// last visit's text, a conflict that keeps both, signing asked once and refused with the reason,
// «التالي» from the visit, and leaving with unsaved text. The visit read by others and the pages
// without one: a07-visit-read.test.tsx.
import { afterEach, describe, expect, it } from 'vitest';
import { goOffline } from './a04s-support.ts';
import { at, call, FIRST, IN_ROOM, IN_ROOM_NAME, Q_SAMER, samerCard } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  mine,
  noDialog,
  one,
  openPage,
  routerOf,
  toasts,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import {
  ADDENDUM,
  a07Api,
  COMPLAINT,
  callsTo,
  choose,
  FLUIDS,
  NOTE_API,
  noteField,
  PRESSURE,
  savedNote,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  visit,
  WRITTEN,
} from './a07-visit-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const DEBOUNCE = 1700;
const page = () => one('[data-testid="visit"]');
const state = () => one('[data-testid="save-state"]');
const SIGN = `${VISIT_API}/sign`;
const NOTE = `/clinical/visits/${VISIT_ID}/note`;
const NEXT = `/api/queue/${Q_SAMER}/next`;

interface Saved {
  commandId: string;
  sections: { linkId: string; text: string; baseVersion: number; copiedFrom?: string | null }[];
}
const saves = (api: FakeApi) => bodiesOf(api, NOTE) as Saved[];
const typed = (element: HTMLTextAreaElement, words: string) =>
  type(element as unknown as HTMLInputElement, words);

let online: (() => Promise<void>) | undefined;
afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
});

describe('one’s own draft', () => {
  it('shows who, the alerts, the note and what the chart says beside it', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    const shown = page().textContent;
    expect(document.querySelector('h1')?.textContent).toContain(IN_ROOM_NAME);
    expect(shown).toContain('مسودة');
    expect(shown).toContain('34 سنة');
    expect(shown).toContain('بنسلين');
    expect(noteField('الشكوى الرئيسية').value).toBe(COMPLAINT);
    expect(shown).toContain('سبب الزيارة من الاستقبال: «ألم حلق وحرارة»');
    expect(shown).toContain('لينا سعيد');
    expect(shown).toContain('130');
    // Own phrases first, by their short names.
    const planned = () => noteField('الخطة').closest('[role="group"]')?.textContent ?? '';
    // They come with their own read, later than the visit on a busy machine.
    await until(() => planned().includes('قياس الضغط'), 'the phrases');
    const plan = planned();
    expect(plan.indexOf('قياس الضغط')).toBeGreaterThan(-1);
    expect(plan.indexOf('خافض حرارة')).toBeGreaterThan(plan.indexOf(FLUIDS.text));
    expect(hasButton(document, 'توقيع')).toBe(true);
    // Each read of a visit is audited: once is enough.
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(1);
    expect(document.title).not.toContain(IN_ROOM_NAME);
  });

  it('saves what is written by itself, and reads the visit no second time', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الفحص'), 'الحلق محتقن.');
    expect(callsTo(api, `PUT ${NOTE_API}`)).toBe(0);
    await flush(DEBOUNCE);
    expect(saves(api).map((b) => b.sections)).toEqual([
      [{ linkId: 'examination', text: 'الحلق محتقن.', baseVersion: 0 }],
    ]);
    expect(state().dataset['state']).toBe('saved');
    expect(state().textContent).toContain('محفوظ 10:48');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(1);
  });

  it('puts a phrase in the section and counts it', async () => {
    const api = a07Api();
    const used = `/me/phrases/${PRESSURE.id}/used`;
    api.answers[`/api${used}`] = () => json(200, { useCount: 36 });
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'قياس الضغط'));
    expect(noteField('الخطة').value).toBe(PRESSURE.text);
    expect(bodiesOf(api, used)).toHaveLength(1);
  });

  it('keeps the selected words as a phrase', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    const field = noteField('الشكوى الرئيسية');
    field.focus();
    field.setSelectionRange(0, 10);
    await choose('عباراتي', 'احفظ النص المحدد');
    const keep = dialog();
    expect(keep.textContent).toContain('احذف منها أي شيء يخص هذا المريض');
    api.answers['/api/me/phrases'] = () => json(200, PRESSURE);
    await click(buttonNamed(keep, 'احفظ في عباراتي'));
    await flush(80);
    expect(bodiesOf(api, '/me/phrases')).toEqual([
      { linkId: 'chief_complaint', label: null, text: COMPLAINT.slice(0, 10).trim() },
    ]);
    expect(toasts()).toContain('حُفظت في عباراتي');
  });

  it('copies the last visit’s text with its mark, which an edit takes away', async () => {
    const api = a07Api();
    const copiedFrom = { visitId: ADDENDUM.id, doctorName: 'د. سامر', signedAt: at('08:00') };
    api.answers[`${VISIT_API}/previous-section/examination`] = () =>
      json(200, { text: 'الفحص طبيعي.', copiedFrom });
    api.answers[`${VISIT_API}/previous-section/plan`] = () => errorAnswer(404, 'no_previous');
    await openPage(api, VISIT_PAGE);
    const copies = () =>
      [...document.querySelectorAll('button')].filter((b) =>
        b.textContent.includes('نفس الزيارة السابقة'),
      );
    // Never for the chief complaint.
    expect(copies()).toHaveLength(5);
    const examination = () => noteField('الفحص').closest<HTMLElement>('[role="group"]');
    await click(buttonNamed(examination() ?? document, 'نفس الزيارة السابقة'));
    await flush(30);
    expect(noteField('الفحص').value).toBe('الفحص طبيعي.');
    expect(examination()?.textContent).toContain('منسوخ من زيارة');
    await typed(noteField('الفحص'), 'الفحص طبيعي عدا الحلق.');
    expect(examination()?.textContent).not.toContain('منسوخ من زيارة');
    const plan = noteField('الخطة').closest<HTMLElement>('[role="group"]');
    await click(buttonNamed(plan ?? document, 'نفس الزيارة السابقة'));
    await flush(30);
    expect(toasts()).toContain('لا نص لقسم «الخطة» في الزيارة السابقة');
    expect(copies()).toHaveLength(4);
  });

  it('keeps both texts of a conflict until one is chosen', async () => {
    const api = a07Api();
    let first = true;
    api.answers[NOTE_API] = (body) => {
      if (!first) return json(200, savedNote(body, 5));
      first = false;
      return errorAnswer(409, 'stale_visit', {
        savedSections: [],
        conflicts: [
          {
            linkId: 'plan',
            server: {
              text: 'نص اللوح',
              version: 2,
              savedAt: at('10:47'),
              byName: 'د. سامر',
              dentalRecords: [],
            },
          },
        ],
      });
    };
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'نصّي');
    await flush(DEBOUNCE);
    expect(one('[data-testid="visit-conflict"]').textContent).toContain('«الخطة»');
    const both = one('[data-testid="conflict-plan"]');
    expect(both.textContent).toContain('نصّي');
    expect(both.textContent).toContain('نص اللوح');
    expect(buttonNamed(document, 'توقيع').disabled).toBe(true);
    await click(buttonNamed(both, 'أبقِ نصّي في «الخطة»'));
    await flush(60);
    expect(saves(api)[1]?.sections).toEqual([{ linkId: 'plan', text: 'نصّي', baseVersion: 2 }]);
    expect(document.querySelector('[data-testid="visit-conflict"]')).toBeNull();
    expect(noteField('الخطة').value).toBe('نصّي');
  });

  it('keeps what is written offline and sends it once back', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    online = await goOffline();
    expect(page().textContent).toContain('أبقِ هذه الصفحة مفتوحة');
    expect(buttonNamed(document, 'توقيع').disabled).toBe(true);
    api.answers[NOTE_API] = () => Promise.reject(new TypeError('network'));
    await typed(noteField('الخطة'), 'راحة');
    await flush(DEBOUNCE);
    expect(state().textContent).toContain('لم يُحفظ بعد');
    api.answers[NOTE_API] = (body) => json(200, savedNote(body));
    await online();
    online = undefined;
    await flush(200);
    expect(state().dataset['state']).toBe('saved');
    expect(saves(api).at(-1)?.sections[0]?.text).toBe('راحة');
  });

  it('signed on another device: reads it, and keeps the unsaved words on the page', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    api.answers[NOTE_API] = () => errorAnswer(409, 'visit_signed');
    api.answers[VISIT_API] = () => json(200, signedVisit());
    await typed(noteField('الخطة'), 'راحة');
    await flush(DEBOUNCE);
    // The refusal is said at once; who signed is known when the visit is read again.
    await until(() => page().dataset['state'] === 'signed', 'the visit read again');
    expect(one('[data-testid="visit-refused"]').textContent).toContain('وُقّعت الزيارة على جهاز آخر');
    const left = one('[data-testid="visit-unsaved"]').textContent;
    expect(left).toContain('راحة');
    expect(left).not.toContain(COMPLAINT);
    expect(page().dataset['state']).toBe('signed');
    expect(document.querySelector('textarea')).toBeNull();
  });
});

describe('«توقيع»', () => {
  it('locks nothing that is not on the screen: no word goes in while it is asked', async () => {
    const api = a07Api();
    let answer: (response: Response) => void = () => undefined;
    await openPage(api, VISIT_PAGE);
    api.answers[VISIT_API] = () =>
      new Promise<Response>((resolve) => {
        answer = resolve;
      });
    await click(buttonNamed(document, 'توقيع'));
    await flush(40);
    expect(noteField('الخطة').disabled).toBe(true);
    answer(json(200, visit()));
    await flush(80);
    expect(dialog().textContent).toContain('توقيع زيارة');
    expect(noteField('الخطة').disabled).toBe(true);
    await click(buttonNamed(dialog(), 'رجوع'));
    await flush(60);
    expect(noteField('الخطة').disabled).toBe(false);
  });

  it('waits for a text that is being copied', async () => {
    const api = a07Api();
    const copiedFrom = { visitId: ADDENDUM.id, doctorName: 'د. سامر', signedAt: at('08:00') };
    let answer: (response: Response) => void = () => undefined;
    api.answers[`${VISIT_API}/previous-section/plan`] = () =>
      new Promise<Response>((resolve) => {
        answer = resolve;
      });
    await openPage(api, VISIT_PAGE);
    const plan = noteField('الخطة').closest<HTMLElement>('[role="group"]') ?? document;
    await click(buttonNamed(plan, 'نفس الزيارة السابقة'));
    expect(buttonNamed(document, 'توقيع').disabled).toBe(true);
    // In its place, and not pressed twice.
    expect(buttonNamed(plan, 'نفس الزيارة السابقة').disabled).toBe(true);
    answer(json(200, { text: 'راحة', copiedFrom }));
    await flush(40);
    expect(noteField('الخطة').value).toBe('راحة');
    expect(buttonNamed(document, 'توقيع').disabled).toBe(false);
  });

  it('answered after the page was left, is read again at the next opening', async () => {
    const api = a07Api();
    let answer: (response: Response) => void = () => undefined;
    api.answers[SIGN] = () =>
      new Promise<Response>((resolve) => {
        answer = resolve;
      });
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(120);
    answer(json(200, signedVisit()));
    await flush(60);
    const before = callsTo(api, `GET ${VISIT_API}`);
    void routerOf().navigate({ to: '/visits/$id', params: { id: VISIT_ID } });
    await flush(150);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(before + 1);
  });

  it('saves, reads, asks once with what it locks, and shows the signed visit', async () => {
    const api = a07Api();
    api.answers[SIGN] = () => json(200, signedVisit());
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'راحة');
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    expect(callsTo(api, `PUT ${NOTE_API}`)).toBe(1);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(2);
    expect(dialog().textContent).toContain(`توقيع زيارة ${IN_ROOM_NAME}؟`);
    expect(callsTo(api, `POST ${SIGN}`)).toBe(0);
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    await flush(80);
    expect(api.bodies[SIGN]).toEqual([{ expectVersion: 3, expectServices: 'services-1' }]);
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('وُقّعت الزيارة');
    expect(page().dataset['state']).toBe('signed');
    expect(page().textContent).toContain(COMPLAINT);
    expect(hasButton(document, 'إضافة ملحق')).toBe(true);
  });

  it('does not ask for an empty visit and says what is missing', async () => {
    const empty = WRITTEN.map((s) => ({ ...s, text: '' }));
    const api = a07Api('doctor', visit({ sections: empty, empty: true }));
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(one('[data-testid="sign-problem"]').textContent).toContain('لا شكوى رئيسية ولا تشخيص');
    expect(page().textContent).toContain('لا تُوقَّع زيارة فارغة');
    // Said beside the button too, and the place to write is ready.
    expect(one('[data-testid="visit-bar"]').textContent).toContain('لا شكوى رئيسية ولا تشخيص');
    expect(document.activeElement).toBe(noteField('الشكوى الرئيسية'));
    await typed(noteField('الشكوى الرئيسية'), 'سعال');
    expect(document.querySelector('[data-testid="sign-problem"]')).toBeNull();
  });

  it('keeps the question open without an answer', async () => {
    const api = a07Api();
    api.answers[SIGN] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    await flush(80);
    expect(dialog().textContent).toContain('لم يصل الرد من الخادم');
    expect(page().dataset['state']).toBe('draft');
  });

  it('says that the visit changed meanwhile, and reads it again', async () => {
    const api = a07Api();
    api.answers[SIGN] = () => errorAnswer(409, 'stale');
    await openPage(api, VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(one('[data-testid="sign-problem"]').textContent).toContain('تغيّرت الزيارة قبل توقيعها');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(3);
  });

  it('names the copied sections to be looked at', async () => {
    const copiedFrom = { visitId: ADDENDUM.id, doctorName: 'د. سامر', signedAt: at('08:00') };
    const sections = WRITTEN.map((s) =>
      s.linkId === 'plan' ? { ...s, text: 'راحة', version: 1, copiedFrom } : s,
    );
    await openPage(a07Api('doctor', visit({ sections })), VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await flush(80);
    expect(dialog().textContent).toContain('راجع النص المنسوخ في «الخطة» قبل التوقيع.');
  });
});

describe('«التالي» from the visit', () => {
  it('saves first, calls the next patient and opens their visit', async () => {
    const api = a07Api();
    const after = samerCard({
      version: 8,
      inRoom: {
        ...FIRST,
        status: 'in_room',
        visit: { id: ADDENDUM.id, state: 'draft', hasVitals: false },
      },
      waiting: [],
    });
    api.answers[NEXT] = () => json(200, { card: after, call: call(13), done: IN_ROOM });
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'راحة');
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(120);
    const order = api.calls.filter((c) => c === `PUT ${NOTE_API}` || c === `POST ${NEXT}`);
    expect(order).toEqual([`PUT ${NOTE_API}`, `POST ${NEXT}`]);
    expect(routerOf().state.location.pathname).toBe(`/visits/${ADDENDUM.id}`);
  });

  it('stays in the visit while its text is not saved', async () => {
    const api = a07Api();
    api.answers[NOTE_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'راحة');
    await click(buttonNamed(document, 'التالي: 13'));
    await flush(120);
    expect(callsTo(api, `POST ${NEXT}`)).toBe(0);
    expect(toasts()).toContain('فبقيت الزيارة مفتوحة');
  });

  it('is not there once another patient is in the room', async () => {
    const api = a07Api();
    api.answers['/api/queue/mine'] = () =>
      json(200, mine({ card: samerCard({ inRoom: { ...FIRST, status: 'in_room' } }) }));
    await openPage(api, VISIT_PAGE);
    expect(one('[data-testid="visit-bar"]').textContent).not.toContain('التالي');
    expect(hasButton(document, 'توقيع')).toBe(true);
  });
});

describe('leaving', () => {
  it('saves on the way out', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'راحة');
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(200);
    expect(saves(api)).toHaveLength(1);
    expect(routerOf().state.location.pathname).toBe('/queue/mine');
  });

  it('asks when the text is not saved', async () => {
    const api = a07Api();
    api.answers[NOTE_API] = () => errorAnswer(503, 'unavailable');
    await openPage(api, VISIT_PAGE);
    await typed(noteField('الخطة'), 'راحة');
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(200);
    expect(dialog().textContent).toContain('مغادرة الزيارة قبل حفظ نصّك؟');
    await click(buttonNamed(dialog(), 'البقاء في الزيارة'));
    await flush(60);
    expect(noteField('الخطة').value).toBe('راحة');
    void routerOf().navigate({ to: '/queue/mine' });
    await flush(200);
    await click(buttonNamed(dialog(), 'غادر دون حفظ'));
    await flush(200);
    expect(routerOf().state.location.pathname).toBe('/queue/mine');
  });
});
