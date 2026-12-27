// The change of branch, as the audit of A-13 left it: while the switch is on its way the page takes no
// word; an answer that is lost is no refusal, so the server says where the person is; an older session
// answer moves nobody back; and nothing typed holds a sign-out.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSwitchingHere } from '../src/branch-change/unsaved.ts';
import { askSessionAgain, sessionQueryKey } from '../src/session.ts';
import { TAB_CHANNEL } from '../src/tabs.ts';
import {
  AZAZ,
  branchApi,
  clearProbe,
  movedElsewhere,
  named,
  openAt,
  pathOf,
  pick,
  probe,
  question,
  SHAHBA,
  shownProbe,
  switcher,
  typedField,
  until,
} from './a13-support.tsx';
import { click, flush, type Rendered, type } from './render.tsx';
import { json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  vi.useRealTimers();
  await shown?.unmount();
  shown = undefined;
  clearProbe();
});

const text = () => document.body.textContent;
const isIn = (branch: { name: string }) => () =>
  switcher()?.textContent.includes(branch.name) === true;
const drawnFor = (branchId: string) => () => shownProbe()?.dataset['of'] === branchId;
const offline = () => Promise.reject(new TypeError('Failed to fetch'));

type Api = ReturnType<typeof branchApi>;
async function openQueue(api: Api): Promise<Rendered> {
  const r = await openAt(api, '/queue');
  shown = r;
  await until(drawnFor(SHAHBA.id));
  return r;
}
/** The answer of `path` waits until it is let go. */
function held(api: Api, path: string, answer: (body: unknown, url: URL) => Response) {
  const gate: { open: () => void } = { open: () => undefined };
  api.answers[path] = (body, url) => {
    const now = answer(body, url);
    return new Promise((done) => {
      gate.open = () => {
        done(now);
      };
    });
  };
  return gate;
}
const switchOf = (api: Api) => {
  const answer = api.answers['/api/me/switch'];
  if (!answer) throw new Error('no switch');
  return (body: unknown, url: URL) => answer(body, url) as Response;
};

describe('while the switch is on its way', () => {
  it('the page takes no word, and has it and the focus back when refused', async () => {
    const api = branchApi();
    await openQueue(api);
    const gate = held(api, '/api/me/switch', () =>
      json(403, { error: { code: 'branch_not_held', message: 'x' } }),
    );
    await pick(AZAZ.name);
    await until(() => isSwitchingHere(), 'the switch');
    expect(typedField().closest('[inert]')).not.toBeNull();
    gate.open();
    await until(() => !isSwitchingHere(), 'the refusal');
    expect(typedField().closest('[inert]')).toBeNull();
    expect(isIn(SHAHBA)()).toBe(true);
  });
});

describe('an answer that is lost', () => {
  it('after the server took the switch: the page is the new branch’s, and the other tabs hear it', async () => {
    const api = branchApi();
    await openQueue(api);
    const heard: unknown[] = [];
    const tab = new BroadcastChannel(TAB_CHANNEL);
    tab.addEventListener('message', (event) => heard.push((event.data as { type: string }).type));
    const take = switchOf(api);
    api.answers['/api/me/switch'] = (body, url) => {
      take(body, url);
      return offline();
    };
    await pick(AZAZ.name);
    await until(drawnFor(AZAZ.id), 'the new branch');
    expect(isIn(AZAZ)()).toBe(true);
    expect(text()).not.toContain('بقيت في العيادة الحالية');
    await flush(20);
    tab.close();
    expect(heard).toContain('switched');
  });

  it('while another read names the new branch first: the page is open at once, and it is said', async () => {
    const api = branchApi();
    const r = await openQueue(api);
    const take = switchOf(api);
    let cut: () => void = () => undefined;
    api.answers['/api/me/switch'] = (body, url) => {
      take(body, url);
      return new Promise((_done, reject) => {
        cut = () => {
          reject(new TypeError('Failed to fetch'));
        };
      });
    };
    await pick(AZAZ.name);
    await until(() => isSwitchingHere(), 'the switch');
    await askSessionAgain(r.router.options.context.shell, r.queryClient);
    await until(drawnFor(AZAZ.id), 'the new branch');
    expect(typedField().closest('[inert]')).toBeNull();
    cut();
    await until(() => text().includes(`أنت الآن في ${AZAZ.name}`), 'where it is');
  });

  it('while the session went elsewhere: does not claim the branch that was asked for', async () => {
    const api = branchApi();
    await openQueue(api);
    api.answers['/api/me/switch'] = () => {
      if (api.session) api.session = { ...api.session, branchId: null };
      return new Response('{}', { status: 503 });
    };
    await pick(AZAZ.name);
    await until(isIn({ name: 'كل الفروع' }), 'where it is');
    expect(text()).not.toContain(`أنت الآن في ${AZAZ.name}`);
  });

  it('before the server took it: says that the person stayed', async () => {
    const api = branchApi();
    await openQueue(api);
    api.answers['/api/me/switch'] = offline;
    await pick(AZAZ.name);
    await until(() => text().includes('بقيت في العيادة الحالية'), 'the words');
    expect(isIn(SHAHBA)()).toBe(true);
    expect(shownProbe()?.dataset['of']).toBe(SHAHBA.id);
  });

  it('with no answer about the session either: claims neither', async () => {
    const api = branchApi();
    await openQueue(api);
    api.answers['/api/me/switch'] = offline;
    api.answers['/api/auth/session'] = offline;
    await pick(AZAZ.name);
    await until(() => text().includes('لم نتأكد هل تم الانتقال'), 'the words');
    expect(text()).not.toContain('بقيت في العيادة الحالية');
    // The server had taken it, and the page goes there as soon as it answers.
    if (api.session) api.session = { ...api.session, branchId: AZAZ.id };
    delete api.answers['/api/auth/session'];
    await until(drawnFor(AZAZ.id), 'the new branch');
  });
});

describe('a session answer begun before the switch', () => {
  it('moves nobody back', async () => {
    const api = branchApi();
    const r = await openQueue(api);
    const old = api.session;
    let late: () => void = () => undefined;
    api.answers['/api/auth/session'] = () =>
      new Promise((done) => {
        late = () => {
          done(json(200, old));
        };
      });
    const { shell } = r.router.options.context;
    const asked = askSessionAgain(shell, r.queryClient);
    delete api.answers['/api/auth/session'];
    await pick(AZAZ.name);
    await until(drawnFor(AZAZ.id));
    late();
    await asked;
    await flush(20);
    expect(isIn(AZAZ)()).toBe(true);
    expect(r.queryClient.getQueryData(sessionQueryKey)).toMatchObject({
      session: { branchId: AZAZ.id },
    });
  });
});

describe('the same in another tab', () => {
  it('moves it back neither', async () => {
    const api = branchApi();
    const r = await openQueue(api);
    const old = api.session;
    let late: () => void = () => undefined;
    api.answers['/api/auth/session'] = () =>
      new Promise((done) => {
        late = () => {
          done(json(200, old));
        };
      });
    void r.queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    await flush(20);
    delete api.answers['/api/auth/session'];
    if (old) await movedElsewhere(api, { ...old, branchId: AZAZ.id });
    await until(drawnFor(AZAZ.id));
    late();
    await flush(60);
    expect(isIn(AZAZ)()).toBe(true);
  });
});

describe('a page that asks before it is left', () => {
  const blocked = async () => {
    probe.blocks = true;
    const api = branchApi();
    if (api.session)
      api.session = {
        ...api.session,
        idleExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
        absoluteExpiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(),
      };
    const r = await openQueue(api);
    await type(typedField(), 'كلام');
    // It does hold a page that is left by hand.
    void r.router.navigate({ to: '/account' });
    await flush(20);
    expect(pathOf(r)).toBe('/queue');
    return { api, r };
  };

  it('does not hold the idle sign-out, nor «خروج»', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-26T10:00:00Z') });
    const { api, r } = await blocked();
    api.answers['/api/auth/sign-out'] = () => {
      api.session = null;
      return new Response(null, { status: 204 });
    };
    await vi.advanceTimersByTimeAsync(16 * 60_000);
    await until(() => pathOf(r) === '/sign-in', 'sign-in');
    vi.useRealTimers();
    await r.unmount();
    shown = undefined;
    clearProbe();

    const again = await blocked();
    await click(named('خروج'));
    await until(() => question() !== null || pathOf(again.r) === '/sign-in', 'sign-in');
    expect(pathOf(again.r)).toBe('/sign-in');
  });

  it('the page kept for the return is of the hour the limit was reached, not of the waking', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-26T10:00:00Z') });
    const api = branchApi();
    if (api.session)
      api.session = {
        ...api.session,
        idleExpiresAt: '2026-12-26T10:15:00.000Z',
        absoluteExpiresAt: '2026-12-26T22:00:00.000Z',
      };
    const r = await openQueue(api);
    // The computer slept eleven hours.
    vi.setSystemTime(new Date('2026-12-26T21:00:00Z'));
    api.endSession('session_expired', 'idle');
    await r.queryClient.refetchQueries({ queryKey: ['me'] });
    await until(() => pathOf(r) === '/sign-in', 'sign-in');
    const kept = JSON.parse(sessionStorage.getItem('shifa:return') ?? '{}') as { at?: number };
    expect(kept.at).toBe(Date.parse('2026-12-26T10:15:00Z'));
  });
});
