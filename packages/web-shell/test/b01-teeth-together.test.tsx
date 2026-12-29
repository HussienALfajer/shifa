// Slice B-01-05 on the screen (spec B-01a criteria 19, 20 and B-01a's edge cases): recording without
// a connection, what waits after the page was lost, one tooth that two people wrote on, a visit
// that changed elsewhere, two charts that were merged; and the mouth on the patient's chart.
import 'fake-indexeddb/auto';
import { deleteDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';
import { holdLock } from '../src/clinical/device/locks.ts';
import { draftsName, teethRow } from '../src/clinical/device/store.ts';
import { must } from './a03-support.ts';
import { goOffline } from './a04s-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { CHART_PAGE, PATIENT, recordApi, SUMMARY_API, summary } from './a07-chart-support.ts';
import { attachment, context } from './a07-files-support.ts';
import { a07Api, callsTo, VISIT_API, VISIT_ID, VISIT_PAGE, visit } from './a07-visit-support.ts';
import {
  FakeMouth,
  HELPER,
  line,
  MOUTH_API,
  mark,
  OLD_VISIT,
  pick,
  pressIn,
  pressTooth,
  recorded,
  recordRow,
  TEETH_API,
  take,
  teethApi,
  teethPage,
  toothButton,
  withTeeth,
} from './b01-teeth-support.ts';
import { click, flush, type } from './render.tsx';
import { deviceKeyOf, errorAnswer, type FakeApi, json } from './support.ts';

const KEY_API = '/api/me/device-key';
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
let online: (() => Promise<void>) | undefined;

afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
  const { tenantId, userId } = must(a07Api().session, 'session');
  await deleteDB(draftsName({ tenantId: tenantId ?? '', userId }));
});

async function open(server: FakeMouth, api: FakeApi = teethApi(server)) {
  await openPage(api, VISIT_PAGE);
  await until(() => api.calls.includes('GET /api/me/device-key'), 'the key');
  await until(() => document.querySelector('[data-tooth]') !== null, 'the mouth');
  await flush(100);
  return api;
}
const root = async (n: number) => {
  await pressTooth(n);
  await take('معالجة لبّية');
};

describe('without a connection', () => {
  it('goes on, holds the signing, and sends all of it when it is back', async () => {
    const server = recorded();
    const api = await open(server);
    const answer = must(api.answers[TEETH_API], 'the answer');
    for (const path of [TEETH_API, '/api/auth/session']) api.answers[path] = lost;
    online = await goOffline();
    await root(26);
    await root(27);
    expect(document.body.textContent).toContain('لا شبكة الآن، والتسجيل مستمر');
    expect(mark()).toBe('محفوظ على الجهاز، ينتظر الإرسال: 2');
    expect(one('[data-testid="visit-bar"]').textContent).toContain('التوقيع ينتظر وصول ما سجّلته.');
    expect(buttonNamed(document, 'توقيع').disabled).toBe(true);
    api.answers[TEETH_API] = answer;
    Reflect.deleteProperty(api.answers, '/api/auth/session');
    await online();
    online = undefined;
    await until(() => mark().startsWith('محفوظ') && !mark().includes('ينتظر'), 'all sent');
    expect(server.standing()).toEqual(expect.arrayContaining(['26 root_canal', '27 root_canal']));
    expect(buttonNamed(document, 'توقيع').disabled).toBe(false);
  });

  it('comes back after the page was closed, and goes by itself from any other', async () => {
    const server = recorded();
    const api = await open(server);
    api.answers[TEETH_API] = lost;
    await root(26);
    await flush(100);
    await closePage();
    await open(server, api);
    await until(() => mark().includes('ينتظر الإرسال'), 'what waits');
    await pressTooth(26);
    expect(recordRow('معالجة لبّية').textContent).toContain('معالجة لبّية');
    await routerOf().navigate({ to: '/' });
    withTeeth(api, server);
    await until(() => server.standing().includes('26 root_canal'), 'the record to go');
  });

  it('and the words of a note that never joined it, whole', async () => {
    const server = recorded();
    await open(server);
    server.isDraft = false;
    await pressTooth(26);
    await pressIn(teethPage(), 'أضف ملاحظة');
    await type(one('textarea', teethPage()) as unknown as HTMLInputElement, 'ألم عند العض');
    await pressIn(teethPage(), 'احفظ الملاحظة');
    await until(() => document.querySelector('[data-testid="teeth-closed"]') !== null, 'why');
    expect(one('[data-testid="teeth-closed"]').textContent).toContain('ألم عند العض');
  });

  it('waits for what another page of this device holds, before the visit is signed', async () => {
    const server = recorded();
    const api = await open(server);
    api.answers[TEETH_API] = lost;
    await root(26);
    await flush(100);
    await closePage();
    const { tenantId, userId } = must(a07Api().session, 'session');
    const name = `${draftsName({ tenantId: tenantId ?? '', userId })}:${teethRow(VISIT_ID)}`;
    const release = must(await holdLock(name, new AbortController().signal), 'the lock');
    await open(server, api);
    await until(() => buttonNamed(document, 'توقيع').disabled, 'the signing to be held');
    expect(one('[data-testid="visit-bar"]').textContent).toContain(
      'على هذا الجهاز تسجيل لأسنان هذه الزيارة لم يصل بعد',
    );
    withTeeth(api, server);
    release();
    await until(() => server.standing().includes('26 root_canal'), 'the record to go');
    await until(() => !buttonNamed(document, 'توقيع').disabled, 'the signing');
  });

  it('is not signed when that is known only once the question is open', async () => {
    const server = recorded();
    const api = await open(server);
    api.answers[TEETH_API] = lost;
    await root(26);
    await flush(100);
    await closePage();
    const { tenantId, userId } = must(a07Api().session, 'session');
    const name = `${draftsName({ tenantId: tenantId ?? '', userId })}:${teethRow(VISIT_ID)}`;
    const release = must(await holdLock(name, new AbortController().signal), 'the lock');
    const wait = Promise.withResolvers<undefined>();
    api.answers[KEY_API] = async () => {
      await wait.promise;
      return deviceKeyOf(api.session);
    };
    await open(server, api);
    await pressIn(document, 'توقيع');
    await flush(80);
    expect(dialog().textContent).toContain('توقيع زيارة');
    wait.resolve(undefined);
    await until(() => buttonNamed(document, 'توقيع').disabled, 'the signing to be held');
    await pressIn(dialog(), 'وقّع الزيارة');
    await flush(80);
    expect(noDialog()).toBe(true);
    expect(callsTo(api, `POST ${VISIT_API}/sign`)).toBe(0);
    release();
  });

  it('is told when the chart was taken away, and signed only after it was read', async () => {
    const server = recorded();
    const api = await open(server);
    api.answers[TEETH_API] = () => errorAnswer(403, 'forbidden');
    api.answers[VISIT_API] = () => json(200, visit({ teeth: null, alerts: [] }));
    await root(26);
    await until(() => document.querySelector('[role="tab"]') === null, 'the chart to go');
    expect(one('[data-testid="teeth-closed"]').textContent).toContain('السن 26، معالجة لبّية');
    expect(buttonNamed(document, 'توقيع').disabled).toBe(true);
    await pressIn(one('[data-testid="teeth-closed"]'), 'قرأتها');
    await until(() => !buttonNamed(document, 'توقيع').disabled, 'the signing');
    expect(document.querySelector('[data-testid="teeth-closed"]')).toBeNull();
  });

  it('a visit signed meanwhile says what never joined it', async () => {
    const server = recorded();
    const api = await open(server);
    server.isDraft = false;
    await root(26);
    await until(() => document.querySelector('[data-testid="teeth-closed"]') !== null, 'why');
    expect(one('[data-testid="teeth-closed"]').textContent).toContain('السن 26، معالجة لبّية');
    expect(callsTo(api, `POST ${TEETH_API}`)).toBeGreaterThan(0);
  });
});

describe('one tooth that two people wrote on', () => {
  async function clash() {
    const server = recorded();
    const api = await open(server);
    server.add('fracture', 47, {}, { visitId: VISIT_ID, by: HELPER });
    await pressTooth(47);
    await pick('الإطباقي');
    await take('نخر');
    await until(() => mark().includes('ينتظر اختيارك'), 'the conflict');
    return { server, api };
  }

  it('shows both beside each other, and says that nothing is lost', async () => {
    await clash();
    expect(document.body.textContent).toContain('تسجيلان على السن 47 في الوقت نفسه');
    expect(document.body.textContent).toContain(HELPER);
    expect(mark()).toBe('السن 47 ينتظر اختيارك');
    expect(one('[data-testid="visit-bar"]').textContent).toContain(
      'اختر أولًا ما يبقى على السن 47.',
    );
    await pressIn(document, 'قارن واختر');
    expect(dialog().textContent).toContain('السن 47: ماذا يبقى؟');
    expect(dialog().textContent).toContain('نخر: الإطباقي');
    expect(dialog().textContent).toContain('كسر');
  });

  it.each([
    ['أبقِ الاثنين', ['47 fracture', '47 caries O']],
    ['أبقِ تسجيلي', ['47 caries O']],
    [`أبقِ تسجيل ${HELPER}`, ['47 fracture']],
  ])('%s', async (name, left) => {
    const { server } = await clash();
    await pressIn(document, 'قارن واختر');
    await pressIn(dialog(), name);
    await until(() => !mark().includes('ينتظر') && !mark().includes('يُرسل'), 'the choice to go');
    expect(noDialog()).toBe(true);
    expect(
      server
        .standing()
        .filter((s) => s.startsWith('47'))
        .toSorted(),
    ).toEqual(left.toSorted());
    expect(buttonNamed(document, 'توقيع').disabled).toBe(false);
  });
});

describe('two charts that were merged', () => {
  const merged = () => {
    const server = new FakeMouth()
      .add('filling', 26, { surfaces: ['O'] })
      .add('caries', 26, { surfaces: ['O'] }, { visitId: 'b0000000-0000-4000-8000-000000000001' });
    server.merges = [
      {
        kept: new Set([OLD_VISIT]),
        other: new Set(['b0000000-0000-4000-8000-000000000001']),
        last: must(server.events.at(-1), 'an event').id,
      },
    ];
    return server;
  };

  it('tell nothing once the mouth is no longer this member’s to read', async () => {
    const api = await open(merged());
    expect(document.body.textContent).toContain('في الملفين المدموجين');
    api.answers[MOUTH_API] = () => errorAnswer(403, 'forbidden');
    online = await goOffline();
    await online();
    online = undefined;
    await until(() => document.body.textContent.includes('لا يحق لك رؤية مخطط الأسنان'), 'why');
    expect(document.body.textContent).not.toContain('في الملفين المدموجين');
  });

  it('ask which record is true, and one answer is enough', async () => {
    const server = merged();
    await open(server);
    expect(document.body.textContent).toContain('في الملفين المدموجين سجلان مختلفان على السن 26');
    await pressIn(document, 'قارن واختر');
    expect(dialog().textContent).toContain('حشوة: الإطباقي');
    await pressIn(dialog(), 'أبقِ سجل هذا الملف');
    await flush(60);
    expect(server.standing()).toEqual(['26 filling O']);
    expect(hasButton(document, 'قارن واختر')).toBe(false);
  });
});

describe('the mouth on the patient’s chart', () => {
  const API = `/api/clinical/patients/${PATIENT}/teeth`;
  const chartOf = (teeth: 'read' | 'off' | null) => {
    const server = recorded();
    server.writing = null;
    const api = recordApi();
    api.answers[SUMMARY_API] = () => json(200, summary({ teeth }));
    api.answers[API] = () => json(200, { ...server.read(null), patientId: PATIENT });
    return api;
  };

  it('is read, with nothing to write, and asked for only when it is opened', async () => {
    const api = chartOf('read');
    await openPage(api, `${CHART_PAGE}?tab=clinical`);
    await flush(80);
    expect(callsTo(api, `GET ${API}`)).toBe(0);
    const tab = [...document.querySelectorAll('[role="tab"]')].find(
      (t) => t.textContent === 'الأسنان',
    );
    await click(must(tab, 'the tab'));
    await until(() => document.querySelector('[data-tooth]') !== null, 'the mouth');
    expect(line()).toBe('للقراءة فقط: اضغط سنًا لترى ما سُجّل عليه.');
    await click(toothButton(46));
    expect(teethPage().textContent).toContain('حساس للبارد');
    expect(document.querySelector('[data-slot="item-picker"]')).toBeNull();
    expect(callsTo(api, `GET ${API}`)).toBe(1);
  });

  it('is read once more after a photo was given its tooth in the files', async () => {
    const api = chartOf('read');
    const file = attachment(1, { type: 'film_photo' });
    const FILE = `/api/clinical/attachments/${file.id}`;
    const files = `/api/clinical/patients/${PATIENT}/attachments`;
    api.answers[files] = () => json(200, { items: [file], hiddenCount: null, allowed: ['attach'] });
    api.answers[`/api/clinical/patients/${PATIENT}/attach-context`] = () => json(200, context());
    api.answers[FILE] = () => json(200, { ...file, teeth: [16], version: 2 });
    api.answers['/api/clinic/capabilities'] = () =>
      json(200, { entitlements: { 'pack.dental': true }, limits: [], flags: {} });
    await openPage(api, `${CHART_PAGE}?tab=teeth`);
    await until(() => document.querySelector('[data-tooth]') !== null, 'the mouth');
    const go = async (name: string) => {
      const tab = [...document.querySelectorAll('[role="tab"]')].find((t) =>
        t.textContent.startsWith(name),
      );
      await click(must(tab, name));
      await flush(80);
    };
    await go('الملفات');
    await click(
      must(
        [...document.querySelectorAll('li button')].find((b) =>
          b.textContent.includes('صورة شعاعية'),
        ),
        'the photo',
      ),
    );
    await flush(80);
    await pressIn(dialog(), 'تعديل البيانات');
    const teeth = one('fieldset[aria-label="الأسنان الظاهرة في الصورة"]');
    await pressIn(teeth, '16');
    await pressIn(must(teeth.closest('[role="dialog"], dialog'), 'the form'), 'حفظ');
    await flush(80);
    expect(api.bodies[FILE]?.[0]).toMatchObject({ teeth: [16] });
    expect(callsTo(api, `GET ${API}`)).toBe(1);
    await go('الأسنان');
    expect(callsTo(api, `GET ${API}`)).toBe(2);
    await go('الملفات');
    await go('الأسنان');
    expect(callsTo(api, `GET ${API}`)).toBe(2);
  });

  it('is not there where there is no dental chart', async () => {
    await openPage(chartOf(null), `${CHART_PAGE}?tab=clinical`);
    await flush(80);
    expect(document.body.textContent).not.toContain('الأسنان');
  });

  it('is refused by itself to who may not read it', async () => {
    const api = chartOf('read');
    api.answers[API] = () => errorAnswer(403, 'forbidden');
    await openPage(api, `${CHART_PAGE}?tab=teeth`);
    await until(() => document.body.textContent.includes('لا يحق لك رؤية مخطط الأسنان'), 'why');
  });
});

it('a mouth that was changed elsewhere is read again when the page is back in front', async () => {
  const server = recorded();
  const api = await open(server);
  server.add('fracture', 37, {}, { visitId: VISIT_ID, by: HELPER });
  online = await goOffline();
  await online();
  online = undefined;
  await until(() => callsTo(api, `GET ${MOUTH_API}`) === 2, 'the read');
  await pressTooth(37);
  expect(recordRow('كسر').textContent).toContain(HELPER);
});
