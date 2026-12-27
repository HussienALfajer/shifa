// Slice A-13-03: from the home page to a list (spec A-13 criteria 17, 18, 27, 28): in «كل الفروع» an item
// and the board are opened in a branch, which is switched to first; the list is then read there and only
// there. A refusal leaves the member where they were, with the reason.
import { afterEach, describe, expect, it } from 'vitest';
import { isSwitchingHere } from '../src/branch-change/unsaved.ts';
import {
  clearHome,
  home,
  homeApi,
  homeReads,
  homeText,
  item,
  linkTo,
  OWNER_ALL,
  openHome,
  rowNamed,
  solo,
} from './a13-home-support.ts';
import { AZAZ, ID, named, SHAHBA, switcher, until } from './a13-support.tsx';
import { click, flush, type Rendered } from './render.tsx';
import { errorAnswer, type FakeApi, SESSION } from './support.ts';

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
const at = (selector: string, i: number): Element => {
  const found = document.querySelectorAll(selector).item(i) as Element | null;
  if (!found) throw new Error(`no ${selector}`);
  return found;
};
const path = () => shown?.router.state.location.pathname;
const untilAt = (to: string) => until(() => path() === to, to);

describe('an item in «كل الفروع»', () => {
  it('of one branch: switches to it, then opens its list', async () => {
    const api = homeApi(OWNER_ALL);
    await open(api, 'طلبات الحجز');
    await click(rowNamed('طلبات الحجز'));
    await untilAt('/appointments/requests');
    expect(api.bodies['/api/me/switch']).toEqual([{ tenantId: ID(1), branchId: AZAZ.id }]);
    await until(() => document.body.textContent.includes('أنت الآن في فرع اعزاز'), 'the toast');
    // The switch went before the list, and home was not read again for the new branch.
    const at = api.calls.indexOf('POST /api/me/switch');
    expect(api.calls.slice(0, at)).not.toContain('GET /api/booking/requests');
    expect(homeReads(api)).toEqual(['all']);
  });

  it('of several: the branch’s own row does it, with the list’s view', async () => {
    const api = homeApi(OWNER_ALL);
    await open(api, 'صناديق بانتظار الموافقة');
    await click(rowNamed('صناديق بانتظار الموافقة'));
    expect(api.bodies['/api/me/switch']).toBeUndefined();
    await click(rowNamed('فرع الشهباء'));
    await untilAt('/billing/sessions');
    expect(shown?.router.state.location.search).toEqual({ view: 'waiting' });
    expect(api.bodies['/api/me/switch']).toEqual([{ tenantId: ID(1), branchId: SHAHBA.id }]);
  });

  it('of the whole clinic: no switch', async () => {
    const api = homeApi(OWNER_ALL);
    await open(api, 'كشوف أطباء');
    const link = linkTo('/reports/statements?view=waiting');
    expect(link).not.toBeNull();
    if (link) await click(link);
    await untilAt('/reports/statements');
    expect(shown?.router.state.location.search).toEqual({ view: 'waiting' });
    expect(api.bodies['/api/me/switch']).toBeUndefined();
  });

  it('overdue instalments open the report over the same branch', async () => {
    const api = homeApi({
      ...OWNER_ALL,
      waiting: [item('overdue', { count: 2, branches: [{ branchId: AZAZ.id, count: 2 }] })],
    });
    await open(api, 'أقساط متأخرة');
    await click(rowNamed('أقساط متأخرة'));
    await untilAt('/reports/installments');
    const kept = localStorage.getItem(`shifa:reports:${ID(1)}:${SESSION.userId}`);
    expect(JSON.parse(kept ?? '{}')).toMatchObject({ basis: 'overdue', branchId: AZAZ.id });
  });

  it('another page opened meanwhile is not left for the list', async () => {
    const api = homeApi(OWNER_ALL);
    const answer = api.answers['/api/me/switch'];
    let send: () => void = () => undefined;
    api.answers['/api/me/switch'] = (body, url) =>
      new Promise((done) => {
        send = () => {
          done(answer?.(body, url) as Response);
        };
      });
    await open(api, 'طلبات الحجز');
    await click(rowNamed('طلبات الحجز'));
    await until(() => api.calls.includes('POST /api/me/switch'), 'the switch asked for');
    await shown?.router.navigate({ to: '/account' });
    await untilAt('/account');
    // The switch goes on, and the new page takes no word until it is answered (A-13 audit).
    expect(isSwitchingHere()).toBe(true);
    send();
    await until(() => document.body.textContent.includes('أنت الآن في فرع اعزاز'), 'the switch');
    await flush(60);
    expect(path()).toBe('/account');
  });

  it('refused: stays, says why, and a later switch from the header goes nowhere else', async () => {
    const api = homeApi(OWNER_ALL);
    const answer = api.answers['/api/me/switch'];
    api.answers['/api/me/switch'] = () => errorAnswer(403, 'branch_not_held');
    await open(api, 'طلبات الحجز');
    await click(rowNamed('طلبات الحجز'));
    await until(
      () => document.querySelector('[data-testid="home-problem"]') !== null,
      'the reason',
    );
    expect(path()).toBe('/');
    expect(homeReads(api).length).toBeGreaterThan(1);
    if (answer) api.answers['/api/me/switch'] = answer;
    await click(at('[data-slot="branch-lines"] button', 1));
    await until(() => homeReads(api).at(-1) === AZAZ.id, 'home there');
    await flush(60);
    expect(path()).toBe('/');
  });
});

describe('a clinic with one open branch', () => {
  it('opens the drawers of every branch when some wait in an archived one', async () => {
    const drawers = (count: number) =>
      home({
        waiting: [item('drawers', { count, branches: [{ branchId: SHAHBA.id, count: 1 }] })],
      });
    await open(solo(homeApi(drawers(3), ['owner'], SHAHBA.id)), 'صناديق بانتظار الموافقة');
    expect(linkTo('/billing/sessions?view=waiting&branches=all')).not.toBeNull();
    await shown?.unmount();
    await open(solo(homeApi(drawers(1), ['owner'], SHAHBA.id)), 'صناديق بانتظار الموافقة');
    expect(linkTo('/billing/sessions?view=waiting')).not.toBeNull();
  });
});

describe('a line of «الفروع»', () => {
  it('goes to the branch and stays on the home page', async () => {
    const api = homeApi((branch) => (branch === null ? OWNER_ALL : home({ branchId: branch })));
    await open(api, 'بنود تنتظرك');
    await click(at('[data-slot="branch-lines"] button', 1));
    await until(() => homeText().includes('· فرع اعزاز ·'), 'the new branch');
    expect(path()).toBe('/');
    expect(homeReads(api)).toEqual(['all', AZAZ.id]);
    // The line is gone with «كل الفروع»: the focus is where the branch is named.
    await until(() => document.activeElement === switcher(), 'the focus');
  });
});

describe('«الدور اليوم» in «كل الفروع»', () => {
  it('asks for the branch, with how many wait in each, and opens its board', async () => {
    const api = homeApi(OWNER_ALL);
    await open(api, 'بنود تنتظرك');
    expect(linkTo('/queue')).toBeNull();
    await click(named('الدور اليوم'));
    const dialog = () => document.querySelector('[role="dialog"]');
    await until(() => dialog() !== null, 'the question');
    expect(dialog()?.textContent).toContain('الدور اليوم في أي فرع؟');
    const rows = [...(dialog()?.querySelectorAll('[data-slot="open-row"]') ?? [])];
    expect(rows.map((r) => r.textContent)).toEqual([
      'فرع الشهباءفي الانتظار 4',
      'فرع اعزازفي الانتظار 2',
    ]);
    await click(named('إلغاء'));
    await until(() => dialog() === null, 'the question closed');
    expect(api.bodies['/api/me/switch']).toBeUndefined();
    await click(named('الدور اليوم'));
    await click(at('[role="dialog"] [data-slot="open-row"]', 1));
    await untilAt('/queue');
    expect(api.bodies['/api/me/switch']).toEqual([{ tenantId: ID(1), branchId: AZAZ.id }]);
  });

  it('in one branch it is a link', async () => {
    const api = homeApi(home(), ['owner'], SHAHBA.id);
    await open(api, 'لا شيء ينتظرك');
    expect(linkTo('/queue')).not.toBeNull();
  });
});
