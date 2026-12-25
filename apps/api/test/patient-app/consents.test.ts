// Spec A-11b criteria 9 to 11, 37, 38, 72 (slice A-11b-04): an adult lets a relative see their file, by a
// code or at the reception, and takes it back at once. A wrong code never says why, and the other
// account hears nothing of the end.
import { randomUUID } from 'node:crypto';
import { AccountPerson, ConsentCode, FileViewerList } from '@shifa/contracts';
import { appNews, patientInbox } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type App,
  type AppWorld,
  appWorld,
  cardOf,
  db,
  deskDo,
  LAILA,
  linkRows,
  ok,
  said,
  withOwnChart,
} from './support.ts';

let w: AppWorld;
beforeAll(async () => {
  w = await appWorld(2028_01_02);
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const MINUTE = 60_000;
const give = async (app: App, commandId = randomUUID()) =>
  ConsentCode.parse(ok(await app.raw('POST', '/patient/consents/codes', { commandId })));
const typeOf = (app: App, personId: string, code: string, commandId = randomUUID()) =>
  app.raw('POST', `/patient/persons/${personId}/consent`, { commandId, code });
const viewersOf = async (app: App) =>
  FileViewerList.parse(await app.call('GET', '/patient/consents')).items;

/** A husband's account, with his wife in it as he knows her: by her year and sex. */
async function relative(birthDate = '1984-01-01') {
  const app = await w.phoneApp();
  await app.self({ ...LAILA, given: 'خالد' }, { sex: 'male', birthDate: '1980-01-01' });
  const person = await app.add('spouse', birthDate, { name: LAILA, sex: 'female' });
  return { app, person };
}

describe('by a code (criteria 10, 37, 38)', () => {
  it('opens every chart of the giver’s own, both ways seen, and ends at the next request', async () => {
    const giver = await withOwnChart(w);
    const { app, person } = await relative();
    const { code, expiresAt } = await give(giver.app);
    expect(Date.parse(expiresAt) - w.clock.now().getTime()).toBe(10 * MINUTE);
    const opened = AccountPerson.parse(
      ok(await typeOf(app, person.id, `${code.slice(0, 3)} ${code.slice(3)}`)),
    );
    expect(opened.links).toMatchObject([{ file: 'open', why: 'consent' }]);
    expect(opened.links[0]?.consentAt).not.toBeNull();

    const [viewer, ...more] = await viewersOf(giver.app);
    expect(more).toEqual([]);
    expect(viewer).toMatchObject({
      name: `خالد ${LAILA.family}`,
      relation: 'spouse',
      way: 'own_phone',
    });
    expect(viewer?.clinics).toHaveLength(1);
    // The relative's own is no viewer of theirs.
    expect(await viewersOf(app)).toEqual([]);

    const news = () => db().select().from(appNews).where(eq(appNews.accountId, app.accountId));
    const told = (await news()).length;
    const end = `/patient/consents/${viewer?.id ?? ''}/end`;
    for (let i = 0; i < 2; i += 1) {
      const left = await giver.app.call('POST', end, { commandId: randomUUID() });
      expect(FileViewerList.parse(left).items).toEqual([]);
    }
    expect((await app.person(person.id)).links).toMatchObject([{ file: 'closed', why: null }]);
    expect(await news()).toHaveLength(told);
    const lines = db().$count(patientInbox, eq(patientInbox.accountId, app.accountId));
    expect(await lines).toBe(0);
    // A new consent opens it again.
    const again = await give(giver.app);
    const reopened = AccountPerson.parse(ok(await typeOf(app, person.id, again.code)));
    expect(reopened.links).toMatchObject([{ file: 'open' }]);
  });

  it('works once; ended, late, unknown and another person’s are refused alike', async () => {
    const giver = await withOwnChart(w);
    const one = await relative();
    const other = await relative();
    const { code } = await give(giver.app);
    const refusal = async (app: App, id: string, of: string) => {
      const res = await typeOf(app, id, of);
      expect(said(res)).toEqual([409, 'code_invalid']);
      return res.body;
    };
    // For a person who is not who the chart says.
    const stranger = await one.app.add('sibling', '1999-01-01', { name: LAILA, sex: 'female' });
    const bodies = [await refusal(one.app, stranger.id, code)];
    // The try above did not use it up; nor does the giver's own hand.
    const self = await giver.app.add('sibling', '1984-01-01', { name: LAILA, sex: 'female' });
    bodies.push(await refusal(giver.app, self.id, code));
    const commandId = randomUUID();
    const first = ok(await typeOf(one.app, one.person.id, code, commandId));
    expect(ok(await typeOf(one.app, one.person.id, code, commandId))).toEqual(first);
    bodies.push(await refusal(other.app, other.person.id, code));

    const ended = await give(giver.app);
    await giver.app.call('DELETE', '/patient/consents/codes/current');
    bodies.push(await refusal(other.app, other.person.id, ended.code));
    // A new one ends the one before.
    const old = await give(giver.app);
    await give(giver.app);
    bodies.push(await refusal(other.app, other.person.id, old.code));
    expect(new Set(bodies).size).toBe(1);
  });

  it('stops after five wrong ones in an hour', async () => {
    const giver = await withOwnChart(w);
    const { app, person } = await relative();
    const { code } = await give(giver.app);
    const wrong = code === '000000' ? '000001' : '000000';
    for (let i = 0; i < 5; i += 1) {
      expect(said(await typeOf(app, person.id, wrong))).toEqual([409, 'code_invalid']);
    }
    const sixth = await typeOf(app, person.id, code);
    expect(sixth.statusCode).toBe(429);
    expect(Number(sixth.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('two phones cannot use one code', async () => {
    const giver = await withOwnChart(w);
    const [one, two] = [await relative(), await relative()];
    const { code } = await give(giver.app);
    const both = await Promise.all([
      typeOf(one.app, one.person.id, code),
      typeOf(two.app, two.person.id, code),
    ]);
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(await viewersOf(giver.app)).toHaveLength(1);
  });

  it('nobody gives one without an open chart of their own, or under 18', async () => {
    const none = await w.phoneApp();
    await none.self();
    const body = { commandId: randomUUID() };
    const ask = (app: App) => app.raw('POST', '/patient/consents/codes', body);
    expect(said(await ask(none))).toEqual([409, 'no_own_chart']);
    const year = String(w.clock.now().getUTCFullYear() - 16);
    const minor = await withOwnChart(w, { birthDate: `${year}-01-01` });
    expect(minor.link.why).toBe('holder');
    expect(said(await ask(minor.app))).toEqual([409, 'no_own_chart']);
  });

  it('a clinic linked after the consent stays closed until there is a new one', async () => {
    const giver = await withOwnChart(w);
    const { app, person } = await relative();
    ok(await typeOf(app, person.id, (await give(giver.app)).code));
    const second = await w.world.clinic();
    await w.chart({ phone: giver.app.phone, clinic: second });
    const [found] = (await giver.app.found()).filter((c) => c.state === 'free');
    if (!found) throw new Error('not found');
    await giver.app.link(found, giver.me.id, 1984);
    expect((await app.person(person.id)).links).toHaveLength(1);
    const again = AccountPerson.parse(
      ok(await typeOf(app, person.id, (await give(giver.app)).code)),
    );
    expect(again.links.map((l) => l.file)).toEqual(['open', 'open']);
  });

  it('ends with the holder’s own name when the person is corrected to somebody else', async () => {
    const giver = await withOwnChart(w);
    const { app, person } = await relative();
    const opened = AccountPerson.parse(
      ok(await typeOf(app, person.id, (await give(giver.app)).code)),
    );
    const body = {
      commandId: randomUUID(),
      name: LAILA,
      sex: 'female',
      birthDate: '1970-01-01',
      relation: 'sibling',
      expectVersion: opened.version,
    };
    const changed = AccountPerson.parse(
      await app.call('PATCH', `/patient/persons/${person.id}`, body),
    );
    expect(changed.links).toMatchObject([{ file: 'needs_consent' }]);
    expect(await viewersOf(giver.app)).toEqual([]);
  });

  it('nobody ends what is not theirs to end', async () => {
    const giver = await withOwnChart(w);
    const { app, person } = await relative();
    ok(await typeOf(app, person.id, (await give(giver.app)).code));
    const stranger = await withOwnChart(w);
    const end = { commandId: randomUUID() };
    const res = await stranger.app.raw('POST', `/patient/consents/${person.id}/end`, end);
    expect(res.statusCode).toBe(404);
    expect((await app.person(person.id)).links).toMatchObject([{ file: 'open' }]);
  });
});

describe('at the reception (criteria 10, 65)', () => {
  it('records the consent of an adult who is there, and tells their own account', async () => {
    const giver = await withOwnChart(w);
    const husband = await w.phoneApp();
    await husband.self({ ...LAILA, given: 'خالد' }, { sex: 'male' });
    const wife = await husband.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    // She let him link before; then she closed it. The reception opens it with her there.
    ok(await typeOf(husband, wife.id, (await give(giver.app)).code));
    await giver.app.call('POST', `/patient/consents/${wife.id}/end`, { commandId: randomUUID() });
    const row = (await cardOf(w, giver.chart.id)).items.find((i) => i.relation === 'spouse');
    expect(row).toMatchObject({ file: 'closed', allowed: ['record_consent', 'end'] });
    ok(
      await deskDo(w, giver.chart.id, `/${row?.id ?? ''}/consent`, {
        present: true,
        agreed: true,
        expectVersion: row?.version,
      }),
    );
    expect((await husband.person(wife.id)).links).toMatchObject([{ file: 'open' }]);
    expect(await viewersOf(giver.app)).toMatchObject([{ way: 'in_person' }]);
    const rows = await linkRows(giver.chart.id);
    expect(rows.find((r) => r.relation === 'spouse')?.consentBy).toBe(w.desk.userId);
    const news = await db()
      .select()
      .from(appNews)
      .where(eq(appNews.accountId, giver.app.accountId));
    expect(news.filter((n) => n.kind === 'access_changed')).toHaveLength(2);
  });

  it('refuses it for a child', async () => {
    const app = await w.phoneApp();
    await app.self();
    const year = w.clock.now().getUTCFullYear() - 6;
    const who = { ...LAILA, given: 'سامي' };
    const birthDate = `${String(year)}-01-01`;
    const chart = await w.chart({ phone: app.phone, who, birthDate, sex: 'male' });
    const child = await app.add('child', birthDate);
    await app.linkNamed('سامي', child.id, year);
    const [row] = (await cardOf(w, chart.id)).items;
    const res = await deskDo(w, chart.id, `/${row?.id ?? ''}/consent`, {
      present: true,
      agreed: true,
      expectVersion: row?.version,
    });
    expect(said(res)).toEqual([409, 'is_minor']);
  });
});
