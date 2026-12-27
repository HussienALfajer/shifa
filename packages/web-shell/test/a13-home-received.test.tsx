// Slice A-13-03: «المقبوض اليوم» (spec A-13 criteria 13 to 16): nothing asks for it before «إظهار», and it
// goes at «إخفاء», when the tab is hidden, after two minutes, at the idle warning and with the branch.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type SessionView, sessionQueryKey } from '../src/session.ts';
import {
  clearHome,
  home,
  homeApi,
  homeText,
  OWNER_ALL,
  openHome,
  QUEUE,
} from './a13-home-support.ts';
import { AZAZ, ID, named, pick, SHAHBA, until } from './a13-support.tsx';
import { click, flush, type Rendered } from './render.tsx';
import { type FakeApi, json, SESSION } from './support.ts';

const TOTAL = '1,250.00 دولار';
const REPORT = '/api/reports/revenue';
let shown: Rendered | undefined;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(async () => {
  vi.useRealTimers();
  await shown?.unmount();
  shown = undefined;
  clearHome();
});

function moneyApi(branchId: string | null = null): FakeApi {
  const api = homeApi(
    (b) => (b === null ? OWNER_ALL : home({ branchId: b, queue: QUEUE, received: true })),
    ['owner'],
    branchId,
  );
  const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
  const fresh = () => {
    if (api.session)
      api.session = { ...api.session, idleExpiresAt: at(15), absoluteExpiresAt: at(720) };
  };
  fresh();
  const move = api.answers['/api/me/switch'];
  api.answers['/api/me/switch'] = async (body, url) => {
    const answer = await move?.(body, url);
    fresh();
    return answer ?? json(500, {});
  };
  api.answers[REPORT] = () =>
    json(200, {
      figures: [
        { key: 'other', value: { count: 3 }, was: null, own: [] },
        {
          key: 'received',
          value: { money: { currency: 'USD', minor: '125000' } },
          own: [
            { currency: 'USD', minor: '100000' },
            { currency: 'SYP', minor: '3500000' },
          ],
        },
      ],
    });
  return api;
}
const press = () => {
  const found = document.querySelector<HTMLButtonElement>('[data-slot="hidden-figure"] button');
  if (!found) throw new Error('no button');
  return found;
};
const asked = (api: FakeApi) => api.requested.filter((r) => r.startsWith(REPORT));

async function open(api: FakeApi) {
  shown = await openHome(api);
  await until(
    () => homeText().includes('المقبوض اليوم') && homeText().includes('في الغرف'),
    'the page',
  );
}
async function show(api: FakeApi) {
  await open(api);
  await click(press());
  await until(() => homeText().includes(TOTAL), 'the amount');
}

describe('«المقبوض اليوم»', () => {
  it('is asked for only at «إظهار», for today and every branch, and «إخفاء» drops it', async () => {
    const api = moneyApi();
    await open(api);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(asked(api)).toEqual([]);
    expect(homeText()).toContain('مخفيمن كل الفروع');
    await click(press());
    await until(() => homeText().includes(TOTAL), 'the amount');
    expect(asked(api)).toEqual([`${REPORT}?period=today`]);
    expect(homeText()).toContain('1,000.00 دولار + 35,000.00 ل.س');
    expect(homeText()).toContain('من كل الفروع · يختفي وحده بعد دقيقتين');
    // Nothing keeps it: neither the query cache nor the device.
    const cached = JSON.stringify(
      shown?.queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(cached).not.toContain('125000');
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain('125000');
    await click(press());
    expect(homeText()).not.toContain(TOTAL);
  });

  it('goes by itself after two minutes', async () => {
    await show(moneyApi(SHAHBA.id));
    await vi.advanceTimersByTimeAsync(115_000);
    await flush();
    expect(homeText()).toContain(TOTAL);
    await vi.advanceTimersByTimeAsync(6_000);
    await flush();
    expect(homeText()).not.toContain(TOTAL);
    expect(homeText()).toContain('مخفيمن فرع الشهباء');
  });

  it('goes when the tab is hidden', async () => {
    await show(moneyApi());
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(homeText()).not.toContain(TOTAL);
    hidden.mockRestore();
  });

  it('is never seen in another clinic, though its page did not come', async () => {
    const api = moneyApi();
    await open(api);
    api.answers['/api/home'] = () => json(500, { error: { code: 'internal', message: 'x' } });
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeText().includes('كما وصلت'), 'the failed refresh');
    await click(press());
    await until(() => homeText().includes(TOTAL), 'the amount');
    api.answers['/api/home'] = () => new Promise(() => undefined);
    const session = {
      ...api.session,
      tenantId: ID(2),
      roles: [{ role: 'owner', tenantId: ID(2), branchId: null }],
    } as SessionView;
    api.session = session;
    shown?.queryClient.setQueryData(sessionQueryKey, { kind: 'signed-in', session });
    await flush(60);
    expect(homeText()).not.toBe('');
    expect(homeText()).not.toContain(TOTAL);
  });

  it('goes with the branch it was asked for', async () => {
    const api = moneyApi(SHAHBA.id);
    const answer = api.answers['/api/home'];
    await show(api);
    // The branch was archived meanwhile: the answer is of every branch left.
    api.answers['/api/home'] = (body, url) =>
      url.searchParams.has('branchId')
        ? json(403, { error: { code: 'branch_not_held', message: 'x' } })
        : (answer?.(body, url) as Response);
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeText().includes('· كل الفروع ·'), 'every branch');
    expect(homeText()).not.toContain(TOTAL);
  });

  it('goes at the idle warning', async () => {
    const api = moneyApi();
    await open(api);
    // Pressed so late that the two minutes end after the warning.
    await vi.advanceTimersByTimeAsync(13 * 60_000 + 30_000);
    const button = press();
    button.click();
    await until(() => homeText().includes(TOTAL), 'the amount');
    await vi.advanceTimersByTimeAsync(60_000);
    await until(() => document.querySelector('[role="alertdialog"]') !== null, 'the warning');
    expect(homeText()).not.toContain(TOTAL);
  });

  it('goes with the branch, and is asked for the new one', async () => {
    const api = moneyApi();
    await show(api);
    await pick(AZAZ.name);
    await until(() => homeText().includes('من فرع اعزاز'), 'the new branch');
    expect(homeText()).not.toContain(TOTAL);
    await click(press());
    await until(() => homeText().includes(TOTAL), 'the amount');
    expect(asked(api).at(-1)).toBe(`${REPORT}?period=today&branchIds=${AZAZ.id}`);
  });

  it('an answer that comes after the page let it go is not shown', async () => {
    const api = moneyApi();
    const answer = api.answers[REPORT];
    let release: () => void = () => undefined;
    api.answers[REPORT] = async (body, url) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return (await answer?.(body, url)) ?? json(500, {});
    };
    await open(api);
    await click(press());
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    release();
    await flush(60);
    expect(homeText()).not.toContain(TOTAL);
    hidden.mockRestore();
  });

  it('a failure is said, and the report opens over the same day', async () => {
    const api = moneyApi(SHAHBA.id);
    const answer = api.answers[REPORT];
    api.answers[REPORT] = () => json(500, { error: { code: 'internal', message: 'x' } });
    await open(api);
    await click(press());
    await until(() => homeText().includes('تعذّر تحميل المبلغ'), 'the failure');
    if (answer) api.answers[REPORT] = answer;
    await click(press());
    await until(() => homeText().includes(TOTAL), 'the amount');
    // The page itself is another slice's: only over what it opens.
    named('افتح التقرير').click();
    const kept = localStorage.getItem(`shifa:reports:${ID(1)}:${SESSION.userId}`);
    expect(JSON.parse(kept ?? '{}')).toMatchObject({ period: 'today', branchId: SHAHBA.id });
  });
});
