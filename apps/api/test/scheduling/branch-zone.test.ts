// A-04 criteria 1, 20, 22 (slice A-04-02; contract rows `GET /branches`, `PATCH /branches/:id` of
// `A04BranchZone`): each branch has an IANA time zone, `Asia/Damascus` by default for new and
// existing branches; the owner changes it in the branch form (400 `validation_failed`, reason
// `time_zone`, for a zone the runtime does not know). `Branch` gains `updatedAt` and the edit an
// optional `expectedUpdatedAt` (409 `stale`). A zone change writes `branch.time_zone_changed`
// with the zone keys only.
import { branch } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import {
  addBranchViaApi,
  errorOf,
  get,
  openBranchLimit,
  patch,
  post,
  schedulingAudit,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let owner: string;

interface BranchBody {
  id: string;
  name: string;
  timeZone: string;
  updatedAt: string;
}

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_23, { clinicType: 'multi_branch' });
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  await openBranchLimit(world, clinic.clinicId);
});

afterAll(async () => {
  await world.app.app.close();
});

async function branches(): Promise<BranchBody[]> {
  const res = await get(world.app, '/branches', owner);
  expect(res.statusCode).toBe(200);
  const body = res.json<{ active: BranchBody[]; archived: BranchBody[] }>();
  return [...body.active, ...body.archived];
}

describe('the default zone', () => {
  it('the clinic’s first branch and a new one are in Asia/Damascus', async () => {
    const main = (await branches()).find((b) => b.id === clinic.branchId);
    expect(main).toMatchObject({ timeZone: 'Asia/Damascus' });
    expect(Date.parse(main?.updatedAt ?? '')).not.toBeNaN();
    const added = await addBranchViaApi(world.app, owner, 'فرع اعزاز');
    expect(added.timeZone).toBe('Asia/Damascus');
  });

  it('a branch written without a zone (as before this slice) reads Asia/Damascus', async () => {
    const [row] = await superuserDb(workerDatabaseName())
      .select({ timeZone: branch.timeZone })
      .from(branch)
      .where(eq(branch.id, clinic.branchId));
    expect(row?.timeZone).toBe('Asia/Damascus');
  });

  it('a new branch may be created in another zone', async () => {
    const res = await post(
      world.app,
      '/branches',
      { name: 'فرع برلين', timeZone: 'Europe/Berlin' },
      owner,
    );
    expect(res.statusCode, res.body).toBe(201);
    expect(res.json<BranchBody>().timeZone).toBe('Europe/Berlin');
  });
});

describe('changing the zone', () => {
  it('saves a known zone, audits the keys only', async () => {
    const b = await addBranchViaApi(world.app, owner, 'فرع المنطقة');
    const before = (await schedulingAudit(clinic.clinicId)).length;
    const res = await patch(
      world.app,
      `/branches/${b.id}`,
      { timeZone: 'Europe/Istanbul', expectedUpdatedAt: b.updatedAt },
      owner,
    );
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json<BranchBody>();
    expect(body.timeZone).toBe('Europe/Istanbul');
    expect(Date.parse(body.updatedAt)).toBeGreaterThanOrEqual(Date.parse(b.updatedAt));
    const rows = (await schedulingAudit(clinic.clinicId)).slice(before);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      event: 'branch.time_zone_changed',
      targetId: b.id,
      data: { from: 'Asia/Damascus', to: 'Europe/Istanbul' },
    });
  });

  it('the same zone again changes nothing and writes no row', async () => {
    const b = await addBranchViaApi(world.app, owner, 'فرع ثابت');
    const before = (await schedulingAudit(clinic.clinicId)).length;
    const res = await patch(world.app, `/branches/${b.id}`, { timeZone: 'Asia/Damascus' }, owner);
    expect(res.statusCode).toBe(200);
    expect((await schedulingAudit(clinic.clinicId)).length).toBe(before);
  });

  it('an unknown zone is 400 validation_failed with the reason time_zone', async () => {
    for (const timeZone of ['Asia/Aleppo', 'damascus', 'GMT+3:00']) {
      const res = await patch(world.app, `/branches/${clinic.branchId}`, { timeZone }, owner);
      expect(res.statusCode, timeZone).toBe(400);
      expect(errorOf(res)).toMatchObject({
        code: 'validation_failed',
        details: [{ path: 'body.timeZone', code: 'custom', reason: 'time_zone' }],
      });
    }
  });

  it('a stale expectedUpdatedAt is 409 stale; without it the edit saves (A-01b form)', async () => {
    const b = await addBranchViaApi(world.app, owner, 'فرع التزامن');
    const first = await patch(
      world.app,
      `/branches/${b.id}`,
      { name: 'فرع التزامن ١', expectedUpdatedAt: b.updatedAt },
      owner,
    );
    expect(first.statusCode).toBe(200);
    const stale = await patch(
      world.app,
      `/branches/${b.id}`,
      { timeZone: 'Asia/Riyadh', expectedUpdatedAt: b.updatedAt },
      owner,
    );
    expect(stale.statusCode).toBe(409);
    expect(errorOf(stale)).toMatchObject({
      code: 'stale',
      stale: { updatedAt: first.json<BranchBody>().updatedAt, updatedByName: 'مالك تجريبي' },
    });
    const free = await patch(world.app, `/branches/${b.id}`, { timeZone: 'Asia/Riyadh' }, owner);
    expect(free.statusCode).toBe(200);
    expect(free.json<BranchBody>().timeZone).toBe('Asia/Riyadh');
  });
});
