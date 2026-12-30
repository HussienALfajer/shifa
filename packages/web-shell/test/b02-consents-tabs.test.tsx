// Slice B-02-10, the tabs that were open before the device went to a patient (spec B-02c criterion 6; the
// security review's finding): each hides the clinic at once, also without a network, and opens again only by
// the server's word; and the sign-in page fills nothing in for whoever holds the device.
import { createRandom, generatePhone } from '@shifa/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markHeld } from '../src/clinical/consents/held-mark.ts';
import { isAnswered } from '../src/clinical/data.ts';
import { TAB_CHANNEL } from '../src/tabs.ts';
import { must } from './a03-support.ts';
import { closePage, openPage, routerOf } from './a05d-support.ts';
import { VISIT_PAGE } from './a07-visit-support.ts';
import { FakeConsents, PATIENT_NAME } from './b02-consents-server.ts';
import { online, openConsents, patientPage, scrolling } from './b02-consents-support.ts';
import { field, flush } from './render.tsx';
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
/** The visit is open here, and nothing reaches the server when `cut` says so. */
async function openVisit() {
  const server = new FakeConsents();
  const api = await openConsents(server);
  const net = { on: true };
  const { fetch } = api;
  api.fetch = (request) => (net.on ? fetch(request) : Promise.reject(new TypeError('offline')));
  return { server, net, sessionId: must(api.session, 'a session').sessionId };
}

describe('a tab that was open before', () => {
  it('hides the clinic when it is told, though the server cannot be asked', async () => {
    const { server, net, sessionId } = await openVisit();
    expect(page()).toContain(PATIENT_NAME);
    server.lock('elsewhere');
    net.on = false;
    markHeld(sessionId);
    tell();
    await flush(80);
    expect(path()).toBe('/consent');
    expect(patientPage()).toContain('الجهاز عند مريض يقرأ موافقته');
    expect(page()).not.toContain(PATIENT_NAME);
  });

  it('one that slept hides it as it is brought to the front', async () => {
    const { server, net, sessionId } = await openVisit();
    server.lock('elsewhere');
    net.on = false;
    markHeld(sessionId);
    document.dispatchEvent(new Event('visibilitychange'));
    await flush(80);
    expect(path()).toBe('/consent');
    expect(page()).not.toContain(PATIENT_NAME);
  });

  it('comes back to its page once the server says that the device is back', async () => {
    const { server, sessionId } = await openVisit();
    server.lock('elsewhere');
    markHeld(sessionId);
    tell();
    await flush(150);
    expect(path()).toBe('/consent');
    server.unlock();
    localStorage.clear();
    tell();
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
  });

  it('a mark that is out of date hides nothing for long, and is gone after it', async () => {
    const { sessionId } = await openVisit();
    markHeld(sessionId);
    window.dispatchEvent(new Event('focus'));
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
    expect(localStorage.getItem('shifa:with-patient')).toBeNull();
  });

  it('neither a message alone nor the mark of another session hides anything', async () => {
    const { net } = await openVisit();
    net.on = false;
    markHeld('another-session');
    tell();
    window.dispatchEvent(new Event('focus'));
    await flush(80);
    expect(path()).toBe(VISIT_PAGE);
    expect(page()).toContain(PATIENT_NAME);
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

  it('elsewhere both are as they were, and signing in ends it', async () => {
    remember();
    await openPage(fakeApi(null), '/sign-in?reason=idle');
    expect(field(document.body, 'رقم الهاتف').value).toBe(PHONE);
    expect(password().autocomplete).toBe('current-password');
    await closePage();
    markHeld('the-session');
    await openPage(fakeApi(SESSION), '/');
    await flush(60);
    expect(localStorage.getItem('shifa:with-patient')).toBeNull();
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
