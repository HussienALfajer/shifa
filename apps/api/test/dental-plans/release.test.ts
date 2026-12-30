// Spec B-02a criterion 16 (slice B-02-04): the responsible dentist looks at the plan as its patient
// would read it, sends the latest offer and takes it back; who may, what refuses it, and that a new
// offer is not sent by itself.
import { randomUUID } from 'node:crypto';
import { membership } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { dentalPack } from '../clinical/teeth-support.ts';
import { auditOf, db, withOwnChart } from '../patient-app/support.ts';
import { DAY, jumpTo, post } from '../queue/support.ts';
import {
  CROWN,
  offeredAgain,
  offeredPlan,
  type PlanApps,
  PULL,
  papersOf,
  planAgain,
  planApps,
  previewOf,
  previewRaw,
  ROOT,
  releaseOf,
  releaseVersions,
  sendRaw,
  sentPlan,
  WEEK,
  withdrawRaw,
} from './app-support.ts';
import {
  figures,
  item,
  made,
  mouthWith,
  planned,
  refusal,
  said,
  setPrice,
  stopRaw,
  takeOverRaw,
} from './support.ts';

let w: PlanApps;
let me: string;
beforeAll(async () => {
  w = await planApps(2030_02_01);
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

describe('the preview', () => {
  it('is the offer in the patient’s words, without the chart, and sends nothing', async () => {
    const { plan, patientId } = await offeredPlan(w, [ROOT, CROWN]);
    const copy = await previewOf(w, me, plan.id);
    expect(copy).toMatchObject({
      ...{ offerNumber: plan.offer?.number, answersVersion: 0, validUntil: WEEK, state: 'open' },
      ...{ mayAnswer: true, whyNot: null, again: false, phases: [{ name: null }] },
    });
    const [root, crown] = copy.items;
    expect(root).toMatchObject({
      ...{ id: item(plan).id, name: item(plan).name, plain: item(plan).plain, state: 'offered' },
      ...{ net: { currency: 'SYP', minor: '300000' }, before: null, mark: null, place: null },
      ...{ teeth: [{ tooth: 36 }], charged: false, appointment: null, mayAnswer: true },
    });
    expect(root?.teeth[0]?.words).toMatch(/يسار/);
    expect(crown?.net).toEqual({ currency: 'USD', minor: '15000' });
    // Two currencies are two sums, never one.
    expect(
      copy.totals.map(({ currency, waiting, accepted }) => [
        currency,
        waiting.minor,
        accepted.minor,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['SYP', '300000', '0'],
        ['USD', '15000', '0'],
      ]),
    );
    expect(JSON.stringify(copy)).not.toMatch(/recordId|serviceId|consent|minutes/);
    expect((await planAgain(w, { plan, patientId })).app).toMatchObject({
      ...{ state: 'hidden', version: 0, sentOffer: null, account: 'none', allowed: ['show'] },
    });
    expect(await auditOf(patientId, 'dental.chart_viewed')).not.toEqual([]);
  });
});

describe('sending', () => {
  it('shows the offer, once for a command, and says so on the plan', async () => {
    const { app, chart } = await withOwnChart(w);
    const { plan, patientId } = await offeredPlan(w, [ROOT], chart.id);
    expect(plan.allowed).toContain('send');
    const commandId = randomUUID();
    const sent = releaseOf(await sendRaw(w, me, plan, { commandId }));
    expect(sent).toMatchObject({
      ...{ state: 'shown', how: 'by_doctor', version: 1, sentOffer: plan.offer?.number },
      ...{ openedAt: null, account: 'linked', allowed: ['hide'] },
    });
    expect(releaseOf(await sendRaw(w, me, plan, { commandId }))).toEqual(sent);
    expect(refusal(await sendRaw(w, me, plan, { commandId, expectVersion: 1 }))).toEqual([
      ...[409, 'command_id_taken'],
    ]);
    const now = await planAgain(w, { plan, patientId });
    expect(now.app).toEqual(sent);
    expect(now.allowed).not.toContain('send');
    // The same offer sent again is nothing new for the patient.
    expect(releaseOf(await sendRaw(w, me, now))).toEqual(sent);
    expect(await releaseVersions(plan.id)).toHaveLength(1);
    app.browser.version = '0.3.0';
    expect(await papersOf(app)).toHaveLength(1);
    const [row] = await auditOf((await releaseVersions(plan.id))[0]?.releaseId ?? '', 'clinical.');
    expect(row?.data).toMatchObject({ subject: 'plan', subjectId: plan.id, state: 'shown' });
    expect(JSON.stringify(row?.data)).not.toMatch(/300000|عصب|(?<![0-9a-f-])36(?![0-9a-f-])/);
  });

  it('waits for the account of a chart that has none', async () => {
    const { plan } = await offeredPlan(w, [ROOT]);
    expect(releaseOf(await sendRaw(w, me, plan))).toMatchObject({
      ...{ state: 'waiting_account', account: 'none', sentOffer: plan.offer?.number },
    });
  });

  it('is of the latest offer that still stands, looked at before it', async () => {
    const root = planned('root_canal', 36);
    const chart = await mouthWith(w, [root]);
    const draft = await made(w, me, chart, [[root.recordId, 'root_molar']]);
    const number = { offerNumber: '2026-000001' };
    expect(refusal(await previewRaw(w, me, draft.id))).toEqual([409, 'not_offered']);
    expect(refusal(await sendRaw(w, me, draft, number))).toEqual([409, 'not_offered']);
    const { plan, patientId } = await offeredPlan(w, [ROOT, PULL]);
    await offeredAgain(w, plan, patientId);
    expect(refusal(await sendRaw(w, me, plan))).toEqual([409, 'offer_changed']);
    const now = await planAgain(w, { plan, patientId });
    expect(refusal(await sendRaw(w, me, now, { expectVersion: 3 }))).toEqual([409, 'stale']);
    await stopRaw(w, me, now, { reason: 'تجربة' });
    expect(refusal(await sendRaw(w, me, now))).toEqual([409, 'plan_stopped']);
    expect(refusal(await previewRaw(w, me, plan.id))).toEqual([409, 'plan_stopped']);
  });

  it('is not of an archived chart', async () => {
    const { plan, chart } = await sentPlan(w);
    const url = `/patients/${chart.id}/archive`;
    const { updatedAt: expectedUpdatedAt } = chart;
    expect((await post(w.world.app, url, { expectedUpdatedAt }, w.owner)).statusCode).toBe(200);
    const now = await planAgain(w, { plan, patientId: chart.id });
    expect(refusal(await sendRaw(w, me, now))).toEqual([409, 'patient_archived']);
    expect(now.app.allowed).toEqual(['hide']);
    expect(releaseOf(await withdrawRaw(w, me, plan.id)).state).toBe('withdrawn');
  });

  it('is of its own dentist, in a clinic that has the pack', async () => {
    const { plan, patientId } = await offeredPlan(w, [ROOT]);
    const others = [w.other.cookie, w.owner, w.desk.cookie, w.accountant.cookie];
    for (const cookie of others) {
      expect(refusal(await previewRaw(w, cookie, plan.id)), 'preview').toEqual([403, 'forbidden']);
      expect(refusal(await sendRaw(w, cookie, plan)), 'send').toEqual([403, 'forbidden']);
      expect(refusal(await withdrawRaw(w, cookie, plan.id)), 'back').toEqual([403, 'forbidden']);
    }
    await takeOverRaw(w, w.other.cookie, plan);
    expect(refusal(await sendRaw(w, me, plan))).toEqual([403, 'forbidden']);
    const theirs = await planAgain(w, { plan, patientId });
    expect(releaseOf(await sendRaw(w, w.other.cookie, theirs)).state).toBe('waiting_account');
    await dentalPack(w, false);
    try {
      expect(refusal(await sendRaw(w, w.other.cookie, theirs))).toEqual([
        ...[403, 'feature_unavailable'],
      ]);
      // What the patient has can always be taken back.
      expect(releaseOf(await withdrawRaw(w, w.other.cookie, plan.id)).state).toBe('withdrawn');
    } finally {
      await dentalPack(w, true);
    }
  });

  it('another clinic knows nothing of the plan', async () => {
    const { plan } = await offeredPlan(w, [ROOT]);
    const theirs = (await w.world.clinic()).owner.cookie;
    for (const res of [
      await previewRaw(w, theirs, plan.id),
      await sendRaw(w, theirs, plan),
      await withdrawRaw(w, theirs, plan.id),
    ])
      expect([403, 404]).toContain(res.statusCode);
  });
});

describe('taking it back', () => {
  it('erases it from the app and keeps what was answered; it can be sent again', async () => {
    const own = await sentPlan(w);
    const { plan, app, patientId, ids } = own;
    await said(w, me, plan, [[ids[0] ?? '', 'yes']]);
    const back = releaseOf(await withdrawRaw(w, me, plan.id));
    expect(back).toMatchObject({
      state: 'withdrawn',
      version: 2,
      sentOffer: null,
      allowed: ['show'],
    });
    expect(await papersOf(app)).toEqual([]);
    const now = await planAgain(w, { plan, patientId });
    expect(now.items.map((i) => i.state)).toEqual(['accepted', 'offered']);
    expect(refusal(await withdrawRaw(w, me, plan.id))).toEqual([409, 'stale']);
    expect(releaseOf(await sendRaw(w, me, now))).toMatchObject({ state: 'shown', version: 3 });
    expect(await papersOf(app)).toMatchObject([{ kind: 'plan', isNew: true }]);
  });

  it('a plan never sent has nothing to take back', async () => {
    const { plan } = await offeredPlan(w, [ROOT]);
    expect(refusal(await withdrawRaw(w, me, plan.id))).toEqual([409, 'stale']);
  });
});

describe('a new offer', () => {
  it('is not sent by itself; the dentist sees that the patient has the older one', async () => {
    const { plan, patientId } = await sentPlan(w);
    const next = await offeredAgain(w, plan, patientId);
    expect(next.offer?.number).not.toBe(plan.offer?.number);
    expect(next.app).toMatchObject({ state: 'shown', sentOffer: plan.offer?.number });
    expect(next.allowed).toContain('send');
    const sent = releaseOf(await sendRaw(w, me, next));
    expect(sent).toMatchObject({ version: 2, sentOffer: next.offer?.number });
  });

  it('says what is new and what costs otherwise than what was sent before', async () => {
    const { plan, patientId, ids } = await sentPlan(w, [ROOT, PULL]);
    const [root = '', pull = ''] = ids;
    await said(w, me, plan, [[root, 'yes']]);
    const crown = planned('crown', 26);
    await mouthWith(w, [crown], patientId);
    await setPrice(w, 'extraction', '90000');
    const next = await offeredAgain(w, plan, patientId, (body) => ({
      items: [
        ...body.items.filter((i) => i.id !== root),
        {
          ...{ id: randomUUID(), serviceId: w.service.crown_zirconia, phase: 0 },
          ...{
            recordIds: [crown.recordId],
            choice: null,
            discount: { kind: 'percent', value: '10' },
          },
        },
      ],
    }));
    await setPrice(w, 'extraction', '80000');
    const { items, again } = await previewOf(w, me, next.id);
    expect(again).toBe(true);
    const by = Object.fromEntries(items.map((i) => [i.id, i]));
    expect(by[root]).toMatchObject({ state: 'accepted', mark: null });
    // Its offer still stood, so the patient keeps its price.
    expect(by[pull]?.mark).toBeNull();
    const added = items.find((i) => i.id !== root && i.id !== pull);
    expect(added).toMatchObject({
      ...{ mark: { kind: 'new', was: null }, net: { minor: '13500' }, before: { minor: '15000' } },
    });
  });
});

describe('a dentist who cannot any more', () => {
  it('has the owner take it back in their stead, and nobody else', async () => {
    const { plan, patientId } = await offeredPlan(w, [ROOT]);
    await takeOverRaw(w, w.other.cookie, plan);
    releaseOf(await sendRaw(w, w.other.cookie, await planAgain(w, { plan, patientId })));
    expect(refusal(await withdrawRaw(w, w.owner, plan.id))).toEqual([403, 'forbidden']);
    await db()
      .update(membership)
      .set({ status: 'deactivated' })
      .where(eq(membership.id, w.other.membershipId));
    for (const cookie of [me, w.desk.cookie])
      expect(refusal(await withdrawRaw(w, cookie, plan.id))).toEqual([403, 'forbidden']);
    expect(releaseOf(await withdrawRaw(w, w.owner, plan.id)).state).toBe('withdrawn');
  });
});

describe('after the last day', () => {
  it('an offer is not sent any more', async () => {
    const { plan } = await offeredPlan(w, [ROOT]);
    await jumpTo(w, '08:00', addDays(DAY, 8));
    expect(refusal(await sendRaw(w, me, plan))).toEqual([409, 'offer_expired']);
    expect(refusal(await previewRaw(w, me, plan.id))).toEqual([409, 'offer_expired']);
    expect(figures(await sendRaw(w, me, plan))).not.toHaveProperty('planCopy');
  });
});
