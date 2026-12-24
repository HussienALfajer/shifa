// Spec A-11a criterion 5 (slice A-11a-02): by a fake clock, the identity paper goes 30 days after the
// decision, whichever it was; the degree and the licence stay while the doctor is verified, and 12
// months after a stop or a return the doctor never answered. A paper deleted has no key and no object left, its row and the approval stay,
// and each run that deleted leaves one audit row with a count.
import { ObjectMissingError } from '@shifa/storage';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PaperCleaner } from '../../src/modules/verification/paper-cleaner.ts';
import { PaperStorage } from '../../src/modules/verification/paper-storage.ts';
import { type PageWorld, pageWorld } from '../public-page/support.ts';
import type { Member } from '../queue/support.ts';
import { auditRowsOf } from '../team/support.ts';
import { decide, paperRows, sent } from './support.ts';

const DAY = 86_400_000;
let garage: TestGarage;
let w: PageWorld;
let start: Date;
const doctors: Record<'approved' | 'stopped' | 'returned' | 'partly', Member> = {} as never;
/** The identity row of each as it stood, with its key: to look for its bytes after. */
let before: Awaited<ReturnType<typeof paperRows>>;

beforeAll(async () => {
  garage = await startGarage();
  w = await pageWorld(2026_12_24_08, { storage: garage.config });
  for (const which of ['approved', 'stopped', 'returned', 'partly'] as const) {
    doctors[which] = await w.member('doctor');
    await sent(w.app, doctors[which].cookie, { licenceNumber: `S-${which}` });
  }
  await decide(w.app, w.admin, doctors.approved.userId, 'approve', { specialty: 'general' });
  await decide(w.app, w.admin, doctors.stopped.userId, 'approve', { specialty: 'general' });
  await decide(w.app, w.admin, doctors.stopped.userId, 'stop', { reason: 'ترخيص منتهٍ' });
  await decide(w.app, w.admin, doctors.returned.userId, 'return', {
    papers: [{ kind: 'identity', note: 'غير مقروءة' }],
  });
  // The identity itself was fine: it ends all the same.
  await decide(w.app, w.admin, doctors.partly.userId, 'return', {
    papers: [{ kind: 'licence', note: 'غير مقروء' }],
  });
  before = await paperRows(doctors.approved.userId);
  start = w.clock.now();
}, 240_000);
afterAll(async () => {
  await w.app.app.close();
  await garage.stop();
});

const clean = () => w.app.app.get(PaperCleaner).run();
const deleted = async () =>
  Object.fromEntries(
    await Promise.all(
      Object.entries(doctors).map(async ([which, { userId }]) => {
        const rows = (await paperRows(userId)).filter((r) => r.deletedAt !== null);
        expect(rows.every((r) => r.wrappedKey === null)).toBe(true);
        return [which, rows.map((r) => r.kind).sort()] as const;
      }),
    ),
  );
const none = { approved: [], stopped: [], returned: [], partly: [] };

describe('papers past their time', () => {
  it('nothing goes in the first 30 days', async () => {
    w.clock.advanceBy(30 * DAY - 1000);
    expect(await clean()).toBe(0);
    expect(await deleted()).toEqual(none);
  });

  it('the identity goes on the 30th day of an approval, a stop and a return', async () => {
    w.clock.advanceBy(1000);
    expect(await clean()).toBe(4);
    const identity = ['identity'];
    expect(await deleted()).toEqual({
      approved: identity,
      stopped: identity,
      returned: identity,
      partly: identity,
    });
    const row = before.find((r) => r.kind === 'identity');
    if (!row) throw new Error('no identity');
    // Even with the key it had, there is nothing left to open.
    const parts = await w.app.app.get(PaperStorage).parts(row);
    await expect(parts.read('original')).rejects.toBeInstanceOf(ObjectMissingError);
    const [audit] = await auditRowsOf('verification.papers_deleted');
    expect(audit).toMatchObject({ data: { papers: '4' }, targetId: null });
  });

  it('the others a year after the stop or a return left unanswered, never while verified', async () => {
    const year = new Date(start);
    year.setUTCMonth(year.getUTCMonth() + 12);
    w.clock.set(new Date(year.getTime() - 1000));
    expect(await clean()).toBe(0);
    w.clock.advanceBy(1000);
    expect(await clean()).toBe(6);
    expect(await deleted()).toEqual({
      approved: ['identity'],
      stopped: ['degree', 'identity', 'licence'],
      returned: ['degree', 'identity', 'licence'],
      partly: ['degree', 'identity', 'licence'],
    });
    w.clock.advanceBy(3 * 365 * DAY);
    expect(await clean()).toBe(0);
    expect(await auditRowsOf('verification.papers_deleted')).toHaveLength(2);
  });
});
