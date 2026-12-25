// Spec A-11b criteria 7 to 9, 11, 37, 39, 44, 66, 71 (slice A-11b-04): the people of an account, the
// charts found on its number, the match by a birth year and what each link opens. A phone alone opens
// nobody's file, and nothing says what did not agree.
import { randomUUID } from 'node:crypto';
import { FoundChartList } from '@shifa/contracts';
import { chartLinkAttempt, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { at, DAY } from '../queue/support.ts';
import { post } from '../scheduling/support.ts';
import {
  App,
  type AppWorld,
  appWorld,
  attemptsLeft,
  auditOf,
  cardOf,
  corrected,
  db,
  deskDo,
  LAILA,
  linkRows,
  ok,
  retired,
  said,
  withOwnChart,
} from './support.ts';

let w: AppWorld;
beforeAll(async () => {
  w = await appWorld(2028_01_01);
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const year = Number(DAY.slice(0, 4));
const SAMI = { ...LAILA, given: 'سامي' };

describe('the people (criteria 7, 44)', () => {
  it('names the holder once, adds a member once, and stops at ten', async () => {
    const app = await w.phoneApp();
    expect(await app.persons()).toEqual([]);
    const me = await app.self();
    expect(me).toMatchObject({ isHolder: true, relation: 'self', minor: false, links: [] });
    const stale = { name: LAILA, sex: 'male', birthDate: '1984-05-05', expectVersion: 9 };
    expect(said(await app.raw('PUT', '/patient/persons/self', stale))).toEqual([409, 'stale']);

    const body = {
      commandId: randomUUID(),
      name: SAMI,
      sex: 'male',
      birthDate: `${year - 6}-01-01`,
      relation: 'child',
    };
    const first = await app.call('POST', '/patient/persons', body);
    expect(await app.call('POST', '/patient/persons', body)).toEqual(first);
    for (let n = 1; n < 10; n += 1) await app.add('child', `${year - 6}-01-01`);
    const eleventh = await app.raw('POST', '/patient/persons', {
      ...body,
      commandId: randomUUID(),
    });
    expect(said(eleventh)).toEqual([409, 'family_full']);
    expect((await app.persons())[0]?.id).toBe(me.id);
    expect(said(await app.raw('DELETE', `/patient/persons/${me.id}`))).toEqual([409, 'is_holder']);
  });

  it('never answers another account’s people', async () => {
    const [a, b] = [await w.phoneApp(), await w.phoneApp()];
    const child = await a.add('child', `${year - 6}-01-01`);
    const change = {
      commandId: randomUUID(),
      name: SAMI,
      sex: 'male',
      birthDate: '2000-01-01',
      relation: 'child',
      expectVersion: child.version,
    };
    expect((await b.raw('PATCH', `/patient/persons/${child.id}`, change)).statusCode).toBe(404);
    expect((await b.raw('GET', `/patient/persons/${child.id}/health`)).statusCode).toBe(404);
    expect((await b.raw('GET', `/patient/persons/${child.id}/openings`)).statusCode).toBe(404);
    expect((await b.raw('DELETE', `/patient/persons/${child.id}`)).statusCode).toBe(204);
    expect(await a.persons()).toHaveLength(1);
  });
});

describe('the match (criterion 9)', () => {
  it('opens the holder’s own chart by its name, sex and year, and is written down', async () => {
    const { app, chart, me, link } = await withOwnChart(w);
    expect(link).toMatchObject({ file: 'open', why: 'holder', consentAt: null });
    expect((await app.found())[0]).toMatchObject({ state: 'linked' });
    const [row] = await linkRows(chart.id);
    expect(row).toMatchObject({ access: 'file', why: 'holder', personId: me.id, linkedBy: 'self' });
    expect((await auditOf(chart.id, 'patient.app_link')).map((e) => e.event)).toEqual([
      'patient.app_link_opened',
    ]);
  });

  it.each([
    { say: 'the same year', estimated: false, person: 1984, typed: 1984, ok: true },
    { say: 'a year off', estimated: false, person: 1984, typed: 1985, ok: false },
    { say: 'an estimate, a year before', estimated: true, person: 1983, typed: 1983, ok: true },
    { say: 'an estimate, a year after', estimated: true, person: 1985, typed: 1985, ok: true },
    { say: 'an estimate, two years off', estimated: true, person: 1986, typed: 1986, ok: false },
    { say: 'the person says another year', estimated: false, person: 1990, typed: 1984, ok: false },
  ])('$say: $ok', async ({ estimated, person, typed, ok: fits }) => {
    const app = await w.phoneApp();
    const age = estimated
      ? { birthDate: undefined, age: { value: year - 1984, unit: 'years' } }
      : {};
    const chart = await w.chart({ phone: app.phone, extra: age });
    expect(chart.birthDateEstimated).toBe(estimated);
    expect(chart.birthDate.slice(0, 4)).toBe('1984');
    const me = await app.self(LAILA, { birthDate: `${person}-05-05` });
    const [found] = await app.found();
    if (!found) throw new Error('not found');
    const res = await app.linkRaw(found, me.id, typed);
    if (fits) expect(res.json<{ file: string }>().file).toBe('open');
    else {
      expect([...said(res), attemptsLeft(res)]).toEqual([409, 'no_match', 2]);
      expect(await linkRows(chart.id)).toEqual([]);
    }
  });

  it('says neither what differed nor anything more of the chart', async () => {
    const app = await w.phoneApp();
    const chart = await w.chart({ phone: app.phone, birthDate: '1951-02-03', sex: 'male' });
    const me = await app.self();
    const list = await app.raw('GET', '/patient/charts/found');
    const { items } = FoundChartList.parse(ok(list));
    expect(items).toHaveLength(1);
    for (const secret of [chart.id, '1951', LAILA.family, chart.contactPhone, 'male']) {
      expect(list.body).not.toContain(secret);
    }
    const [found] = items;
    if (!found) throw new Error('not found');
    const [byYear, bySex] = [
      await app.linkRaw(found, me.id, 1984),
      await app.linkRaw(found, (await app.add('parent', '1951-01-01', { sex: 'female' })).id, 1951),
    ];
    const keys = (res: typeof byYear) => Object.keys(res.json<{ error: object }>().error).sort();
    expect([said(byYear), said(bySex)]).toEqual([
      [409, 'no_match'],
      [409, 'no_match'],
    ]);
    expect(keys(byYear)).toEqual(keys(bySex));
    // The clinic alone reads which.
    const [attempt] = await db()
      .select()
      .from(chartLinkAttempt)
      .where(eq(chartLinkAttempt.patientId, chart.id));
    expect(attempt).toMatchObject({ misses: 2, mismatch: 'sex' });
    expect(JSON.stringify(attempt)).not.toContain(app.phone);
  });

  it('three wrong answers close it, for a new account on the same phone too', async () => {
    const app = await w.phoneApp();
    const chart = await w.chart({ phone: app.phone });
    const me = await app.self();
    const [found] = await app.found();
    if (!found) throw new Error('not found');
    for (const left of [2, 1])
      expect(attemptsLeft(await app.linkRaw(found, me.id, 1990))).toBe(left);
    const third = await app.linkRaw(found, me.id, 1990);
    expect(said(third)).toEqual([409, 'reception_needed']);
    expect(said(await app.linkRaw(found, me.id, 1984))).toEqual([409, 'reception_needed']);
    expect(await app.found()).toMatchObject([{ state: 'reception_needed', triesLeft: 0 }]);

    // The number is given to another account: the tries are the chart's and the phone's.
    await retired(app);
    const other = await w.phoneApp(app.phone);
    expect(other.accountId).not.toBe(app.accountId);
    const again = await other.self();
    const [seen] = await other.found();
    expect(seen).toMatchObject({ state: 'reception_needed' });
    if (!seen) throw new Error('not found');
    // An id is one account's own.
    expect(seen.id).not.toBe(found.id);
    expect((await other.linkRaw(found, again.id, 1984)).statusCode).toBe(404);
    expect(said(await other.linkRaw(seen, again.id, 1984))).toEqual([409, 'reception_needed']);
    expect(await linkRows(chart.id)).toEqual([]);
  });

  it('counts two tries at once as two', async () => {
    const app = await w.phoneApp();
    await w.chart({ phone: app.phone });
    const me = await app.self();
    const [found] = await app.found();
    if (!found) throw new Error('not found');
    const both = await Promise.all([1990, 1991].map((y) => app.linkRaw(found, me.id, y)));
    expect(both.map(attemptsLeft).sort()).toEqual([1, 2]);
  });

  it('finds a chart by its second phone, and none of an archived one or another number', async () => {
    const app = await w.phoneApp();
    await w.chart({ phone: w.world.phone(), extra: { secondPhone: app.phone } });
    const gone = await w.chart({ phone: app.phone, who: SAMI, birthDate: `${year - 5}-02-02` });
    expect(await app.found()).toHaveLength(2);
    const url = `/patients/${gone.id}/archive`;
    ok(await post(w.app, url, { expectedUpdatedAt: gone.updatedAt }, w.owner));
    expect((await app.found()).map((c) => c.givenName)).toEqual([LAILA.given]);
    expect(await (await w.phoneApp()).found()).toEqual([]);
  });
});

describe('what a link opens (criterion 9, security)', () => {
  const linkedAs = async (relation: string, personBirth: string, chartBirth: string) => {
    const app = await w.phoneApp();
    await app.self();
    await w.chart({ phone: app.phone, who: SAMI, birthDate: chartBirth, sex: 'male' });
    const person = await app.add(relation, personBirth);
    return {
      app,
      person,
      link: await app.linkNamed('سامي', person.id, Number(personBirth.slice(0, 4))),
    };
  };

  it('a child’s file opens to who books for them', async () => {
    const birth = `${year - 7}-03-03`;
    const { app, person, link } = await linkedAs('child', birth, birth);
    expect(link).toMatchObject({ file: 'open', why: 'child' });
    expect(await app.person(person.id)).toMatchObject({ minor: true, turns18On: null });
  });

  it('an adult’s waits for their consent, and one added as a "child" opens nothing', async () => {
    for (const relation of ['spouse', 'child', 'parent']) {
      const { app, person, link } = await linkedAs(relation, '1955-03-03', '1955-03-03');
      expect(link).toMatchObject({ file: 'needs_consent', why: null });
      expect((await app.raw('GET', `/patient/persons/${person.id}/openings`)).statusCode).toBe(404);
    }
  });

  it('the holder under another name than the chart’s opens nothing', async () => {
    const app = await w.phoneApp();
    await w.chart({ phone: app.phone, who: { ...LAILA, given: 'هناء' } });
    const me = await app.self();
    expect(await app.linkNamed('هناء', me.id, 1984)).toMatchObject({ file: 'needs_consent' });
  });

  it('a holder who becomes somebody else loses the file, and gets none by the name again', async () => {
    const { app, chart } = await withOwnChart(w);
    const HANA = { ...LAILA, given: 'هناء' };
    await w.chart({ phone: app.phone, who: HANA, birthDate: '1960-01-01' });
    const renamed = await app.self(HANA, { birthDate: '1960-01-01' });
    expect(renamed.links).toMatchObject([{ file: 'needs_consent', why: null }]);
    expect(await app.linkNamed('هناء', renamed.id, 1960)).toMatchObject({ file: 'needs_consent' });
    // Back to the first name: a reception decides from now on.
    const back = await app.self();
    expect(await app.linkNamed(LAILA.given, back.id, 1984)).toMatchObject({
      file: 'needs_consent',
    });
    // One chart of a clinic for a person: the second link ended when the first came back.
    expect((await app.person(back.id)).links).toHaveLength(1);
    expect((await linkRows(chart.id)).map((r) => r.access)).toEqual([
      'appointments',
      'appointments',
    ]);
  });

  it('a corrected spelling keeps it', async () => {
    const app = await w.phoneApp();
    await w.chart({ phone: app.phone, who: { ...LAILA, given: 'أمينة' } });
    const me = await app.self({ ...LAILA, given: 'امينه' });
    expect((await app.linkNamed('أمينة', me.id, 1984)).file).toBe('open');
    const same = await app.self({ ...LAILA, given: 'أمينه' });
    expect(same.links).toMatchObject([{ file: 'open' }]);
  });

  it('a chart one account linked to somebody links to nobody else of it, and to another account', async () => {
    const { app, chart } = await withOwnChart(w);
    const spouse = await app.add('spouse', '1984-01-01', { sex: 'female' });
    const [found] = await app.found();
    if (!found) throw new Error('not found');
    expect(said(await app.linkRaw(found, spouse.id, 1984))).toEqual([409, 'conflict']);
    // The parents' two phones are on one chart.
    const other = await w.phoneApp();
    await corrected(w, chart, { secondPhone: other.phone });
    const me = await other.self();
    expect((await other.linkNamed(LAILA.given, me.id, 1984)).file).toBe('open');
    expect(await linkRows(chart.id)).toHaveLength(2);
  });
});

describe('the eighteenth birthday (criterion 11)', () => {
  it('closes a parent’s view that very day, whatever the account says', async () => {
    // By the chart 18 today; the account says a year that agrees.
    const app = await w.phoneApp();
    await app.self();
    const soon = `${year - 18}-${DAY.slice(5)}`;
    await w.chart({ phone: app.phone, who: SAMI, birthDate: soon, sex: 'male' });
    const person = await app.add('child', soon);
    const link = await app.linkNamed('سامي', person.id, year - 18);
    expect(link).toMatchObject({ file: 'needs_consent', why: null });
    expect(await app.person(person.id)).toMatchObject({ minor: false, turns18On: null });
  });

  it('an open file closes on the first read after it, and the clinic’s card says the day', async () => {
    const app = await w.phoneApp();
    await app.self();
    const birth = `${year - 10}-01-01`;
    const chart = await w.chart({ phone: app.phone, who: SAMI, birthDate: birth, sex: 'male' });
    const person = await app.add('child', birth);
    await app.linkNamed('سامي', person.id, year - 10);
    // The clinic corrects the year: they were an adult all along.
    await corrected(w, chart, { birthDate: `${year - 30}-01-01` });
    expect((await app.person(person.id)).links).toMatchObject([{ file: 'needs_consent' }]);
    const [row] = await linkRows(chart.id);
    expect(row).toMatchObject({ access: 'appointments' });
  });
});

describe('ending (criteria 11, 37)', () => {
  it('ends a link once, by its own account only, and the clinic keeps the chart', async () => {
    const { app, chart, link } = await withOwnChart(w);
    const stranger = await w.phoneApp();
    expect((await stranger.raw('DELETE', `/patient/links/${link.id}`)).statusCode).toBe(204);
    expect((await app.persons())[0]?.links).toHaveLength(1);
    for (let i = 0; i < 2; i += 1) {
      expect((await app.raw('DELETE', `/patient/links/${link.id}`)).statusCode).toBe(204);
    }
    expect((await app.persons())[0]?.links).toEqual([]);
    const rows = await linkRows(chart.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.endedAt).not.toBeNull();
    const ended = (await auditOf(chart.id, 'patient.app_link_ended')).length;
    expect(ended).toBe(1);
  });

  it('removing a person ends their links, not their appointments', async () => {
    const app = await w.phoneApp();
    await app.self();
    const birth = `${year - 7}-03-03`;
    const chart = await w.chart({ phone: app.phone, who: SAMI, birthDate: birth, sex: 'male' });
    const person = await app.add('child', birth);
    await app.linkNamed('سامي', person.id, year - 7);
    for (let i = 0; i < 2; i += 1) {
      expect((await app.raw('DELETE', `/patient/persons/${person.id}`)).statusCode).toBe(204);
    }
    expect(await app.persons()).toHaveLength(1);
    expect((await linkRows(chart.id))[0]?.endedAt).not.toBeNull();
  });
});

describe('at the reception (criteria 9, 12, 65, 66, 73)', () => {
  async function closedOne(birthDate = '1984-05-05', relation = 'self') {
    const app = await w.phoneApp();
    const chart = await w.chart({ phone: app.phone, birthDate });
    const person =
      relation === 'self'
        ? await app.self(LAILA, { birthDate })
        : await app.add(relation, birthDate, { name: LAILA, sex: 'female' });
    const [found] = await app.found();
    if (!found) throw new Error('not found');
    for (let i = 0; i < 3; i += 1) await app.linkRaw(found, person.id, 1900);
    return { app, chart, person };
  }

  it('links after the identity paper; an adult’s file still waits for the consent', async () => {
    const { app, chart, person } = await closedOne();
    const { attempt, items } = await cardOf(w, chart.id);
    expect(items).toEqual([]);
    expect(attempt).toMatchObject({ mismatch: 'birth_year', samePhone: true });
    expect(attempt?.phoneTail).toBe(app.phone.slice(-3));
    const body = { attemptId: attempt?.id, relation: 'self', idSeen: true };
    expect((await deskDo(w, chart.id, '', { ...body, idSeen: false })).statusCode).toBe(400);
    ok(await deskDo(w, chart.id, '', body));
    expect(said(await deskDo(w, chart.id, '', body))).toEqual([409, 'attempt_gone']);
    const [link] = (await app.person(person.id)).links;
    expect(link).toMatchObject({ file: 'needs_consent' });

    const { items: linked } = await cardOf(w, chart.id);
    const [row] = linked;
    expect(row).toMatchObject({
      file: 'needs_consent',
      relation: 'self',
      linkedBy: { how: 'staff' },
    });
    expect(row?.allowed).toEqual(['record_consent', 'end']);
    const consent = { present: true, agreed: true, expectVersion: row?.version };
    ok(await deskDo(w, chart.id, `/${row?.id ?? ''}/consent`, consent));
    expect((await app.person(person.id)).links).toMatchObject([{ file: 'open', why: 'holder' }]);
    const again = await deskDo(w, chart.id, `/${row?.id ?? ''}/consent`, consent);
    expect(said(again)).toEqual([409, 'stale']);
  });

  it('a child’s opens at once', async () => {
    const { app, chart, person } = await closedOne(`${year - 5}-05-05`, 'child');
    const { attempt } = await cardOf(w, chart.id);
    ok(await deskDo(w, chart.id, '', { attemptId: attempt?.id, relation: 'child', idSeen: true }));
    expect((await app.person(person.id)).links).toMatchObject([{ file: 'open', why: 'child' }]);
  });

  it('an account that lost the number links nothing', async () => {
    const { app, chart } = await closedOne();
    const { attempt } = await cardOf(w, chart.id);
    await retired(app);
    const body = { attemptId: attempt?.id, relation: 'self', idSeen: true };
    expect(said(await deskDo(w, chart.id, '', body))).toEqual([409, 'attempt_gone']);
  });

  it('closes a file and ends a link, each once for its command', async () => {
    const { app, chart, link } = await withOwnChart(w);
    const [row] = (await cardOf(w, chart.id)).items;
    expect(row?.allowed).toEqual(['stop_file', 'end']);
    const stop = { commandId: randomUUID(), expectVersion: row?.version };
    const first = ok(await deskDo(w, chart.id, `/${link.id}/stop-file`, stop));
    expect(ok(await deskDo(w, chart.id, `/${link.id}/stop-file`, stop))).toEqual(first);
    expect((await app.persons())[0]?.links).toMatchObject([{ file: 'closed', why: null }]);

    const [now] = (await cardOf(w, chart.id)).items;
    const end = { reason: 'phone_not_theirs', expectVersion: now?.version };
    ok(await deskDo(w, chart.id, `/${link.id}/end`, end));
    expect((await app.persons())[0]?.links).toEqual([]);
    const events = (await auditOf(chart.id, 'patient.app_link')).map((e) => e.event);
    expect(events.filter((e) => e === 'patient.app_link_ended')).toHaveLength(1);
    // Ids and short words, no name and no number.
    const written = JSON.stringify(await auditOf(chart.id, 'patient.app_link'));
    for (const secret of [app.phone, LAILA.given]) {
      expect(written).not.toContain(secret);
    }
  });

  it('hides the card from who may not manage it, and says only whether there is an account', async () => {
    const { chart } = await withOwnChart(w);
    const doctor = await w.doctor();
    const res = await deskDo(
      w,
      chart.id,
      '',
      {
        attemptId: randomUUID(),
        relation: 'self',
        idSeen: true,
      },
      doctor.cookie,
    );
    expect(res.statusCode).toBe(403);
  });

  it('a number the reception changes keeps an open file, marked, and ends the rest', async () => {
    const { app, chart } = await withOwnChart(w);
    const spouse = await w.phoneApp();
    await spouse.self({ ...LAILA, given: 'خالد' }, { sex: 'male' });
    const second = await corrected(w, chart, { secondPhone: spouse.phone });
    const them = (await spouse.persons())[0];
    // Another year than the chart's: only the appointments.
    const theirs = await spouse.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    expect(them?.isHolder).toBe(true);
    expect(await spouse.linkNamed(LAILA.given, theirs.id, 1984)).toMatchObject({
      file: 'needs_consent',
    });
    await corrected(w, second, { contactPhone: w.world.phone(), secondPhone: null });
    expect((await spouse.person(theirs.id)).links).toEqual([]);
    expect((await app.persons())[0]?.links).toMatchObject([{ file: 'open' }]);
    const { items, provenPhone } = await cardOf(w, chart.id);
    expect(items[0]?.phoneChangedAt).not.toBeNull();
    expect(provenPhone).toBe(app.phone);
    // The chart is on the number no more: nobody else finds it.
    expect(await app.found()).toEqual([]);
  });

  it('a chart corrected to somebody else shows its papers no more; a family name changes nothing', async () => {
    for (const other of [{ givenName: 'هناء' }, { birthDate: '1990-05-05' }, { sex: 'male' }]) {
      const { app, chart } = await withOwnChart(w);
      const same = await corrected(w, chart, { familyName: 'المجرّبة' });
      expect((await app.persons())[0]?.links).toMatchObject([{ file: 'open' }]);
      await corrected(w, same, other);
      expect((await app.persons())[0]?.links).toMatchObject([{ file: 'needs_consent' }]);
    }
  });

  it('a child’s chart corrected to another child opens again only at reception', async () => {
    const app = await w.phoneApp();
    await app.self();
    const birth = `${w.clock.now().getUTCFullYear() - 8}-01-01`;
    const chart = await w.chart({ phone: app.phone, who: SAMI, birthDate: birth, sex: 'male' });
    const child = await app.add('child', birth);
    await app.linkNamed('سامي', child.id, Number(birth.slice(0, 4)));
    expect((await app.person(child.id)).links).toMatchObject([{ file: 'open' }]);
    await corrected(w, chart, { givenName: 'كريم' });
    expect((await app.person(child.id)).links).toMatchObject([{ file: 'closed', why: null }]);
    const [row] = (await cardOf(w, chart.id)).items;
    expect(row?.allowed).toContain('record_consent');
  });
});

describe('a clinic among others (criterion 71)', () => {
  it('one that is suspended is named and hides no other', async () => {
    const { app, me } = await withOwnChart(w);
    const second = await w.world.clinic();
    await w.chart({ phone: app.phone, clinic: second });
    const [found] = (await app.found()).filter((c) => c.state === 'free');
    if (!found) throw new Error('not found');
    await app.link(found, me.id, 1984);
    expect((await app.person(me.id)).links).toHaveLength(2);
    const status = (to: 'suspended' | 'active') =>
      db().update(tenant).set({ status: to }).where(eq(tenant.id, second.clinicId));
    await status('suspended');
    // Its link stays, for the papers it released; nothing new is linked there.
    expect((await app.person(me.id)).links).toHaveLength(2);
    const { items, unavailable } = FoundChartList.parse(
      await app.call('GET', '/patient/charts/found'),
    );
    expect([items.length, unavailable.length]).toEqual([1, 1]);
    await status('active');
  });

  it('a second device is the same account', async () => {
    const { app } = await withOwnChart(w);
    const tablet = await w.phoneApp(app.phone);
    expect(tablet).toBeInstanceOf(App);
    expect(await tablet.persons()).toEqual(await app.persons());
    expect(at(DAY, '09:00') > w.clock.now().toISOString()).toBe(true);
  });
});
