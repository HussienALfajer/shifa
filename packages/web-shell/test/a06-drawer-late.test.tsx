// Audit finding BIL-9 (spec A-06 criterion 28): «صندوقي» once counted, with offline cash that
// arrived after the count: the page says that it is not in the result shown, and what brings it in.
import { afterEach, describe, expect, it } from 'vitest';
import { awaiting, closed, DRAWER, drawerApi, mine } from './a06-drawer-support.ts';
import { closePage, openPage } from './a06-support.ts';

afterEach(closePage);

const LATE = {
  taken: { currency: 'SYP' as const, minor: '150000' },
  given: { currency: 'SYP' as const, minor: '0' },
};
const withLate = (s: ReturnType<typeof awaiting>) => ({
  ...s,
  perCurrency: s.perCurrency.map((c) => (c.currency === 'SYP' ? { ...c, late: LATE } : c)),
});
const open = (session: ReturnType<typeof awaiting>) =>
  openPage(drawerApi(mine({ session })), DRAWER);
const note = (root: ParentNode) => root.querySelector('[data-kind="late"]')?.textContent;

describe('late cash of the sync on «صندوقي»', () => {
  it('awaiting approval: outside this result, and the way into the new count', async () => {
    const root = await open(withLate(awaiting()));
    expect(note(root)).toContain('نقد متأخر، خارج العدّ');
    expect(note(root)).toContain('دخل في العدّ الجديد');
    expect(root.querySelector('[data-slot="drawer-card"]')?.textContent).toContain(
      'نقد متأخر، خارج العدّ: قُبض1,500.00',
    );
  });

  it('closed: nobody counts it again, so nothing is promised', async () => {
    const root = await open(withLate(closed()));
    expect(note(root)).toContain('لا يدخل في هذه النتيجة');
    expect(note(root)).not.toContain('العدّ الجديد');
  });

  it('says nothing without late cash', async () => {
    expect(note(await open(awaiting()))).toBeUndefined();
  });
});
