// Deleting an account on the web with a number that a reception alone confirmed (ADR-0069; spec A-11b
// criteria 6, 52, 69): it waits the day a sign-in waits, the account's phones are told, any use of it
// refuses, and it counts and cancels that clinic's appointments and no other's.
import { randomUUID } from 'node:crypto';
import {
  DeletionPlan,
  InboxList,
  PhoneClaim,
  PhoneProof,
  ReceptionCode,
  WebDeletion,
} from '@shifa/contracts';
import { appointment, patientAccount, patientAccountProof } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Background } from '../../src/modules/messaging/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { sessionCookie, signIn as staffSignIn } from '../identity/support.ts';
import {
  Browser,
  booked,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  signedIn,
  slot,
} from '../online-booking/support.ts';
import { post } from '../public-page/support.ts';
import { activeMember } from '../team/support.ts';
import { type FakePush, reachable, startFakePush } from './push.ts';
import { App, type AppWorld, auditOf, db, ok, said, withApps, withOwnChart } from './support.ts';

const HOUR = 3_600_000;
const WEB = '/public/account-deletion';
/** Still to come once the days of every test here have passed. */
const LATER = addDays(NEXT_DAY, 10);

interface Desk {
  clinicId: string;
  phone: string;
}
let push: FakePush;
let w: OnlineWorld & AppWorld;
/** The clinic the bookings are in, and another one. */
let here: Desk;
let there: Desk;
beforeAll(async () => {
  push = await startFakePush();
  w = withApps(await onlineWorld(2028_01_23, {}, { whatsapp: push.options }));
  const newDesk = async (clinic: typeof w.clinic): Promise<Desk> => {
    const member = await activeMember(w.world, clinic, [{ role: 'receptionist', branchId: null }]);
    return { clinicId: clinic.clinicId, phone: member.phone };
  };
  here = await newDesk(w.clinic);
  there = await newDesk(await w.world.clinic());
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await push.close();
});

const settled = () => w.app.app.get(Background).settled();
const eventsTo = (token: string) => push.to(token).map((m) => m.data.event);
const accountOf = async ({ accountId }: App) => {
  const [row] = await db().select().from(patientAccount).where(eq(patientAccount.id, accountId));
  return row;
};
const statusOf = async (id: string) => {
  const [row] = await db().select().from(appointment).where(eq(appointment.id, id));
  return row?.status;
};

/** The page of one browser, whose number `desk` confirmed and whose year is said. */
class Page {
  readonly browser = new Browser(w.app);
  id = '';

  async open(desk: Desk, phone: string): Promise<WebDeletion> {
    const asked = await this.browser.call('POST', WEB, { phone, way: 'reception' });
    this.id = PhoneProof.parse(ok(asked)).id;
    const { code } = ReceptionCode.parse(ok(await this.#at('POST', '/claim')));
    const cookie = sessionCookie(await staffSignIn(w.app, desk.phone));
    const found = ok(await post(w.app, '/patients/phone-claims/find', { code }, cookie));
    const url = `/patients/phone-claims/${PhoneClaim.parse(found).claimId}/confirm`;
    ok(await post(w.app, url, { commandId: randomUUID(), personPresent: true }, cookie));
    return WebDeletion.parse(ok(await this.#at('POST', '/birth-year', { year: 1984 })));
  }

  async read(): Promise<WebDeletion> {
    return WebDeletion.parse(ok(await this.#at('GET', '')));
  }

  confirmRaw(commandId: string = randomUUID()) {
    return this.#at('POST', '/confirm', { commandId, appointments: 'cancel' });
  }

  async confirm(commandId?: string): Promise<WebDeletion> {
    return WebDeletion.parse(ok(await this.confirmRaw(commandId)));
  }

  #at(method: 'GET' | 'POST', path: string, body?: object) {
    return this.browser.call(method, `${WEB}/${this.id}${path}`, body);
  }
}

/** A holder with a file and a booking in `here`, on a phone that push reaches, used two hours ago. */
async function holder(time: string) {
  const cookie = sessionCookie(await staffSignIn(w.app, here.phone));
  const { app, me } = await withOwnChart(withApps({ ...w, desk: { ...w.desk, cookie } }));
  const { id } = await booked(w, app, slot(time, LATER), { personId: me.id });
  const token = await reachable(app);
  w.clock.advanceBy(2 * HOUR);
  return { app, token, bookingId: id };
}

describe('with a number that a reception alone confirmed (ADR-0069)', () => {
  it('waits a day, its phones told, then cancels that clinic’s own and closes', async () => {
    const { app, token, bookingId } = await holder('09:00');
    const page = new Page();
    const known = await page.open(here, app.phone);
    expect(known).toMatchObject({ next: 'appointments', plan: { upcoming: 1 }, opensAt: null });
    const opensAt = new Date(w.clock.now().getTime() + 24 * HOUR).toISOString();
    const waiting = { state: 'verified', next: 'waiting', opensAt, plan: null, deletion: null };
    expect(await page.confirm()).toMatchObject(waiting);
    await settled();
    expect(eventsTo(token)).toEqual(['deletion_asked']);
    // Asked again it is the same wait, and nobody is told twice; nothing is cancelled meanwhile.
    expect(await page.confirm()).toMatchObject(waiting);
    await settled();
    expect(eventsTo(token)).toHaveLength(1);
    expect(await statusOf(bookingId)).toBe('booked');
    expect((await accountOf(app))?.deletesOn).toBeNull();
    app.browser.isByItself = true;
    const { items } = InboxList.parse(await app.call('GET', '/patient/inbox'));
    expect(items[0]).toMatchObject({ event: 'deletion_asked', subject: { startsAt: opensAt } });

    w.clock.advanceBy(24 * HOUR);
    // It is asked once more: what is ahead may have changed.
    const open = await page.read();
    expect(open).toMatchObject({ next: 'appointments', opensAt: null, plan: { upcoming: 1 } });
    expect((await accountOf(app))?.deletesOn).toBeNull();
    const commandId = randomUUID();
    const done = await page.confirm(commandId);
    expect(done).toMatchObject({ next: 'done', deletion: { cancelled: 1, kept: 0 } });
    expect(await page.confirm(commandId)).toEqual(done);
    expect(await statusOf(bookingId)).toBe('cancelled');
    await settled();
    // Told as its session ended, though nothing finds the phone after that.
    expect(eventsTo(token)).toEqual(['deletion_asked', 'deletion_asked']);
    // The first says what opening the app does; it does nothing any more to one that has begun.
    const [asked, begun] = push.to(token).map((m) => m.notification);
    expect(asked?.body).toContain('ليتوقف الطلب');
    expect(asked?.body).toContain('فلا تفتح التطبيق على هذا الهاتف');
    expect(begun?.title).toBe('بدأ حذف حسابك');
    expect(begun?.body).not.toContain('افتح التطبيق');
    expect((await app.raw('GET', '/patient/session')).statusCode).toBe(401);

    const [row] = await db()
      .select()
      .from(patientAccountProof)
      .where(eq(patientAccountProof.proofId, page.id));
    const by = { clinicId: here.clinicId, claimId: row?.claimId };
    const written = await auditOf(app.accountId, 'auth.patient_deletion');
    expect(written.map((e) => [e.event, e.data])).toEqual([
      ['auth.patient_deletion_waits', { state: 'waiting', ...by }],
      ['auth.patient_deletion_asked', {}],
    ]);
  });

  it('counts and cancels nothing of another clinic', async () => {
    const { app, bookingId } = await holder('09:20');
    const page = new Page();
    expect(await page.open(there, app.phone)).toMatchObject({
      next: 'confirm',
      plan: { upcoming: 0, cancellable: 0, inOneClinic: true },
    });
    expect((await page.confirm()).next).toBe('waiting');
    w.clock.advanceBy(24 * HOUR);
    const done = await page.confirm();
    expect(done).toMatchObject({ next: 'done', deletion: { cancelled: 0, kept: 0 } });
    expect(await statusOf(bookingId)).toBe('booked');
  });

  it('any use of the account refuses it, and the next word for four weeks', async () => {
    const { app, token } = await holder('09:40');
    const page = new Page();
    await page.open(here, app.phone);
    await page.confirm();
    w.clock.advanceBy(HOUR);
    ok(await app.raw('GET', '/patient/home'));
    expect(await page.read()).toMatchObject({ next: 'stopped', opensAt: null, plan: null });
    w.clock.advanceBy(24 * HOUR);
    expect((await page.confirm()).next).toBe('stopped');
    await settled();
    const again = new Page();
    await again.open(there, app.phone);
    expect((await again.confirm()).next).toBe('stopped');
    await settled();
    expect(eventsTo(token)).toEqual(['deletion_asked']);
    expect((await accountOf(app))?.deletesOn).toBeNull();
  });

  it('nobody comes for it in the next day: it is over', async () => {
    const { app } = await holder('10:00');
    const page = new Page();
    await page.open(here, app.phone);
    await page.confirm();
    w.clock.advanceBy(48 * HOUR);
    expect(await page.read()).toMatchObject({ state: 'expired', next: null });
    expect(said(await page.confirmRaw())).toEqual([410, 'proof_expired']);
    expect((await accountOf(app))?.deletesOn).toBeNull();
  });

  it('in the app a session that a reception opened counts its own clinic’s alone', async () => {
    const { app } = await holder('10:20');
    const near = new App(await signedIn(w, new Browser(w.app, 'app'), app.phone, there.clinicId));
    const own = '/patient/account/deletion';
    expect(DeletionPlan.parse(await near.call('GET', own))).toMatchObject({ upcoming: 0 });
    expect(DeletionPlan.parse(await app.call('GET', own))).toMatchObject({ upcoming: 1 });
  });
});
