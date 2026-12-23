// Slice A-07-16 on the screens (`A07Visit`, `A07Vitals`, `A07DiagnosisPicker`, `A07Extras`; spec A-07
// criteria 27, 39, 43, 58): what is written without a connection stays on the device, is shown as
// such, comes back after the page was lost and goes by itself; and a sign-out the member chooses
// asks first, with each way out of it.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { openDeviceStore } from '../src/clinical/device/store.ts';
import { deleteStore, enqueue, openStore } from '../src/offline/store.ts';
import { sessionQueryKey } from '../src/session.ts';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import { goOffline } from './a04s-support.ts';
import { Q_SAMER } from './a05-board-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
  toasts,
} from './a05d-support.ts';
import { commandOf } from './a05o-support.ts';
import { until } from './a06o-support.ts';
import { draft, NAME, vitals, WORDS } from './a07-device-support.ts';
import { ADD_API, FREE, START_API, start, writable } from './a07-diagnosis-support.ts';
import {
  a07Api,
  callsTo,
  NOTE_API,
  noteField,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
} from './a07-visit-support.ts';
import { CONTEXT_API, context, fieldOf, VITALS_API } from './a07-vitals-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

const page = () => one('[data-testid="visit"]');
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-testid="kept-row"]')];
const state = () => one('[data-testid="save-state"]').textContent;
const question = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
const lost = () => Promise.reject(new TypeError('Failed to fetch'));

let online: (() => Promise<void>) | undefined;
let api: FakeApi;

function bench(allowed = writable()): FakeApi {
  const made = a07Api('doctor', {
    ...allowed,
    vitals: [],
    allowed: [...allowed.allowed, 'add_vitals'],
  });
  const session = must(made.session, 'session');
  made.session = { ...session, permissions: [...session.permissions, 'clinical.intake.write'] };
  made.answers[CONTEXT_API] = () => json(200, context());
  made.answers[START_API] = () => json(200, start());
  made.answers[VITALS_API] = () => json(200, {});
  made.answers[ADD_API] = () => json(200, {});
  return made;
}

/** The store of the member signed in, opened as their page does. */
async function theirs() {
  const { tenantId, userId } = must(a07Api().session, 'session');
  const { key } = (await (
    await a07Api().fetch(new Request('http://shell.test/api/me/device-key'))
  ).json()) as { key: string };
  const raw = Uint8Array.from(atob(key), (c) => c.charCodeAt(0));
  const own = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return must(await openDeviceStore({ tenantId: tenantId ?? '', userId }, own), 'store');
}

async function offline() {
  for (const path of [NOTE_API, VITALS_API, ADD_API, '/api/auth/session']) api.answers[path] = lost;
  online = await goOffline();
}
async function back() {
  for (const path of [NOTE_API, VITALS_API, ADD_API, '/api/auth/session'])
    Reflect.deleteProperty(api.answers, path);
  Object.assign(api.answers, bench().answers);
  await online?.();
  online = undefined;
}

/** The visit, once the device keeps its note. */
async function openVisit(made = bench()) {
  api = made;
  await openPage(api, VISIT_PAGE);
  await until(() => api.calls.includes('GET /api/me/device-key'), 'the key');
  await flush(150);
}

async function write(words = WORDS) {
  await type(noteField('الخطة') as unknown as HTMLInputElement, words);
  await flush(400);
}

afterEach(async () => {
  await online?.();
  online = undefined;
  const kept = await theirs();
  await closePage();
  await kept.clear();
  kept.close();
});

describe('the note without a connection', () => {
  it('stays on the device, comes back after the page was lost, and goes by itself', async () => {
    await openVisit();
    await offline();
    expect(page().textContent).toContain('غير متصل · حُفظ على الجهاز:');
    expect(state()).toContain('غير متصل · على الخادم حتى');
    await write();
    expect(state()).toContain('غير متصل · حُفظ على الجهاز');
    // Counted with what waits, though its visit is open.
    await until(() => document.body.textContent.includes('واحد بانتظار الإرسال'), 'the tray');
    await closePage();
    await back();

    // The same member opens the clinic's home: it goes without the visit.
    await openPage(api, '/');
    await until(() => callsTo(api, `PUT ${NOTE_API}`) > 0, 'the save');
    expect(api.bodies[NOTE_API]?.at(-1)).toMatchObject({
      sections: [{ linkId: 'plan', text: WORDS, baseVersion: 0 }],
    });
  });

  it('is given back to its visit', async () => {
    await openVisit();
    await offline();
    await write();
    await closePage();
    await online?.();
    online = undefined;
    // The server still does not answer.
    Reflect.deleteProperty(api.answers, '/api/auth/session');
    await openPage(api, VISIT_PAGE);
    await until(() => noteField('الخطة').value === WORDS, 'the words');
  });

  it('lets its page be left without a question', async () => {
    await openVisit();
    await offline();
    await write();
    await routerOf().navigate({ to: '/' });
    await flush(200);
    expect(question()).toBeNull();
    expect(routerOf().state.location.pathname).toBe('/');
    await until(() => document.body.textContent.includes('واحد بانتظار الإرسال'), 'the tray');
  });

  it('waits for its member in the tray when it conflicts', async () => {
    api = bench();
    const kept = await theirs();
    await kept.drafts.put(draft({ problem: 'conflict' }));
    kept.close();
    await openPage(api, '/');
    await until(() => document.body.textContent.includes('واحد لم يُرسل وينتظر قرارك'), 'the tray');
    await click(buttonNamed(document, 'واحد لم يُرسل وينتظر قرارك'));
    await flush(60);
    expect(rows()[0]?.textContent).toContain(NAME);
    expect(rows()[0]?.textContent).toContain('تغيّر النص على جهاز آخر');
    expect(rows()[0]?.querySelector('a')?.getAttribute('href')).toContain(VISIT_PAGE);
    expect(document.body.textContent).toContain('ما توقّف لا يُرسل وحده');
    expect(document.body.textContent).not.toContain('ويُرسل وحده عند عودة الاتصال');
    // The only copy: asked first, and kept when they turn back.
    await click(buttonNamed(document, 'احذف «نص الملاحظة: «الخطة»» من الجهاز'));
    await flush(400);
    expect(question()?.textContent).toContain('لا يمكن استرجاعه');
    await click(buttonNamed(must(question(), 'question'), 'رجوع'));
    await flush(400);
    await click(buttonNamed(document, 'واحد لم يُرسل وينتظر قرارك'));
    await flush(60);
    expect(rows()).toHaveLength(1);
    await click(buttonNamed(document, 'احذف «نص الملاحظة: «الخطة»» من الجهاز'));
    await flush(400);
    await click(buttonNamed(must(question(), 'question'), 'احذف'));
    await until(() => rows().length === 0, 'the row to go');
  });

  it('is shown to be copied when its visit is no longer theirs', async () => {
    api = bench();
    const kept = await theirs();
    await kept.drafts.put(draft({ problem: 'not_found' }));
    kept.close();
    api.answers[VISIT_API] = () => errorAnswer(404, 'not_found');
    await openPage(api, VISIT_PAGE);
    await until(() => document.querySelector('[data-testid="visit-unsaved"]') !== null, 'words');
    expect(one('[data-testid="visit-unsaved"]').textContent).toContain(WORDS);
  });
});

describe('vitals and diagnoses without a connection', () => {
  it('a set waits on its card with its values, and goes with its own time', async () => {
    await openVisit();
    await click(buttonNamed(page(), 'سجّل العلامات'));
    await flush(80);
    await offline();
    expect(dialog().textContent).toContain('تُحفظ على الجهاز:');
    await type(fieldOf('pulse'), '88');
    await click(buttonNamed(dialog(), 'احفظ على الجهاز'));
    await flush(80);
    expect(toasts()).toContain('حُفظت العلامات على الجهاز');
    expect(rows()[0]?.textContent).toContain('88 /min');
    expect(rows()[0]?.textContent).toContain('على الجهاز · بانتظار الإرسال');
    expect(api.bodies[VITALS_API]).toBeUndefined();
    await back();
    await until(() => (api.bodies[VITALS_API]?.length ?? 0) === 1, 'the set');
    expect(api.bodies[VITALS_API]?.[0]).toMatchObject({
      visitId: VISIT_ID,
      values: { pulse: '88' },
    });
    await until(() => rows().length === 0, 'the row to go');
  });

  it('a recent diagnosis is added from the device, once', async () => {
    await openVisit();
    await click(buttonNamed(page(), 'أضف تشخيصًا'));
    await until(() => dialog().textContent.includes(FREE), 'the recent ones');
    await offline();
    expect(dialog().textContent).toContain('البحث في القائمة يحتاج اتصالًا:');
    const option = [...dialog().querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent.includes(FREE),
    );
    await click(must(option, 'the option'));
    await click(buttonNamed(dialog(), 'أضف إلى الزيارة'));
    await flush(80);
    expect(rows()[0]?.textContent).toContain(FREE);

    await click(buttonNamed(page(), 'أضف تشخيصًا'));
    await flush(80);
    const again = [...dialog().querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent.includes(FREE),
    );
    expect(again?.getAttribute('aria-disabled')).toBe('true');
    await click(buttonNamed(dialog(), 'إلغاء'));
    await back();
    await until(() => (api.bodies[ADD_API]?.length ?? 0) === 1, 'the diagnosis');
  });

  it('a refused one says why, and is removed by hand', async () => {
    api = bench();
    const kept = await theirs();
    await kept.writes.put(vitals({ problem: 'visit_signed' }));
    kept.close();
    await openPage(api, VISIT_PAGE);
    await until(() => rows().length === 1, 'the row');
    expect(rows()[0]?.textContent).toContain('وُقّعت الزيارة قبل وصوله');
    expect(hasButton(must(rows()[0], 'row'), 'إعادة المحاولة')).toBe(false);
    await click(must(rows()[0]?.querySelector('button'), 'remove'));
    await flush(400);
    await click(buttonNamed(must(question(), 'question'), 'احذف'));
    await until(() => rows().length === 0, 'the row to go');
  });
});

describe('a switch to another clinic', () => {
  const other = '0b6f4c1e-4a43-4f0e-9f61-3c3b1f6f0f01';
  const twoClinics = (tenantId: string | null) => ({
    clinics: [
      { id: tenantId, name: 'عيادة أولى' },
      { id: other, name: 'عيادة ثانية' },
    ].map(({ id, name }) => ({
      tenantId: id,
      name,
      status: 'active',
      selectable: true,
      roles: ['doctor'],
      tenantWide: false,
      lastActiveAt: null,
      solo: true,
      branches: [],
    })),
    invitations: [],
  });
  const toTheOther = async () => {
    await click(one('[data-testid="clinic-switcher"]'));
    await flush(80);
    const item = [...document.querySelectorAll('[role="menuitemradio"]')].find((m) =>
      m.textContent.includes('عيادة ثانية'),
    );
    await click(must(item, 'the other clinic'));
  };

  it('leaves what was not sent here, and says so', async () => {
    api = bench();
    const { tenantId } = must(api.session, 'session');
    api.answers['/api/me/clinics'] = () => json(200, twoClinics(tenantId));
    api.answers['/api/me/switch'] = () => {
      api.session = { ...must(api.session, 'session'), tenantId: other };
      return json(200, { tenantId: other, branchId: null });
    };
    api.answers[NOTE_API] = lost;
    await openPage(api, VISIT_PAGE);
    await until(() => document.querySelector('[data-testid="clinic-switcher"]') !== null, 'menu');
    await flush(150);
    await write();
    await toTheOther();
    await until(() => toasts().includes('بقي ما لم يُرسل على هذا الجهاز'), 'the words');
    expect(question()).toBeNull();
    expect(routerOf().state.location.pathname).toBe('/');
    const kept = await theirs();
    expect((await kept.drafts.all())[0]?.note.sections[0]?.text).toBe(WORDS);
    kept.close();
  });

  it('is not made while words are neither saved nor kept', async () => {
    api = bench();
    const { tenantId } = must(api.session, 'session');
    api.answers['/api/me/device-key'] = () => errorAnswer(403, 'forbidden');
    api.answers['/api/me/clinics'] = () => json(200, twoClinics(tenantId));
    api.answers[NOTE_API] = lost;
    await openPage(api, VISIT_PAGE);
    await until(() => document.querySelector('[data-testid="clinic-switcher"]') !== null, 'menu');
    await flush(150);
    await write();
    await toTheOther();
    await until(() => document.body.textContent.includes('في زيارة مفتوحة نص لم يُحفظ'), 'why');
    expect(callsTo(api, 'POST /api/me/switch')).toBe(0);
    expect(noteField('الخطة').value).toBe(WORDS);
  });
});

describe('a member with a second factor', () => {
  it('has the key asked for once it passed', async () => {
    api = bench();
    const whole = must(api.session, 'session');
    api.session = { ...whole, mfa: 'pending', mfaRequired: true };
    await openPage(api, '/');
    await flush(200);
    expect(routerOf().state.location.pathname).toBe('/mfa');
    expect(callsTo(api, 'GET /api/me/device-key')).toBe(0);
    api.session = { ...whole, mfa: 'verified', mfaRequired: true };
    const { queryClient } = must(routerOf().options.context, 'context');
    void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    await until(() => callsTo(api, 'GET /api/me/device-key') === 1, 'the key');
  });
});

describe('a sign-out the member chooses', () => {
  const out = async () => {
    await click(buttonNamed(document, 'خروج'));
    await until(() => question() !== null, 'the question');
  };
  const signedOut = () => callsTo(api, 'POST /api/auth/sign-out') > 0;

  it('saves what is being typed first, and then asks nothing', async () => {
    await openVisit();
    await type(noteField('الخطة') as unknown as HTMLInputElement, WORDS);
    await click(buttonNamed(document, 'خروج'));
    await until(signedOut, 'the sign-out');
    expect(callsTo(api, `PUT ${NOTE_API}`)).toBe(1);
    expect(question()).toBeNull();
  });

  it('offline: names what waits, leaves it here, or stays', async () => {
    await openVisit();
    await offline();
    await write();
    await out();
    const words = must(question(), 'question').textContent;
    expect(words).toContain('غير متصل: لم يُرسل كل شيء');
    expect(words).toContain('«الخطة»');
    expect(words).toContain('خلال 30 يومًا');
    expect(buttonNamed(must(question(), 'question'), 'أرسلها ثم اخرج').disabled).toBe(true);
    await click(buttonNamed(must(question(), 'question'), 'ابقَ'));
    await flush(60);
    expect(signedOut()).toBe(false);

    await out();
    await click(buttonNamed(must(question(), 'question'), 'اخرج وأبقِها على الجهاز'));
    await until(signedOut, 'the sign-out');
    const session = a07Api().session;
    api.session = session;
    const kept = await theirs();
    expect(await kept.drafts.all()).toHaveLength(1);
    kept.close();
  });

  it('deletes only after a second question that names what is lost', async () => {
    await openVisit();
    await offline();
    await write();
    await out();
    await click(buttonNamed(must(question(), 'question'), 'اخرج واحذفها من الجهاز'));
    await flush(80);
    expect(document.body.textContent).toContain('يضيع: نص «الخطة» في زيارة');
    await click(buttonNamed(document, 'احذف واخرج'));
    await until(signedOut, 'the sign-out');
    api.session = a07Api().session;
    const kept = await theirs();
    expect(await kept.drafts.all()).toEqual([]);
    kept.close();
  });

  it('deletes nothing when they stay for the queue’s own changes', async () => {
    api = bench();
    const { tenantId, userId } = must(api.session, 'session');
    const branchId = BRANCH;
    api.session = { ...must(api.session, 'session'), branchId };
    const queue = { tenantId: tenantId ?? '', userId, branchId };
    const db = await openStore(queue);
    await enqueue(db, commandOf('recall', { queueId: Q_SAMER }), { number: null });
    db.close();
    await openPage(api, VISIT_PAGE);
    await flush(150);
    await offline();
    await write();
    await out();
    await click(buttonNamed(must(question(), 'question'), 'اخرج واحذفها من الجهاز'));
    await flush(80);
    await click(buttonNamed(document, 'احذف واخرج'));
    await until(() => question()?.textContent.includes('البقاء') === true, 'the second warning');
    await click(buttonNamed(must(question(), 'question'), 'البقاء'));
    await flush(80);
    expect(signedOut()).toBe(false);
    const kept = await theirs();
    expect(await kept.drafts.all()).toHaveLength(1);
    kept.close();
    await deleteStore(queue);
  });

  it('online: sends what waits, then leaves by itself; what is refused stays and is said', async () => {
    api = bench();
    api.answers[VITALS_API] = lost;
    const kept = await theirs();
    await kept.writes.put(vitals());
    kept.close();
    await openPage(api, '/');
    await until(() => (api.bodies[VITALS_API]?.length ?? 0) > 0, 'the first try');
    await flush(60);
    await out();
    const send = () => buttonNamed(must(question(), 'question'), 'أرسلها ثم اخرج');
    await click(send());
    await until(() => question()?.textContent.includes('لم يُرسل كل شيء. ما بقي') === true, 'left');
    expect(hasButton(must(question(), 'question'), 'اخرج وأبقِها على الجهاز')).toBe(true);
    expect(signedOut()).toBe(false);
    api.answers[VITALS_API] = () => json(200, {});
    await click(send());
    await until(signedOut, 'the sign-out');
  });
});
