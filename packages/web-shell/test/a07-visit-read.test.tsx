// Slice A-07-11: «الزيارة» as it is read (`A07Visit`; spec A-07 criteria 1, 20, 28, 29, 38): signed
// with its addenda, another doctor's draft, the assistant and support, an appointment that did not
// go on, a merged file, and the pages of a visit that is loading, missing, not allowed or not
// answered.
import { afterEach, describe, expect, it } from 'vitest';
import { buttonNamed, closePage, hasButton, one, openPage } from './a05d-support.ts';
import {
  ADDENDUM,
  a07Api,
  COMPLAINT,
  callsTo,
  NOTE_API,
  noteField,
  signedVisit,
  VISIT_API,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const page = () => one('[data-testid="visit"]');
const state = () => one('[data-testid="save-state"]');

afterEach(closePage);

describe('a visit that is read', () => {
  it('signed: the original, its addenda below and a mark at the section', async () => {
    await openPage(a07Api('doctor', signedVisit({ addenda: [ADDENDUM], own: false })), VISIT_PAGE);
    const shown = page().textContent;
    expect(shown).toContain('موقّعة');
    expect(one('[data-testid="visit-note"]').textContent).toContain('عليه ملحق: تصحيح');
    expect(one('[data-testid="visit-addenda"]').textContent).toContain(ADDENDUM.text);
    expect(document.querySelector('textarea')).toBeNull();
    expect(hasButton(document, 'توقيع')).toBe(false);
  });

  it('another doctor’s draft: nothing to write, sign or call', async () => {
    const api = a07Api('other', visit({ own: false, allowed: [] }));
    await openPage(api, VISIT_PAGE);
    expect(document.querySelector('textarea')).toBeNull();
    expect(page().textContent).toContain('بعد التوقيع يمكنك إضافة ملحق');
    // What signing needs is said to who can sign.
    expect(one('[data-testid="visit-diagnoses"]').textContent).not.toContain('للتوقيع');
    const bar = one('[data-testid="visit-bar"]');
    expect(bar.querySelector('button')).toBeNull();
    expect(callsTo(api, 'GET /api/me/phrases')).toBe(0);
  });

  it('the assistant and support read only', async () => {
    await openPage(a07Api('assistant', visit({ own: false, allowed: [] })), VISIT_PAGE);
    expect(document.querySelector('textarea')).toBeNull();
    expect(page().textContent).not.toContain('بعد التوقيع يمكنك');
    await closePage();
    const shown = visit({ own: false, allowed: [], supportSession: true });
    await openPage(a07Api('support', shown), VISIT_PAGE);
    expect(document.querySelector('textarea')).toBeNull();
    expect(state().textContent).toContain('للقراءة');
  });

  it('a cancelled appointment, no appointment and a merged file say so', async () => {
    const base = visit();
    const appointment = base.appointment && { ...base.appointment, state: 'cancelled' as const };
    await openPage(a07Api('doctor', visit({ appointment })), VISIT_PAGE);
    expect(page().textContent).toContain('أُلغي الموعد بعد بدء الزيارة');
    await closePage();
    const patient = { ...base.patient, mergedInto: { id: ADDENDUM.id, fileNumber: 1043 } };
    await openPage(a07Api('doctor', visit({ appointment: null, patient })), VISIT_PAGE);
    expect(page().textContent).toContain('بدون موعد');
    expect(page().textContent).toContain('1043');
  });
});

describe('without a visit to show', () => {
  it('no longer the member’s to see: only their own unsaved words stay', async () => {
    const api = a07Api();
    await openPage(api, VISIT_PAGE);
    api.answers[NOTE_API] = () => errorAnswer(403, 'forbidden');
    api.answers[VISIT_API] = () => errorAnswer(403, 'forbidden');
    await type(noteField('الخطة') as unknown as HTMLInputElement, 'راحة');
    await flush(1700);
    expect(document.querySelector('h1')?.textContent).toBe('محتوى الزيارة للطبيب والمساعدة');
    expect(document.body.textContent).not.toContain(COMPLAINT);
    expect(document.body.textContent).not.toContain('بنسلين');
    expect(one('[data-testid="visit-unsaved"]').textContent).toContain('راحة');
  });

  it.each([
    [404, 'not_found', 'لا زيارة هنا'],
    [403, 'forbidden', 'محتوى الزيارة للطبيب والمساعدة'],
    [503, 'unavailable', 'تعذّر فتح الزيارة'],
  ])('%i says which', async (status, code, title) => {
    const api = a07Api();
    api.answers[VISIT_API] = () => errorAnswer(status, code);
    await openPage(api, VISIT_PAGE);
    expect(document.querySelector('h1')?.textContent).toBe(title);
    if (status !== 503) return;
    api.answers[VISIT_API] = () => json(200, visit());
    await click(buttonNamed(document, 'إعادة المحاولة'));
    await flush(80);
    expect(page().dataset['state']).toBe('draft');
  });

  it('says that it is opening', async () => {
    const api = a07Api();
    api.answers[VISIT_API] = () => new Promise(() => undefined);
    await openPage(api, VISIT_PAGE);
    expect(document.body.textContent).toContain('جارٍ فتح الزيارة');
  });
});
