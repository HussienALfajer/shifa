// Back to one's page after an automatic sign-out, and to a television's pairing link (slice A-13-04; spec
// A-13 criteria 16 to 18; OD-329).
import type { SessionView } from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RETURN_WITHIN_MS, readKept } from '../src/branch-change/return.ts';
import { sessionQueryKey } from '../src/session.ts';
import { announceSignOut } from '../src/tabs.ts';
import {
  AZAZ,
  branchApi,
  clearProbe,
  ID,
  named,
  openAt,
  PATIENT,
  pathOf,
  SHAHBA,
  shownProbe,
  switcher,
  until,
} from './a13-support.tsx';
import { click, flush, type Rendered } from './render.tsx';
import { errorAnswer, fakeApi, SESSION } from './support.ts';

const KEY = 'shifa:return';
let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  clearProbe();
  vi.useRealTimers();
});

const page = (): Rendered => {
  if (!shown) throw new Error('nothing is shown');
  return shown;
};

type Api = ReturnType<typeof branchApi>;
const kept = () => sessionStorage.getItem(KEY);
const must = (session: SessionView | null): SessionView => {
  if (!session) throw new Error('no session');
  return session;
};

/** The server ends the session with `reason`, and the page hears it from any answer. */
async function endedWith(api: Api, r: Rendered, code: string, reason?: string) {
  api.endSession(code, reason);
  await r.queryClient.refetchQueries({ queryKey: ['me'] });
  await until(() => pathOf(r) === '/sign-in', 'sign-in');
}

/** A new sign-in in the same tab, which leads home as every finished sign-in does. */
async function signedInAgain(r: Rendered, session: SessionView): Promise<Api> {
  await r.unmount();
  const api = branchApi();
  api.session = { ...session, sessionId: ID(90) };
  shown = await openAt(api, '/');
  await flush(50);
  return api;
}

const PAGE = `/patients/${PATIENT}`;

/** The idle limit ended the session on `path`. */
async function idleOn(path: string, ...keys: string[]) {
  const api = branchApi();
  if (api.session)
    api.session = {
      ...api.session,
      permissions: [...api.session.permissions, ...keys],
      // The page is kept as of this hour (A-13 audit), so it is today's.
      idleExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(),
    };
  const session = must(api.session);
  shown = await openAt(api, path);
  await until(() => switcher() !== null);
  await endedWith(api, shown, 'session_expired', 'idle');
  return { r: shown, session };
}

describe('the return after an automatic sign-out', () => {
  it('leads the same person back to the page once', async () => {
    const { r, session } = await idleOn(`${PAGE}?tab=files&q=%D8%B3%D9%84%D9%85%D9%89`);
    // The route and ids; nothing of the rest of the address.
    expect(JSON.parse(kept() ?? '{}')).toEqual({
      to: '/patients/$id',
      params: { id: PATIENT },
      userId: SESSION.userId,
      tenantId: ID(1),
      branchId: SHAHBA.id,
      at: expect.any(Number) as number,
    });
    await signedInAgain(r, session);
    const back = page();
    await until(() => pathOf(back) === PAGE, 'the page');
    expect(back.router.state.location.search).toEqual({});
    expect(shownProbe()).not.toBeNull();
    expect(kept()).toBeNull();
    // Once: the home page is the home page again.
    await back.router.navigate({ to: '/' });
    await flush(50);
    expect(pathOf(back)).toBe('/');
  });

  // Another tab may have ended the session first: the server then names another reason, or none.
  it.each<[string, (() => Response) | null]>([
    ['', null],
    [', answered 401 ended', () => errorAnswer(401, 'session_expired', { reason: 'ended' })],
    [', answered 401 without a reason', () => errorAnswer(401, 'unauthorized')],
  ])('comes from the tab’s own timer too%s', async (_, answer) => {
    vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-26T10:00:00Z') });
    const api = branchApi();
    const session = must(api.session);
    api.session = {
      ...session,
      idleExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(Date.now() + 12 * 3_600_000).toISOString(),
    };
    shown = await openAt(api, '/queue');
    if (answer)
      api.answers['/api/auth/sign-out'] = () => {
        api.session = null;
        return answer();
      };
    await vi.advanceTimersByTimeAsync(16 * 60_000);
    await flush(20);
    const r = shown;
    await until(() => pathOf(r) === '/sign-in', 'sign-in');
    expect(kept()).toContain('"/queue"');
  });

  it('waits for the second factor', async () => {
    const { r, session } = await idleOn('/queue');
    const api = await signedInAgain(r, { ...session, mfa: 'pending' });
    const now = page();
    expect(pathOf(now)).toBe('/mfa');
    expect(kept()).not.toBeNull();
    api.session = { ...must(api.session), mfa: 'verified' };
    now.queryClient.setQueryData(sessionQueryKey, { kind: 'signed-in', session: api.session });
    await now.router.navigate({ to: '/' });
    await until(() => pathOf(now) === '/queue', 'the page');
  });

  it.each<[string, (s: SessionView) => SessionView]>([
    ['another person', (s) => ({ ...s, userId: ID(80) })],
    ['another branch', (s) => ({ ...s, branchId: AZAZ.id })],
    ['all the branches', (s) => ({ ...s, branchId: null })],
    ['another clinic', (s) => ({ ...s, tenantId: ID(2), branchId: ID(21) })],
    ['a key that is gone', (s) => ({ ...s, permissions: [] })],
  ])('leads %s home, and is forgotten', async (_, change) => {
    const { r, session } = await idleOn('/queue');
    await signedInAgain(r, change(session));
    expect(pathOf(page())).toBe('/');
    expect(kept()).toBeNull();
  });

  it('is forgotten after twelve hours', async () => {
    const { r, session } = await idleOn('/queue');
    const old = JSON.parse(kept() ?? '{}') as { at: number };
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...old, at: Date.now() - RETURN_WITHIN_MS - 60_000 }),
    );
    await signedInAgain(r, session);
    expect(pathOf(page())).toBe('/');
    expect(kept()).toBeNull();
  });

  it('is forgotten when another page is opened first', async () => {
    const { r, session } = await idleOn('/queue');
    await r.unmount();
    const api = branchApi();
    api.session = session;
    shown = await openAt(api, '/account');
    expect(kept()).toBeNull();
  });

  it('is used up on the export page too, whose guard is its own', async () => {
    const { r, session } = await idleOn('/settings/export', 'clinic.export');
    await signedInAgain(r, session);
    await until(() => pathOf(page()) === '/settings/export', 'the page');
    expect(kept()).toBeNull();
    await page().router.navigate({ to: '/' });
    await flush(50);
    expect(pathOf(page())).toBe('/');
  });

  it('is kept in a second tab, whose session another one had ended', async () => {
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(() => switcher() !== null);
    // The server names the idle limit once; a later request hears only that the session ended.
    api.endSession('session_expired', 'ended');
    announceSignOut('idle');
    await until(() => pathOf(page()) === '/sign-in', 'sign-in');
    expect(kept()).toContain('"/queue"');
  });

  it('is not kept from the home page', async () => {
    await idleOn('/');
    expect(kept()).toBeNull();
  });

  it.each([
    ['the twelve-hour limit', 'session_expired', 'absolute'],
    ['a session that was closed', 'unauthorized', undefined],
    ['a change of password', 'session_expired', 'password_changed'],
  ])('is not kept after %s', async (_, code, reason) => {
    const api = branchApi();
    shown = await openAt(api, '/queue');
    await until(() => switcher() !== null);
    await endedWith(api, shown, code, reason);
    expect(kept()).toBeNull();
  });

  it.each<[string, (() => Response) | null]>([
    ['', null],
    [
      ', even when the idle limit was reached meanwhile',
      () => errorAnswer(401, 'session_expired', { reason: 'idle' }),
    ],
  ])('is not kept after «خروج»%s', async (_, answer) => {
    const api = branchApi();
    if (answer)
      api.answers['/api/auth/sign-out'] = () => {
        api.session = null;
        return answer();
      };
    shown = await openAt(api, '/queue');
    await until(() => switcher() !== null);
    await click(named('خروج'));
    const r = shown;
    await until(() => pathOf(r) === '/sign-in', 'sign-in');
    expect(kept()).toBeNull();
  });

  it('is not kept from a support session', async () => {
    const api = branchApi();
    api.session = {
      ...must(api.session),
      support: { grantId: ID(70), clinicName: 'عيادة', endsAt: '2030-01-01T00:00:00.000Z' },
    } as unknown as SessionView;
    shown = await openAt(api, '/queue');
    await until(() => shownProbe() !== null);
    api.endSession('session_expired', 'idle');
    await shown.queryClient.refetchQueries({ queryKey: sessionQueryKey });
    await until(() => pathOf(page()) === '/sign-in', 'sign-in');
    expect(kept()).toBeNull();
  });
});

describe('what the tab’s storage may name', () => {
  const good = {
    to: '/patients/$id',
    params: { id: PATIENT },
    userId: ID(1),
    tenantId: ID(2),
    branchId: null,
    at: 5,
  };

  it('is read when every part has its shape', () => {
    expect(readKept(JSON.stringify(good))).toEqual(good);
  });

  it.each<[string, unknown]>([
    ['nothing', null],
    ['no object', 'x'],
    ['another site', { ...good, to: 'https://example.test/' }],
    ['a path without a scheme', { ...good, to: '//example.test' }],
    ['a script', { ...good, to: 'javascript:alert(1)' }],
    ['a name every object has', { ...good, to: 'constructor' }],
    ['a page outside the clinic', { ...good, to: '/sign-in' }],
    ['a missing id', { ...good, params: {} }],
    ['an id that is a path', { ...good, params: { id: '../../sign-in' } }],
    ['an id that is a word with a space', { ...good, params: { id: 'سلمى الحلبي' } }],
    ['a person that is no id', { ...good, userId: 'x' }],
    ['a time that is no number', { ...good, at: 'now' }],
  ])('%s is not', (_, value) => {
    expect(readKept(JSON.stringify(value))).toBeNull();
  });

  it('broken text is not, and a parameter the route does not have is dropped', () => {
    expect(readKept('{')).toBeNull();
    expect(readKept(JSON.stringify({ ...good, params: { id: PATIENT, x: 'y' } }))?.params).toEqual({
      id: PATIENT,
    });
  });
});

describe('a television’s pairing link opened signed out', () => {
  const signIn = async (path: string, keys = ['queue.setup.manage']) => {
    const api = fakeApi(null);
    shown = await openAt(api, path);
    const r = shown;
    expect(pathOf(r)).toBe('/sign-in');
    const session = { ...must(branchApi().session), permissions: keys };
    api.session = session;
    r.queryClient.setQueryData(sessionQueryKey, { kind: 'signed-in', session });
    await r.router.navigate({ to: '/' });
    await flush(80);
    return r;
  };

  it('is opened after signing in, once', async () => {
    const r = await signIn('/settings/screens/add?code=123456');
    expect(pathOf(r)).toBe('/settings/screens/add');
    expect(shownProbe()?.textContent).toContain('123456');
    expect(kept()).toBeNull();
    await r.router.navigate({ to: '/' });
    await flush(50);
    expect(pathOf(r)).toBe('/');
  });

  it('leads home a person who may not add a screen', async () => {
    expect(pathOf(await signIn('/settings/screens/add?code=123456', []))).toBe('/');
  });

  it.each([
    ['a code of another shape', '/settings/screens/add?code=12'],
    ['no code', '/settings/screens/add'],
    ['any other page', '/queue'],
    ['a next address', '/sign-in?next=//example.test'],
  ])('%s leads home as before', async (_, path) => {
    expect(pathOf(await signIn(path))).toBe('/');
  });
});
