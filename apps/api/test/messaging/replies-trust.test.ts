// Spec A-09 criteria 17, 18, 43 (slice A-09-04, after its security review): what a phone writes is only
// as good as the phone. One the chart no longer has, or a word written before we asked of this time,
// decides nothing and goes to a person; changing one's mind again and again adds no rows; a late word
// nobody looked at stops asking after three days.
import { randomUUID } from 'node:crypto';
import { appointment, appointmentEvent, patient } from '@shifa/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  lastKey,
  later,
  su,
  until,
} from './engine-support.ts';
import {
  noticeRows,
  noticesOf,
  type Reminded,
  reminded,
  repliesOf,
  replyList,
  rowOf,
  says,
  unreadOf,
} from './reception-support.ts';
import { call, chatOf } from './support.ts';

let w: EngineWorld;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_47);
}, 180_000);
afterAll(async () => {
  await w.close();
});

const one = async (time: string): Promise<Reminded> => {
  const [p] = await reminded(w, 1, time);
  if (!p) throw new Error('nobody');
  return p;
};

const statusOf = async (p: Reminded) => (await rowOf(p.card.id)).status;

/** The chart's phone is corrected: the old one is somebody else's. */
const renumber = (p: Reminded, contactPhone: string) =>
  su().update(patient).set({ contactPhone }).where(eq(patient.id, p.id));

describe('a phone the chart no longer has', () => {
  it('neither confirms nor asks to cancel, plain or quoting: a person hears of it', async () => {
    const plain = await one('09:00');
    await renumber(plain, '+963980055011');
    await says(w, plain.phone, 'تأكيد');
    expect(await statusOf(plain)).toBe('booked');
    expect(await repliesOf(plain.card.id)).toEqual([['unclear', null]]);

    const quoting = await one('09:00');
    await renumber(quoting, '+963980055012');
    const key = lastKey(w, quoting.phone);
    await says(w, quoting.phone, 'إلغاء', key);
    await says(w, quoting.phone, 'تأكيد', key);
    expect(await statusOf(quoting)).toBe('booked');
    expect(await repliesOf(quoting.card.id)).toEqual([['unclear', null]]);
  });
});

describe('a word written before we asked', () => {
  it('does not confirm the time the appointment was moved to since', async () => {
    const p = await one('10:00');
    const written = Math.floor(w.clock.now().getTime() / 1000);
    await change(w, p.card, { start: w.at(2, '10:00') });
    await w.drain();
    await until(w, 1, '10:30');
    await w.drain();
    await w.clinics.inbound(w.linked.session, {
      from: chatOf(p.phone),
      body: 'تأكيد',
      timestamp: written,
    });
    await w.settled();
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
    // Said again now, it is of the new time.
    await says(w, p.phone, 'تأكيد');
    expect(await statusOf(p)).toBe('confirmed');
  });
});

describe('changing one’s mind again and again', () => {
  it('opens the same reply again, rung again, and adds no row', async () => {
    const p = await one('11:00');
    const { cookie } = w.desk;
    const before = (await noticeRows(w, 'cancel_request')).length;
    await says(w, p.phone, 'إلغاء');
    const [bell] = (await noticesOf(w, cookie)).items;
    await call(w.app, 'POST', '/me/notices/read', cookie, { upTo: bell?.id });
    expect(await unreadOf(w, cookie)).toBe(0);
    for (let i = 0; i < 3; i += 1) {
      await says(w, p.phone, 'تأكيد');
      await says(w, p.phone, 'إلغاء');
    }
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', null]]);
    expect(await noticeRows(w, 'cancel_request')).toHaveLength(before + 1);
    expect(await unreadOf(w, cookie)).toBe(1);
  });
});

// The API was away when they wrote, and hears it hours later (second sweep of the audit of phase A, M-2).
describe('a word heard hours after it was written', () => {
  const now = () => w.clock.now().getTime();

  /** Delivered now, written at `at`. */
  async function heard(p: Reminded, at: number, replyTo?: string, body = 'إلغاء') {
    const sent = await w.clinics.inbound(
      w.linked.session,
      {
        from: chatOf(p.phone),
        body,
        timestamp: Math.floor(at / 1000),
        ...(replyTo === undefined ? {} : { replyTo }),
      },
      { at },
    );
    expect(sent.status).toBe(204);
    await w.settled();
  }

  /** A change's stamp is the database's own time: the test's clock is days ahead of it. */
  const stamped = (p: Reminded) =>
    su()
      .update(appointmentEvent)
      .set({ at: w.clock.now() })
      .where(
        and(eq(appointmentEvent.appointmentId, p.card.id), eq(appointmentEvent.kind, 'confirmed')),
      );

  async function byPhone(p: Reminded) {
    const res = await call(w.app, 'POST', `/appointments/${p.card.id}/confirm`, w.desk.cookie, {
      channel: 'phone',
      expectedUpdatedAt: (await rowOf(p.card.id)).updatedAt.toISOString(),
    });
    expect(res.statusCode, res.body).toBe(200);
    await stamped(p);
  }

  /** As `MyAnswers` writes it. */
  async function inTheApp(p: Reminded) {
    await su()
      .update(appointment)
      .set({ status: 'confirmed', confirmedChannel: 'app' })
      .where(eq(appointment.id, p.card.id));
    await su()
      .insert(appointmentEvent)
      .values({
        tenantId: w.linked.clinicId,
        appointmentId: p.card.id,
        kind: 'confirmed',
        at: w.clock.now(),
        by: null,
        data: { channel: 'app', actor: 'patient' },
      });
  }

  it('«تأكيد» confirms nothing over a newer answer that waits for a person', async () => {
    const p = await one('13:00');
    const written = now();
    await later(w, HOUR);
    await says(w, p.phone, 'لن أستطيع القدوم');
    expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
    await later(w, HOUR);
    await heard(p, written, undefined, 'تأكيد');
    expect(await statusOf(p)).toBe('booked');
    expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
  });

  it('asks a person to cancel, when nothing was decided since', async () => {
    const p = await one('13:00');
    await later(w, HOUR);
    await byPhone(p);
    await later(w, HOUR);
    const written = now();
    await later(w, 4 * HOUR);
    await heard(p, written);
    expect(await repliesOf(p.card.id)).toEqual([['cancel_request', null]]);
  });

  it('is unclear once the patient confirmed in the app, or a member by phone, plain or quoting', async () => {
    for (const confirms of [inTheApp, byPhone]) {
      for (const quoting of [false, true]) {
        const p = await one('13:00');
        const key = lastKey(w, p.phone);
        const written = now();
        await later(w, 3 * HOUR);
        await confirms(p);
        await later(w, HOUR);
        await heard(p, written, quoting ? key : undefined);
        expect(await statusOf(p)).toBe('confirmed');
        expect(await repliesOf(p.card.id)).toEqual([['unclear', null]]);
      }
    }
  });

  it('is unclear once a member kept the appointment; written after that, it asks again', async () => {
    const p = await one('13:00');
    const first = now();
    await later(w, HOUR);
    const second = now();
    await later(w, 3 * HOUR);
    await heard(p, first);
    const reply = (await replyList(w)).items.find((r) => r.appointment.id === p.card.id);
    const kept = await call(
      w.app,
      'POST',
      `/messaging/replies/${reply?.id ?? ''}/keep`,
      w.desk.cookie,
      { commandId: randomUUID() },
    );
    expect(kept.statusCode, kept.body).toBe(200);
    await later(w, HOUR);
    await heard(p, second);
    expect(await repliesOf(p.card.id)).toEqual([
      ['cancel_request', 'kept'],
      ['unclear', null],
    ]);
    await says(w, p.phone, 'إلغاء');
    expect(await repliesOf(p.card.id)).toEqual([
      ['cancel_request', 'kept'],
      ['unclear', 'ended'],
      ['cancel_request', null],
    ]);
  });
});

describe('a late word', () => {
  it('stops asking after three days, and leaves room for the next', async () => {
    const p = await one('12:00');
    await until(w, 1, '12:30');
    await says(w, p.phone, 'تأكيد');
    expect(await repliesOf(p.card.id)).toEqual([['late', null]]);
    const key = lastKey(w, p.phone);
    const asks = async () => [
      (await replyList(w)).items.some((r) => r.appointment.id === p.card.id),
      (await noticesOf(w, w.desk.cookie)).items.some((n) => n.kind === 'late_reply'),
    ];
    expect(await asks()).toEqual([true, true]);
    await later(w, 73 * HOUR);
    expect(await asks()).toEqual([false, false]);
    await says(w, p.phone, 'تأكيد', key);
    expect(await asks()).toEqual([true, true]);
    expect(await repliesOf(p.card.id)).toEqual([['late', null]]);
  });
});
