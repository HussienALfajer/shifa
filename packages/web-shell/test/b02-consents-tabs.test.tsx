// Slice B-02-10, the tabs that were open before the device went to a patient (spec B-02c criterion 6; the
// security review's finding): each hides the clinic at once, also without a network, and opens again only by
// the server's word; and the sign-in page fills nothing in for whoever holds the device.
import { createRandom, generatePhone } from '@shifa/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markHeld } from '../src/clinical/consents/held-mark.ts';
import { isAnswered } from '../src/clinical/data.ts';
import { sessionQueryKey } from '../src/session.ts';
import { TAB_CHANNEL } from '../src/tabs.ts';
import { must } from './a03-support.ts';
import { closePage, openPage, queriesOf, routerOf } from './a05d-support.ts';
import { VISIT_PAGE } from './a07-visit-support.ts';
import { FakeConsents, PATIENT_NAME } from './b02-consents-server.ts';
import { online, openConsents, patientPage, scrolling } from './b02-consents-support.ts';
import { field, flush, type } from './render.tsx';
import { fakeApi, SESSION } from './support.ts';

const PHONE = generatePhone(createRandom(2026_12_30), 'SY');
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scrolling();
});
afterEach(async () => {
  await closePage();
  online(true);
  vi.unstubAllGlobals();
});
const path = () => routerOf().state.location.pathname;
const page = () => document.body.textContent;
const tell = () => {
  const out = new BroadcastChannel(TAB_CHANNEL);
  out.postMessage({ type: 'handed', from: 'another tab' });
  out.close();
};
const KEY = 'shifa:with-patient';
const front = () => document.dispatchEvent(new Event('visibilitychange'));
/** The visit is open here; `server.isCut`: nothing reaches the server any more. */
async function openVisit() {
  const server = new FakeConsents();
  const api = await openConsents(server);
  return { server, sessionId: must(api.session, 'a session').sessionId };
}
/** Closed over an answer that never came: only the mark can have done it. */
const isClosedUnasked = () => {
  expect(path()).toBe('/consent');
  expect(patientPage()).toContain('الجهاز عند مريض يقرأ موافقته');
  expect(page()).not.toContain(PATIENT_NAME);
};

describe('a tab that was open before', () => {
  it('hides the clinic when it is told, though the server cannot be asked', async () => {
    const { server, sessionId } = await openVisit();
    expect(page()).toContain(PATIENT_NAME);
    server.lock('elsewhere');
    server.isCut = true;
    markHeld(sessionId);
    tell();
    await flush(80);
    isClosedUnasked();
  });

  it('one that slept hides it as it is brought to the front', async () => {
    const { server, sessionId } = await openVisit();
    server.lock('elsewhere');
    server.isCut = true;
    markHeld(sessionId);
    front();
    await flush(80);
    isClosedUnasked();
  });

  it('one of a session that is over does so too, and takes no mark away', async () => {
    const { server } = await openVisit();
    server.lock('elsewhere');
    server.isCut = true;
    markHeld('a-later-session');
    const mark = localStorage.getItem(KEY);
    front();
    window.dispatchEvent(new Event('focus'));
    await flush(80);
    isClosedUnasked();
    expect(localStorage.getItem(KEY)).toBe(mark);
  });

  it('hides it again at once when the device goes a second time', async () => {
    const { server, sessionId } = await openVisit();
    server.isCut = true;
    markHeld(sessionId);
    front();
    await flush(80);
    isClosedUnasked();
    // It came back, and this tab hears so.
    server.isCut = false;
    tell();
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
    server.lock('elsewhere');
    server.isCut = true;
    markHeld(sessionId);
    front();
    await flush(80);
    isClosedUnasked();
  });

  it('comes back to its page once the server says that the device is back', async () => {
    const { server, sessionId } = await openVisit();
    server.lock('elsewhere');
    markHeld(sessionId);
    tell();
    await flush(150);
    expect(path()).toBe('/consent');
    server.unlock();
    tell();
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('a mark that is out of date hides nothing for long, and is gone after it', async () => {
    const { sessionId } = await openVisit();
    markHeld(sessionId);
    window.dispatchEvent(new Event('focus'));
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('a message alone hides nothing', async () => {
    const { server } = await openVisit();
    server.isCut = true;
    tell();
    window.dispatchEvent(new Event('focus'));
    await flush(80);
    expect(path()).toBe(VISIT_PAGE);
    expect(page()).toContain(PATIENT_NAME);
  });

  it('that finds it out from the server leaves the mark for the others', async () => {
    const { server, sessionId } = await openVisit();
    server.lock('elsewhere');
    await queriesOf().invalidateQueries({ queryKey: sessionQueryKey });
    await flush(150);
    expect(path()).toBe('/consent');
    expect(localStorage.getItem(KEY)?.split(' ')[0]).toBe(sessionId);
  });
});

describe('signing in on a device that went to a patient', () => {
  const remember = () => {
    localStorage.setItem('shifa.signIn.phone', PHONE);
    localStorage.setItem('shifa.signIn.phoneAt', String(Date.now()));
  };
  const password = () => field(document.body, 'كلمة المرور');

  it('shows no phone and asks the browser for no saved password', async () => {
    remember();
    markHeld('the-session');
    await openPage(fakeApi(null), '/sign-in?reason=idle');
    expect(field(document.body, 'رقم الهاتف').value).toBe('');
    expect(password().autocomplete).toBe('new-password');
  });

  it('takes both away while it is open, and gives neither back', async () => {
    remember();
    await openPage(fakeApi(null), '/sign-in?reason=idle');
    await type(password(), 'typed before');
    const before = password();
    markHeld('a-later-session');
    front();
    await flush(20);
    expect(field(document.body, 'رقم الهاتف').value).toBe('');
    expect(password().autocomplete).toBe('new-password');
    expect(password().value).toBe('');
    // Another field, so nothing the browser filled in stays behind.
    expect(password()).not.toBe(before);
    localStorage.clear();
    front();
    await flush(20);
    expect(password().autocomplete).toBe('new-password');
  });

  it('elsewhere both are as they were, and signing in ends it', async () => {
    remember();
    await openPage(fakeApi(null), '/sign-in?reason=idle');
    expect(field(document.body, 'رقم الهاتف').value).toBe(PHONE);
    expect(password().autocomplete).toBe('current-password');
    await closePage();
    markHeld('the-session');
    await openPage(fakeApi(SESSION), '/');
    await flush(60);
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('what was sent while the device was with a patient', () => {
  it('is not answered by the lock: its id is kept and sent again', () => {
    const refused = (status: number) =>
      isAnswered({
        kind: 'refused',
        status,
        code: 'x',
        reasons: [],
        error: { code: 'stale', message: '' },
      });
    for (const status of [423, 429, 401]) expect(refused(status)).toBe(false);
    expect(isAnswered({ kind: 'noAnswer' })).toBe(false);
    expect(refused(409)).toBe(true);
    expect(isAnswered({ kind: 'ok', value: null })).toBe(true);
  });
});
