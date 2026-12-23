// Spec A-07 criteria 9, 21, 56 (slice A-07-03; contract rows «الإعدادات السريرية»): the owner sets
// and restores reference ranges by age band and the unsigned period, one set for the clinic; a save
// on an old version answers 409 `stale`; every change is in the change log with its bounds before
// and after; a new version of the platform's ranges waits for the owner and keeps the clinic's own.
import {
  PUBLISHED_VITAL_RANGES,
  VITAL_RANGES_2026_1,
  type VitalRangeSet,
} from '@shifa/clinical-templates';
import { CLINICAL_SETTING_RULES } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { chartId } from '../appointments/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { type DayWorld, dayWorld, errorOf, type Member } from '../queue/support.ts';
import { enableList, hideList, REVIEWER } from './diagnoses-support.ts';
import { clinicalAudit, openOf, visited } from './support.ts';
import {
  acceptOf,
  changed,
  changesOf,
  rangeRows,
  recorded,
  recordOf,
  settingsOf,
  settled,
  setupRows,
  updateOf,
} from './vitals-support.ts';

const NEXT: VitalRangeSet = {
  version: '2027.1',
  ranges: {
    ...VITAL_RANGES_2026_1.ranges,
    adult: { ...VITAL_RANGES_2026_1.ranges.adult, pulse: { low: '50', high: '95' } },
  },
};

let w: DayWorld;
let doctor: Member;

beforeAll(async () => {
  w = await dayWorld(2026_12_77, {
    clinicalContent: { ...PUBLISHED_CONTENT, vitalRanges: [...PUBLISHED_VITAL_RANGES, NEXT] },
  });
  doctor = await w.doctor();
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const now = async () => settled(await settingsOf(w, w.owner));
const rangeIn = (s: Awaited<ReturnType<typeof now>>, vital: string, band = 'adult') =>
  s.ranges.find((r) => r.vital === vital && r.band === band);
const save = async (body: Record<string, unknown>) =>
  updateOf(w, w.owner, { expectVersion: (await now()).version, ...body });
const log = () => clinicalAudit(w.clinic.clinicId, 'clinical.settings_changed');

describe('the settings of a new clinic', () => {
  it('are the platform’s defaults, and reading them writes nothing', async () => {
    const body = await now();
    expect(body.ranges).toHaveLength(18);
    expect(rangeIn(body, 'systolic')).toEqual({
      vital: 'systolic',
      band: 'adult',
      low: '90',
      high: '139',
      source: 'platform',
      setByName: null,
      setOn: null,
    });
    expect(rangeIn(body, 'pulse', 'infant')).toMatchObject({ low: null, source: 'pending_review' });
    expect(rangeIn(body, 'bmi', 'child')).toMatchObject({ low: null, source: 'not_classified' });
    expect(body.platform).toEqual({
      version: '2026.1',
      reviewedByName: null,
      reviewedOn: null,
      newVersion: null,
      hidden: false,
    });
    expect(body.limits).toHaveLength(6);
    expect([body.unsignedAfterHours, body.version]).toEqual([24, 0]);
    expect(await setupRows(w.clinic.clinicId)).toEqual([]);
    expect(changed(await changesOf(w, w.owner))).toEqual({ items: [], next: null });
  });

  it('are the owner’s; a support session reads them', async () => {
    for (const cookie of [doctor.cookie, w.desk.cookie]) {
      expect((await settingsOf(w, cookie)).statusCode).toBe(403);
      expect((await changesOf(w, cookie)).statusCode).toBe(403);
      const res = await updateOf(w, cookie, { expectVersion: 0, unsignedAfterHours: 48 });
      expect(res.statusCode).toBe(403);
    }
    const { tab } = await supportTabOn(w.world, w.clinic);
    expect(settled(await settingsOf(w, tab)).version).toBe(0);
    expect(changed(await changesOf(w, tab)).items).toEqual([]);
    const write = await updateOf(w, tab, { expectVersion: 0, unsignedAfterHours: 48 });
    expect([write.statusCode, errorOf(write).code]).toEqual([403, 'support_read_only']);
  });
});

describe('saving', () => {
  it('sets ranges and the unsigned period, one change row each', async () => {
    const body = settled(
      await save({
        ranges: [
          { vital: 'systolic', band: 'adult', low: '90', high: '134' },
          { vital: 'temperature', band: 'child', low: '36', high: '37.5' },
        ],
        unsignedAfterHours: 48,
      }),
    );
    expect(body.version).toBe(1);
    expect(body.unsignedAfterHours).toBe(48);
    expect(rangeIn(body, 'systolic')).toMatchObject({ low: '90', high: '134', source: 'clinic' });
    expect(rangeIn(body, 'systolic')?.setByName).toEqual(expect.any(String));
    expect(rangeIn(body, 'systolic')?.setOn).toEqual(expect.any(String));
    expect(rangeIn(body, 'temperature', 'child')).toMatchObject({ low: '36.0', high: '37.5' });
    expect(await now()).toEqual(body);
    const { items } = changed(await changesOf(w, w.owner));
    expect(items.map((i) => [i.key, i.before, i.after]).sort()).toEqual(
      [
        [
          'range:systolic:adult',
          { low: null, high: null, value: null },
          { low: '90', high: '134', value: null },
        ],
        [
          'range:temperature:child',
          { low: null, high: null, value: null },
          { low: '36.0', high: '37.5', value: null },
        ],
        [
          'unsigned_after_hours',
          { low: null, high: null, value: '24' },
          { low: null, high: null, value: '48' },
        ],
      ].sort(),
    );
    expect(items.every((i) => i.byName !== null)).toBe(true);
    expect(await log()).toHaveLength(3);
  });

  it('restores the default, and what changes nothing writes nothing', async () => {
    const same = settled(
      await save({
        ranges: [
          { vital: 'systolic', band: 'adult', low: '90', high: '134' },
          { vital: 'pulse', band: 'adult', low: null, high: null },
        ],
        unsignedAfterHours: 48,
      }),
    );
    expect(same.version).toBe(1);
    expect(await log()).toHaveLength(3);
    const body = settled(
      await save({ ranges: [{ vital: 'systolic', band: 'adult', low: null, high: null }] }),
    );
    expect(body.version).toBe(2);
    expect(rangeIn(body, 'systolic')).toMatchObject({
      low: '90',
      high: '139',
      source: 'platform',
      setByName: null,
    });
    const [last] = changed(await changesOf(w, w.owner)).items;
    expect(last).toMatchObject({
      key: 'range:systolic:adult',
      before: { low: '90', high: '134', value: null },
      after: { low: null, high: null, value: null },
    });
    // Restored in place: the row stays.
    expect(await rangeRows(w.clinic.clinicId)).toHaveLength(2);
  });

  it('refuses a save on an old version, naming who saved', async () => {
    const { version } = await now();
    const res = await updateOf(w, w.owner, { expectVersion: version - 1, unsignedAfterHours: 12 });
    expect([res.statusCode, errorOf(res).code]).toEqual([409, 'stale']);
    expect(errorOf(res).stale).toEqual({
      updatedAt: expect.any(String) as unknown,
      updatedByName: expect.any(String) as unknown,
    });
    const both = await Promise.all(
      [12, 13].map((hours) =>
        updateOf(w, w.owner, { expectVersion: version, unsignedAfterHours: hours }),
      ),
    );
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409]);
  });

  it('refuses what was on the screen for another clinic, the version being the same', async () => {
    const other = await w.world.clinic();
    const { version } = settled(await settingsOf(w, other.owner.cookie));
    // `updateOf` and `acceptOf` name the first clinic; the session is the other's.
    const body = { expectVersion: version, unsignedAfterHours: 48 };
    const saved = await updateOf(w, other.owner.cookie, body);
    const accepted = await acceptOf(w, other.owner.cookie, '2026.1');
    for (const res of [saved, accepted]) {
      expect([res.statusCode, errorOf(res).code]).toEqual([409, 'stale']);
    }
    expect(await setupRows(other.clinicId)).toEqual([]);
    settled(await updateOf(w, other.owner.cookie, { clinicId: other.clinicId, ...body }));
  });

  it.each([
    [{ vital: 'pulse', band: 'adult', low: '90', high: '60' }, 'low', 'low_above_high'],
    [{ vital: 'pulse', band: 'adult', low: '10', high: '90' }, 'low', 'outside_limits'],
    [{ vital: 'pulse', band: 'adult', low: '60', high: '90.5' }, 'high', 'scale'],
    [{ vital: 'bmi', band: 'child', low: '14.0', high: '18.0' }, 'band', 'band_not_classified'],
  ] as const)('refuses %j', async (range, field, reason) => {
    const res = await save({ ranges: [range] });
    expect(res.statusCode).toBe(400);
    expect(errorOf(res).details).toEqual([
      { path: `body.ranges.0.${field}`, code: 'custom', reason },
    ]);
  });

  it('refuses hours outside 4 to 72, one bound alone and a range named twice', async () => {
    for (const hours of [3, 73]) {
      expect(errorOf(await save({ unsignedAfterHours: hours })).details).toEqual([
        { path: 'body.unsignedAfterHours', code: 'custom', reason: 'hours_range' },
      ]);
    }
    const range = { vital: 'pulse', band: 'adult', low: '60', high: '90' };
    for (const ranges of [[{ ...range, high: null }], [range, range]]) {
      expect((await save({ ranges })).statusCode).toBe(400);
    }
  });
});

describe('a new version of the platform’s ranges (gap 26)', () => {
  it('waits for the owner, then replaces the defaults and keeps the clinic’s own', async () => {
    settled(await save({ ranges: [{ vital: 'spo2', band: 'adult', low: '93', high: '100' }] }));
    // Published in code only: not offered until the super admin enables it (criterion 60).
    expect((await now()).platform).toMatchObject({ version: '2026.1', newVersion: null });
    await enableList('vital_ranges', '2027.1');
    const waiting = await now();
    expect(waiting.platform).toMatchObject({ version: '2026.1', newVersion: '2027.1' });
    expect(rangeIn(waiting, 'pulse')).toMatchObject({ low: '60', high: '100' });
    const patientId = await chartId(w.world, w.clinic);
    const visit = visited(
      await openOf(w, doctor.cookie, {
        patientId,
        visitTypeId: w.typeId,
        branchId: w.clinic.branchId,
      }),
    );
    const pulse = async () =>
      recorded(
        await recordOf(w, doctor.cookie, {
          visitId: visit.id,
          patientId,
          values: { pulse: '55' },
        }),
      ).set;
    expect(await pulse()).toMatchObject({
      marks: { pulse: 'low' },
      rangeSet: { source: 'platform', version: '2026.1' },
    });

    const wrong = await acceptOf(w, w.owner, '2026.1');
    expect([wrong.statusCode, errorOf(wrong).code]).toEqual([409, 'stale']);
    const accepted = settled(await acceptOf(w, w.owner, '2027.1'));
    expect(accepted.version).toBe(waiting.version + 1);
    expect(accepted.platform).toEqual({
      version: '2027.1',
      reviewedByName: REVIEWER.reviewerName,
      reviewedOn: REVIEWER.reviewedOn,
      newVersion: null,
      hidden: false,
    });
    expect(rangeIn(accepted, 'pulse')).toMatchObject({ low: '50', high: '95' });
    expect(rangeIn(accepted, 'spo2')).toMatchObject({ low: '93', source: 'clinic' });
    expect(await pulse()).toMatchObject({
      marks: { pulse: 'normal' },
      rangeSet: { source: 'platform', version: '2027.1' },
    });
    const [last] = changed(await changesOf(w, w.owner)).items;
    expect(last).toMatchObject({
      key: 'platform_ranges',
      before: { value: '2026.1' },
      after: { value: '2027.1' },
    });
    // Accepted already: the same answer, no further change.
    expect(settled(await acceptOf(w, w.owner, '2027.1'))).toEqual(accepted);
  });

  it('is what a clinic without vitals or saves follows at once', async () => {
    const other = await w.world.clinic();
    const body = settled(await settingsOf(w, other.owner.cookie));
    expect(body.platform).toMatchObject({ version: '2027.1', newVersion: null });
    // Its settings and log are its own.
    expect(body.unsignedAfterHours).toBe(24);
    expect(changed(await changesOf(w, other.owner.cookie)).items).toEqual([]);
  });
});

describe('the platform’s ranges hidden (criterion 60)', () => {
  it('leave the clinic’s own alone to mark readings, and return as they were', async () => {
    const before = await now();
    await hideList('vital_ranges', '2027.1');
    const hidden = await now();
    expect(rangeIn(hidden, 'pulse')).toMatchObject({ low: null, source: 'pending_review' });
    expect(rangeIn(hidden, 'spo2')).toMatchObject({ low: '93', source: 'clinic' });
    expect(hidden.platform).toMatchObject({ version: '2027.1', newVersion: null, hidden: true });
    const accept = await acceptOf(w, w.owner, '2027.1');
    expect([accept.statusCode, errorOf(accept).code]).toEqual([409, 'stale']);
    const patientId = await chartId(w.world, w.clinic);
    const target = { patientId, visitTypeId: w.typeId, branchId: w.clinic.branchId };
    const visitId = visited(await openOf(w, doctor.cookie, target)).id;
    const values = { pulse: '200', spo2: '90' };
    const { set } = recorded(await recordOf(w, doctor.cookie, { visitId, patientId, values }));
    expect(set.marks).toMatchObject({ pulse: 'unclassified', spo2: 'low' });
    await enableList('vital_ranges', '2027.1');
    expect(await now()).toEqual(before);
  });
});

describe('the change log', () => {
  it('answers thirty rows and pages by the last one', async () => {
    while ((await log()).length < CLINICAL_SETTING_RULES.changesPage + 2) {
      const { unsignedAfterHours } = await now();
      settled(await save({ unsignedAfterHours: unsignedAfterHours === 30 ? 31 : 30 }));
    }
    const all = (await log()).length;
    const first = changed(await changesOf(w, w.owner));
    expect(first.items).toHaveLength(CLINICAL_SETTING_RULES.changesPage);
    expect(first.next).toBe(first.items.at(-1)?.id);
    const rest = changed(await changesOf(w, w.owner, first.next ?? ''));
    expect(rest.items).toHaveLength(all - CLINICAL_SETTING_RULES.changesPage);
    expect(rest.next).toBeNull();
    const ids = [...first.items, ...rest.items].map((i) => i.id);
    expect(new Set(ids).size).toBe(all);
    const foreign = await w.world.clinic();
    expect(changed(await changesOf(w, foreign.owner.cookie, first.next ?? ''))).toEqual({
      items: [],
      next: null,
    });
  });
});
