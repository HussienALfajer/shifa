// What may change while a message is on its way (slice A-09-03, found by its reviews; spec A-09
// criteria 3, 10, 14, 16; ADR-0036, ADR-0064): a send that ends after its appointment never holds
// the clinic's turn; what failed is nobody's task once it is no longer so; a claimed message is
// asked about again before it leaves; two workers send once; a phone has its share; an archived
// chart is not written to; and a failure leaves no phone, name or text behind.
import { randomUUID } from 'node:crypto';
import { message, messageAttempt, patient } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Background } from '../../src/modules/messaging/background.ts';
import { MessageEngine } from '../../src/modules/messaging/index.ts';
import { outboxOf } from '../realtime/support.ts';
import { tenantAuditRows } from '../team/support.ts';
import {
  attemptsOf,
  call,
  change,
  type EngineWorld,
  engineWorld,
  HOUR,
  later,
  MINUTE,
  messageOf,
  type Person,
  person,
  slotFor,
  standing,
  su,
  tasksOf,
  textsTo,
  until,
  writes,
} from './engine-support.ts';
import { chatOf } from './support.ts';

let w: EngineWorld;
let slots = 0;

beforeAll(async () => {
  w = await engineWorld(2026_12_24_36);
}, 180_000);
afterAll(async () => {
  await w.close();
});
afterEach(() => {
  w.clinics.sendMode = 'ok';
});

const engine = () => w.app.app.get(MessageEngine);

/** Someone whose booking was moved, with the news of it due; `card` is the booking after it. */
async function moved(p?: Person) {
  const who = p ?? (await person(w));
  slots += 2;
  const pad = (n: number) => String(n).padStart(2, '0');
  const at = (n: number) => `${pad(8 + Math.floor(n / 6))}:${String(n % 6)}0`;
  const booking = await slotFor(w, who.id, 5, at(slots));
  await su().delete(message).where(eq(message.patientId, who.id));
  const card = await change(w, booking, { start: w.at(6, at(slots)) });
  return { ...who, card, row: await messageOf(who.id, 'moved') };
}

/** The message as a process that died left it. */
async function lost(id: string, phoneE164: string) {
  const now = w.clock.now();
  await su()
    .update(message)
    .set({ state: 'sending', channel: 'whatsapp', updatedAt: now })
    .where(eq(message.id, id));
  await su().insert(messageAttempt).values({
    tenantId: w.linked.clinicId,
    messageId: id,
    channel: 'whatsapp',
    state: 'waiting',
    phoneE164,
    startedAt: now,
  });
}

/** What the message speaks of begins in a second. */
const almostOver = (id: string) => {
  const soon = new Date(w.clock.now().getTime() + 1000);
  return su().update(message).set({ latestAt: soon, endsAt: soon }).where(eq(message.id, id));
};

describe('a send that ends after what it spoke of', () => {
  it('lost, stays «ربما وصلت» without a task, and the next message leaves', async () => {
    const p = await moved();
    await lost(p.row.id, p.phone);
    await almostOver(p.row.id);
    const next = await moved();
    w.clock.advanceBy(3 * MINUTE);
    await w.drain();
    expect(await standing(p.id)).toContainEqual(['moved', 'maybe', 'maybe_sent']);
    expect(await tasksOf(p.id)).toEqual([]);
    expect(textsTo(w, next.phone)).toHaveLength(1);
  });

  it('refused, is dropped as over, and the next message leaves', async () => {
    const p = await moved();
    await almostOver(p.row.id);
    w.clinics.sendMode = 'fault';
    await engine().run();
    w.clock.advanceBy(5000);
    await w.settled();
    w.clinics.sendMode = 'ok';
    expect(await standing(p.id)).toContainEqual(['moved', 'dropped', 'expired']);
    expect(await tasksOf(p.id)).toEqual([]);
    const next = await moved();
    await w.drain();
    expect(textsTo(w, next.phone)).toHaveLength(1);
  });
});

describe('a claimed message', () => {
  /** Runs `meanwhile` after the claim and before the clinic's work reaches the send. */
  async function held(meanwhile: () => Promise<unknown>) {
    const gate = Promise.withResolvers<undefined>();
    w.app.app.get(Background).run(w.linked.clinicId, () => gate.promise);
    await engine().run();
    await meanwhile();
    gate.resolve(undefined);
    await w.settled();
  }

  it('does not leave after «إيقاف»: a member calls', async () => {
    const p = await moved();
    await held(() => w.clinics.inbound(w.linked.session, { from: chatOf(p.phone), body: 'إيقاف' }));
    // Only the answer to their word.
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(textsTo(w, p.phone)[0]).toContain('أوقفنا');
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(await tasksOf(p.id)).toEqual([['moved', 'opted_out', 'open']]);
    expect((await attemptsOf(p.row.id)).map((a) => a.channel)).toEqual(['manual']);
  });

  it('that a member was given meanwhile is not sent beside them', async () => {
    const p = await moved();
    await held(async () => {
      w.clock.advanceBy(3 * MINUTE);
      await engine().run();
      expect(await tasksOf(p.id)).toEqual([['moved', 'maybe_sent', 'open']]);
    });
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
  });

  it('whose appointment was cancelled goes to nobody, and its failure is no task', async () => {
    const p = await moved();
    await held(() => change(w, p.card, { cancel: true }));
    const gone = await moved();
    await lost(gone.row.id, gone.phone);
    await change(w, gone.card, { cancel: true });
    w.clock.advanceBy(3 * MINUTE);
    await w.drain();
    expect(await standing(p.id)).toContainEqual(['moved', 'dropped', 'changed']);
    expect(await standing(gone.id)).toContainEqual(['moved', 'maybe', 'maybe_sent']);
    // Each hears of the cancellation alone.
    for (const one of [p, gone]) {
      expect(textsTo(w, one.phone)).toHaveLength(1);
      expect(await tasksOf(one.id)).toEqual([]);
    }
  });

  it('is claimed once by two workers', async () => {
    const people = [await moved(), await moved()];
    await Promise.all([engine().run(), engine().run(), engine().run()]);
    await w.settled();
    const left = () => people.flatMap((p) => textsTo(w, p.phone));
    expect(left()).toHaveLength(1);
    await w.drain();
    expect(left()).toHaveLength(2);
  });
});

describe('who is written to', () => {
  it('one phone no more than six times an hour; those behind it go first', async () => {
    const full = await moved();
    const other = await moved();
    const now = w.clock.now();
    await su()
      .insert(messageAttempt)
      .values(
        Array.from({ length: 6 }, () => ({
          tenantId: w.linked.clinicId,
          messageId: other.row.id,
          channel: 'whatsapp' as const,
          state: 'sent' as const,
          phoneE164: full.phone,
          startedAt: now,
          sentAt: now,
        })),
      );
    await w.drain();
    expect(textsTo(w, full.phone)).toEqual([]);
    expect(textsTo(w, other.phone)).toHaveLength(1);
    await later(w, HOUR);
    await w.drain();
    expect(textsTo(w, full.phone)).toHaveLength(1);
  });

  it('nobody who said «إيقاف», even when it is too late to write', async () => {
    const p = await person(w);
    // At 08:00 sharp no message of the morning after the quiet hours is in time.
    const card = await slotFor(w, p.id, 1, '08:00');
    await writes(w, p.phone, 'إيقاف');
    await until(w, 0, '22:00');
    await change(w, card, { cancel: true });
    expect(await tasksOf(p.id)).toEqual([['cancelled', 'opted_out', 'open']]);
    // Back into the day.
    await until(w, 1, '10:00');
  });

  it('nobody whose chart was archived', async () => {
    const p = await moved();
    await su()
      .update(patient)
      .set({ state: 'archived', archivedAt: w.clock.now(), archivedBy: randomUUID() })
      .where(eq(patient.id, p.id));
    await w.drain();
    expect(textsTo(w, p.phone)).toEqual([]);
    expect(await standing(p.id)).toContainEqual(['moved', 'dropped', 'changed']);
    expect(await tasksOf(p.id)).toEqual([]);
  });
});

describe('a failed send', () => {
  it('leaves no phone, name or text in logs, audit or signals', async () => {
    const p = await moved();
    w.clinics.sendMode = 'error463';
    await w.round();
    const [text = ''] = textsTo(w, p.phone);
    const { givenName } = (
      await call(w.app, 'GET', `/patients/${p.id}`, w.linked.owner.cookie)
    ).json<{ givenName: string }>();
    expect(text).toContain(givenName);
    expect(await tasksOf(p.id)).toEqual([['moved', 'failed', 'open']]);
    const { clinicId } = w.linked;
    const kept = [
      w.app.logs.text(),
      JSON.stringify(await tenantAuditRows(clinicId)),
      JSON.stringify(await outboxOf(clinicId)),
    ];
    for (const place of kept) {
      expect(place.length).toBeGreaterThan(2);
      for (const secret of [text, p.phone, p.phone.slice(1), givenName]) {
        expect(place).not.toContain(secret);
      }
    }
  });
});
