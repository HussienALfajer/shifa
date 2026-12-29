// A-03 criterion 23 (A-03-07; contract rows `GET /auth/session` `permissions[]` and the summary's
// `allowed`): the session carries the member's effective permission keys in the active clinic,
// sensitive overrides applied; each summary says what this member may do with this chart, for its
// state and the session (a support session: only the read log).
import { PatientChart, SessionView } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import {
  activeMember,
  type Clinic,
  get,
  post,
  type TeamWorld,
  teamWorld,
  useMemberLink,
} from '../team/support.ts';
import { supportTabOn } from './reads-support.ts';
import { archive, type ChartBody, chartOf, registered } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
type Member = Awaited<ReturnType<typeof activeMember>>;
let reception: Member;
let accountant: Member;
let doctor: Member;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_23);
  clinic = await world.clinic();
  reception = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
  accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
  doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
});

afterAll(async () => {
  await world.app.app.close();
});

const sessionOf = async (cookie: string) =>
  SessionView.parse((await get(world.app, '/auth/session', cookie)).json());

describe('`permissions[]` in the session', () => {
  it('lists each role’s effective keys, sorted', async () => {
    expect((await sessionOf(accountant.cookie)).permissions).toEqual([
      // A-04-05: the accountant reads appointments.
      'appointments.view',
      // A-06-02: the accountant's billing keys (spec A-06 Permissions).
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.view',
      'billing.void',
      'clinic.capabilities.view',
      // A-12-03: the doctors' statements, read and paid.
      'commissions.pay',
      'commissions.view',
      // B-02-02: a dental plan without the notes, to charge what was accepted.
      'dental.plans.view',
      // A-07-08: every role sends files for its own purposes (here a receipt's photo).
      'files.use',
      'patients.view',
      // A-05-02: the accountant reads the day's queues.
      'queue.view',
      // A-12-02: the clinic's money reports; A-12-03: as files.
      'reports.export',
      'reports.finance',
    ]);
    const owner = (await sessionOf(clinic.owner.cookie)).permissions;
    expect(owner).toContain('patients.read_log.view');
    expect(owner).toContain('clinic.settings.manage');
    expect([...owner].sort()).toEqual(owner);
    expect((await sessionOf(reception.cookie)).permissions).toContain('patients.manage');
  });

  it('applies a member’s sensitive override', async () => {
    expect((await sessionOf(doctor.cookie)).permissions).toContain('clinical.notes.view');
    const res = await post(
      world.app,
      '/team/members',
      {
        name: 'د. ليلى',
        phone: world.phone(),
        roles: [{ role: 'doctor', branchId: null }],
        permissions: [{ key: 'clinical.notes.view', granted: false }],
      },
      clinic.owner.cookie,
    );
    expect(res.statusCode, res.body).toBe(201);
    const cookie = await useMemberLink(world.app, res.json<{ link: { url: string } }>().link.url);
    const keys = (await sessionOf(cookie)).permissions;
    expect(keys).not.toContain('clinical.notes.view');
    expect(keys).toContain('patients.manage');
  });

  it('is empty for a super admin without a clinic', async () => {
    expect((await sessionOf(world.admin.cookie)).permissions).toEqual([]);
  });
});

describe('`allowed` on the summary', () => {
  let chart: ChartBody;

  beforeAll(async () => {
    chart = await registered(world, reception.cookie);
  });

  const allowedOf = async (cookie: string, id = chart.id) => {
    const res = await chartOf(world, cookie, id);
    expect(res.statusCode, res.body).toBe(200);
    return PatientChart.parse(res.json()).allowed;
  };

  it('per role on an active chart', async () => {
    expect(await allowedOf(clinic.owner.cookie)).toEqual({
      edit: true,
      archive: true,
      restore: false,
      merge: true,
      readLog: true,
    });
    const reader = { edit: true, archive: false, restore: false, merge: false, readLog: false };
    expect(await allowedOf(reception.cookie)).toEqual(reader);
    expect(await allowedOf(doctor.cookie)).toEqual(reader);
    expect(await allowedOf(accountant.cookie)).toEqual({ ...reader, edit: false });
  });

  it('on an archived chart: restore only (and the log) for the owner; nothing to edit', async () => {
    const archived = await registered(world, reception.cookie);
    const res = await archive(world, clinic.owner.cookie, archived.id, archived.updatedAt);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<{ allowed: unknown }>().allowed).toEqual({
      edit: false,
      archive: false,
      restore: true,
      merge: false,
      readLog: true,
    });
    expect((await allowedOf(reception.cookie, archived.id)).edit).toBe(false);
  });

  it('in a support session: only the read log', async () => {
    const { tab } = await supportTabOn(world, clinic);
    expect(await allowedOf(tab)).toEqual({
      edit: false,
      archive: false,
      restore: false,
      merge: false,
      readLog: true,
    });
    const session = await sessionOf(tab);
    expect(session.permissions).toContain('patients.read_log.view');
  });
});
