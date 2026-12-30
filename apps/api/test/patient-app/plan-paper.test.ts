// Spec B-02a criteria 16, 17, 21 (slice B-02-04): a plan that was sent, as the patient's app reads it:
// in the list with its mark, the home's count, the paper in every state and the notice, for an app
// that knows the kind; an older one is told of nothing.
import { randomUUID } from 'node:crypto';
import { InboxList, PatientHome } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import {
  CROWN,
  KNOWS,
  OLD,
  offeredAgain,
  offeredPlan,
  type PlanApps,
  paperRaw,
  papersOf,
  planAgain,
  planApps,
  readPlan,
  releaseOf,
  sendRaw,
  sentPlan,
  sentTo,
  withdrawRaw,
} from '../dental-plans/app-support.ts';
import { said as answeredAtClinic, item, setPrice, stopRaw } from '../dental-plans/support.ts';
import { merged } from '../patients/merge-support.ts';
import { DAY, jumpTo } from '../queue/support.ts';
import { type FakePush, newsRun, reachable, startFakePush } from './push.ts';
import { type App, auditOf, said, withOwnChart } from './support.ts';

let push: FakePush;
let w: PlanApps;
let me: string;
beforeAll(async () => {
  push = await startFakePush();
  w = await planApps(2030_02_02, { whatsapp: push.options });
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
  await push.close();
});

const homeOf = async (app: App) => PatientHome.parse(await app.call('GET', '/patient/home'));
const newsOf = async (app: App) =>
  InboxList.parse(await app.call('GET', '/patient/inbox')).items.filter(
    (i) => i.event === 'paper_ready',
  );
const markOf = async (app: App) => (await papersOf(app)).map((p) => p.mark);

describe('a plan in the app', () => {
  it('is a paper that waits for an answer, opened once read, without a file', async () => {
    const { app, me: self, link, paper, paperId, plan, patientId } = await sentPlan(w);
    expect(paper).toMatchObject({
      ...{ kind: 'plan', personId: self.id, linkId: link.id, isNew: true, state: 'valid' },
      ...{ mark: 'waits_for_answer', title: null, replacedBy: null, editedAt: null },
    });
    expect(JSON.stringify(paper)).not.toMatch(/عصب|300000|(?<![0-9a-f-])36(?![0-9a-f-])/);
    expect((await app.raw('GET', `/patient/papers/${paperId}/file`)).statusCode).toBe(404);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ offerNumber: plan.offer?.number, state: 'open', mayAnswer: true });
    expect(copy.items.map((i) => i.id)).toEqual(plan.items.map((i) => i.id));
    expect(await papersOf(app)).toMatchObject([{ isNew: false, mark: 'waits_for_answer' }]);
    expect((await planAgain(w, { plan, patientId })).app.openedAt).not.toBeNull();
    const rows = await auditOf(patientId, 'patient.paper');
    expect(JSON.stringify(rows.map((r) => r.data))).not.toMatch(
      /300000|عصب|(?<![0-9a-f-])36(?![0-9a-f-])/,
    );
  });

  it('follows the clinic by itself in what was answered there and nothing else', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    await answeredAtClinic(w, me, plan, [
      [root, 'yes'],
      [pull, 'no'],
    ]);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'answered', mayAnswer: true, answersVersion: 1 });
    expect(copy.items.map((i) => i.state)).toEqual(['accepted', 'declined']);
    expect(copy.totals).toMatchObject([{ accepted: { minor: '300000' }, waiting: { minor: '0' } }]);
    expect(await markOf(app)).toEqual([null]);
    const now = await planAgain(w, { plan, patientId });
    await stopRaw(w, me, now, { items: [root], reason: 'سبب لا يُقال' });
    const after = await readPlan(app, paperId);
    expect(after.items.map((i) => i.state)).toEqual(['cancelled', 'declined']);
    expect(JSON.stringify(after)).not.toContain('سبب لا يُقال');
  });

  it('a new offer that was not sent is only said to be there', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w);
    const [root = '', pull = ''] = ids;
    await answeredAtClinic(w, me, plan, [[root, 'yes']]);
    await setPrice(w, 'extraction', '91000');
    const next = await offeredAgain(w, plan, patientId, (body) => ({
      items: body.items.map((i) => ({ ...i, discount: { kind: 'percent', value: '10' } })),
    }));
    await setPrice(w, 'extraction', '80000');
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({
      ...{ offerNumber: plan.offer?.number, state: 'newer_not_sent' },
      ...{ mayAnswer: false, whyNot: 'newer_not_sent' },
    });
    expect(copy.items.map((i) => [i.id, i.state, i.net.minor, i.before, i.mayAnswer])).toEqual([
      [root, 'accepted', '300000', null, false],
      [pull, 'offered', '80000', null, false],
    ]);
    expect(JSON.stringify(copy)).not.toContain(next.offer?.number);
    expect(await markOf(app)).toEqual([null]);
    // Sent, it is new again in the same paper.
    expect(await papersOf(app)).toMatchObject([{ editedAt: null }]);
    releaseOf(await sendRaw(w, me, next));
    const [again] = await papersOf(app);
    expect(again).toMatchObject({ id: paperId, isNew: true, mark: 'waits_for_answer' });
    // The app erases the copy it kept by this.
    expect(again?.editedAt).not.toBeNull();
    const now = await readPlan(app, paperId);
    expect(now).toMatchObject({ offerNumber: next.offer?.number, again: true, state: 'open' });
    expect(now.items.find((i) => i.id === pull)?.mark).toEqual({
      ...{ kind: 'price_changed', was: { currency: 'SYP', minor: '80000' } },
    });
  });

  it('a new offer in place of all that was sent sends the patient to the clinic, not away', async () => {
    const { app, paperId, plan, patientId, ids } = await sentPlan(w, [CROWN]);
    await stopRaw(w, me, plan, { items: ids, reason: 'تجربة' });
    expect(await readPlan(app, paperId)).toMatchObject({ state: 'stopped', whyNot: 'stopped' });
    const metal = {
      ...{ id: randomUUID(), serviceId: w.service.scaling, recordIds: [], phase: 0 },
      ...{ discount: null, choice: null },
    };
    await offeredAgain(w, plan, patientId, () => ({ items: [metal] }));
    expect(await readPlan(app, paperId)).toMatchObject({
      ...{ state: 'newer_not_sent', whyNot: 'newer_not_sent', mayAnswer: false },
    });
  });

  it('a stopped plan is read and not answered', async () => {
    const { app, paperId, plan } = await sentPlan(w);
    await stopRaw(w, me, plan, { reason: 'تجربة' });
    expect(await readPlan(app, paperId)).toMatchObject({
      ...{ state: 'stopped', mayAnswer: false, whyNot: 'stopped' },
      items: [{ state: 'cancelled' }, { state: 'cancelled' }],
    });
  });

  it('taken back it is gone at the next request; another account never had it', async () => {
    const { app, paperId, plan } = await sentPlan(w);
    const stranger = await withOwnChart(w);
    stranger.app.browser.version = KNOWS;
    expect((await paperRaw(stranger.app, paperId)).statusCode).toBe(404);
    releaseOf(await withdrawRaw(w, me, plan.id));
    expect(said(await paperRaw(app, paperId))).toEqual([410, 'withdrawn']);
    expect(await papersOf(app)).toEqual([]);
  });

  it('follows the chart into a merge', async () => {
    const { app, chart, paperId } = await sentPlan(w);
    const other = await offeredPlan(w, [CROWN]);
    releaseOf(await sendRaw(w, me, other.plan));
    await merged(w.world, w.owner, chart.id, other.patientId);
    const papers = await papersOf(app);
    expect(papers).toHaveLength(2);
    expect(papers.map((p) => p.id)).toContain(paperId);
    for (const { id } of papers) expect((await readPlan(app, id)).mayAnswer).toBe(true);
  });
});

describe('an app that does not know the kind', () => {
  it.each([[OLD], [undefined], ['x']])('%s: no line, no count and no paper', async (version) => {
    const { app, paperId } = await sentPlan(w);
    expect((await homeOf(app)).newPapers).toMatchObject([{ count: 1 }]);
    app.browser.version = version;
    expect(await papersOf(app)).toEqual([]);
    expect((await homeOf(app)).newPapers).toEqual([]);
    expect((await paperRaw(app, paperId)).statusCode).toBe(404);
    const body = { commandId: randomUUID(), offerNumber: '2026-000001', answersVersion: 0 };
    const items = [{ id: randomUUID(), answer: 'yes' }];
    const res = await app.raw('POST', `/patient/papers/${paperId}/answers`, {
      ...{ ...body, items, lockProven: null },
    });
    expect(res.statusCode).toBe(404);
  });

  it('gets no notice of it; one that knows it gets one without a clinical word', async () => {
    const old = await withOwnChart(w);
    const oldToken = await reachable(old.app, { appVersion: OLD });
    const known = await withOwnChart(w);
    known.app.browser.version = KNOWS;
    const token = await reachable(known.app, { appVersion: KNOWS });
    old.app.browser.version = KNOWS;
    await sentTo(w, old.app, old.chart.id);
    await sentTo(w, known.app, known.chart.id);
    await newsRun(w.app);
    expect(await newsOf(old.app)).toEqual([]);
    expect(push.to(oldToken)).toEqual([]);
    const [line, ...more] = await newsOf(known.app);
    expect(more).toEqual([]);
    expect(line?.target?.kind).toBe('paper');
    const [sent, ...again] = push.to(token);
    expect(again).toEqual([]);
    expect(JSON.stringify([sent, line])).not.toMatch(/خطة|علاج|سعر|عصب|plan|300000/);
  });
});

describe('after the last day', () => {
  it('is read, says so in the list, and is not answered', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    await answeredAtClinic(w, me, plan, [[ids[0] ?? '', 'yes']]);
    await jumpTo(w, '08:00', addDays(DAY, 8));
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'expired', mayAnswer: false, whyNot: 'expired' });
    expect(copy.items.map((i) => [i.state, i.mayAnswer])).toEqual([
      ['accepted', false],
      ['expired', false],
    ]);
    expect(await markOf(app)).toEqual(['expired']);
    expect(item(plan).id).toBe(copy.items[0]?.id);
  });
});
