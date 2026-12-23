// Slice A-07-11: «عباراتي» (`A07Phrases`; spec A-07 criteria 31, 62): one's own phrases by section
// in one's own order or by use, searched, written, changed, moved, deleted with «تراجع», the
// platform's hidden and shown, the limit, the empty section, offline, and who has none.
import { afterEach, describe, expect, it } from 'vitest';
import { goOffline } from './a04s-support.ts';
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
  book,
  callsTo,
  choose,
  FLUIDS,
  PHRASES_PAGE,
  PRESSURE,
  phrase,
} from './a07-visit-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const mineCard = () => one('[data-testid="phrases-mine"]');
const rows = () => [...mineCard().querySelectorAll('li')].map((li) => li.textContent);
const tab = async (name: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
    t.textContent.startsWith(name),
  );
  if (!found) throw new Error(`no tab ${name}`);
  await click(found);
  await flush(30);
};
const pick = async (name: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[role="radio"], button')].find(
    (r) => (r.closest('label')?.textContent ?? r.textContent).trim() === name,
  );
  if (!found) throw new Error(`no choice ${name}`);
  await click(found);
};

let online: (() => Promise<void>) | undefined;
afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
});

async function openPlan(api = a07Api()) {
  await openPage(api, PHRASES_PAGE);
  await tab('الخطة');
  return api;
}

describe('«عباراتي»', () => {
  it('lists a section’s own phrases, then the platform’s with its version', async () => {
    await openPlan();
    expect(document.querySelector('h1')?.textContent).toBe('عباراتي');
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toContain(PRESSURE.text);
    expect(rows()[0]).toContain('استُعملت 35 مرة');
    const platform = one('[data-testid="phrases-platform"]').textContent;
    expect(platform).toContain('2026.1');
    expect(platform).toContain('خافض حرارة عند اللزوم');
  });

  it('moves one in one’s own order, not in the order of use', async () => {
    const api = await openPlan();
    api.answers['/api/me/phrases/order'] = () => json(200, { ids: [FLUIDS.id, PRESSURE.id] });
    await click(buttonNamed(document, `أعلى: ${FLUIDS.text}`));
    await flush(40);
    expect(rows()[0]).toContain(FLUIDS.text);
    expect(bodiesOf(api, '/me/phrases/order')).toEqual([
      { linkId: 'plan', ids: [FLUIDS.id, PRESSURE.id] },
    ]);
    await pick('الأكثر استعمالًا');
    await flush(30);
    expect(rows()[0]).toContain(FLUIDS.text);
    expect(buttonNamed(document, `أسفل: ${FLUIDS.text}`).disabled).toBe(true);
  });

  it('reads the list again when the order was not saved', async () => {
    const api = await openPlan();
    api.answers['/api/me/phrases/order'] = () => errorAnswer(503, 'unavailable');
    await click(buttonNamed(document, `أعلى: ${FLUIDS.text}`));
    await flush(80);
    expect(toasts()).toContain('لم يُحفظ الترتيب');
    expect(rows()[0]).toContain(PRESSURE.text);
  });

  it('searches the words however they are written', async () => {
    await openPlan();
    await type(field(document.body, 'ابحث في عباراتك'), 'دافئه');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain(FLUIDS.text);
    await type(field(document.body, 'ابحث في عباراتك'), 'كسر');
    expect(mineCard().textContent).toContain('لا عبارة فيها «كسر»');
  });

  it('writes a new one, and says when it is there already', async () => {
    const api = await openPlan();
    await click(buttonNamed(document, 'عبارة جديدة'));
    await flush(30);
    await click(buttonNamed(document, 'احفظ في عباراتي'));
    expect(document.body.textContent).toContain('اكتب نص العبارة.');
    await type(field(document.body, 'النص'), FLUIDS.text);
    const read = api.answers['/api/me/phrases'];
    api.answers['/api/me/phrases'] = (body, url) =>
      body === undefined && read ? read(body, url) : errorAnswer(409, 'duplicate_phrase');
    await click(buttonNamed(document, 'احفظ في عباراتي'));
    await flush(60);
    expect(document.body.textContent).toContain('هذه العبارة في «الخطة» من قبل.');
    api.answers['/api/me/phrases'] = (body, url) =>
      body === undefined && read ? read(body, url) : json(200, phrase(9));
    await type(field(document.body, 'النص'), 'راحة ثلاثة أيام.');
    await click(buttonNamed(document, 'احفظ في عباراتي'));
    await flush(60);
    expect(bodiesOf(api, '/me/phrases').at(-1)).toEqual({
      linkId: 'plan',
      label: null,
      text: 'راحة ثلاثة أيام.',
    });
    expect(toasts()).toContain('حُفظت في عباراتي');
    expect(hasButton(document, 'احفظ في عباراتي')).toBe(false);
  });

  it('changes one over the version it was read at', async () => {
    const api = await openPlan();
    const path = `/me/phrases/${PRESSURE.id}`;
    api.answers[`/api${path}`] = () => json(200, PRESSURE);
    await choose('خيارات: قياس الضغط', 'تعديل');
    await type(field(document.body, 'النص'), 'إعادة قياس الضغط بعد أسبوع.');
    await click(buttonNamed(document, 'احفظ'));
    await flush(60);
    expect(bodiesOf(api, path)).toEqual([
      {
        expectVersion: 1,
        label: 'قياس الضغط',
        text: 'إعادة قياس الضغط بعد أسبوع.',
        linkId: 'plan',
      },
    ]);
  });

  it('deletes one after asking, and gives it back', async () => {
    const api = await openPlan();
    const path = `/api/me/phrases/${PRESSURE.id}`;
    api.answers[path] = () => new Response(null, { status: 204 });
    api.answers[`${path}/restore`] = () => json(200, PRESSURE);
    await choose('خيارات: قياس الضغط', 'حذف');
    expect(dialog().textContent).toContain('حذف «قياس الضغط»؟');
    await click(buttonNamed(dialog(), 'احذف العبارة'));
    await flush(80);
    expect(callsTo(api, `DELETE ${path}`)).toBe(1);
    expect(rows()).toHaveLength(1);
    await click(buttonNamed(document, 'تراجع'));
    await flush(80);
    expect(callsTo(api, `POST ${path}/restore`)).toBe(1);
    expect(rows()).toHaveLength(2);
  });

  it('hides one of the platform’s and shows it again', async () => {
    const api = await openPlan();
    const path = '/api/me/phrases/platform/plan-1/hidden';
    api.answers[path] = () => new Response(null, { status: 204 });
    await click(buttonNamed(document, 'أخفِ «خافض حرارة عند اللزوم»'));
    await flush(60);
    expect(callsTo(api, `PUT ${path}`)).toBe(1);
    expect(one('[data-testid="phrases-platform"]').textContent).toContain('مخفية');
    await click(buttonNamed(document, 'أظهِر «خافض حرارة عند اللزوم»'));
    await flush(60);
    expect(callsTo(api, `DELETE ${path}`)).toBe(1);
  });

  it('says when a section is full, and when it is empty', async () => {
    const api = a07Api();
    const full = book();
    api.answers['/api/me/phrases'] = () =>
      json(200, {
        ...full,
        sections: full.sections.map((s) => (s.linkId === 'plan' ? { ...s, limit: 2 } : s)),
      });
    await openPlan(api);
    expect(mineCard().textContent).toContain('2 عبارة في هذا القسم، وهو الحد');
    await tab('الفحص');
    expect(mineCard().textContent).toContain('لا عبارات لك في «الفحص»');
  });

  it('is read only offline', async () => {
    await openPlan();
    online = await goOffline();
    expect(mineCard().textContent).toContain('حفظ العبارات وتعديلها يحتاج اتصالًا');
    expect(buttonNamed(document, 'عبارة جديدة').disabled).toBe(true);
    expect(buttonNamed(document, `أعلى: ${FLUIDS.text}`).disabled).toBe(true);
  });

  it('is for doctors, and says when it was not read', async () => {
    const api = a07Api('assistant');
    await openPage(api, PHRASES_PAGE);
    expect(document.body.textContent).toContain('«عباراتي» للأطباء');
    expect(callsTo(api, 'GET /api/me/phrases')).toBe(0);
    await closePage();
    const failing = a07Api();
    failing.answers['/api/me/phrases'] = () => errorAnswer(503, 'unavailable');
    await openPage(failing, PHRASES_PAGE);
    expect(document.body.textContent).toContain('تعذّر تحميل عباراتك');
    expect(hasButton(document, 'إعادة المحاولة')).toBe(true);
  });
});
