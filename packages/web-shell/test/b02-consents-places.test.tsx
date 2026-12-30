// Slice B-02-10, where else a consent is told (spec B-02c criteria 13, 14, 16): beside a treatment of a plan
// and a planned record, in the history of a tooth, and in the timeline of the record.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { closePage, dialog, one, openPage } from './a05d-support.ts';
import { CHART_PAGE, TIMELINE_API, timeline } from './a07-chart-support.ts';
import { pressIn, pressTooth, recordRow } from './b01-teeth-support.ts';
import { consent, FakeConsents, need, signed, withConsents } from './b02-consents-server.ts';
import { asks, inCard, online, openConsents, scrolling } from './b02-consents-support.ts';
import { CANAL, chartApi, goTo, plansOn, row, seen, withPlan } from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { json } from './support.ts';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  online(true);
  scrolling();
});
afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

it('a treatment of the plan and its tooth say what is missing, until it is signed', async () => {
  const plans = withPlan(plansOn()).offered();
  const item = must(
    plans.view(plans.first).items.find((i) => i.name === CANAL.name),
    'the canal of the plan',
  );
  const of = { planItemId: item.id, recordIds: item.recordIds, planName: 'خطة العلاج' };
  const canal = need({ ...of, name: item.name, teeth: [46], kind: 'root_canal' });
  const server = new FakeConsents({ needs: [canal] });
  await openConsents(server, { plans });
  expect(seen(row(item.name).textContent)).toContain('دون موافقة');
  // Signed by hand on another device: the list is read again after a write here.
  await goTo('الأسنان');
  await pressTooth(46);
  expect(seen(recordRow('معالجة لبّية').textContent)).toContain('دون موافقة');
  await goTo('الخطط');
  await inCard(`وقّع الآن: ${item.name}، 46`);
  await pressIn(dialog(), 'رفض المريض');
  await flush(60);
  server.needs = [{ ...canal, word: 'refused', on: '2026-12-03' }];
  await pressIn(dialog(), 'سجّل الرفض');
  await flush(120);
  expect(server.bodies('/consents')).toMatchObject([{ planItemIds: [item.id], recordIds: [] }]);
  expect(seen(row(item.name).textContent)).toContain('رفض المريض الموافقة');
});

it('work that was done without a consent says so on its tooth, with who and when', async () => {
  const plans = plansOn();
  const mouth = plans.mouth.add('root_canal', 16, { status: 'done_here' }, { day: '2026-12-01' });
  mouth.withoutConsent = [
    {
      ...{ recordIds: [mouth.idOf('root_canal', 16)], word: 'none', on: null, wentOn: true },
      ...{ byName: 'د. ريم التجريبية', at: '2026-12-01T09:05:00.000Z' },
    },
  ];
  await openConsents(new FakeConsents(), { plans });
  await goTo('الأسنان');
  await pressTooth(16);
  const told = 'أُنجز دون موافقةسجّله د. ريم التجريبية، 01/12/2026 12:05';
  expect(seen(recordRow('معالجة لبّية').textContent)).toContain(told);
  await pressIn(document, 'تاريخ السن');
  await flush(80);
  expect(seen(one('[data-testid="tooth-history"]').textContent)).toContain(told);
});

it('the history of a tooth holds the consents that name it, and opens them', async () => {
  const kept = signed();
  const plans = plansOn();
  const read = plans.mouth.read.bind(plans.mouth);
  plans.mouth.read = (visitId) => ({
    ...read(visitId),
    consents: [
      {
        ...{ id: kept.id, kind: 'extraction', state: 'signed', on: '2026-12-02' },
        ...{ number: kept.number, teeth: [46], recordIds: [] },
      },
      {
        ...{ id: consent().id, kind: 'implant', state: 'refused', on: '2026-12-01' },
        ...{ number: null, teeth: [18], recordIds: [] },
      },
    ],
  });
  await openConsents(new FakeConsents({ consents: [kept] }), { plans });
  await goTo('الأسنان');
  await pressTooth(46);
  await pressIn(document, 'تاريخ السن');
  await flush(80);
  const history = seen(one('[data-testid="tooth-history"]').textContent);
  expect(history).toContain('02/12/2026');
  expect(history).toContain('موافقة على قلع');
  expect(history).toContain('2026-000077');
  expect(history).not.toContain('موافقة على زرع');
  await pressIn(one('[data-testid="tooth-history"]'), 'افتحها: موافقة على قلع');
  await flush(120);
  expect(one('[data-testid="consent-viewer"]')).toBeDefined();
});

it('a refusal that nobody signed is in the timeline, and opens', async () => {
  const refused = consent({ state: 'refused', on: '2026-12-01', allowed: [] });
  const api = withConsents(chartApi(plansOn()), new FakeConsents({ consents: [refused] }));
  const { id, kind } = refused;
  api.answers[TIMELINE_API] = () =>
    json(
      200,
      timeline({
        items: [
          {
            ...{ kind: 'consent', at: '2026-12-01T09:00:00.000Z', visit: null, attachment: null },
            ...{ document: null, consent: { id, kind, state: 'refused', on: '2026-12-01' } },
            drugs: [],
          },
        ],
      }),
    );
  await openPage(api, `${CHART_PAGE}?tab=record`);
  await flush(120);
  const main = seen(one('main').textContent);
  expect(main).toMatch(/رفض(ت)? المريض(ة)? موافقة «قلع»/);
  const open = [...document.querySelectorAll<HTMLElement>('button')].find((b) =>
    b.getAttribute('aria-label')?.startsWith('افتحها: رفض'),
  );
  must(open, 'its button').click();
  await flush(150);
  expect(asks()).toContain('رفض مسجّل دون توقيع');
});
