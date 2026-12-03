// Spec A-05 criterion 16 (slice A-05-07; A-01a "Money, abuse and privacy"): the public QR read
// gives numbers and places only. Every answer of a day (waiting, with a delay, called, done,
// cancelled, offline, and each refusal) parses with the strict schema, so no field beyond the
// contract's exists, and holds no patient's name or file number, no patient, appointment, queue,
// member, clinic or branch id, and no token of its own or of another ticket.
import { PublicQueueStatus } from '@shifa/contracts';
import { appointment } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { delayOf, nextOf } from './call-support.ts';
import { type PublicWorld, publicOf, publicWorld, tokenOf } from './public-support.ts';
import { cardOf, DAY, type DayWorld, dayWorld, today } from './support.ts';

let w: DayWorld;
let p: PublicWorld;
const answers: LightMyRequestResponse[] = [];
const secrets = new Set<string>();

beforeAll(async () => {
  w = await dayWorld(2026_12_07_03);
  p = await publicWorld(w);
  const tokens = p.tickets.map((t) => tokenOf(t.url));
  const board = await today(w);
  const card = cardOf(board, p.doctor.membershipId);
  for (const e of [...card.waiting, ...(card.inRoom ? [card.inRoom] : [])]) {
    secrets.add(e.appointmentId);
    secrets.add(e.patient.id);
    secrets.add(e.patient.displayName);
  }
  for (const id of [card.queueId, p.doctor.membershipId, w.clinic.clinicId, w.clinic.branchId]) {
    secrets.add(id);
  }
  const readAll = async () => {
    for (const t of tokens) answers.push(await publicOf(w.world.app, t));
  };
  await readAll();
  await delayOf(w, w.desk.cookie, card.queueId, { minutes: 20, reason: 'other' });
  await readAll();
  await nextOf(w, w.desk.cookie, card.queueId);
  await readAll();
  await nextOf(w, w.desk.cookie, card.queueId);
  await superuserDb(workerDatabaseName())
    .update(appointment)
    .set({
      status: 'cancelled',
      cancelReason: 'clinic',
      cancelledBy: w.desk.userId,
      cancelledAt: w.clock.now(),
    })
    .where(eq(appointment.id, p.ids[2] ?? ''));
  await readAll();
  for (const bad of ['abc', 'B'.repeat(22), `p${DAY.replaceAll('-', '')}${'C'.repeat(22)}`]) {
    answers.push(await publicOf(w.world.app, bad));
  }
  // Each token is a secret of the others' answers (and its own, but for the URL it came in).
  for (const t of tokens) secrets.add(t);
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the public read’s leak test', () => {
  it('read every state and each refusal', () => {
    const states = answers.flatMap((r) =>
      r.statusCode === 200 ? [PublicQueueStatus.parse(r.json()).state] : [],
    );
    expect(new Set(states)).toEqual(new Set(['waiting', 'called', 'done', 'cancelled']));
    expect(answers.some((r) => r.statusCode === 404)).toBe(true);
    expect(secrets.size).toBeGreaterThan(10);
  });

  it('has only the contract’s fields', () => {
    for (const res of answers.filter((r) => r.statusCode === 200)) {
      expect(() => PublicQueueStatus.strict().parse(res.json())).not.toThrow();
    }
  });

  it('holds no name, id or token anywhere in a body or header', () => {
    for (const res of answers) {
      const text = `${res.body}\n${JSON.stringify(res.headers)}`;
      for (const secret of secrets) {
        expect(text.includes(secret), 'an answer holds a secret').toBe(false);
      }
      expect(text).not.toMatch(/fileNumber|patient|appointment/i);
    }
  });
});
