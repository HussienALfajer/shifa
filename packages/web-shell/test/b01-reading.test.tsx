// Slice B-01-07, reading and explaining (spec B-01b criteria 1–4, 7–10; design/screens/dental-chart): the
// filter, an old day that is only read, the history of a tooth with its photos, a photo and its teeth,
// and the explanation from the choice to the summary, which writes nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import { attachment } from './a07-files-support.ts';
import { callsTo, VISIT_ID, VISIT_PAGE } from './a07-visit-support.ts';
import {
  choice,
  EARLIER,
  FakeMouth,
  line,
  MOUTH_API,
  nextId,
  pressIn,
  pressTooth,
  recorded,
  sentTeeth,
  take,
  teethApi,
  teethPage,
  toothButton,
} from './b01-teeth-support.ts';
import { click, flush } from './render.tsx';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

async function open(server = recorded(), extra: Parameters<typeof teethApi>[1] = {}) {
  const api = teethApi(server, extra);
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return { api, server };
}
const labelOf = (n: number) => toothButton(n).getAttribute('aria-label') ?? '';
const room = () => one('[data-testid="told-room"]');
const goBack = async () => {
  await pressIn(teethPage(), 'المخطط في تاريخ سابق');
  await pressIn(dialog(), '19/06/2024');
};

describe('the filter', () => {
  it('shows what is there, the plan, or what was done here, and what gives a tooth its shape', async () => {
    await open(recorded().add('filling', 26, { surfaces: ['O'], status: 'done_here' }));
    expect(labelOf(46)).toContain('نخر');
    await choice('الخطة');
    expect(labelOf(46)).not.toContain('نخر');
    expect(labelOf(46)).toContain('تاج');
    expect(labelOf(16)).not.toContain('حشوة');
    // Without it a plan would stand where there is no tooth.
    expect(labelOf(18)).toContain('غير موجود');
    await choice('الموجود');
    expect(labelOf(46)).toContain('نخر');
    expect(labelOf(46)).not.toContain('تاج');
    await choice('عُمل عندنا');
    expect(labelOf(26)).toContain('حشوة');
    expect(labelOf(16)).not.toContain('حشوة');
  });

  it('says when nothing was done here, and never hides what was just recorded', async () => {
    await open();
    await choice('عُمل عندنا');
    expect(teethPage().textContent).toContain('لا علاج مسجّل على أنه عُمل في عيادتنا.');
    await pressTooth(21);
    await take('تاج');
    await flush(60);
    expect(labelOf(21)).toContain('تاج');
  });
});

describe('an old day', () => {
  it('is only read, says what came later, and today comes back as it was', async () => {
    const server = recorded().add('caries', 36, { surfaces: ['O'] }, { visitId: VISIT_ID });
    const { api } = await open(server);
    await pressTooth(46);
    await goBack();
    expect(one('[data-testid="old-day"]').textContent).toContain('19/06/2024');
    expect(line()).toContain('للقراءة فقط');
    expect(labelOf(36)).not.toContain('نخر');
    expect(labelOf(46)).toContain('نخر');
    expect(document.querySelector('[data-slot="item-picker"]')).toBeNull();
    expect(document.querySelector('[data-testid="visit-bar"]')).toBeNull();
    await click(buttonNamed(one('[data-testid="day-bar"]'), 'عد إلى اليوم'));
    expect(labelOf(36)).toContain('نخر');
    expect(document.querySelector('[data-testid="old-day"]')).toBeNull();
    expect(one('[data-testid="visit-bar"]').textContent).toContain('توقيع');
    // The same read serves every day, and nothing was written.
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(1);
    expect(sentTeeth(api)).toEqual([]);
  });

  it('names what stood then and was a mistake', async () => {
    const server = recorded();
    server.put(
      {
        kind: 'mark_wrong',
        recordId: server.idOf('filling', 16),
        wrongReason: 'سن آخر',
      },
      { visitId: VISIT_ID },
    );
    await open(server);
    await goBack();
    // What was wrong is not shown as if it had been there; it is named.
    expect(labelOf(16)).not.toContain('حشوة');
    expect(one('[data-testid="day-bar"]').textContent).toContain('السن 16');
  });
});

describe('the history of a tooth', () => {
  const photo = attachment(3, { teeth: [46], paperDate: EARLIER });

  it('tells what was found and planned by day, with its photos', async () => {
    const server = recorded().add('mobility', 46, {}, { visitId: VISIT_ID });
    server.photos = [photo];
    await open(server);
    await pressTooth(46);
    await pressIn(teethPage(), 'تاريخ السن');
    const history = one('[data-testid="tooth-history"]');
    const days = [...history.querySelectorAll('h3')].map((h) => h.textContent);
    expect(days).toEqual(['03/12/2026', '19/06/2024']);
    const tones = [...history.querySelectorAll('[data-tone]')].map((e) =>
      e.getAttribute('data-tone'),
    );
    expect(tones).toEqual(['found', 'words', 'plan', 'plan', 'found', 'photo']);
    expect(history.textContent).toContain('د. سمر العلي');
  });

  it('tells the milk tooth of its place too', async () => {
    const server = new FakeMouth(8).add('caries', 75, { surfaces: ['O'] });
    server.put({
      kind: 'dentition',
      recordId: nextId(),
      dentition: 'mixed',
      milkTeeth: server.mouth.teeth.milkTeeth.filter((t) => t !== 75),
    } as never);
    await open(server);
    await pressTooth(35);
    await pressIn(teethPage(), 'تاريخ السن');
    expect(one('[data-testid="tooth-history"]').textContent).toContain('على اللبني 75');
  });

  it('leaves out a photo that is hidden: the mouth does not bring it', async () => {
    await open();
    await pressTooth(16);
    expect(teethPage().querySelector('[aria-label="صور السن 16"]')).toBeNull();
  });
});

describe('a photo and its teeth', () => {
  it('is taken for the chosen tooth, and others are pressed beside it', async () => {
    await open(recorded(), { allowed: ['edit_note', 'sign', 'attach'] });
    await pressTooth(46);
    await pressIn(teethPage(), 'أضف صورة');
    const box = dialog();
    expect(box.textContent).toContain('اخترت: 46');
    await pressIn(box, '47');
    expect(box.textContent).toContain('46، 47');
    expect(buttonNamed(box, 'أضف الصورة').disabled).toBe(true);
  });
});

describe('the explanation', () => {
  it('goes from the choice to the summary and writes nothing', async () => {
    const server = recorded()
      .add('caries', 26, { surfaces: ['O'] })
      .add('filling', 26, { status: 'planned', surfaces: ['O'] });
    const { api } = await open(server);
    await pressIn(teethPage(), 'شرح للمريض');
    const boxes = [...dialog().querySelectorAll<HTMLElement>('[role="checkbox"]')];
    expect(boxes).toHaveLength(2);
    await pressIn(dialog(), 'ابدأ الشرح (2)');
    noDialog();
    expect(room().textContent).toContain('ابدأ الشرح');
    await pressIn(room(), 'ابدأ الشرح');
    expect(one('.told-title').textContent).toContain('نخر');
    await pressIn(room(), 'بعد العلاج');
    await pressIn(room(), 'التالي');
    await pressIn(room(), 'انتهى');
    const summary = one('[data-testid="told-summary"]');
    expect(summary.textContent).toContain('السن 46');
    expect(summary.textContent).toContain('السن 26');
    expect(hasButton(room(), 'أعد الشرح')).toBe(true);
    // Neither a note, a price nor another name is told.
    expect(room().textContent).not.toContain('حساس للبارد');
    expect(room().textContent).not.toMatch(/ل\.س|\$/u);
    await pressIn(room(), 'رجوع إلى الزيارة');
    expect(document.querySelector('[data-testid="told-room"]')).toBeNull();
    expect(teethPage()).toBeDefined();
    expect(sentTeeth(api)).toEqual([]);
    expect(callsTo(api, `GET ${MOUTH_API}`)).toBe(1);
  });

  it('tells the chosen tooth at once, and a child’s teeth to who came with them', async () => {
    await open(new FakeMouth(8).add('caries', 75, { surfaces: ['O'] }));
    await pressTooth(75);
    await pressIn(teethPage(), 'شرح للمريض');
    expect(room().textContent).toMatch(/ابنك|ابنتك/u);
    expect(room().textContent).toContain('نخر');
  });

  it('says so when there is nothing to tell', async () => {
    await open(new FakeMouth(34));
    await pressIn(teethPage(), 'شرح للمريض');
    expect(dialog().textContent).toContain('لا شيء مسجّل يحتاج شرحًا');
    await pressIn(dialog(), 'اعرض الفم');
    expect(room().textContent).not.toContain('ابدأ الشرح');
  });
});
