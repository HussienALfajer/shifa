// Spec B-02a criterion 18 (slice B-02-04): who may answer a plan from the app, and who only reads it.
import { randomUUID } from 'node:crypto';
import { ConsentCode } from '@shifa/contracts';
import { chartLink, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CROWN,
  confirmedBy,
  KNOWS,
  type PlanApps,
  PULL,
  papersOf,
  planAgain,
  planApps,
  ROOT,
  readPlan,
  say,
  sayRaw,
  sentPlan,
  sentTo,
} from '../dental-plans/app-support.ts';
import { answerRows, bornOn, refusal } from '../dental-plans/support.ts';
import { Browser } from '../online-booking/support.ts';
import { DAMASCUS_DAY } from '../queue/support.ts';
import { App, db, LAILA, ok, withOwnChart } from './support.ts';

let w: PlanApps;
beforeAll(async () => {
  w = await planApps(2030_02_07);
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

describe('who may', () => {
  /** A child of seven has these. */
  const FIRST_MOLARS = [
    [ROOT[0], 36, ROOT[2]],
    [PULL[0], 46, PULL[2]],
  ] as const;
  const RELATIVE = { sex: 'male', birthDate: '1980-01-01' };
  it('a parent for a child until it turns 18, named as the guardian', async () => {
    const year = Number(DAMASCUS_DAY.slice(0, 4)) - 7;
    const who = { ...LAILA, given: 'سامي' };
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const child = { phone: app.phone, who, birthDate: `${String(year)}-01-01`, sex: 'male' };
    const chart = await w.chart(child);
    const person = await app.add('child', child.birthDate);
    await app.linkNamed('سامي', person.id, year);
    const { paperId, plan, ids } = await sentTo(w, app, chart.id, FIRST_MOLARS);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: true, whyNot: null });
    await say(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    const now = await planAgain(w, { plan, patientId: chart.id });
    expect(now.answers[0]?.guardian).toEqual({ name: 'خالد سعيد التجريبي', relation: 'father' });
    // Eighteen today: the file closes before anything of it is read or said.
    const adult = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 18)}${DAMASCUS_DAY.slice(4)}`;
    await bornOn(chart.id, adult);
    const late = await sayRaw(app, paperId, { ...copy, answersVersion: 1 }, [
      [ids[1] ?? '', 'yes'],
    ]);
    expect(late.statusCode).toBe(404);
    expect(await answerRows(plan.id)).toHaveLength(1);
  });

  it('not another adult who reads the file by consent', async () => {
    const { app: giver, paperId, plan, ids } = await sentPlan(w);
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const wife = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    const { code } = ConsentCode.parse(
      ok(await giver.raw('POST', '/patient/consents/codes', { commandId: randomUUID() })),
    );
    const consent = { commandId: randomUUID(), code };
    ok(await app.raw('POST', `/patient/persons/${wife.id}/consent`, consent));
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'open', mayAnswer: false, whyNot: 'other_adult' });
    expect(copy.items.every((i) => !i.mayAnswer)).toBe(true);
    expect((await papersOf(app)).map((p) => p.mark)).toEqual([null]);
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'other_adult']);
    expect(await answerRows(plan.id)).toEqual([]);
    expect((await readPlan(giver, paperId)).mayAnswer).toBe(true);
  });

  it('not a brother or sister who has the child’s file', async () => {
    const birthDate = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 7)}-01-01`;
    const app = await w.phoneApp();
    app.browser.version = KNOWS;
    await app.self({ ...LAILA, given: 'خالد' }, RELATIVE);
    const who = { ...LAILA, given: 'سامي' };
    const chart = await w.chart({ phone: app.phone, who, birthDate, sex: 'male' });
    const person = await app.add('sibling', birthDate);
    await app.linkNamed('سامي', person.id, Number(birthDate.slice(0, 4)));
    const { paperId, plan, ids } = await sentTo(w, app, chart.id, FIRST_MOLARS);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ state: 'open', mayAnswer: false, whyNot: 'guardian_needed' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'guardian_needed']);
    expect(await answerRows(plan.id)).toEqual([]);
  });

  it('not a holder under 18', async () => {
    const birthDate = `${String(Number(DAMASCUS_DAY.slice(0, 4)) - 16)}-01-01`;
    const { app, paperId, ids } = await sentPlan(w, [ROOT, CROWN], { birthDate });
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: false, whyNot: 'guardian_needed' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'guardian_needed']);
  });

  it('not a holder whose typed age may still be under 18', async () => {
    const born = (years: number) =>
      `${String(Number(DAMASCUS_DAY.slice(0, 4)) - years)}${DAMASCUS_DAY.slice(4)}`;
    const { app, chart, paperId, ids } = await sentPlan(w, [ROOT, CROWN], { birthDate: born(17) });
    await bornOn(chart.id, born(17), true);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: false, whyNot: 'guardian_needed' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'guardian_needed']);
    await bornOn(chart.id, born(18), true);
    expect((await readPlan(app, paperId)).mayAnswer).toBe(true);
  });

  it('not a phone that only a clinic confirmed', async () => {
    const { app, paperId, ids } = await sentPlan(w, [ROOT, PULL]);
    await confirmedBy(app, w.clinic.clinicId);
    const copy = await readPlan(app, paperId);
    expect(copy).toMatchObject({ mayAnswer: false, whyNot: 'phone_unproven' });
    const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
    expect(refusal(res)).toEqual([403, 'phone_unproven']);
    await confirmedBy(app, null);
    expect((await readPlan(app, paperId)).mayAnswer).toBe(true);
  });

  it('nobody while the clinic is suspended: it could not read the answer', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const is = (status: 'active' | 'suspended') =>
      db().update(tenant).set({ status }).where(eq(tenant.id, w.clinic.clinicId));
    await is('suspended');
    try {
      expect(await readPlan(app, paperId)).toMatchObject({
        ...{ state: 'open', mayAnswer: false, whyNot: 'call_clinic' },
      });
      expect((await papersOf(app)).map((p) => p.mark)).toEqual([null]);
      const res = await sayRaw(app, paperId, copy, [[ids[0] ?? '', 'yes']]);
      expect(refusal(res)).toEqual([409, 'call_clinic']);
      expect(await answerRows(plan.id)).toEqual([]);
    } finally {
      await is('active');
    }
  });

  it('nobody of another account, nor a link that ended, nor without a session', async () => {
    const { app, paperId, plan, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const yes = [[ids[0] ?? '', 'yes']] as const;
    const stranger = await withOwnChart(w);
    stranger.app.browser.version = KNOWS;
    expect((await sayRaw(stranger.app, paperId, copy, yes)).statusCode).toBe(404);
    await db()
      .update(chartLink)
      .set({ endedAt: w.clock.now() })
      .where(eq(chartLink.accountId, app.accountId));
    expect((await sayRaw(app, paperId, copy, yes)).statusCode).toBe(404);
    const nobody = new App({
      accountId: app.accountId,
      phone: app.phone,
      browser: new Browser(w.app, 'app'),
    });
    expect((await sayRaw(nobody, paperId, copy, yes)).statusCode).toBe(401);
    expect(await answerRows(plan.id)).toEqual([]);
  });

  it('so many times a minute', async () => {
    const { app, paperId, ids } = await sentPlan(w);
    const copy = await readPlan(app, paperId);
    const tries: number[] = [];
    for (let i = 0; i < 31; i += 1)
      tries.push(
        (await sayRaw(app, paperId, { ...copy, answersVersion: 9 }, [[ids[0] ?? '', 'yes']]))
          .statusCode,
      );
    expect(tries.slice(0, 5)).toEqual([409, 409, 409, 409, 409]);
    expect(tries.at(-1)).toBe(429);
  });
});
