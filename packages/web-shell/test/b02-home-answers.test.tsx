// Slice B-02-05, «ردود جديدة من التطبيق» on the home page (spec B-02a criterion 20; design/screens/
// dental-plans/home): how many wait and since when, what cannot wait, and a count that did not come.
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearHome,
  home,
  homeApi,
  homeText,
  item,
  OWNER_ALL,
  openHome,
  rowNamed,
} from './a13-home-support.ts';
import { AZAZ, ID, SHAHBA, until } from './a13-support.tsx';
import { click, type Rendered } from './render.tsx';
import type { FakeApi } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  clearHome();
});

async function open(api: FakeApi, words: string) {
  shown = await openHome(api);
  await until(() => homeText().includes(words), words);
}

describe('«ردود جديدة من التطبيق» (B-02-05; criterion 20)', () => {
  const answers = (extra = {}) => ({
    ...{ count: 5, takesBack: 0, nextBooked: null, oldestAt: '2026-12-03T05:40:00.000Z' },
    branches: [{ branchId: SHAHBA.id, count: 5 }],
    ...extra,
  });
  it('stands first in what waits, and is not «nothing»', async () => {
    const api = homeApi(home({ planAnswers: answers() }), ['receptionist'], SHAHBA.id);
    await open(api, 'ردود جديدة من التطبيق');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain('أقدمها منذ ساعتين');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain('5');
    expect(homeText()).not.toContain('لا شيء ينتظرك');
    await click(rowNamed('ردود جديدة من التطبيق'));
    await until(() => shown?.router.state.location.pathname === '/plan-answers', 'the list');
  });

  it('one that took back a treatment still booked says its day', async () => {
    const back = answers({ takesBack: 1, nextBooked: '2026-12-04T07:00:00.000Z' });
    await open(
      homeApi(
        home({ planAnswers: back, waiting: [item('requests')] }),
        ['receptionist'],
        SHAHBA.id,
      ),
      'ردود جديدة من التطبيق',
    );
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain(
      'أولها تراجع عن علاج موعده غدًا',
    );
    expect(rowNamed('طلبات الحجز')).toBeTruthy();
  });

  it('an appointment that went by is of its own day, never of today', async () => {
    const back = answers({ takesBack: 1, nextBooked: '2026-12-01T07:00:00.000Z' });
    const api = homeApi(home({ planAnswers: back }), ['receptionist'], SHAHBA.id);
    await open(api, 'أولها تراجع عن علاج موعده');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).not.toContain('موعده اليوم');
  });

  it('that did not come is said, never as nothing', async () => {
    const api = homeApi(home({ failed: ['plan_answers'] }), ['receptionist'], SHAHBA.id);
    await open(api, 'تعذّر عدّ الردود الجديدة من التطبيق');
    expect(homeText()).not.toContain('لا شيء ينتظرك');
  });

  it('in «كل الفروع» is opened in the branch it waits in', async () => {
    const there = answers({ branches: [{ branchId: AZAZ.id, count: 5 }] });
    const api = homeApi({ ...OWNER_ALL, waiting: [], planAnswers: there });
    await open(api, 'ردود جديدة من التطبيق');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain(AZAZ.name);
    await click(rowNamed('ردود جديدة من التطبيق'));
    await until(() => shown?.router.state.location.pathname === '/plan-answers', 'the list');
    expect(api.bodies['/api/me/switch']).toEqual([{ tenantId: ID(1), branchId: AZAZ.id }]);
  });
});
