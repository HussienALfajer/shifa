// Slice A-03-09: «المرضى», as the owner approved `A03Search` on 2026-11-27 — the page line from
// `GET /patients/count`, the box (the term in the body only), results with why each matched and
// the matched words heavier (improvement 1), «فتحتها مؤخرًا» under the empty box (improvement 2),
// the owner's archived switch, «مريض جديد» from `permissions[]`, and every empty, short, many,
// rate-limited and error state; "my patients only" told from `limitedToMyPatients`.
import { afterEach, describe, expect, it } from 'vitest';
import {
  card,
  control,
  HOLDER,
  ID,
  must,
  national,
  open,
  PHONE,
  patientsApi,
  press,
  REEM,
  result,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const SEARCH = '/api/patients/search';
const BOX = 'ابحث عن مريض';

async function search(term: string, api = patientsApi()) {
  shown = await open(api, '/patients');
  await typeInto(control(shown.container, BOX), term);
  await flush(450);
  return shown;
}

describe('«المرضى» search (A03Search)', () => {
  it('heads the page with the count and lists results with their reason and matched words', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () =>
      json(200, {
        results: [
          result(43, REEM, { familySize: 4 }),
          result(12, HOLDER, { matchedBy: 'name_order', matchedParts: [1], sex: 'male' }),
        ],
        truncated: false,
        limitedToMyPatients: false,
      });
    const { container } = await search('ريم احمد', api);
    expect(textOf(container)).toContain('المرضى');
    expect(textOf(container)).toContain('1,284');
    // The term travels in the body only (contract: privacy).
    expect(api.bodies[SEARCH]?.at(-1)).toEqual({ term: 'ريم احمد', includeArchived: false });
    expect(api.calls.some((c) => c.includes('ريم'))).toBe(false);
    const list = container.querySelector('[aria-label="نتائج البحث"]');
    expect(list).not.toBeNull();
    const text = textOf(must(list));
    expect(text).toContain(REEM.display);
    expect(text).toContain('1043');
    expect(text).toContain(national(PHONE));
    expect(text).toContain('أنثى · 34 سنة');
    expect(text).toContain('الاسم بترتيب آخر');
    // The matched parts in a heavier weight, never a colour.
    const marked = [...must(list).querySelectorAll('strong, b, [data-match]')].map(
      (m) => m.textContent,
    );
    expect(marked.join(' ')).toContain(REEM.given);
    expect(textOf(container)).toContain('نتيجتان');
  });

  it('never sends a name of one letter, and says why', async () => {
    const api = patientsApi();
    const { container } = await search('ر', api);
    expect(api.bodies[SEARCH]).toBeUndefined();
    expect(textOf(container)).toContain('اكتب حرفين على الأقل');
  });

  it('searches a file number from its first digit', async () => {
    const api = patientsApi();
    await search('7', api);
    expect(api.bodies[SEARCH]?.at(-1)).toMatchObject({ term: '7' });
  });

  it('opens the chart from a result row', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () =>
      json(200, { results: [result(43, REEM)], truncated: false, limitedToMyPatients: false });
    const { container, router } = await search('ريم', api);
    const link = container.querySelector<HTMLAnchorElement>(`a[href="/patients/${ID(43)}"]`);
    expect(link).not.toBeNull();
    await click(must(link));
    await flush(60);
    expect(router.state.location.pathname).toBe(`/patients/${ID(43)}`);
  });

  it('moves from the box into the results with ↓', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () =>
      json(200, {
        results: [result(43, REEM), result(12, HOLDER)],
        truncated: false,
        limitedToMyPatients: false,
      });
    const { container } = await search('ريم', api);
    await press(control(container, BOX), 'ArrowDown');
    expect(document.activeElement?.getAttribute('href')).toBe(`/patients/${ID(43)}`);
  });

  it('tells a merged number with its badge and the number typed', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () =>
      json(200, {
        results: [
          result(43, REEM, { matchedBy: 'file_number', matchedParts: [], mergedFileNumber: 1077 }),
        ],
        truncated: false,
        limitedToMyPatients: false,
      });
    const { container } = await search('1077', api);
    expect(textOf(container)).toContain('مدموج');
    expect(textOf(container)).toContain('الملف 1077 دُمج في هذا الملف');
  });

  it('asks for another word when more than 20 matched', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () =>
      json(200, { results: [result(43, REEM)], truncated: true, limitedToMyPatients: false });
    const { container } = await search('محمد', api);
    expect(textOf(container)).toContain('تظهر أقرب 20 نتيجة فقط');
  });

  it('offers to register the typed words when nothing matched', async () => {
    const { container } = await search('سامر الخطيب');
    expect(textOf(container)).toContain('لا ملف يطابق «سامر الخطيب»');
    await click(button(container, 'تسجيل «سامر الخطيب»'));
    await flush(60);
    const drawer = document.querySelector<HTMLElement>('[data-testid="patient-form"]');
    expect(drawer).not.toBeNull();
    expect(control(must(drawer), 'الاسم').value).toBe('سامر');
    expect(control(must(drawer), 'اسم الأب').value).toBe('الخطيب');
  });

  it('says a burst of searches was refused (429), keeping the term', async () => {
    const api = patientsApi();
    api.answers[SEARCH] = () => errorAnswer(429, 'rate_limited');
    const { container } = await search('ريم', api);
    expect(textOf(container)).toContain('بحثت كثيرًا في وقت قصير');
    expect(control(container, BOX).value).toBe('ريم');
  });

  it('shows «تعذّر البحث» with a retry when the answer is lost', async () => {
    const api = patientsApi();
    let fail = true;
    api.answers[SEARCH] = () =>
      fail
        ? Promise.reject(new TypeError('offline'))
        : json(200, { results: [result(43, REEM)], truncated: false, limitedToMyPatients: false });
    const { container } = await search('ريم', api);
    expect(textOf(container)).toContain('تعذّر البحث');
    fail = false;
    await click(button(container, 'إعادة المحاولة'));
    await flush(60);
    expect(textOf(container)).toContain(REEM.display);
  });

  it('shows «سجّل أول مريض» in a clinic without charts', async () => {
    shown = await open(patientsApi('receptionist', 0), '/patients');
    expect(textOf(shown.container)).toContain('سجّل أول مريض');
  });

  it('lists «فتحتها مؤخرًا» under the empty box', async () => {
    const api = patientsApi();
    api.answers['/api/patients/recent'] = () =>
      json(200, { items: [{ ...card(43, REEM), openedAt: new Date().toISOString() }] });
    shown = await open(api, '/patients');
    const recent = shown.container.querySelector('[aria-label="فتحتها مؤخرًا"]');
    expect(recent).not.toBeNull();
    expect(textOf(must(recent))).toContain(REEM.display);
  });

  it('gives the accountant no «مريض جديد» and no register action', async () => {
    shown = await search('سامر الخطيب', patientsApi('accountant'));
    expect(() => button(must(shown).container, 'مريض جديد')).toThrow();
    expect(textOf(shown.container)).not.toContain('تسجيل «');
  });

  it('lets the owner include archived charts, muted and marked', async () => {
    const api = patientsApi('owner');
    api.answers[SEARCH] = (body) =>
      json(200, {
        results: (body as { includeArchived?: boolean }).includeArchived
          ? [result(43, REEM, { state: 'archived', archivedAt: '2026-09-02T08:00:00.000Z' })]
          : [],
        truncated: false,
        limitedToMyPatients: false,
      });
    const { container } = await search('ريم', api);
    await click(control<HTMLElement>(container, 'مع المؤرشفة'));
    await flush(450);
    expect(api.bodies[SEARCH]?.at(-1)).toEqual({ term: 'ريم', includeArchived: true });
    expect(textOf(container)).toContain('مؤرشف');
    expect(textOf(container)).toContain('02/09/2026');
  });

  it('gives a receptionist no archived switch', async () => {
    shown = await open(patientsApi(), '/patients');
    expect(textOf(shown.container)).not.toContain('مع المؤرشفة');
  });

  it('tells a doctor limited by «مرضاي فقط»', async () => {
    const api = patientsApi('doctor');
    api.answers['/api/patients/count'] = () =>
      json(200, { active: 2, archived: 0, limitedToMyPatients: true });
    shown = await open(api, '/patients');
    expect(textOf(shown.container)).toContain('تظهر لك ملفات مرضاك فقط');
  });

  it('reads as the support session without «مريض جديد»', async () => {
    shown = await open(patientsApi('support'), '/patients');
    expect(() => button(must(shown).container, 'مريض جديد')).toThrow();
    expect(textOf(shown.container)).toContain('للقراءة فقط');
  });

  it('puts «المرضى» in the navigation', async () => {
    shown = await open(patientsApi(), '/');
    const nav = shown.container.querySelector('nav');
    expect(nav?.querySelector('a[href="/patients"]')).not.toBeNull();
  });
});
