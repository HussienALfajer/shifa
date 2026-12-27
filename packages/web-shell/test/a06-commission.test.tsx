// Slice A-06-10 checkpoint 4: «عمولة الأطباء» as the owner approved `A06Commission` (2026-12-11;
// spec A-06 criteria 29, 53; gaps 59–62): each doctor with the rule in force, «بلا قاعدة» with
// what was collected since joining; a new rule (a percentage, from a date, the lab cost off, in
// full or a part) with the worked example on 1,000.00 dollars; the earlier rules; the refusals;
// the accountant's denied page, support, offline, none, the error.

import { afterEach, describe, expect, it } from 'vitest';
import { holdsUnsaved } from '../src/branch-change/unsaved.ts';
import { radioNamed } from './a04-book-support.tsx';
import { goOffline, typeTime } from './a04s-support.ts';
import { BASEL, COMMISSION, HALA, SAMER, setupApi, YAZAN } from './a06-setup-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  must,
  openPage,
  requestsTo,
} from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const RULES = '/billing/commission-rules';
const form = () =>
  must(document.querySelector<HTMLElement>('[data-testid="commission-form"]'), 'form');
const row = (root: HTMLElement, name: string) =>
  must(
    [...root.querySelectorAll<HTMLElement>('tbody tr')].find((r) => r.textContent.includes(name)),
    name,
  );
/** The first of next January: always a valid later date. */
const nextYear = new Date().getFullYear() + 1;
const JAN = `${String(nextYear)}-01-01`;

async function openDoctor(root: HTMLElement, name: string): Promise<void> {
  await click(buttonNamed(root, name));
  await flush(30);
}

describe('the doctors', () => {
  it('lists each doctor with the rule in force, and the one without', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    expect(root.querySelector('h1')?.textContent).toBe('عمولة الأطباء');
    expect(root.textContent).toContain('4 أطباء');
    const samer = row(root, SAMER.name).textContent;
    expect(samer).toContain('40 بالمئة');
    expect(samer).toContain('من 01/09/2026');
    expect(samer).toContain('المخبر: لا يُخصم');
    expect(row(root, BASEL.name).textContent).toContain('المخبر: يُخصم كاملًا');
    expect(row(root, HALA.name).textContent).toContain('المخبر: يُخصم 50 بالمئة');
    const yazan = row(root, YAZAN.name).textContent;
    expect(yazan).toContain('بلا قاعدة');
    expect(yazan).toContain('انضم 20/11/2026');
  });

  it('opens the doctor without a rule first, with what was collected since joining', async () => {
    const root = await openPage(setupApi(), COMMISSION);
    expect(form().textContent).toContain(`قاعدة لـ ${YAZAN.name}`);
    expect(form().textContent).toContain('تبدأ من يوم انضمامه أو بعده.');
    expect(root.textContent).toContain(`${YAZAN.name} بلا قاعدة عمولة:`);
    expect(root.textContent).toContain('620.00 دولار');
  });

  it('shows a doctor’s earlier rules', async () => {
    const root = await openPage(setupApi(), COMMISSION);
    await openDoctor(root, SAMER.name);
    expect(root.textContent).toContain('قواعد سابقة');
    expect(root.textContent).toContain('من 01/06/2026');
    expect(root.textContent).toContain('35 بالمئة · المخبر لا يُخصم');
  });
});

describe('the worked example on 1,000.00 dollars', () => {
  it('follows the percentage and the lab cost', async () => {
    const root = await openPage(setupApi(), COMMISSION);
    await openDoctor(root, SAMER.name);
    expect(form().textContent).toContain('1,000.00 دولار');
    expect(form().textContent).toContain('400.00 دولار');
    await type(field(form(), 'النسبة من المقبوض'), '35');
    await click(radioNamed(form(), 'تُخصم كاملة'));
    expect(form().textContent).toContain('200.00 دولار');
    expect(form().textContent).toContain('280.00 دولار');
    await type(field(form(), 'النسبة من المقبوض'), '30');
    await click(radioNamed(form(), 'يُخصم جزء منها'));
    await type(field(form(), 'يُخصم من المقبوض قبل النسبة'), '50');
    expect(form().textContent).toContain('270.00 دولار');
  });
});

describe('a new rule', () => {
  it('says that a rule typed and not saved would be lost by a change of branch', async () => {
    const root = await openPage(setupApi(), COMMISSION);
    await openDoctor(root, SAMER.name);
    expect(holdsUnsaved()).toBe(false);
    await type(field(form(), 'النسبة من المقبوض'), '45');
    expect(holdsUnsaved()).toBe(true);
    await type(field(form(), 'النسبة من المقبوض'), '40');
  });

  it('saves a rule from a later date and says the current one holds until then', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    await type(field(form(), 'النسبة من المقبوض'), '45');
    await typeTime(form(), 'يسري من', `0101${String(nextYear)}`);
    expect(form().textContent).toContain('ثم 45 بالمئة');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(bodiesOf(api, RULES).at(-1)).toEqual({
      memberId: SAMER.memberId,
      pct: '45',
      effectiveFrom: JAN,
      lab: 'off',
    });
    expect(document.body.textContent).toContain('حُفظت القاعدة');
    expect(holdsUnsaved()).toBe(false);
  });

  it('sends the part of the lab cost', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    await type(field(form(), 'النسبة من المقبوض'), '30');
    await click(radioNamed(form(), 'يُخصم جزء منها'));
    await type(field(form(), 'يُخصم من المقبوض قبل النسبة'), '50');
    await typeTime(form(), 'يسري من', `0101${String(nextYear)}`);
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(bodiesOf(api, RULES).at(-1)).toEqual({
      memberId: SAMER.memberId,
      pct: '30',
      effectiveFrom: JAN,
      lab: 'percent',
      labPct: '50',
    });
  });

  it('sends a percentage as the text typed, and refuses a third decimal place (OD-214)', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    await type(field(form(), 'النسبة من المقبوض'), '12.345');
    expect(form().textContent).toContain('رقمان عشريان فقط: 12.34 أو 12.35');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(30);
    expect(bodiesOf(api, RULES)).toEqual([]);
    await type(field(form(), 'النسبة من المقبوض'), '٣٣٫٣٥');
    expect(form().textContent).toContain('333.50 دولار');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(bodiesOf(api, RULES).at(-1)).toMatchObject({ pct: '33.35' });
  });

  it('keeps a percentage above 100 from being sent', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    await type(field(form(), 'النسبة من المقبوض'), '140');
    expect(form().textContent).toContain('النسبة من 0 إلى 100.');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(30);
    expect(bodiesOf(api, RULES)).toEqual([]);
  });

  it('starts a new one this month, and may date it back to the joining day (OD-318)', async () => {
    const api = setupApi();
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    expect(form().textContent).toContain('تبدأ من يوم انضمامه أو بعده.');
    // The rule in force, unchanged from this month: nothing to save.
    expect(buttonNamed(form(), 'حفظ القاعدة').disabled).toBe(true);
    // The first rule was dated too late: the same percentage from an earlier day corrects it.
    await typeTime(form(), 'يسري من', '10012026');
    expect(form().textContent).toContain(
      'تسري 40 بالمئة حتى 31/05/2026، ثم القاعدة التالية: 35 بالمئة.',
    );
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(bodiesOf(api, RULES).at(-1)).toEqual({
      memberId: SAMER.memberId,
      pct: '40',
      effectiveFrom: '2026-01-10',
      lab: 'off',
    });
  });

  it('a first rule starts after the last approved month, and says which it is (OD-318)', async () => {
    const api = setupApi();
    const doctor = { ...YAZAN, approvedThrough: '2026-11', earliestFrom: '2026-12-01' };
    api.answers[`/api${RULES}`] = (body) =>
      body === undefined ? json(200, { doctors: [doctor] }) : json(201, doctor);
    await openPage(api, COMMISSION);
    expect(form().textContent).toContain(
      'كشف تشرين الثاني 2026 معتمد. تبدأ القاعدة من 01/12/2026 أو بعده.',
    );
    await type(field(form(), 'النسبة من المقبوض'), '45');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(bodiesOf(api, RULES).at(-1)).toMatchObject({ effectiveFrom: '2026-12-01' });
  });

  it('puts a date the server refuses under the date, with the month approved meanwhile', async () => {
    const api = setupApi();
    let doctors = [SAMER, BASEL, HALA, YAZAN];
    api.answers[`/api${RULES}`] = (body) => {
      if (body === undefined) return json(200, { doctors });
      doctors = doctors.map((d) => ({
        ...d,
        approvedThrough: '2026-11',
        earliestFrom: '2026-12-01',
      }));
      return errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.effectiveFrom', code: 'custom', reason: 'before_month_start' }],
      });
    };
    const root = await openPage(api, COMMISSION);
    await openDoctor(root, SAMER.name);
    await type(field(form(), 'النسبة من المقبوض'), '45');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(form().textContent).toContain(
      'اعتُمد كشف تشرين الثاني 2026، فلا تغيّره قاعدة. أول يوم ممكن للقاعدة: 01/12/2026.',
    );
    // What was typed stays.
    expect(field(form(), 'النسبة من المقبوض').value).toBe('45');
  });

  it('says the joining day when nothing is approved', async () => {
    const api = setupApi();
    api.answers[`/api${RULES}`] = (body) =>
      body === undefined
        ? json(200, { doctors: [SAMER] })
        : errorAnswer(400, 'validation_failed', {
            details: [{ path: 'body.effectiveFrom', code: 'custom', reason: 'before_month_start' }],
          });
    await openPage(api, COMMISSION);
    await type(field(form(), 'النسبة من المقبوض'), '45');
    await click(buttonNamed(form(), 'حفظ القاعدة'));
    await flush(60);
    expect(form().textContent).toContain('لا تسري قاعدة قبل يوم انضمامه (10/01/2026).');
    // The error says it: the caption under the field does not say it again.
    expect(form().textContent).not.toContain('تبدأ من يوم انضمامه أو بعده.');
  });
});

describe('who sees what', () => {
  it('tells the accountant the rules are the owner’s, and reads nothing', async () => {
    const api = setupApi('accountant');
    const root = await openPage(api, COMMISSION);
    expect(root.textContent).toContain('عمولة الأطباء للمالك');
    expect(requestsTo(api, RULES)).toEqual([]);
  });

  it('shows a support session the rules, read only', async () => {
    const root = await openPage(setupApi('support'), COMMISSION);
    expect(root.textContent).toContain('لا يغيّر الدعم الفني قواعد العمولة.');
    expect(hasButton(root, 'حفظ القاعدة')).toBe(false);
    expect(row(root, SAMER.name).textContent).toContain('40 بالمئة');
  });

  it('offline: the rules as read, nothing saved', async () => {
    const root = await openPage(setupApi(), COMMISSION);
    const back = await goOffline();
    await flush(40);
    expect(root.textContent).toContain('القواعد تحتاج اتصالًا');
    expect(hasButton(root, 'حفظ القاعدة')).toBe(false);
    await back();
  });

  it('says when the clinic has no doctor yet', async () => {
    const api = setupApi();
    api.answers[`/api${RULES}`] = () => json(200, { doctors: [] });
    const root = await openPage(api, COMMISSION);
    expect(root.textContent).toContain('لا أطباء في العيادة بعد');
  });

  it('a failed read offers a retry', async () => {
    const api = setupApi();
    api.answers[`/api${RULES}`] = () => errorAnswer(500, 'internal');
    const root = await openPage(api, COMMISSION);
    expect(root.textContent).toContain('تعذّر تحميل القواعد');
    api.answers[`/api${RULES}`] = () => json(200, { doctors: [SAMER] });
    await click(buttonNamed(root, 'إعادة المحاولة'));
    await flush(60);
    expect(row(root, SAMER.name).textContent).toContain('40 بالمئة');
  });
});
