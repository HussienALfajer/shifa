// Spec B-02a criteria 14, 22 (slice B-02-02): the paper of an offer on each route of A-08: who reads,
// prints and finds it, that it is neither cancelled nor sent to the app, and that one that no longer
// stands says so.
import { OfferPreview } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { timeline, timelineOf } from '../clinical/history-support.ts';
import { cancelRaw, documentOf, documentRaw } from '../clinical/prescriptions-support.ts';
import { printOf, printRaw, todaysPapers } from '../clinical/prints-support.ts';
import { APP_SINCE, setRaw } from '../clinical/releases-support.ts';
import { DAY, get, jumpTo, NEXT_DAY } from '../queue/support.ts';
import {
  item,
  made,
  mouthWith,
  offered,
  type PlanWorld,
  planned,
  planOf,
  planWorld,
  refusal,
  said,
  saved,
  setPrice,
  stopRaw,
} from './support.ts';

let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_01_05, { patientAppSince: APP_SINCE });
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const WEEK = addDays(DAY, 7);
async function offer(day = WEEK) {
  const root = planned('root_canal', 36);
  const pull = planned('extracted', 48);
  const patientId = await mouthWith(w, [root, pull]);
  const draft = await made(w, me, patientId, [
    [root.recordId, 'root_molar'],
    [pull.recordId, 'extraction'],
  ]);
  const plan = await offered(w, me, draft, day);
  const documentId = plan.offer?.documentId ?? '';
  return { plan, patientId, documentId };
}
const paperRaw = (cookie: string, id: string, query = '') =>
  get(w.world.app, `/clinical/plans/${id}/paper${query}`, cookie);

describe('the page of an offer', () => {
  it('is looked at before it is offered, and then kept as it was', async () => {
    const root = planned('root_canal', 37);
    const patientId = await mouthWith(w, [root]);
    const totalDiscounts = [{ currency: 'SYP', kind: 'percent', value: '10' }];
    const draft = await made(w, me, patientId, [[root.recordId, 'root_molar']]);
    const plan = await saved(w, me, draft, { totalDiscounts });
    const seen = OfferPreview.parse(okBody(await paperRaw(me, plan.id, `?day=${WEEK}`)));
    expect(seen.page).toMatchObject({ kind: 'dental_offer', number: null, mark: null });
    const past = await paperRaw(me, plan.id, `?day=${addDays(DAY, -1)}`);
    expect(refusal(past)).toEqual([400, 'validation_failed', 'range']);
    const first = await offered(w, me, plan, WEEK);
    const kept = await documentOf(w, me, first.offer?.documentId ?? '');
    expect(kept.document).toMatchObject({ kind: 'dental_offer', number: first.offer?.number });
    expect(kept.page.offer).toEqual(seen.page.offer);
    // What the member saw on the plan is what the paper says.
    const [line] = first.items;
    expect(kept.page.offer).toEqual({
      validUntil: WEEK,
      phases: [{ name: null }],
      items: [
        {
          ...{ phase: 0, name: line?.name, teeth: [37], area: null, per: line?.per, count: 1 },
          unitPrice: { currency: 'SYP', minor: '300000' },
          discount: { currency: 'SYP', minor: '30000' },
          net: line?.net,
          ...{ choice: null, accepted: false },
        },
      ],
      totals: [
        { currency: 'SYP', before: line?.unitPrice, net: { currency: 'SYP', minor: '270000' } },
      ],
    });
    // Nothing is left to ask; and the list's new price does not reach the paper.
    expect(refusal(await paperRaw(me, plan.id))).toEqual([400, 'validation_failed', 'empty_plan']);
    expect((await setPrice(w, 'root_molar', '310000')).statusCode).toBe(200);
    expect((await documentOf(w, me, first.offer?.documentId ?? '')).page).toEqual(kept.page);
    expect((await setPrice(w, 'root_molar', '300000')).statusCode).toBe(200);
  });

  it('reception and the owner open and print it without the notes; who sees no price does not', async () => {
    const { documentId, patientId } = await offer();
    for (const cookie of [w.desk.cookie, w.owner, w.accountant.cookie]) {
      expect((await documentOf(w, cookie, documentId)).document.id).toBe(documentId);
    }
    expect((await printOf(w, w.desk.cookie, documentId)).page.mark).toBeNull();
    const blind = await w.member('assistant');
    expect(refusal(await documentRaw(w, blind.cookie, documentId))).toEqual([403, 'forbidden']);
    expect(refusal(await printRaw(w, blind.cookie, documentId))).toEqual([403, 'forbidden']);
    const shown = timeline(await timelineOf(w, me, patientId));
    expect(JSON.stringify(shown)).toContain(documentId);
  });

  it('is among today’s papers for the desk, and no other paper with it', async () => {
    const { documentId } = await offer();
    const { items } = await todaysPapers(w, w.desk.cookie);
    expect(items.some((i) => i.id === documentId)).toBe(true);
    expect(new Set(items.map((i) => i.kind))).toEqual(new Set(['dental_offer']));
  });

  it('is neither cancelled nor shown in the app', async () => {
    const { documentId } = await offer();
    expect((await cancelRaw(w, me, documentId)).statusCode).toBe(403);
    expect((await setRaw(w, me, 'documents', documentId, true, 0)).statusCode).toBe(403);
    const { document } = await documentOf(w, me, documentId);
    expect(document).toMatchObject({ state: 'issued', allowed: ['print_document'] });
  });
});

describe('one that no longer stands', () => {
  const markOf = async (id: string) => (await documentOf(w, me, id)).page.mark?.kind ?? null;

  it('says so after a newer version and after a stop', async () => {
    const { plan, documentId } = await offer();
    expect(await markOf(documentId)).toBeNull();
    const yes = await said(w, me, plan, [[item(plan).id, 'yes']]);
    const second = await offered(w, me, await saved(w, me, yes), WEEK);
    expect(await markOf(documentId)).toBe('over');
    expect((await printOf(w, w.desk.cookie, documentId)).page.mark?.kind).toBe('over');
    const latest = second.offer?.documentId ?? '';
    expect(await markOf(latest)).toBeNull();
    await stopRaw(w, me, second, { reason: 'انتهى' });
    expect(await markOf(latest)).toBe('over');
  });

  it('and once each of its treatments was taken off, not before', async () => {
    const { plan, documentId } = await offer();
    const reason = 'عدل عنه';
    const one = planOf(await stopRaw(w, me, plan, { items: [item(plan).id], reason }));
    expect(await markOf(documentId)).toBeNull();
    const none = planOf(await stopRaw(w, me, one, { items: [item(plan, 1).id], reason }));
    expect(none).toMatchObject({ state: 'stopped', stopped: null });
    expect(await markOf(documentId)).toBe('over');
  });

  it('and once its last day passed', async () => {
    const { documentId } = await offer(DAY);
    expect(await markOf(documentId)).toBeNull();
    await jumpTo(w, '09:00', NEXT_DAY);
    expect(await markOf(documentId)).toBe('over');
  });
});
