// Spec A-11b criteria 8, 10, 11, 37, 49, 71 (slice A-11b-04; OD-295): what stays closed and what ends with
// it. Nobody reads a file by the word of an account whose own it is no more; what the clinic closed to
// an account or its number does not open by linking, booking or a new account; a link stands on the
// number that is on the chart; and the answers of a chart that a booking made go with it.
import { randomUUID } from 'node:crypto';
import { AccountPerson, ConsentCode, FoundChartList, SimilarCharts } from '@shifa/contracts';
import { chartLink, onlineBooking, tenant } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { history, historyOf } from '../clinical/history-support.ts';
import {
  booked,
  DAMASCUS_DAY,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  slot,
} from '../online-booking/support.ts';
import { get, post } from '../public-page/support.ts';
import {
  type App,
  type AppWorld,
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
  withApps,
  withOwnChart,
} from './support.ts';

let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  w = withApps(await onlineWorld(2028_01_11));
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const SAMI = { ...LAILA, given: 'سامي' };
const year = Number(DAMASCUS_DAY.slice(0, 4));
const born = (age: number, day = '01-01') => `${String(year - age)}-${day}`;
const codeOf = async (app: App) =>
  ConsentCode.parse(
    ok(await app.raw('POST', '/patient/consents/codes', { commandId: randomUUID() })),
  ).code;
const typeOf = (app: App, personId: string, code: string) =>
  app.raw('POST', `/patient/persons/${personId}/consent`, { commandId: randomUUID(), code });
/** «هو الشخص نفسه»: the chart a booking made goes into the one it looks like. */
async function joined(chart: string, intoPatientId: string): Promise<void> {
  const at = `/booking/online-patients/${chart}`;
  const { version } = SimilarCharts.parse(ok(await get(w.app, `${at}/similar`, w.desk.cookie)));
  const body = { commandId: randomUUID(), intoPatientId, expectVersion: version };
  ok(await post(w.app, `${at}/join`, body, w.desk.cookie));
}
const fileOf = async (app: App, personId: string) => (await app.person(personId)).links[0]?.file;

/** A husband who reads his wife's file by her code. */
async function allowed() {
  const giver = await withOwnChart(w);
  const app = await w.phoneApp();
  await app.self({ ...LAILA, given: 'خالد' }, { sex: 'male', birthDate: '1980-01-01' });
  const wife = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
  const opened = AccountPerson.parse(ok(await typeOf(app, wife.id, await codeOf(giver.app))));
  expect(opened.links).toMatchObject([{ file: 'open', why: 'consent' }]);
  return { giver, app, wife };
}

describe('the eighteenth birthday (criterion 11)', () => {
  it('closes a parent’s view that very day, whatever the account says', async () => {
    // By the chart 18 today, in Damascus; the account says a year that agrees.
    const app = await w.phoneApp();
    await app.self();
    const soon = born(18, DAMASCUS_DAY.slice(5));
    await w.chart({ phone: app.phone, who: SAMI, birthDate: soon, sex: 'male' });
    const person = await app.add('child', soon);
    const link = await app.linkNamed('سامي', person.id, year - 18);
    expect(link).toMatchObject({ file: 'needs_consent', why: null });
    expect(await app.person(person.id)).toMatchObject({ minor: false, turns18On: null });
  });

  it('an open file closes on the first read after it, and the clinic’s card says the day', async () => {
    const app = await w.phoneApp();
    await app.self();
    const chart = await w.chart({ phone: app.phone, who: SAMI, birthDate: born(10), sex: 'male' });
    const person = await app.add('child', born(10));
    await app.linkNamed('سامي', person.id, year - 10);
    // The clinic corrects the year: they were an adult all along.
    await corrected(w, chart, { birthDate: born(30) });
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
    const chart = await w.chart({ phone: app.phone, who: SAMI, birthDate: born(7), sex: 'male' });
    const person = await app.add('child', born(7));
    await app.linkNamed('سامي', person.id, year - 7);
    for (let i = 0; i < 2; i += 1) {
      expect((await app.raw('DELETE', `/patient/persons/${person.id}`)).statusCode).toBe(204);
    }
    expect(await app.persons()).toHaveLength(1);
    expect((await linkRows(chart.id))[0]?.endedAt).not.toBeNull();
  });
});

describe('a consent ends with the giver’s own link', () => {
  it('when they unlink the chart', async () => {
    const { giver, app, wife } = await allowed();
    await giver.app.call('DELETE', `/patient/links/${giver.link.id}`);
    expect(await fileOf(app, wife.id)).toBe('closed');
  });

  it('when they say they are somebody else', async () => {
    const { giver, app, wife } = await allowed();
    await giver.app.self({ ...LAILA, given: 'هناء' });
    expect(await fileOf(app, wife.id)).toBe('closed');
  });

  it('and a chart that is another’s of the same account opens by no code', async () => {
    const giver = await withOwnChart(w);
    const app = await w.phoneApp();
    await corrected(w, giver.chart, { secondPhone: app.phone });
    const [one, two] = [
      await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' }),
      await app.add('sibling', '1984-01-01', { name: LAILA, sex: 'female' }),
    ];
    await app.linkNamed(LAILA.given, one.id, 1984);
    const code = await codeOf(giver.app);
    expect(said(await typeOf(app, two.id, code))).toEqual([409, 'code_invalid']);
    // It was not used up.
    ok(await typeOf(app, one.id, code));
    expect(await fileOf(app, one.id)).toBe('open');
  });
});

describe('what the clinic closed stays closed', () => {
  const act = async (chartId: string, linkId: string, how: 'stop-file' | 'end') => {
    const [row] = (await cardOf(w, chartId)).items;
    const reason = how === 'end' ? { reason: 'phone_not_theirs' } : {};
    ok(await deskDo(w, chartId, `/${linkId}/${how}`, { ...reason, expectVersion: row?.version }));
  };

  it('after the reception ended the link, for the number’s next account too', async () => {
    const { app, chart, me, link } = await withOwnChart(w);
    await act(chart.id, link.id, 'end');
    expect(await app.linkNamed(LAILA.given, me.id, 1984)).toMatchObject({
      file: 'closed',
      why: null,
    });
    await retired(app);
    const next = await w.phoneApp(app.phone);
    const them = await next.self();
    expect(await next.linkNamed(LAILA.given, them.id, 1984)).toMatchObject({ file: 'closed' });
  });

  it('after a stop, unlinking, and joining the chart they booked anew', async () => {
    const { app, chart, me, link } = await withOwnChart(w);
    await act(chart.id, link.id, 'stop-file');
    await app.call('DELETE', `/patient/links/${link.id}`);
    // A booking of somebody unlinked makes a chart of its own, which holds nothing but it.
    await booked(w, app, slot('09:00', NEXT_DAY), { personId: me.id });
    const [made] = (await app.person(me.id)).links;
    expect(made?.file).toBe('open');
    await joined((await chartOfLink(made?.id ?? '')) ?? '', chart.id);
    expect((await app.person(me.id)).links).toMatchObject([{ file: 'closed', why: null }]);
  });
});

describe('a link stands on its own number', () => {
  it('and stays while that is one of the chart’s two', async () => {
    const giver = await withOwnChart(w);
    const app = await w.phoneApp();
    const second = await corrected(w, giver.chart, { secondPhone: app.phone });
    const wife = await app.add('spouse', '1984-01-01', { name: LAILA, sex: 'female' });
    expect(await app.linkNamed(LAILA.given, wife.id, 1984)).toMatchObject({
      file: 'needs_consent',
    });
    const moved = await corrected(w, second, { contactPhone: w.world.phone() });
    expect(await fileOf(app, wife.id)).toBe('needs_consent');
    await corrected(w, moved, { secondPhone: null });
    expect((await app.person(wife.id)).links).toEqual([]);
    expect((await giver.app.persons())[0]?.links).toMatchObject([{ file: 'open' }]);
  });
});

describe('the answers of a chart that a booking made', () => {
  it('do not stand in the way of joining, and go with it', async () => {
    const app = await w.phoneApp();
    const old = await w.chart({ phone: app.phone });
    const mine = await booked(w, app, slot('09:10', NEXT_DAY), {
      person: { name: LAILA, sex: 'female', birthDate: '1984-05-05', relation: 'self' },
    });
    const [made] = await db()
      .select()
      .from(onlineBooking)
      .where(eq(onlineBooking.appointmentId, mine.id));
    expect(made?.accountId).toBe(app.accountId);
    const personId = mine.person.id ?? '';
    const [link] = (await app.person(personId)).links;
    const none = { says: 'none', items: [] };
    await app.call('PUT', `/patient/persons/${personId}/health`, {
      commandId: randomUUID(),
      allergies: { says: 'items', items: ['بنسلين'] },
      chronic: none,
      medicines: null,
      blood: null,
      expectVersion: 0,
    });
    await app.call('PUT', `/patient/persons/${personId}/health/sharing`, {
      commandId: randomUUID(),
      clinicId: w.clinic.clinicId,
      on: true,
    });
    const chart = (await chartOfLink(link?.id ?? '')) ?? '';
    expect(chart).not.toBe(old.id);
    await joined(chart, old.id);
    const doctor = await w.doctor();
    const { items, patientSays } = history(await historyOf(w, doctor.cookie, old.id));
    expect(items).toMatchObject([{ type: 'allergy', source: 'self_reported', ended: null }]);
    expect(patientSays?.chronic).toBe('none');
    expect((await linkRows(old.id)).map((l) => l.accountId)).toEqual([app.accountId]);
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
    expect(await tablet.persons()).toEqual(await app.persons());
  });
});

async function chartOfLink(id: string): Promise<string | undefined> {
  const [row] = await db().select().from(chartLink).where(eq(chartLink.id, id));
  return row?.patientId;
}
