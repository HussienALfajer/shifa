// Slice B-02-10, «الموافقات» in «الخطط» (spec B-02c criteria 4, 5, 9, 10, 15, 16; design/screens/dental-plans/
// consents, consent-*, view*): how each treatment stands, a new consent and what it is signed on, paper and
// its photo, a refusal, and what may still happen to one that is kept.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AID } from './a04-support.ts';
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
import { CHART_PAGE } from './a07-chart-support.ts';
import { printer } from './a08-documents-support.ts';
import { consent, FakeConsents, need, signed, withConsents } from './b02-consents-server.ts';
import {
  asks,
  card,
  cardWords,
  consentRows,
  draw,
  inAsk,
  inCard,
  online,
  openConsents,
  scrolling,
} from './b02-consents-support.ts';
import { boxIn, chartApi, plansOn, tabNamed } from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

let tray: ReturnType<typeof printer>;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scrolling();
  tray = printer();
});
afterEach(async () => {
  await closePage();
  online(true);
  tray.restore();
  vi.unstubAllGlobals();
});

const CANAL = need({ recordIds: [AID(981)], name: 'سحب عصب', teeth: [46], kind: 'root_canal' });
const SECOND = need({ recordIds: [AID(982)], name: 'قلع', teeth: [28] });
const typeIn = (label: string, value: string) => type(field(dialog(), label), value);
const pick = (name: string, role = 'radio') => click(boxIn(dialog(), name, role));

describe('the list', () => {
  it('says how each treatment stands, and offers what is to be done about it', async () => {
    const good = signed({ items: [{ name: 'زرعة', teeth: [36], area: null }] });
    const begun = consent({ items: [{ name: 'سحب عصب', teeth: [46], area: null }] });
    const old = signed({
      items: [{ name: 'تبييض', teeth: [], area: 'mouth' }],
      ...{ state: 'withdrawn', allowed: [] },
    });
    const server = new FakeConsents({
      needs: [
        need(),
        CANAL,
        need({
          ...{ recordIds: [AID(983)], name: 'زرعة', teeth: [36], kind: 'implant' },
          ...{ word: 'signed', on: '2026-12-03', consentId: good.id },
        }),
        need({ recordIds: [AID(984)], name: 'قلع', teeth: [48], word: 'refused' }),
        need({ recordIds: [AID(985)], name: 'قلع', teeth: [38], word: 'old', on: '2026-01-02' }),
      ],
      consents: [begun, good, old],
    });
    await openConsents(server);
    const rows = consentRows();
    expect(rows).toHaveLength(6);
    for (const [at, words, act] of [
      [0, 'دون موافقة', 'وقّع الآن'],
      [1, 'مسودة لم تُوقّع', 'أكملها'],
      [2, 'وُقّعت 03/12/2026', 'افتحها'],
      [3, 'رفضها المريض', 'موافقة جديدة'],
      [4, 'موافقة قديمة', 'موافقة جديدة'],
      [5, 'سُحبت الموافقة', 'افتحها'],
    ] as const) {
      expect(rows[at]).toContain(words);
      expect(rows[at]).toContain(act);
    }
  });

  it('is not there for who may not read it, and the plans are', async () => {
    const server = new FakeConsents();
    server.denied = true;
    await openConsents(server);
    expect(document.querySelector('[data-testid="consents"]')).toBeNull();
    expect(one('[data-testid="plans"]')).toBeDefined();
  });

  it('that did not open is said, and tried again', async () => {
    const server = new FakeConsents();
    server.denied = true;
    const real = server.answer.bind(server);
    let isOut = true;
    server.answer = (request) =>
      isOut && request.url.endsWith('/consents')
        ? Promise.resolve(errorAnswer(500, 'internal_error'))
        : real(request);
    server.denied = false;
    await openConsents(server);
    expect(cardWords()).toContain('تعذّر فتح الموافقات');
    isOut = false;
    await inCard('إعادة المحاولة');
    expect(consentRows()).toHaveLength(1);
  });

  it('without a connection it is what came last, and nothing can be started', async () => {
    await openConsents(new FakeConsents());
    online(false);
    await flush(60);
    expect(cardWords()).toContain('آخر ما وصل إلى هذا الجهاز');
    expect(buttonNamed(card(), 'موافقة جديدة').disabled).toBe(true);
    expect(buttonNamed(card(), 'وقّع الآن: قلع، 18').disabled).toBe(true);
  });

  it('of a chart without an open visit starts them too', async () => {
    const server = new FakeConsents();
    const api = withConsents(chartApi(plansOn()), server);
    await openPage(api, `${CHART_PAGE}?tab=plans`);
    await flush(150);
    await inCard('موافقة جديدة');
    expect(asks()).toContain('على ماذا');
  });

  it('who may not start one only reads', async () => {
    const server = new FakeConsents();
    server.mayStart = false;
    await openConsents(server);
    expect(hasButton(card(), 'موافقة جديدة')).toBe(false);
    expect(hasButton(card(), 'وقّع الآن: قلع، 18')).toBe(false);
  });

  it('is read once for the visit, and again after a write', async () => {
    const server = new FakeConsents({ consents: [signed()], needs: [] });
    const api = await openConsents(server);
    const reads = () =>
      api.calls.filter((c) => /^GET .*\/patients\/[^/]+\/consents$/.test(c)).length;
    expect(reads()).toBe(1);
    await click(tabNamed('الأسنان'));
    await flush(60);
    expect(reads()).toBe(1);
  });
});

describe('a new consent', () => {
  it('is of one kind: several teeth with one signature, and no two kinds', async () => {
    const server = new FakeConsents({
      needs: [need(), SECOND, CANAL],
      kinds: ['extraction', 'root_canal'],
    });
    await openConsents(server);
    await inCard('موافقة جديدة');
    // Nothing is chosen yet, and the button says so.
    expect(buttonNamed(dialog(), 'اختر العلاج أولًا').disabled).toBe(true);
    for (const name of ['قلع، 18', 'قلع، 28']) await pick(name, 'checkbox');
    expect(asks()).toContain('نص العيادة «قلع»، نسخة 1. لم تراجعه شفاء.');
    await pick('سحب عصب، 46', 'checkbox');
    expect(asks()).toContain('لكل نوع موافقته');
    expect(buttonNamed(dialog(), 'سلّم الجهاز للمريض').disabled).toBe(true);
    await pick('سحب عصب، 46', 'checkbox');
    await typeIn('سطر لهذا المريض', 'الضرس قريب من العصب.');
    await inAsk('اطبعها للتوقيع على الورق');
    await flush(80);
    expect(server.bodies('/consents')).toMatchObject([
      {
        ...{ planItemIds: [], recordIds: [AID(980), AID(982)], kind: 'extraction' },
        ...{ line: 'الضرس قريب من العصب.', ownPaper: false },
      },
    ]);
    expect(server.consents[0]?.items).toHaveLength(2);
  });

  it('a lost answer: the same press sends the same command, and one is begun', async () => {
    const server = new FakeConsents();
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    server.loses = 1;
    await inAsk('اطبعها للتوقيع على الورق');
    expect(asks()).toContain('لم يصل الجواب');
    await inAsk('اطبعها للتوقيع على الورق');
    const ids = server.bodies('/consents').map((b) => b['commandId']);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
    expect(server.consents).toHaveLength(1);
  });

  it('what changed meanwhile is told over the list, read again', async () => {
    const server = new FakeConsents();
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    server.texts = new FakeConsents({ kinds: [] }).texts;
    await inAsk('اطبعها للتوقيع على الورق');
    expect(noDialog()).toBe(true);
    expect(cardWords()).toContain('لا نص لهذا النوع الآن');
  });
});

describe('a kind without a text', () => {
  const open = async (kinds: ConstructorParameters<typeof FakeConsents>[0] = {}) => {
    const server = new FakeConsents({ kinds: ['general'], ...kinds });
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    return server;
  };

  it('is said, and nothing goes on before one of the ways is chosen', async () => {
    await open();
    expect(asks()).toContain('لا نص جاهز لنوع «قلع»');
    expect(buttonNamed(dialog(), 'اختر ما تستعمل').disabled).toBe(true);
    expect(hasButton(dialog(), 'اطبعها للتوقيع على الورق')).toBe(false);
  });

  it('takes the general text', async () => {
    const server = await open();
    await pick('الموافقة العامة');
    await inAsk('اطبعها للتوقيع على الورق');
    expect(server.bodies('/consents')).toMatchObject([{ kind: 'general', ownPaper: false }]);
  });

  it('or the clinic’s own paper, whose photo is asked for at once', async () => {
    const server = await open({ kinds: [] });
    expect(() => boxIn(dialog(), 'الموافقة العامة', 'radio')).toThrow();
    await pick('موافقة على الورق');
    await inAsk('أرفق الورقة الموقّعة');
    expect(server.bodies('/consents')).toMatchObject([{ kind: 'extraction', ownPaper: true }]);
    expect(asks()).toContain('صوّر الورقة أو اختر صورة');
  });

  it('or a text that is written now, at its own kind', async () => {
    await open();
    await pick('اكتب نص العيادة لهذا النوع');
    await inAsk('افتح «نصوص الموافقات»');
    await flush(200);
    expect(routerOf().state.location.pathname).toBe('/settings/consent-texts');
    expect(asks()).toContain('نص العيادة: قلع');
  });
});

describe('on paper', () => {
  it('the page with empty lines is printed, and then its photo is asked for', async () => {
    const server = new FakeConsents();
    const api = await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    await inAsk('اطبعها للتوقيع على الورق');
    await flush(100);
    expect(asks()).toContain('الورقة أضمن حتى الآن');
    await inAsk('اطبع');
    await flush(100);
    expect(tray.papers).toHaveLength(1);
    expect(asks()).toContain('أرفق الورقة الموقّعة');
    // Nothing is kept before there is a photo and somebody says they saw it signed.
    expect(buttonNamed(dialog(), 'احفظ الموافقة').disabled).toBe(true);
    await pick('رأيت الورقة موقّعة: قلع، 18', 'checkbox');
    expect(buttonNamed(dialog(), 'احفظ الموافقة').disabled).toBe(true);
    expect(api.calls.filter((c) => c.endsWith('/print'))).toHaveLength(1);
    await inAsk('إلغاء');
    // Begun, it waits in the list.
    expect(consentRows()[0]).toContain('مسودة لم تُوقّع');
  });

  it('a printer that does not open is said', async () => {
    await openConsents(new FakeConsents({ consents: [consent()] }));
    await inCard('أكملها: قلع، 18');
    await inAsk('اطبعها للتوقيع على الورق');
    await flush(80);
    tray.shut = true;
    await inAsk('اطبع');
    await flush(80);
    expect(asks()).toContain('تعذّر فتح الطباعة');
  });
});

describe('a refusal', () => {
  it('is kept with what was said, whether or not a consent was begun', async () => {
    const server = new FakeConsents();
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    await inAsk('رفض المريض');
    // Nothing is written before it is saved.
    expect(server.consents).toEqual([]);
    await typeIn('ما قاله المريض', 'يريد أن يفكر');
    await inAsk('سجّل الرفض');
    expect(server.bodies('/refuse')).toMatchObject([
      { reason: 'يريد أن يفكر', signature: null, signer: null },
    ]);
    expect(cardWords()).toContain('سُجّل الرفض.');
  });

  it('a lost answer after it was begun: the same one is refused, not a second', async () => {
    const server = new FakeConsents();
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    await inAsk('رفض المريض');
    const real = server.answer.bind(server);
    let isLost = false;
    server.answer = (request) => {
      if (!request.url.endsWith('/refuse') || isLost) return real(request);
      isLost = true;
      return Promise.reject(new TypeError('offline'));
    };
    await inAsk('سجّل الرفض');
    expect(asks()).toContain('لم يصل الجواب');
    await inAsk('سجّل الرفض');
    expect(server.consents.map((c) => c.state)).toEqual(['refused']);
    expect(cardWords()).toContain('سُجّل الرفض.');
  });

  it('of a patient whose age is not sure is signed by a guardian', async () => {
    const server = new FakeConsents({ consents: [consent()] });
    server.minor = true;
    await openConsents(server);
    await inCard('أكملها: قلع، 18');
    await inAsk('رفض المريض');
    await pick('يوقّع المريض على رفضه أيضًا', 'checkbox');
    expect(buttonNamed(dialog(), 'سجّل الرفض').disabled).toBe(true);
    await draw(dialog());
    await inAsk('سجّل الرفض');
    expect(asks()).toContain('يوقّع عنه الأب أو الأم أو الولي');
    expect(asks()).toContain('صلته بالمريض');
    expect(field(dialog(), 'اسم من يوقّع').value).toBe('');
    expect(buttonNamed(dialog(), 'سجّل الرفض').disabled).toBe(true);
  });
});
