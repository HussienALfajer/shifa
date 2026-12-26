// What a session that a reception's word opened reaches (ADR-0069; spec A-09 criterion 44, A-11b criterion
// 3): its own clinic's part of the account and what it books itself, on every read; it gives no
// consent and does not move the number. The account here is whole on one phone, with charts in two
// clinics; the other phone was confirmed at the second.
import { randomUUID } from 'node:crypto';
import {
  FileOpeningList,
  FileViewerList,
  InboxList,
  PaperList,
  PatientHome,
  PatientSession,
} from '@shifa/contracts';
import { chartLink, message, tenant } from '@shifa/db';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CheckInCodes } from '../../src/modules/identity/index.ts';
import { Background, MessageEngine } from '../../src/modules/messaging/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { visitFor } from '../clinical/prescriptions-support.ts';
import { APP_SINCE, released, sendRaw } from '../clinical/releases-support.ts';
import { signedNow } from '../clinical/signing-support.ts';
import {
  Browser,
  booked,
  cancelOf,
  confirmBody,
  confirmOf,
  DAY,
  held,
  listOf,
  mineOf,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  signedIn,
  slot,
  somebody,
} from '../online-booking/support.ts';
import { get } from '../public-page/support.ts';
import { type Member, moveTo } from '../queue/support.ts';
import type { Clinic } from '../team/support.ts';
import { type FakePush, newsRun, reachable, startFakePush } from './push.ts';
import { App, type AppWorld, db, ok, said, withApps, withOwnChart } from './support.ts';

let push: FakePush;
let w: OnlineWorld & AppWorld;
/** The clinic whose reception gave its word; the world's own is the other one. */
let near: Clinic;
let doctor: Member;
beforeAll(async () => {
  push = await startFakePush();
  w = withApps(
    await onlineWorld(2028_01_21, {}, { whatsapp: push.options, patientAppSince: APP_SINCE }),
  );
  near = await w.world.clinic();
  // Clinics of the tests share a name: here it says whose lines are read.
  await db().update(tenant).set({ name: 'عيادة النور' }).where(eq(tenant.id, near.clinicId));
  doctor = await w.doctor();
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await push.close();
});

/** The holder's own app, linked in both clinics, and a phone that `near` confirmed. */
async function twoPhones() {
  const whole = await withOwnChart(w);
  const { phone } = whole.app;
  const chart = await w.chart({ phone, clinic: near });
  const [found] = (await whole.app.found()).filter((c) => c.state === 'free');
  if (!found) throw new Error('not found');
  const nearLink = await whole.app.link(found, whole.me.id, 1984);
  const bounded = new App(await signedIn(w, new Browser(w.app, 'app'), phone, near.clinicId));
  return { ...whole, bounded, nearChart: chart, nearLink };
}
/** A paper of the visit in the world's clinic. */
async function paperFor(patientId: string): Promise<void> {
  const { visitId } = await visitFor(w, doctor, patientId);
  await signedNow(w, doctor.cookie, visitId);
  released(await sendRaw(w, doctor.cookie, visitId, 0));
}
const papersOf = async (app: App) =>
  PaperList.parse(await app.call('GET', '/patient/papers')).items;
const homeOf = async (app: App) => PatientHome.parse(await app.call('GET', '/patient/home'));

describe('a phone that one reception confirmed (ADR-0069)', () => {
  it('papers: none of another clinic, in the list, by id or as a file', async () => {
    const { app, bounded, chart } = await twoPhones();
    await paperFor(chart.id);
    const [paper] = await papersOf(app);
    expect(paper).toBeDefined();
    expect(await papersOf(bounded)).toEqual([]);
    const url = `/patient/papers/${paper?.id ?? ''}`;
    expect(said(await bounded.raw('GET', url))).toEqual([404, 'not_found']);
    expect(said(await bounded.raw('GET', `${url}/file`))).toEqual([404, 'not_found']);
    expect((await homeOf(bounded)).newPapers).toEqual([]);
  });

  it('appointments: none of another clinic, but those it books itself', async () => {
    const { app, bounded, me } = await twoPhones();
    const theirs = await booked(w, app, slot('10:00'), { personId: me.id });
    expect((await listOf(bounded)).upcoming).toEqual([]);
    expect(await homeOf(bounded)).toMatchObject({ total: 0, turns: [], upcoming: [] });
    const url = `/patient/appointments/${theirs.id}`;
    for (const path of [url, `${url}/turn`]) {
      expect(said(await bounded.raw('GET', path))).toEqual([404, 'not_found']);
    }
    expect(said(await cancelOf(bounded, await mineOf(app, theirs.id)))).toEqual([404, 'not_found']);
    const { clinicId: tenantId, branchId } = w.clinic;
    const code = w.app.app.get(CheckInCodes).of({ tenantId, branchId, date: DAY });
    const body = { commandId: randomUUID(), code };
    expect(said(await bounded.raw('POST', '/patient/check-in', body))).toEqual([
      409,
      'code_invalid',
    ]);

    const hold = await held(w, bounded.browser, slot('10:30', NEXT_DAY));
    const wanted = confirmBody(hold.id, { personId: me.id });
    const first = ok(await confirmOf(bounded, wanted));
    expect(ok(await confirmOf(bounded, wanted))).toEqual(first);
    expect((await listOf(bounded)).upcoming.map((a) => a.id)).toEqual([wanted.id]);
    expect((await mineOf(bounded, wanted.id)).id).toBe(wanted.id);
    expect((await listOf(app)).upcoming.map((a) => a.id)).toEqual([theirs.id, wanted.id]);
  });

  it('a limit names no appointment of another clinic', async () => {
    const { app, bounded, me } = await twoPhones();
    const theirs = await booked(w, app, slot('11:00'), { personId: me.id });
    const hold = await held(w, bounded.browser, slot('11:20'));
    const res = await confirmOf(bounded, confirmBody(hold.id, { personId: me.id }));
    // Nor that there is one: `limit_reached` `same_day` would say so.
    expect(said(res)).toEqual([409, 'call_clinic']);
    expect(res.body).not.toContain('same_day');
    expect(res.body).not.toContain(theirs.id);
    expect(res.body).not.toContain(theirs.startsAt);
  });

  it('nor how many a person has there: past the clinic’s limit it says to call', async () => {
    const { app, bounded, me } = await twoPhones();
    for (const n of [8, 9, 10]) {
      await booked(w, app, slot('11:00', addDays(DAY, n)), { personId: me.id });
    }
    const hold = await held(w, bounded.browser, slot('11:20', addDays(DAY, 11)));
    const res = await confirmOf(bounded, confirmBody(hold.id, { personId: me.id }));
    expect(said(res)).toEqual([409, 'call_clinic']);
    expect(res.body).not.toContain('bookingLimit');
    // The whole account is told as before.
    const own = await held(w, app.browser, slot('11:30', addDays(DAY, 11)));
    const told = await confirmOf(app, confirmBody(own.id, { personId: me.id }));
    expect(said(told)).toEqual([409, 'limit_reached']);
  });

  it('who opened my file: that clinic’s lines alone', async () => {
    const { app, bounded, chart, me } = await twoPhones();
    ok(await get(w.app, `/patients/${chart.id}`, w.desk.cookie));
    const url = `/patient/persons/${me.id}/openings`;
    const names = async (of: App) =>
      new Set(FileOpeningList.parse(await of.call('GET', url)).items.map((i) => i.clinicName));
    const [mine] = (await app.persons()).flatMap((p) =>
      p.links.filter((l) => l.clinic.id === w.clinic.clinicId),
    );
    const other = mine?.clinic.name ?? '';
    expect([...(await names(app))]).toContain(other);
    expect([...(await names(bounded))]).not.toContain(other);
  });

  it('notifications: that clinic’s alone, in the list and on the phone', async () => {
    const { app, bounded, chart } = await twoPhones();
    const [mine, theirs] = [await reachable(app), await reachable(bounded)];
    await paperFor(chart.id);
    await newsRun(w.app);
    const inbox = async (of: App) => InboxList.parse(await of.call('GET', '/patient/inbox'));
    const whole = await inbox(app);
    expect(whole.items.map((i) => i.event)).toContain('paper_ready');
    expect(await inbox(bounded)).toMatchObject({ items: [], unread: 0 });
    expect((await homeOf(bounded)).unread).toBe(0);
    ok(await bounded.raw('POST', '/patient/inbox/read', { all: true }));
    expect((await inbox(app)).unread).toBe(whole.unread);
    expect(push.to(mine).map((m) => m.data.event)).toContain('paper_ready');
    expect(push.to(theirs)).toEqual([]);
  });

  it('notifications: of what it booked itself elsewhere, and of nothing else there', async () => {
    const { app, bounded, me } = await twoPhones();
    const [mine, theirs] = [await reachable(app), await reachable(bounded)];
    const first = await booked(w, app, slot('10:10'), { personId: me.id });
    const own = await booked(w, bounded, slot('10:10', NEXT_DAY), { personId: me.id });
    // Nothing leaves in the quiet hours; what waited for their end goes in its first half hour.
    await moveTo(w, '08:40');
    await w.app.app.get(MessageEngine).run();
    await w.app.app.get(Background).settled();
    const heard = (token: string) =>
      push.to(token).flatMap(({ data }) => (data.event === 'booked' ? [data.appointmentId] : []));
    expect(heard(mine).sort()).toEqual([first.id, own.id].sort());
    expect(heard(theirs)).toEqual([own.id]);
    // A receipt stops the clinic's next channel: of what is out of reach it counts for nothing.
    const messageIds = push.to(mine).map((m) => m.data.messageId);
    ok(await bounded.raw('POST', '/patient/devices/receipts', { messageIds }));
    const arrived = await db()
      .select({ id: message.appointmentId })
      .from(message)
      .where(
        and(inArray(message.appointmentId, [first.id, own.id]), eq(message.state, 'delivered')),
      );
    expect(arrived).toEqual([{ id: own.id }]);
    const inbox = async () => InboxList.parse(await bounded.call('GET', '/patient/inbox'));
    const { items, unread } = await inbox();
    expect(items.map((i) => i.target?.id)).toEqual([own.id]);
    expect(unread).toBe(1);
    expect((await homeOf(bounded)).unread).toBe(1);
    ok(await bounded.raw('POST', '/patient/inbox/read', { all: true }));
    expect((await inbox()).unread).toBe(0);
    const whole = InboxList.parse(await app.call('GET', '/patient/inbox'));
    expect(whole.items.find((i) => i.target?.id === first.id)?.readAt).toBeNull();
  });

  it('family: the links, the counts and the viewers of that clinic alone', async () => {
    const { app, bounded, me, link, nearLink } = await twoPhones();
    await booked(w, app, slot('11:40'), { personId: me.id });
    const person = await bounded.person(me.id);
    expect(person.links.map((l) => l.id)).toEqual([nearLink.id]);
    expect(person.appointments).toBe(0);
    expect((await bounded.raw('DELETE', `/patient/links/${link.id}`)).statusCode).toBe(204);
    expect((await app.person(me.id)).links).toHaveLength(2);
    expect(await bounded.found()).toHaveLength(1);

    // A relative sees the file of both clinics by the holder's consent.
    const relative = await w.phoneApp();
    const them = await relative.add('parent', '1984-05-05', { name: me.name, sex: 'female' });
    const { code } = (await app.call('POST', '/patient/consents/codes', {
      commandId: randomUUID(),
    })) as { code: string };
    const typed = { commandId: randomUUID(), code };
    ok(await relative.raw('POST', `/patient/persons/${them.id}/consent`, typed));
    const viewers = async (of: App) =>
      FileViewerList.parse(await of.call('GET', '/patient/consents')).items[0]?.clinics;
    expect(await viewers(app)).toHaveLength(2);
    expect(await viewers(bounded)).toEqual([nearLink.clinic.name]);
    const session = PatientSession.parse(await bounded.call('GET', '/patient/session'));
    expect(session.fileViewers).toBe(1);
    // Its texts say that it is of one clinic; the whole one says nothing.
    expect(session.inOneClinic).toBe(true);
    const wholeOne = PatientSession.parse(await app.call('GET', '/patient/session'));
    expect(wholeOne.inOneClinic).toBe(false);

    // Taking a consent back closes the file in every clinic, wherever it is asked from.
    const [viewer] = FileViewerList.parse(await bounded.call('GET', '/patient/consents')).items;
    const end = `/patient/consents/${viewer?.id ?? ''}/end`;
    ok(await bounded.raw('POST', end, { commandId: randomUUID() }));
    const left = (await relative.person(them.id)).links;
    expect(left.map((l) => l.file)).toEqual(['closed', 'closed']);
    expect(await viewers(app)).toBeUndefined();
  });

  it('consent codes: it makes none and types none', async () => {
    const { bounded } = await twoPhones();
    const code = { commandId: randomUUID() };
    expect(said(await bounded.raw('POST', '/patient/consents/codes', code))).toEqual([
      409,
      'phone_unproven',
    ]);
    const giver = await withOwnChart(w);
    const person = await bounded.add('parent', '1984-05-05', { sex: 'female' });
    const made = (await giver.app.call('POST', '/patient/consents/codes', code)) as {
      code: string;
    };
    const typed = { commandId: randomUUID(), code: made.code };
    expect(said(await bounded.raw('POST', `/patient/persons/${person.id}/consent`, typed))).toEqual(
      [409, 'phone_unproven'],
    );
  });

  it('a new number: it neither asks for one nor reads one that was asked for', async () => {
    const { bounded } = await twoPhones();
    const phone = { phone: w.world.phone() };
    const refused = [409, 'phone_unproven'];
    expect(said(await bounded.raw('POST', '/patient/phone-change', phone))).toEqual(refused);
    const url = `/patient/phone-change/${randomUUID()}`;
    expect(said(await bounded.raw('GET', url))).toEqual(refused);
    const take = { commandId: randomUUID() };
    expect(said(await bounded.raw('POST', `${url}/take`, take))).toEqual(refused);
  });

  it('a booking in another clinic opens no file there', async () => {
    const phone = w.world.phone();
    const patient = await signedIn(w, new Browser(w.app, 'app'), phone, near.clinicId);
    await booked(w, patient, slot('12:20'), { person: somebody(0) });
    const links = await db()
      .select({ why: chartLink.why, access: chartLink.access })
      .from(chartLink)
      .where(and(eq(chartLink.accountId, patient.accountId), isNull(chartLink.endedAt)));
    expect(links).toEqual([{ why: null, access: 'appointments' }]);
  });

  it('a child booked there: the file opens once the phone writes itself and the year agrees', async () => {
    const phone = w.world.phone();
    const patient = await signedIn(w, new Browser(w.app, 'app'), phone, near.clinicId);
    const child = await new App(patient).add('child', '2020-02-02');
    const booker = { booker: 'سعاد التجريبي' };
    await booked(w, patient, slot('12:30'), { personId: child.id }, booker);
    const app = await w.phoneApp(phone);
    const [found, ...more] = await app.found();
    expect([found?.state, more]).toEqual(['free', []]);
    if (!found) throw new Error('not found');
    // As any other chart on the number: a wrong year opens nothing.
    expect(said(await app.linkRaw(found, child.id, 2015))).toEqual([409, 'no_match']);
    const [before] = (await app.person(child.id)).links;
    expect(before).toMatchObject({ file: 'needs_consent', why: null });
    const command = randomUUID();
    for (let i = 0; i < 2; i += 1) {
      const link = ok(await app.linkRaw(found, child.id, 2020, command));
      expect(link).toMatchObject({ id: before?.id, file: 'open', why: 'child' });
    }
    expect((await app.found())[0]?.state).toBe('linked');
  });
});
