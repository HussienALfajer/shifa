// Slice B-02-10, the page a patient reads and signs, and the lock around it (spec B-02c criteria 6–8,
// «The network drops while signing»; design/screens/dental-plans/page*): the device goes to the patient,
// nothing of the clinic is reached from it, and it comes back by the member's password alone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionQueryKey } from '../src/session.ts';
import { TAB_CHANNEL } from '../src/tabs.ts';
import { must } from './a03-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  openPage,
  queriesOf,
  routerOf,
} from './a05d-support.ts';
import { noteField, VISIT_API, VISIT_PAGE } from './a07-visit-support.ts';
import { DENTIST } from './b01-teeth-support.ts';
import {
  consent,
  FakeConsents,
  need,
  PASSWORD,
  PATIENT_NAME,
  signed,
} from './b02-consents-server.ts';
import {
  asks,
  cardWords,
  draw,
  inAsk,
  inCard,
  online,
  openConsents,
  patientPage,
  scrolling,
} from './b02-consents-support.ts';
import { boxIn, goTo, plansOn, seen } from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';
import type { FakeApi } from './support.ts';

let scroll: ReturnType<typeof scrolling>;
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scroll = scrolling();
});
afterEach(async () => {
  await closePage();
  online(true);
  vi.unstubAllGlobals();
});

const body = () => document.body;
/** Another tab handed the device over, or took it back. */
const fromAnotherTab = () => {
  const out = new BroadcastChannel(TAB_CHANNEL);
  out.postMessage({ type: 'handed', from: 'another tab' });
  out.close();
};
const page = () => must(document.querySelector('main'), 'the page');
const press = async (name: string) => {
  await click(buttonNamed(document, name));
  await flush(80);
};
const path = () => routerOf().state.location.pathname;
const agree = () => buttonNamed(document, 'أوافق وأوقّع');
/** `first`: before the server hears of a request. */
const onRequest = (server: FakeConsents, first: (request: Request) => unknown) => {
  const answer = server.answer.bind(server);
  server.answer = async (request) => {
    await first(request);
    return answer(request);
  };
};
/** The other tabs are asked first, and are given a moment to answer. */
const untilHanded = () => flush(650);
/** «موافقة جديدة» of the first treatment, handed over. */
async function handOver(server = new FakeConsents(), plans = plansOn()): Promise<FakeApi> {
  const api = await openConsents(server, { plans });
  await inCard('وقّع الآن: قلع، 18');
  await inAsk('سلّم الجهاز للمريض');
  await untilHanded();
  return api;
}
/** The text read to its end, the box signed. */
async function signIt(): Promise<void> {
  await scroll.toEnd();
  await draw(page());
  await press('أوافق وأوقّع');
  await flush(100);
}
const password = async (typed: string) => {
  await press('لطاقم العيادة');
  await type(field(dialog(), 'كلمة المرور'), typed);
  await inAsk('عد إلى الزيارة');
  await flush(200);
};

describe('the device goes to the patient', () => {
  it('shows the text alone, with nothing of the clinic around it or kept behind it', async () => {
    const server = new FakeConsents();
    const api = await handOver(server);
    expect(path()).toBe('/consent');
    for (const words of ['عيادة تجربة للأسنان', DENTIST, PATIENT_NAME, 'عنوان extraction'])
      expect(patientPage()).toContain(words);
    expect(patientPage()).toContain('قلع · السن 18');
    for (const words of ['ما الذي سنفعله', 'لماذا', 'ما قد يحدث بعده', 'حلول أخرى'])
      expect(patientPage()).toContain(words);
    // Each risk is a line of its own.
    expect([...page().querySelectorAll('li')].map((li) => li.textContent)).toEqual(['ألم', 'تورم']);
    expect(document.querySelector('nav')).toBeNull();
    // Of the clinic nothing is left in memory; and what was asked says nothing of the patient.
    const kept = queriesOf()
      .getQueryCache()
      .getAll()
      .filter((q) => q.queryKey[0] === 'clinic' && q.state.data !== undefined);
    expect(kept.map((q) => q.queryKey)).toEqual([]);
    expect(api.calls.join()).not.toContain('?');
    expect(server.bodies('/hand-over')).toHaveLength(1);
  });

  it('no address, back or reload reaches anything else', async () => {
    const api = await handOver();
    const reads = api.calls.length;
    for (const to of ['/', VISIT_PAGE, '/patients', '/settings', '/team', '/choose']) {
      await flush(0);
      await routerOf().navigate({ to } as never);
      await flush(40);
      expect(path()).toBe('/consent');
    }
    routerOf().history.back();
    await flush(60);
    expect(path()).toBe('/consent');
    expect(api.calls.slice(reads).filter((c) => c.includes('/clinical/'))).toEqual([]);
    await closePage();
    await openPage(api, VISIT_PAGE);
    await flush(100);
    expect(path()).toBe('/consent');
    // A reload in the same tab: the patient reads on.
    expect(patientPage()).toContain('ما الذي سنفعله');
  });

  it('another tab says where the device is, and reads nothing of the consent', async () => {
    const api = await handOver();
    await closePage();
    sessionStorage.clear();
    const reads = api.calls.length;
    await openPage(api, VISIT_PAGE);
    await flush(100);
    expect(patientPage()).toContain('الجهاز عند مريض يقرأ موافقته');
    expect(patientPage()).not.toContain(PATIENT_NAME);
    expect(api.calls.slice(reads)).not.toContain('GET /api/consent-page');
    await press('استعد الجهاز بكلمة المرور');
    expect(asks()).toContain('كلمة مرور الحساب المفتوح على هذا الجهاز');
    expect(asks()).not.toContain(DENTIST);
  });

  it('a tab that did not know is told by the answer of what it writes', async () => {
    const server = new FakeConsents();
    await openConsents(server);
    await inCard('وقّع الآن: قلع، 18');
    await inAsk('رفض المريض');
    // It goes in the moment of the press, so that no reading of the page finds it first.
    onRequest(server, (request) => {
      if (request.method === 'POST' && server.held === null) server.lock('elsewhere');
    });
    await inAsk('سجّل الرفض');
    await flush(200);
    expect(server.consents).toEqual([]);
    expect(path()).toBe('/consent');
    expect(patientPage()).toContain('الجهاز عند مريض يقرأ موافقته');
    expect(noDialog()).toBe(true);
    expect(localStorage.getItem('shifa:with-patient')).not.toBeNull();
  });

  /** Handed over, and the answer of that is lost. */
  const loseIt = async (server: FakeConsents) => {
    await openConsents(server);
    await inCard('أكملها: قلع، 18');
    server.loses = 1;
    await inAsk('سلّم الجهاز للمريض');
    await untilHanded();
  };

  it('a lost answer: the same press finds it handed over already', async () => {
    const server = new FakeConsents({ consents: [consent()] });
    // Nothing the page reads by itself is answered meanwhile.
    const late: (() => void)[] = [];
    onRequest(server, async (request) => {
      if (server.held !== null && !request.url.endsWith('/hand-over') && !isLet)
        await new Promise<void>((resolve) => late.push(resolve));
    });
    let isLet = false;
    await loseIt(server);
    expect(path()).toBe(VISIT_PAGE);
    expect(asks()).toContain('لم يصل الجواب');
    await inAsk('سلّم الجهاز للمريض');
    await untilHanded();
    isLet = true;
    for (const go of late) go();
    await flush(100);
    expect(path()).toBe('/consent');
    expect(patientPage()).toContain('ما الذي سنفعله');
  });

  it('a lost answer that the session tells of: the patient reads, and the other tabs know', async () => {
    const server = new FakeConsents({ consents: [consent()] });
    await loseIt(server);
    await queriesOf().invalidateQueries({ queryKey: sessionQueryKey });
    await flush(200);
    expect(path()).toBe('/consent');
    expect(patientPage()).toContain('ما الذي سنفعله');
    expect(localStorage.getItem('shifa:with-patient')).not.toBeNull();
  });

  it('stays with the member while something of theirs is not on the server', async () => {
    const server = new FakeConsents();
    const api = await openConsents(server);
    // The note is typed, and its save finds no server.
    api.answers[`${VISIT_API}/note`] = () => Promise.reject(new TypeError('offline'));
    await goTo('الملاحظة');
    await type(noteField('الشكوى') as never, 'ألم');
    await goTo('الخطط');
    await inCard('وقّع الآن: قلع، 18');
    await inAsk('سلّم الجهاز للمريض');
    await untilHanded();
    expect(path()).toBe(VISIT_PAGE);
    expect(asks()).toContain('عمل لم يصل بعد');
    // Nothing was begun for it either.
    expect(server.consents).toEqual([]);
  });
});

describe('signing', () => {
  it('waits for the end of the text, a name and more than a dot', async () => {
    const server = new FakeConsents();
    await handOver(server);
    expect(agree().disabled).toBe(true);
    expect(patientPage()).toContain('اقرأ النص حتى آخره أولًا.');
    await draw(page());
    expect(agree().disabled).toBe(true);
    await scroll.toEnd();
    expect(agree().disabled).toBe(false);
    await type(field(document.body, 'اسمك'), ' ');
    expect(agree().disabled).toBe(true);
    expect(server.bodies('/sign')).toEqual([]);
  });

  it('a dot is told at once, and nothing is sent', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await scroll.toEnd();
    await draw(page(), true);
    expect(patientPage()).toContain('التوقيع قصير جدًا');
    expect(agree().disabled).toBe(true);
    expect(server.bodies('/sign')).toEqual([]);
  });

  it('is thanked, and the page keeps nothing of the text', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await signIt();
    expect(server.bodies('/sign')).toMatchObject([
      { name: PATIENT_NAME, relation: null, whyNotPatient: null },
    ]);
    expect(patientPage()).toContain('شكرًا، وُقّعت الموافقة');
    expect(patientPage()).not.toContain('ما الذي سنفعله');
    expect(path()).toBe('/consent');
  });

  it('somebody else signs for an adult who cannot, by relation and reason', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await click(boxIn(document, 'يوقّع عني شخص آخر'));
    await scroll.toEnd();
    await draw(page());
    expect(agree().disabled).toBe(true);
    expect(patientPage()).toContain('لماذا لا يوقّع المريض؟');
  });

  it('a minor’s guardian is asked for by the page, and by the server when it knows better', async () => {
    const server = new FakeConsents();
    await handOver(server);
    server.minor = true;
    await signIt();
    expect(patientPage()).toContain('لم يُحفظ التوقيع');
    expect(field(document.body, 'اسم من يوقّع').value).toBe('');
    expect(patientPage()).toContain('صلته بالمريض');
    expect(patientPage()).not.toContain('يوقّع عني شخص آخر');
    expect(document.querySelectorAll('svg[role="img"] path')).toHaveLength(0);
  });

  it('files that cannot be kept: nothing is signed, and it says so', async () => {
    const server = new FakeConsents();
    await handOver(server);
    server.filesAreOut = true;
    await signIt();
    expect(patientPage()).toContain('لم يُحفظ التوقيع');
    server.filesAreOut = false;
    await draw(page());
    await press('أوافق وأوقّع');
    expect(patientPage()).toContain('شكرًا، وُقّعت الموافقة');
  });

  it('the network goes: the text stays, the strokes do not, and nothing can be signed', async () => {
    await handOver();
    await scroll.toEnd();
    await draw(page());
    online(false);
    await flush(30);
    expect(patientPage()).toContain('ما الذي سنفعله');
    expect(patientPage()).toContain('لا اتصال بالإنترنت');
    expect(agree().disabled).toBe(true);
    online(true);
    await flush(30);
    expect(agree().disabled).toBe(true);
    await draw(page());
    expect(agree().disabled).toBe(false);
  });

  it('a lost answer is never called signed or unsigned before the server said which', async () => {
    const server = new FakeConsents();
    await handOver(server);
    server.loses = 1;
    await scroll.toEnd();
    await draw(page());
    server.answer = ((real) => (request: Request) => {
      if (server.isCut) return Promise.reject(new TypeError('offline'));
      if (request.url.endsWith('/sign')) server.isCut = true;
      server.isCut = false;
      return real(request);
    })(server.answer.bind(server));
    await press('أوافق وأوقّع');
    await flush(200);
    // It was kept, and the page read it.
    expect(patientPage()).toContain('شكرًا، وُقّعت الموافقة');
    expect(server.bodies('/sign')).toHaveLength(1);
  });

  it('a signature that never arrived is said to be not kept, and may be written again', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await scroll.toEnd();
    await draw(page());
    server.isCut = true;
    await press('أوافق وأوقّع');
    await flush(100);
    expect(patientPage()).toContain('لا نعرف بعد إن حُفظ توقيعك');
    // Nor may the page be left as if it were not signed; and the staff are told the same.
    expect(buttonNamed(document, 'لا أريد التوقيع الآن').disabled).toBe(true);
    await press('لطاقم العيادة');
    expect(asks()).toContain('لم نعرف بعد إن حُفظ التوقيع');
    await inAsk('أكمل القراءة');
    server.isCut = false;
    await press('حاول من جديد');
    expect(patientPage()).toContain('لم يُحفظ التوقيع');
    await draw(page());
    await press('أوافق وأوقّع');
    expect(patientPage()).toContain('شكرًا، وُقّعت الموافقة');
  });

  it('«لا أريد التوقيع الآن» leaves the text, and it can be opened again', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await press('لا أريد التوقيع الآن');
    expect(patientPage()).toContain('لم توقّع، ولا بأس');
    expect(patientPage()).not.toContain('ما الذي سنفعله');
    expect(server.held?.state).toBe('left');
    await press('عد إلى النص');
    expect(patientPage()).toContain('ما الذي سنفعله');
  });
});

describe('the device comes back', () => {
  it('by the password, to «الخطط» of the visit, which says that it was signed', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await signIt();
    await password(PASSWORD);
    expect(path()).toBe(VISIT_PAGE);
    expect(cardWords()).toContain('وُقّعت الموافقة 2026-000081.');
    expect(cardWords()).toContain('وُقّعت 03/12/2026');
    expect(sessionStorage.getItem('shifa:handed')).toBeNull();
  });

  it('unsigned it is a draft again, and is said to be', async () => {
    const server = new FakeConsents();
    await handOver(server);
    await password(PASSWORD);
    expect(path()).toBe(VISIT_PAGE);
    expect(cardWords()).toContain('عاد الجهاز دون توقيع');
    expect(cardWords()).toContain('مسودة لم تُوقّع');
  });

  it('a wrong password opens nothing, and is not kept in the field', async () => {
    await handOver();
    await password('wrong-pass-9');
    expect(asks()).toContain('كلمة المرور غير صحيحة.');
    expect(field(dialog(), 'كلمة المرور').value).toBe('');
    expect(path()).toBe('/consent');
    await inAsk('أكمل القراءة');
    expect(noDialog()).toBe(true);
    expect(patientPage()).toContain('ما الذي سنفعله');
  });

  it('too many wrong ones say when to try again', async () => {
    const server = new FakeConsents();
    await handOver(server);
    server.shutUntil = '2026-12-03T09:05:00.000Z';
    await password('wrong-pass-9');
    expect(seen(asks())).toMatch(/حاول من جديد بعد الساعة \d\d:\d\d/);
  });

  it('signing out is the other way, and needs no password', async () => {
    const api = await handOver();
    await press('لطاقم العيادة');
    await inAsk('سجّل الخروج');
    await flush(200);
    expect(path()).toBe('/sign-in');
    expect(api.calls).toContain('POST /api/auth/sign-out');
    expect(hasButton(body(), 'لطاقم العيادة')).toBe(false);
  });

  it('taken back in another tab, this one goes on too', async () => {
    const server = new FakeConsents();
    await handOver(server);
    server.unlock();
    localStorage.clear();
    expect(path()).toBe('/consent');
    fromAnotherTab();
    await flush(200);
    expect(path()).toBe(VISIT_PAGE);
  });

  it('who is already signed is not asked again', async () => {
    const server = new FakeConsents({ consents: [signed()], needs: [need({ word: 'signed' })] });
    await openConsents(server);
    expect(cardWords()).not.toContain('وقّع الآن');
  });
});
