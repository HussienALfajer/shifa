// A-03 criteria 8, 35 (A-03-08): what a merge refuses. Contract rows of `A03Merge`: the picker
// (`POST /patients/search` with `excludeId` and `forMerge`), the preview's and the merge's errors.
// - An archived or merged chart is not merged (409 `patient_not_active`).
// - A change to either chart since the preview answers 409 `stale` and merges nothing.
// - Two merges of overlapping charts at once: one wins, the other is refused, never a deadlock.
// - Only the owner merges (`patients.merge`); another clinic's chart is not found (404).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { merged, mergeOf, previewed, previewOf, statusAndCode } from './merge-support.ts';
import { archive, chartOf, edit, found, registered, search } from './support.ts';
import { chartIn } from './values-support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let other: Clinic;
let owner: string;
let reception: string;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_09);
  clinic = await world.clinic();
  other = await world.clinic();
  owner = clinic.owner.cookie;
  reception = (await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]))
    .cookie;
});

afterAll(async () => {
  await world.app.app.close();
});

const two = async () => ({
  a: await registered(world, reception),
  b: await registered(world, reception),
});

describe('charts that are not active (criterion 35)', () => {
  it('an archived chart is refused by the preview and the merge', async () => {
    const { a, b } = await two();
    const preview = await previewed(world, owner, a.id, b.id);
    const archived = chartIn(await archive(world, owner, b.id, b.updatedAt));
    expect(statusAndCode(await previewOf(world, owner, a.id, b.id))).toEqual([
      409,
      'patient_not_active',
    ]);
    const res = await mergeOf(world, owner, a.id, {
      otherId: b.id,
      choices: {},
      expectedUpdatedAt: { keep: preview.expectedUpdatedAt.keep, other: archived.updatedAt },
    });
    expect(statusAndCode(res)).toEqual([409, 'patient_not_active']);
  });

  it('a merged chart is refused, as the kept chart and as the other', async () => {
    const { a, b } = await two();
    const c = await registered(world, reception);
    await merged(world, owner, a.id, b.id);
    expect(statusAndCode(await previewOf(world, owner, c.id, b.id))).toEqual([
      409,
      'patient_not_active',
    ]);
    const gone = chartIn(await chartOf(world, owner, b.id));
    const res = await mergeOf(world, owner, b.id, {
      otherId: c.id,
      choices: {},
      expectedUpdatedAt: { keep: gone.updatedAt, other: c.updatedAt },
    });
    expect(statusAndCode(res)).toEqual([409, 'patient_not_active']);
  });
});

describe('stale (criterion 35)', () => {
  it('an edit of either chart since the preview answers 409 `stale`; nothing is merged', async () => {
    const { a, b } = await two();
    const preview = await previewed(world, owner, a.id, b.id);
    clock.advanceBy(1000);
    expect(
      (await edit(world, owner, b.id, { expectedUpdatedAt: b.updatedAt, sex: 'male' })).statusCode,
    ).toBe(200);
    const res = await mergeOf(world, owner, preview.keep.id, {
      otherId: preview.other.id,
      choices: {},
      expectedUpdatedAt: preview.expectedUpdatedAt,
    });
    expect(statusAndCode(res)).toEqual([409, 'stale']);
    expect(chartIn(await chartOf(world, owner, b.id)).state).toBe('active');
    expect(chartIn(await chartOf(world, owner, a.id)).state).toBe('active');
  });
});

describe('concurrent merges (lock order)', () => {
  it('a into b and b into a at once: one merges, the other is refused', async () => {
    const { a, b } = await two();
    const at = { a: a.updatedAt, b: b.updatedAt };
    const [first, second] = await Promise.all([
      mergeOf(world, owner, a.id, {
        otherId: b.id,
        choices: {},
        expectedUpdatedAt: { keep: at.a, other: at.b },
      }),
      mergeOf(world, owner, b.id, {
        otherId: a.id,
        choices: {},
        expectedUpdatedAt: { keep: at.b, other: at.a },
      }),
    ]);
    const statuses = [first.statusCode, second.statusCode].sort();
    expect(statuses).toEqual([200, 409]);
    const states = [
      chartIn(await chartOf(world, owner, a.id)).state,
      chartIn(await chartOf(world, owner, b.id)).state,
    ].sort();
    expect(states).toEqual(['active', 'merged']);
  });

  it('b into a and c into b at once: never both', async () => {
    const { a, b } = await two();
    const c = await registered(world, reception);
    const [first, second] = await Promise.all([
      mergeOf(world, owner, a.id, {
        otherId: b.id,
        choices: {},
        expectedUpdatedAt: { keep: a.updatedAt, other: b.updatedAt },
      }),
      mergeOf(world, owner, b.id, {
        otherId: c.id,
        choices: {},
        expectedUpdatedAt: { keep: b.updatedAt, other: c.updatedAt },
      }),
    ]);
    expect([first.statusCode, second.statusCode].sort()).toEqual([200, 409]);
  });
});

describe('requests the merge does not take', () => {
  it('the same chart twice, or a `keep` that is neither chart, answers 400', async () => {
    const { a, b } = await two();
    const c = await registered(world, reception);
    expect((await previewOf(world, owner, a.id, a.id)).statusCode).toBe(400);
    expect((await previewOf(world, owner, a.id, b.id, c.id)).statusCode).toBe(400);
    const res = await mergeOf(world, owner, a.id, {
      otherId: a.id,
      choices: {},
      expectedUpdatedAt: { keep: a.updatedAt, other: a.updatedAt },
    });
    expect(res.statusCode).toBe(400);
  });

  it('an unknown choice key answers 400', async () => {
    const { a, b } = await two();
    const res = await mergeOf(world, owner, a.id, {
      otherId: b.id,
      choices: { relation: 'other' },
      expectedUpdatedAt: { keep: a.updatedAt, other: b.updatedAt },
    });
    expect(res.statusCode).toBe(400);
  });

  it('reception may not preview or merge (403)', async () => {
    const { a, b } = await two();
    expect((await previewOf(world, reception, a.id, b.id)).statusCode).toBe(403);
    const res = await mergeOf(world, reception, a.id, {
      otherId: b.id,
      choices: {},
      expectedUpdatedAt: { keep: a.updatedAt, other: b.updatedAt },
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('isolation', () => {
  it('a chart of another clinic is not found, as either chart (404)', async () => {
    const ours = await registered(world, reception);
    const theirs = await registered(world, other.owner.cookie);
    expect((await previewOf(world, owner, ours.id, theirs.id)).statusCode).toBe(404);
    expect((await previewOf(world, owner, theirs.id, ours.id)).statusCode).toBe(404);
    for (const [keep, gone] of [
      [ours, theirs],
      [theirs, ours],
    ] as const) {
      const res = await mergeOf(world, owner, keep.id, {
        otherId: gone.id,
        choices: {},
        expectedUpdatedAt: { keep: keep.updatedAt, other: gone.updatedAt },
      });
      expect(res.statusCode).toBe(404);
    }
    expect(chartIn(await chartOf(world, other.owner.cookie, theirs.id)).state).toBe('active');
  });
});

describe('the picker (`forMerge`, `excludeId`)', () => {
  it('leaves out this chart and merged charts; an archived chart only on its exact file number', async () => {
    const familyName = 'المرعشلي';
    const here = await registered(world, reception, { familyName });
    const candidate = await registered(world, reception, { familyName });
    const shelved = await registered(world, reception, { familyName });
    chartIn(await archive(world, owner, shelved.id, shelved.updatedAt));
    const { a, b } = await two();
    await merged(world, owner, a.id, b.id);
    const pick = (term: string) =>
      found(world, owner, term, { forMerge: true, excludeId: here.id });
    const byName = (await pick(familyName)).results.map((r) => r.id);
    expect(byName).toContain(candidate.id);
    expect(byName).not.toContain(here.id);
    expect(byName).not.toContain(shelved.id);
    const byNumber = (await pick(String(shelved.fileNumber))).results;
    expect(byNumber.map((r) => [r.id, r.state])).toEqual([[shelved.id, 'archived']]);
    const byMerged = (await pick(String(b.fileNumber))).results.map((r) => r.id);
    expect(byMerged).not.toContain(b.id);
  });

  it('`forMerge` needs `patients.merge` (403)', async () => {
    const res = await search(world, reception, { term: 'سلمى', forMerge: true });
    expect(res.statusCode).toBe(403);
  });
});
