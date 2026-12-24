// Spec A-11a criteria 1 to 4, 48, 49, 51, 63 (slice A-11a-02): a doctor's request through every state
// (not sent, in review, returned with one paper sent again, verified, a change while verified,
// stopped, reopened), the queue it stands in, two super admins at once, the licence near its end or
// given by two accounts, and the audit of it all in ids and state words.
import { randomUUID } from 'node:crypto';
import { VerificationReview } from '@shifa/contracts';
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { damascusDay } from '../entitlements/support.ts';
import { signedInAdmin } from '../platform/support.ts';
import {
  command,
  type PageWorld,
  pageWorld,
  post,
  reasonOf,
  refusal,
} from '../public-page/support.ts';
import type { Member } from '../queue/support.ts';
import {
  DETAILS,
  decide,
  decideOf,
  mine,
  ok,
  paper,
  queueOf,
  review,
  reviewOf,
  sent,
  startPaper,
  submitOf,
} from './support.ts';

let garage: TestGarage;
let w: PageWorld;
let second: string;
let doctor: Member;
let other: Member;

beforeAll(async () => {
  garage = await startGarage();
  w = await pageWorld(2026_12_24_06, { storage: garage.config });
  second = (await signedInAdmin(w.app, w.clock, w.world.phone())).cookie;
  doctor = await w.member('doctor');
  other = await w.member('doctor');
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

const states = async (who: Member) =>
  Object.fromEntries((await mine(w.app, who.cookie)).papers.map((p) => [p.kind, p.state]));

describe('the first request (criterion 1)', () => {
  it('begins as not sent, and says every missing part at once', async () => {
    expect(await mine(w.app, doctor.cookie)).toMatchObject({
      state: 'not_sent',
      version: 0,
      approved: null,
      pending: null,
      allowed: ['upload', 'send'],
    });
    await paper(w.app, doctor.cookie, 'degree');
    const yesterday = damascusDay(w.clock.now(), -1);
    const res = await submitOf(w.app, doctor.cookie, 0, { licenceEndsOn: yesterday });
    expect(res.statusCode).toBe(400);
    const { details } = res.json<{
      error: { details: { path: string; reason: string }[] };
    }>().error;
    expect(details.map((d) => [d.path, d.reason])).toEqual([
      ['body.licenceEndsOn', 'ended'],
      ['body.papers.identity', 'paper_missing'],
      ['body.papers.licence', 'paper_missing'],
    ]);
  });

  it('is in review once sent, once for each command, and takes nothing more', async () => {
    await paper(w.app, doctor.cookie, 'identity');
    await paper(w.app, doctor.cookie, 'licence');
    const body = { ...command(0), ...DETAILS };
    const first = await post(w.app, '/me/verification/submit', body, doctor.cookie);
    expect(first.json()).toMatchObject({ state: 'in_review', version: 1, allowed: [] });
    const again = await post(w.app, '/me/verification/submit', body, doctor.cookie);
    expect(again.json()).toEqual(first.json());
    expect(refusal(await submitOf(w.app, doctor.cookie, 1))).toEqual([409, 'in_review']);
    const more = await startPaper(w.app, doctor.cookie, 'degree', Buffer.from('x'));
    expect(refusal(more)).toEqual([409, 'in_review']);
  });
});

describe('the queue (criterion 3)', () => {
  it('stands oldest first, with its counts, and is found by a part of the name', async () => {
    w.clock.advanceBy(60_000);
    await sent(w.app, other.cookie, { name: 'أحمد الرفاعي', licenceNumber: 'حلب 4471' });
    const waiting = await queueOf(w.app, w.admin, 'waiting');
    expect(waiting.items.map((i) => [i.id, i.kind, i.state])).toEqual([
      [doctor.userId, 'first', 'in_review'],
      [other.userId, 'first', 'in_review'],
    ]);
    expect(waiting.counts).toEqual({ waiting: 2, places: 0, licences: 0, all: 2 });
    const search = async (name: string) =>
      (
        ok(await post(w.app, '/platform/verifications/search', { name }, w.admin)) as {
          items: { id: string }[];
        }
      ).items.map((i) => i.id);
    // Written another way: hamza, spaces.
    expect(await search('احمد')).toEqual([other.userId]);
    expect(await search('%%')).toEqual([]);
  });

  it('warns that another account gave the same licence number (criterion 63)', async () => {
    const { sameLicence } = await review(w.app, w.admin, other.userId);
    expect(sameLicence.map((s) => [s.id, s.name])).toEqual([[doctor.userId, DETAILS.name]]);
  });

  it('says who has it open, and blocks nobody', async () => {
    expect((await review(w.app, w.admin, doctor.userId)).openedBy).toBeNull();
    expect((await review(w.app, second, doctor.userId)).openedBy).toMatchObject({
      name: 'مشرف تجريبي',
    });
  });
});

describe('returned, and one paper sent again (criterion 1)', () => {
  it('goes back with a note on that paper alone', async () => {
    const note = 'صورة الشهادة غير واضحة';
    await decide(w.app, w.admin, doctor.userId, 'return', { papers: [{ kind: 'degree', note }] });
    const state = await mine(w.app, doctor.cookie);
    expect(state).toMatchObject({ state: 'returned', version: 2, allowed: ['upload', 'send'] });
    expect(state.papers.map((p) => [p.kind, p.state, p.note])).toEqual([
      ['identity', 'in_review', null],
      ['degree', 'returned', note],
      ['licence', 'in_review', null],
    ]);
    expect((await queueOf(w.app, w.admin, 'waiting')).items.map((i) => i.id)).toEqual([
      other.userId,
    ]);
    expect(reasonOf(await submitOf(w.app, doctor.cookie, 2))).toEqual([
      400,
      'body.papers.degree',
      'paper_missing',
    ]);
  });

  it('comes back with that one, marked as sent again', async () => {
    await paper(w.app, doctor.cookie, 'degree');
    expect(await states(doctor)).toMatchObject({ degree: 'ready' });
    expect((await submitOf(w.app, doctor.cookie, 2)).json()).toMatchObject({
      state: 'in_review',
      version: 3,
    });
    const { kind, papers } = await review(w.app, w.admin, doctor.userId);
    expect(kind).toBe('resent');
    expect(papers.map((p) => p.state)).toEqual(['in_review', 'in_review', 'in_review']);
  });
});

describe('the decision (criteria 3, 48)', () => {
  it('the first counts; the second super admin is told who and when', async () => {
    const { version } = await review(w.app, second, doctor.userId);
    const approval = { ...command(version), specialty: 'dental' };
    const first = await decideOf(w.app, w.admin, doctor.userId, 'approve', approval);
    // The specialty is the approval's word, not the doctor's.
    expect(VerificationReview.parse(first.json())).toMatchObject({
      state: 'verified',
      approved: { name: DETAILS.name, specialty: 'dental' },
    });
    const same = await decideOf(w.app, w.admin, doctor.userId, 'approve', approval);
    expect(same.statusCode).toBe(200);
    const late = await decideOf(w.app, second, doctor.userId, 'return', {
      ...command(version),
      papers: [{ kind: 'identity', note: 'غير واضحة' }],
    });
    expect(refusal(late)).toEqual([409, 'already_decided']);
    expect(late.json<{ error: { decided: unknown } }>().error.decided).toEqual({
      at: w.clock.now().toISOString(),
      byName: 'مشرف تجريبي',
    });
  });

  it('of two at the same moment one alone is written', async () => {
    const { version } = await review(w.app, w.admin, other.userId);
    const results = await Promise.all(
      [w.admin, second].map((admin) =>
        decideOf(w.app, admin, other.userId, 'approve', {
          ...command(version),
          specialty: 'general',
        }),
      ),
    );
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
  });

  it('answers 404 for a person who never sent one', async () => {
    expect(refusal(await reviewOf(w.app, w.admin, w.desk.userId))).toEqual([404, 'not_found']);
    expect(refusal(await reviewOf(w.app, w.admin, randomUUID()))).toEqual([404, 'not_found']);
  });
});

describe('a verified doctor (criterion 4)', () => {
  it('sends nothing when nothing changed; a change waits while the approved stays', async () => {
    const { version, approved } = await mine(w.app, doctor.cookie);
    expect(approved?.specialty).toBe('dental');
    const same = await submitOf(w.app, doctor.cookie, version, { specialty: 'dental' });
    expect(reasonOf(same)).toEqual([400, 'body', 'nothing_changed']);
    const ends = damascusDay(w.clock.now(), 31);
    const change = await submitOf(w.app, doctor.cookie, version, {
      name: 'رنا أحمد العلي',
      specialty: 'dental',
      licenceNumber: 'حلب-9900',
      licenceEndsOn: ends,
    });
    expect(change.json()).toMatchObject({
      state: 'verified',
      approved: { name: DETAILS.name },
      pending: { state: 'in_review', details: { name: 'رنا أحمد العلي' } },
    });
    const [item] = (await queueOf(w.app, w.admin, 'waiting')).items;
    expect(item).toMatchObject({ id: doctor.userId, kind: 'change', state: 'in_review' });
    // The number approved is still this doctor's, while another waits (criterion 63).
    const { sameLicence } = await review(w.app, w.admin, other.userId);
    expect(sameLicence.map((s) => s.id)).toEqual([doctor.userId]);
  });

  it('a change returned keeps the doctor verified', async () => {
    const note = 'أرفق الترخيص الجديد';
    const back = { papers: [{ kind: 'licence', note }] };
    await decide(w.app, w.admin, doctor.userId, 'return', back);
    expect(await mine(w.app, doctor.cookie)).toMatchObject({
      state: 'verified',
      approved: { name: DETAILS.name },
      pending: { state: 'returned' },
    });
    await paper(w.app, doctor.cookie, 'licence');
    const { version } = await mine(w.app, doctor.cookie);
    const ends = damascusDay(w.clock.now(), 31);
    const change = { name: 'رنا أحمد العلي', specialty: 'dental', licenceEndsOn: ends };
    expect((await submitOf(w.app, doctor.cookie, version, change)).statusCode).toBe(200);
    await decide(w.app, w.admin, doctor.userId, 'approve', { specialty: 'dental' });
    expect(await mine(w.app, doctor.cookie)).toMatchObject({
      pending: null,
      approved: { name: 'رنا أحمد العلي', licenceEndsOn: ends },
      // 31 days: not said yet.
      licenceEndsIn: null,
    });
  });
});

describe('stopped, and reopened (criteria 3, 51)', () => {
  const reason = 'الترخيص لا يخص صاحب الطلب';

  it('the doctor reads the reason and sends nothing', async () => {
    await decide(w.app, w.admin, doctor.userId, 'stop', { reason });
    expect(await mine(w.app, doctor.cookie)).toMatchObject({
      state: 'stopped',
      reason,
      approved: null,
      pending: null,
      allowed: [],
    });
    const { version } = await mine(w.app, doctor.cookie);
    expect(refusal(await submitOf(w.app, doctor.cookie, version))).toEqual([409, 'stopped']);
    const start = await startPaper(w.app, doctor.cookie, 'degree', Buffer.from('x'));
    expect(refusal(start)).toEqual([409, 'stopped']);
  });

  it('once reopened the papers kept wait to be sent, and it starts from the beginning', async () => {
    await decide(w.app, second, doctor.userId, 'reopen', { reason: 'أرسل الترخيص الصحيح' });
    expect(await mine(w.app, doctor.cookie)).toMatchObject({
      state: 'not_sent',
      reason: null,
      allowed: ['upload', 'send'],
    });
    expect(await states(doctor)).toEqual({ identity: 'ready', degree: 'ready', licence: 'ready' });
    const { version } = await mine(w.app, doctor.cookie);
    expect((await submitOf(w.app, doctor.cookie, version)).json()).toMatchObject({
      state: 'in_review',
    });
    expect(
      refusal(await decideOf(w.app, w.admin, doctor.userId, 'reopen', { ...command(99), reason })),
    ).toEqual([409, 'already_decided']);
  });
});

describe('a licence near its end (criterion 4)', () => {
  it('is said from 30 days before, to the doctor and in the queue; its end delists nobody', async () => {
    const ends = damascusDay(w.clock.now(), 30);
    const { version } = await mine(w.app, other.cookie);
    const change = {
      name: 'أحمد الرفاعي',
      licenceNumber: 'حلب 4471',
      licenceEndsOn: ends,
    };
    ok(await submitOf(w.app, other.cookie, version, change));
    await decide(w.app, w.admin, other.userId, 'approve', { specialty: 'general' });
    expect((await mine(w.app, other.cookie)).licenceEndsIn).toBe(30);
    const { items, counts } = await queueOf(w.app, w.admin, 'licences');
    expect(items).toMatchObject([
      { id: other.userId, kind: 'licence', since: `${ends}T00:00:00.000Z` },
    ]);
    expect(counts.licences).toBe(1);
  });
});

describe('the audit', () => {
  it('names who did what to whom, and nothing of what was typed', async () => {
    const rows = await superuserDb(workerDatabaseName())
      .select()
      .from(auditEvent)
      .where(like(auditEvent.event, 'verification.%'));
    const events = new Set(rows.map((r) => r.event));
    for (const event of [
      'paper_added',
      'sent',
      'listed',
      'searched',
      'viewed',
      'returned',
      'approved',
      'stopped',
      'reopened',
    ]) {
      expect(events.has(`verification.${event}` as never), event).toBe(true);
    }
    // Without the random ids: one of them may hold «4471» by chance.
    const text = JSON.stringify(rows).replace(/[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}/g, 'id');
    for (const typed of ['رنا', 'أحمد', '4471', 'واضحة', 'الترخيص', 'احمد']) {
      expect(text.includes(typed), typed).toBe(false);
    }
  });
});
