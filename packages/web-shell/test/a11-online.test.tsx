// «الحجز عبر الإنترنت» on the fake API (slice A-11a-03; spec A-11a criteria 14, 45, 46, 56, 64): the
// rules of each doctor and branch, their limits, one save for the rules and what a patient brings,
// off asked about with what stays, and a doctor on their own rules.
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, describe, expect, it } from 'vitest';
import {
  draftOf,
  fieldsOf,
  isDirty,
  isSound,
  problemsOf,
  summaryOf,
} from '../src/public-page/online-draft.ts';
import {
  bringVersion,
  edited,
  NO_EDITS,
  ruleVersion,
  viewOf,
} from '../src/public-page/online-edits.ts';
import type { PublicPageText } from '../src/public-page/text.ts';
import { bodiesOf, buttonNamed, closePage, dialog, noDialog, openPage } from './a05d-support.ts';
import {
  a11Bench,
  FOLLOW_SERVICE,
  ONLINE_PAGE,
  onlineRule,
  QUEUE_RULE,
} from './a11-page-support.ts';
import { click, field, flush, type } from './render.tsx';

const RULE = onlineRule();
const PATH = `/booking/online-rules/${RULE.scheduleId}`;
const said = () => document.querySelector('main')?.textContent ?? '';
const text = createI18n().getFixedT('ar', 'publicPage') as unknown as PublicPageText;
const toggle = () => document.querySelector('[role="switch"]') ?? document.body;
const FOLLOW = RULE.types[1]?.id ?? FOLLOW_SERVICE;
const pick = async (name: string) => {
  const link = [...document.querySelectorAll('main a')].find((a) => a.textContent.includes(name));
  if (!link) throw new Error(`no doctor ${name}`);
  await click(link);
  await flush(30);
};

afterEach(closePage);

describe('the draft', () => {
  it('is clean until something differs, and sends the types in their order', () => {
    const draft = draftOf(RULE);
    expect(isDirty(RULE, draft)).toBe(false);
    const turned = { ...draft, typeIds: [...draft.typeIds].reverse() };
    expect(isDirty(RULE, turned)).toBe(false);
    expect(fieldsOf(RULE, turned).typeIds).toEqual(RULE.typeIds);
    expect(isDirty(RULE, { ...draft, daysAhead: null })).toBe(true);
  });

  it('names what is out of its limits', () => {
    const draft = draftOf(RULE);
    expect(isSound(problemsOf(draft))).toBe(true);
    expect(problemsOf({ ...draft, typeIds: [] }).type).toBe(true);
    expect(problemsOf({ ...draft, daysAhead: 0 }).ahead).toBe(true);
    expect(problemsOf({ ...draft, noticeHours: -1 }).notice).toBe(true);
    expect(problemsOf({ ...draft, capped: true, cap: 0 }).cap).toBe(true);
    const [first = ''] = RULE.typeIds;
    expect(problemsOf({ ...draft, bring: { [first]: 'www.example.com' } }).bring).toEqual({
      [first]: 'link',
    });
  });

  it('is read back in words', () => {
    const said = (extra: Partial<typeof RULE>, rule = RULE) =>
      summaryOf(text, rule, fieldsOf(rule, draftOf({ ...rule, ...extra })));
    expect(said({})).toBe(
      'يثبت الموعد فورًا. يحجز المريض حتى 30 يومًا مقدمًا، وقبل الموعد بساعتين على الأقل. يلغي بنفسه حتى قبل الموعد بـ4 ساعات.',
    );
    // An answer needs its time: three hours at least, whatever the notice.
    expect(said({ approval: true })).toContain('بـ3 ساعات على الأقل');
    expect(said({ noticeHours: 0, deadlineHours: 0 })).toContain('وإلى بدء الموعد');
    expect(said({ maxPerShift: 6 }, QUEUE_RULE)).toContain('6 حجوزات من الإنترنت على الأكثر');
  });
});

describe('what is typed and not saved', () => {
  it('keeps the version it was typed over, so a colleague’s change is not undone', () => {
    const edits = edited(NO_EDITS, RULE, { daysAhead: 14, bring: { [FOLLOW]: 'الوصفة' } });
    const theirs = {
      ...RULE,
      version: RULE.version + 1,
      noticeHours: 6,
      types: RULE.types.map((t) => ({ ...t, version: t.version + 1 })),
    };
    expect(viewOf(theirs, edits)).toMatchObject({ daysAhead: 14, noticeHours: 6 });
    expect(ruleVersion(theirs, edits)).toBe(RULE.version);
    const [, follow] = theirs.types;
    if (!follow) throw new Error('no type');
    expect(bringVersion(follow, edits)).toBe(follow.version - 1);
    const more = edited(edits, theirs, { noticeHours: 8 });
    expect(ruleVersion(theirs, more)).toBe(RULE.version);
  });

  it('typed back is no edit, and the next one starts from the rule as it is now', () => {
    const back = edited(edited(NO_EDITS, RULE, { daysAhead: 14 }), RULE, { daysAhead: 30 });
    expect(isDirty(RULE, viewOf(RULE, back))).toBe(false);
    const now = { ...RULE, version: RULE.version + 1 };
    expect(ruleVersion(now, edited(back, now, { daysAhead: 7 }))).toBe(now.version);
  });
});

describe('the page', () => {
  it('saves the rules and what a patient brings together', async () => {
    const bench = a11Bench();
    await openPage(bench.api, ONLINE_PAGE);
    const save = () => buttonNamed(document, 'احفظ');
    expect(save().disabled).toBe(true);
    await type(field(document.body, 'يحجز قبل الموعد حتى'), '14');
    await type(field(document.body, 'مراجعة'), 'الوصفة الأخيرة');
    expect(said()).toContain('حتى 14 يومًا مقدمًا');
    expect(save().disabled).toBe(false);
    await click(save());
    await flush(120);
    expect(bodiesOf(bench.api, PATH)).toEqual([
      expect.objectContaining({ daysAhead: 14, expectVersion: 2, on: true }),
    ]);
    expect(bodiesOf(bench.api, `/booking/types/${FOLLOW}/bring`)).toEqual([
      expect.objectContaining({ bring: 'الوصفة الأخيرة' }),
    ]);
    expect(said()).toContain('حُفظت القواعد.');
    expect(save().disabled).toBe(true);
  });

  it('refuses a number out of its limits before it is sent', async () => {
    const bench = a11Bench();
    await openPage(bench.api, ONLINE_PAGE);
    await type(field(document.body, 'مراجعة'), 'اتصل على 0940 000 111');
    expect(said()).toContain('احذف الرقم الطويل من النص.');
    expect(buttonNamed(document, 'احفظ').disabled).toBe(true);
  });

  it('asks before switching off, with what stays, and saves nothing else that was typed', async () => {
    const bench = a11Bench();
    await openPage(bench.api, ONLINE_PAGE);
    await type(field(document.body, 'يحجز قبل الموعد حتى'), '14');
    await click(toggle());
    await flush(60);
    expect(dialog().textContent).toContain('11 موعدًا محجوزًا');
    expect(dialog().textContent).toContain('طلبان ينتظران ردك.');
    await click(buttonNamed(dialog(), 'أوقف الحجز'));
    await flush(120);
    expect(noDialog()).toBe(true);
    expect(bodiesOf(bench.api, PATH)).toEqual([
      expect.objectContaining({ on: false, daysAhead: 30 }),
    ]);
    expect(said()).toContain('الحجز متوقف');
  });

  it('keeps what was typed for one doctor while another’s rules are read', async () => {
    await openPage(a11Bench().api, ONLINE_PAGE);
    await type(field(document.body, 'يحجز قبل الموعد حتى'), '14');
    await pick('منى زيدان');
    expect(said()).toContain('لا يظهر الطبيب للمرضى بعد.');
    await pick('سامر حداد');
    expect(field(document.body, 'يحجز قبل الموعد حتى').value).toBe('14');
  });

  it('a draft does not undo a text saved meanwhile with another doctor', async () => {
    const bench = a11Bench();
    await openPage(bench.api, ONLINE_PAGE);
    await type(field(document.body, 'يحجز قبل الموعد حتى'), '14');
    await pick('باسل الخطيب');
    await type(field(document.body, 'مراجعة'), 'الوصفة الأخيرة');
    await click(buttonNamed(document, 'احفظ'));
    await flush(120);
    await pick('سامر حداد');
    expect(field(document.body, 'مراجعة').value).toBe('الوصفة الأخيرة');
    await click(buttonNamed(document, 'احفظ'));
    await flush(120);
    expect(bodiesOf(bench.api, PATH)).toMatchObject([{ daysAhead: 14 }]);
    expect(bodiesOf(bench.api, `/booking/types/${FOLLOW}/bring`)).toHaveLength(1);
    expect(bench.rules[0]?.types.find((t) => t.id === FOLLOW)?.bring).toBe('الوصفة الأخيرة');
  });

  it('a stale save says so and reads what is kept', async () => {
    const bench = a11Bench();
    await openPage(bench.api, ONLINE_PAGE);
    bench.rules = bench.rules.map((r) => ({ ...r, version: r.version + 1, daysAhead: 7 }));
    await type(field(document.body, 'يحجز قبل الموعد حتى'), '14');
    await click(buttonNamed(document, 'احفظ'));
    await flush(120);
    expect(said()).toContain('تغيّر هذا للتو من جهاز آخر.');
    expect(field(document.body, 'يحجز قبل الموعد حتى').value).toBe('7');
  });

  it('a doctor reads what a patient brings, and does not write it', async () => {
    await openPage(a11Bench('doctor', { rules: [RULE] }).api, ONLINE_PAGE);
    expect(said()).toContain('تكتبه إدارة العيادة');
    expect(() => field(document.body, 'مراجعة')).toThrow();
    expect(document.querySelector('a[href="/settings/public-page"]')).toBeNull();
  });
});
