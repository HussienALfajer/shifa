// Slice B-02-10, the question of «تم اليوم» where the consent is not in order (spec B-02c criteria 12, 13;
// design/screens/dental-plans/warn*): how it stands in words, to sign now, to go on, or to record
// nothing; before the charge; and without a connection from what this device knows.
import { consentUntil } from '@shifa/dental-plans';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { buttonNamed, closePage, dialog, hasButton, noDialog, openPage } from './a05d-support.ts';
import { VISIT_ID, VISIT_PAGE, type Visit, visit } from './a07-visit-support.ts';
import { printer } from './a08-documents-support.ts';
import {
  FakeMouth,
  line,
  pressIn,
  pressTooth,
  recordRow,
  sentTeeth,
  TODAY,
} from './b01-teeth-support.ts';
import { ADDED, fits } from './b02-charging-support.ts';
import {
  consent,
  FakeConsents,
  type Kind,
  need,
  signed,
  withConsents,
} from './b02-consents-server.ts';
import { asks, inAsk, online, scrolling } from './b02-consents-support.ts';
import { boxIn, plansApi, plansOn, seen } from './b02-plans-support.ts';
import { click, flush } from './render.tsx';

type Word = 'none' | 'refused' | 'withdrawn' | 'old';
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

const CANAL = 'معالجة لبّية';
const WHAT = 'معالجة لبّية، السن 46';
/** A visit at the teeth, 46 chosen: its canal is planned, and its consent stands as `word`. */
async function open(
  word: Word,
  {
    on = null,
    consents = [],
    charged = false,
    kinds,
    may = true,
    patient = {},
    existing = false,
  }: {
    on?: string | null;
    consents?: FakeConsents['consents'];
    charged?: boolean;
    kinds?: readonly Kind[];
    may?: boolean;
    patient?: Partial<Visit['patient']>;
    /** Said to be in the mouth, in this visit. */
    existing?: boolean;
  } = {},
) {
  const mouth = existing
    ? new FakeMouth().add('root_canal', 46, {}, { visitId: VISIT_ID, day: TODAY })
    : new FakeMouth().add('root_canal', 46, { status: 'planned' });
  const plans = plansOn(mouth);
  const recordIds = [mouth.idOf('root_canal', 46)];
  const server = new FakeConsents({
    needs: (existing ? [] : [recordIds]).map((recordIds) =>
      need({
        ...{ recordIds, name: CANAL, teeth: [46], kind: 'root_canal', word, on },
        consentId: consents[0]?.id ?? null,
      }),
    ),
    consents,
    kinds: kinds ?? ['root_canal', 'general'],
  });
  server.mayStart = may;
  mouth.charging = {
    asks: (c) => (charged && c.charges === undefined ? fits : null),
    charges: () => (charged ? [ADDED] : []),
    stands: (c) => (c.kind === 'mark_done' || c.kind === 'change' ? { word, on } : null),
  };
  const shown = { ...visit().patient, sex: 'male' as const, ...patient };
  const api = withConsents(plansApi(plans, { patient: shown }), server);
  const net = { on: true };
  const real = api.fetch;
  api.fetch = (request) => (net.on ? real(request) : Promise.reject(new TypeError('offline')));
  await openPage(api, VISIT_PAGE);
  await flush(120);
  await pressTooth(46);
  return { api, mouth, server, net, recordIds };
}
const done = async (name = CANAL) => {
  await pressIn(recordRow(name), 'تم اليوم');
  await flush(400);
};
const statusOf = (mouth: FakeMouth) => mouth.mouth.records.map((r) => r.values.status);
const close = async () => {
  await pressIn(dialog(), 'إغلاق');
  await flush(80);
};

describe('«تم اليوم» without a consent in order', () => {
  it('asks: to sign now, or to go on, which is kept with the treatment', async () => {
    const { mouth, api } = await open('none');
    await done();
    expect(asks()).toContain(`لا موافقة موقّعة على ${WHAT}`);
    expect(asks()).toContain('يُحفظ مع العلاج: «أُنجز دون موافقة»');
    expect(statusOf(mouth)).toEqual(['planned']);
    await inAsk('متابعة دون موافقة');
    await flush(400);
    expect(statusOf(mouth)).toEqual(['done_here']);
    expect(sentTeeth(api).at(-1)).toMatchObject({ consentAnswer: 'went_on' });
    expect(noDialog()).toBe(true);
    expect(seen(recordRow(CANAL).textContent)).toContain('أُنجز دون موافقة');
    // Its history says it too, before the mouth is read again.
    await pressIn(document, 'تاريخ السن');
    await flush(80);
    const history = document.querySelector('[data-testid="tooth-history"]');
    expect(seen(history?.textContent ?? '')).toContain('أُنجز دون موافقة');
  });

  it('closed, nothing is recorded, and the line says so', async () => {
    const { mouth } = await open('none');
    await done();
    await close();
    await flush(300);
    expect(statusOf(mouth)).toEqual(['planned']);
    expect(line()).toContain('لم يُسجَّل');
  });

  it('«وقّع الآن» opens the consent of that very treatment, and records nothing', async () => {
    const { mouth } = await open('none');
    await done();
    await inAsk('وقّع الآن');
    await flush(200);
    expect(asks()).toContain('موافقة جديدة');
    expect(boxIn(dialog(), CANAL).getAttribute('aria-checked')).toBe('true');
    expect(statusOf(mouth)).toEqual(['planned']);
  });

  it('a refusal says its day and what was said', async () => {
    const refused = consent({
      ...{ state: 'refused', kind: 'root_canal', on: '2026-11-27', reason: 'يريد أن يفكر' },
      allowed: [],
    });
    const { mouth } = await open('refused', { on: '2026-11-27', consents: [refused] });
    await done();
    expect(asks()).toContain(`رفض المريض الموافقة على ${WHAT}`);
    expect(asks()).toContain('سُجّل رفضه في 27/11/2026: «يريد أن يفكر»');
    expect(asks()).toContain('«أُنجز رغم رفض المريض»');
    await inAsk('متابعة دون موافقة');
    await flush(400);
    expect(statusOf(mouth)).toEqual(['done_here']);
  });

  it('a withdrawal says when it was signed and when it was taken back', async () => {
    const back = signed({
      ...{ state: 'withdrawn', kind: 'root_canal', signedOn: '2026-11-20', on: '2026-11-30' },
      allowed: [],
    });
    await open('withdrawn', { on: '2026-11-30', consents: [back] });
    await done();
    expect(asks()).toContain(`سحب المريض موافقته على ${WHAT}`);
    expect(asks()).toContain('وقّعها في 20/11/2026، وسحبها في 30/11/2026');
    expect(asks()).toContain('«أُنجز بعد سحب الموافقة»');
  });

  it('an old one says how long it stands', async () => {
    const old = signed({
      ...{ kind: 'root_canal', signedOn: '2026-01-10', on: '2026-01-10' },
      validUntil: consentUntil({ kind: 'root_canal', on: '2026-01-10', adultOn: null }),
    });
    await open('old', { on: '2026-01-10', consents: [old] });
    await done();
    expect(asks()).toContain(`الموافقة على ${WHAT} قديمة`);
    expect(asks()).toMatch(/وُقّعت قبل أكثر من .*، في 10\/01\/2026/);
    expect(asks()).toContain('«أُنجز بموافقة قديمة»');
  });

  it('one that a guardian signed asks the patient who has come of age', async () => {
    const mother = signed({
      ...{ kind: 'root_canal', signedOn: '2026-09-01', on: '2026-09-01' },
      signedBy: { name: 'أم المريض', relation: 'mother', whyNotPatient: null },
      validUntil: '2026-10-14',
    });
    const age = { years: 18, months: 1, approx: false, exact: true };
    await open('old', {
      ...{ on: '2026-09-01', consents: [mother] },
      patient: { age: { ...visit().patient.age, ...age } },
    });
    await done();
    expect(asks()).toContain('وقّعها ولي أمره في 01/09/2026، وقد بلغ 18 سنة. يوقّع الآن بنفسه.');
  });

  it('comes before the charge, and both answers go together', async () => {
    const { mouth, api } = await open('none', { charged: true });
    await done();
    expect(asks()).toContain('لا موافقة موقّعة');
    await inAsk('متابعة دون موافقة');
    expect(statusOf(mouth)).toEqual(['planned']);
    expect(asks()).toContain('تاج زيركون');
    expect(sentTeeth(api)).toHaveLength(1);
    await click(must(dialog().querySelector('[role="radio"]'), 'a choice'));
    await inAsk('أضف 120 دولار إلى الحساب');
    await flush(300);
    expect(statusOf(mouth)).toEqual(['done_here']);
    expect(sentTeeth(api).at(-1)).toMatchObject({
      charges: [{ serviceId: fits[0].serviceId }],
      consentAnswer: 'went_on',
    });
  });

  it('left at the charge, nothing is recorded and the consent is asked about anew', async () => {
    const { mouth } = await open('none', { charged: true });
    await done();
    await inAsk('متابعة دون موافقة');
    await inAsk('إلغاء');
    await flush(300);
    expect(statusOf(mouth)).toEqual(['planned']);
    await done();
    expect(asks()).toContain('لا موافقة موقّعة');
  });

  it('work that is in the mouth already is saved first, and signed for after it', async () => {
    const { mouth, server, api } = await open('none', { existing: true });
    await pressIn(recordRow(CANAL), 'اليوم');
    await flush(400);
    expect(asks()).toContain('يُحفظ أولًا، ثم توقّع الموافقة بوقتها الحقيقي');
    await inAsk('احفظه، ثم وقّع الموافقة');
    await flush(500);
    expect(statusOf(mouth)).toEqual(['done_here']);
    expect(sentTeeth(api).at(-1)).toMatchObject({ kind: 'change', consentAnswer: 'went_on' });
    expect(asks()).toContain('موافقة جديدة');
    expect(boxIn(dialog(), CANAL).getAttribute('aria-checked')).toBe('true');
    await inAsk('اطبعها للتوقيع على الورق');
    expect(server.bodies(`/consents`)).toMatchObject([
      { recordIds: [mouth.idOf('root_canal', 46)], planItemIds: [], kind: 'root_canal' },
    ]);
  });

  it('who may not start a consent is offered only to go on', async () => {
    await open('none', { may: false });
    await done();
    expect(hasButton(dialog(), 'وقّع الآن')).toBe(false);
    expect(buttonNamed(dialog(), 'متابعة دون موافقة').disabled).toBe(false);
  });
});

describe('without a connection', () => {
  const cut = async (net: { on: boolean }) => {
    net.on = false;
    online(false);
    await flush(60);
  };

  it('asks before it is recorded, prints a blank of the clinic’s text, and goes on', async () => {
    const { net, mouth, api } = await open('none');
    await cut(net);
    await done();
    expect(asks()).toContain(`لا موافقة على ${WHAT} في هذا الجهاز`);
    expect(asks()).toContain('«أُنجز دون موافقة على هذا الجهاز»');
    await inAsk('اطبع موافقة فارغة');
    await flush(200);
    expect(tray.papers).toHaveLength(1);
    expect(tray.papers[0]).toContain('عنوان root_canal');
    await inAsk('متابعة دون موافقة');
    await flush(200);
    expect(seen(recordRow(CANAL).textContent)).toContain('أُنجز دون موافقة على هذا الجهاز');
    expect(statusOf(mouth)).toEqual(['planned']);
    net.on = true;
    online(true);
    await flush(1500);
    expect(statusOf(mouth)).toEqual(['done_here']);
    const last = sentTeeth(api).at(-1);
    expect([last?.ask, last?.consentAnswer]).toEqual([undefined, 'went_on']);
    // Nobody is asked about it a second time.
    expect(noDialog()).toBe(true);
  });

  it('closed, nothing waits to be recorded', async () => {
    const { net, mouth } = await open('none');
    await cut(net);
    await done();
    await close();
    net.on = true;
    online(true);
    await flush(1000);
    expect(statusOf(mouth)).toEqual(['planned']);
  });

  it('where no text is kept here it says so', async () => {
    const { net } = await open('none', { kinds: ['general'] });
    await cut(net);
    await done();
    await inAsk('اطبع موافقة فارغة');
    expect(asks()).toContain('لا نص محفوظ على هذا الجهاز لهذا النوع');
    expect(tray.papers).toEqual([]);
  });

  it('a consent this page knows as signed is not asked about', async () => {
    const { net } = await open('signed' as Word, { on: '2026-12-01' });
    await cut(net);
    await done();
    expect(noDialog()).toBe(true);
    expect(seen(recordRow(CANAL).textContent)).not.toContain('دون موافقة');
  });
});
