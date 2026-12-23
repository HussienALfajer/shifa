// Slice A-07-16 (spec A-07 criterion 58; ADR-0057): a sign-out the server did not hear is finished the
// next time the session answers, so who opens the browser next never works as who left it; another
// session is left alone.
import { afterEach, describe, expect, it } from 'vitest';
import { createShellClient } from '../src/client.ts';
import { rememberOwed } from '../src/owed-sign-out.ts';
import { fetchSession, type SessionState, sessionQueryKey } from '../src/session.ts';
import { announceSignOut } from '../src/tabs.ts';
import { SUPPORT_SESSION } from './a02c-support.ts';
import { goOffline } from './a04s-support.ts';
import { button, click, field, flush, renderShell, type } from './render.tsx';
import { errorAnswer, type FakeApi, fakeApi, json, SESSION } from './support.ts';

const OTHER = '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0afd';

let unmount: (() => Promise<void>) | undefined;
afterEach(async () => {
  await unmount?.();
  unmount = undefined;
  localStorage.clear();
});

const ask = (api: FakeApi): Promise<SessionState> =>
  fetchSession(createShellClient({ baseUrl: 'http://shell.test/api', fetch: api.fetch }));

async function leaveUnheard(): Promise<FakeApi> {
  const api = fakeApi(SESSION);
  api.answers['/api/auth/sign-out'] = () => Promise.reject(new TypeError('Failed to fetch'));
  const shown = await renderShell('clinic', api, '/');
  unmount = shown.unmount;
  await click(button(shown.container, 'تسجيل الخروج'));
  for (let i = 0; i < 50 && shown.router.state.location.pathname !== '/sign-in'; i += 1)
    await flush(20);
  expect(shown.router.state.location.search).toMatchObject({ reason: 'sign_out_failed' });
  await unmount();
  unmount = undefined;
  return api;
}

describe('a sign-out the server did not hear', () => {
  it('is finished before the session is shown to anybody', async () => {
    const api = await leaveUnheard();
    // Still no answer: nobody is told that they are signed in.
    await expect(ask(api)).rejects.toThrow();
    api.answers['/api/auth/sign-out'] = () => errorAnswer(503, 'unavailable');
    await expect(ask(api)).rejects.toThrow('503');
    Reflect.deleteProperty(api.answers, '/api/auth/sign-out');
    expect(await ask(api)).toMatchObject({ kind: 'signed-out' });
    expect(api.session).toBeNull();
  });

  it.each([
    ['without a connection', false],
    ['with a server that does not answer', true],
  ])('leaves nothing of the page on the screen %s', async (_, line) => {
    const api = fakeApi(SESSION);
    const shown = await renderShell('clinic', api, '/account');
    unmount = shown.unmount;
    const hung: ((answer: Response) => void)[] = [];
    api.answers['/api/auth/session'] = () =>
      new Promise((resolve) => {
        hung.push(resolve);
      });
    api.answers['/api/auth/sign-out'] = () => Promise.reject(new TypeError('Failed to fetch'));
    const back = line ? undefined : await goOffline();
    await click(button(shown.container, 'خروج'));
    await flush(line ? 2300 : 200);
    expect(shown.router.state.location.pathname).toBe('/sign-in');
    expect(field(shown.container, 'كلمة المرور').value).toBe('');
    expect(() => button(shown.container, 'خروج')).toThrow();
    Reflect.deleteProperty(api.answers, '/api/auth/session');
    for (const answer of hung) answer(errorAnswer(401, 'unauthorized'));
    await back?.();
  });

  it('closes the person’s other tabs too, without an answer', async () => {
    const api = fakeApi(SESSION);
    const shown = await renderShell('clinic', api, '/account');
    unmount = shown.unmount;
    api.answers['/api/auth/session'] = () => Promise.reject(new TypeError('Failed to fetch'));
    const back = await goOffline();
    rememberOwed(SESSION.sessionId);
    announceSignOut('signed_out');
    await flush(200);
    expect(shown.router.state.location.pathname).toBe('/sign-in');
    expect(shown.queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
    await back();
  });

  it('takes a tab that finishes it to sign-in, with nothing left of the page', async () => {
    const api = fakeApi(SESSION);
    const shown = await renderShell('clinic', api, '/account');
    unmount = shown.unmount;
    rememberOwed(SESSION.sessionId);
    // As a focus does (`watchFocus`).
    void shown.queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    await flush(300);
    expect(api.session).toBeNull();
    expect(shown.router.state.location.pathname).toBe('/sign-in');
    expect(field(shown.container, 'كلمة المرور').value).toBe('');
  });

  it('never sends back who signs in on a slow line', async () => {
    const api = fakeApi(null);
    rememberOwed('0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0afe');
    api.answers['/api/auth/session'] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 2300));
      return api.session ? json(200, api.session) : errorAnswer(401, 'unauthorized');
    };
    const shown = await renderShell('clinic', api, '/sign-in');
    unmount = shown.unmount;
    await flush(2100);
    api.answers['/api/auth/sign-in'] = () => {
      api.session = SESSION;
      return json(200, SESSION);
    };
    await type(field(shown.container, 'رقم الهاتف'), '0930012345');
    await type(field(shown.container, 'كلمة المرور'), 'synthetic-password');
    await click(button(shown.container, 'دخول'));
    await flush(700);
    expect(shown.router.state.location.pathname).toBe('/');
  }, 10_000);

  it('is not forgotten because a support session answered', async () => {
    const api = await leaveUnheard();
    Reflect.deleteProperty(api.answers, '/api/auth/sign-out');
    const mine = api.session;
    api.session = { ...SUPPORT_SESSION, sessionId: OTHER };
    expect(await ask(api)).toMatchObject({ kind: 'signed-in' });
    api.session = mine;
    expect(await ask(api)).toMatchObject({ kind: 'signed-out' });
  });

  it('ends no session begun since', async () => {
    const api = await leaveUnheard();
    api.session = { ...SESSION, sessionId: '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0aff' };
    const before = api.calls.length;
    expect(await ask(api)).toMatchObject({ kind: 'signed-in' });
    expect(api.calls.slice(before)).toEqual(['GET /api/auth/session']);
  });

  it('leaves nothing behind when the server heard it', async () => {
    const api = fakeApi(SESSION);
    const shown = await renderShell('clinic', api, '/');
    unmount = shown.unmount;
    await click(button(shown.container, 'تسجيل الخروج'));
    await flush(100);
    api.session = SESSION;
    expect(await ask(api)).toMatchObject({ kind: 'signed-in' });
  });
});
