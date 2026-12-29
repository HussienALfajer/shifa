// A-01b criteria 6, 7: the permission catalogue (keys with a sensitive flag) injected at
// start-up, the A-01 keys and their default grants, unknown keys refused at start-up (routes and
// grants), and effective grants = role grants ± the member's overrides, overrides counting only
// for sensitive keys and only where the member holds a role.
import { Controller, Get } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { RequirePermission } from '../../src/access/decorators.ts';
import {
  assertGrantsKnown,
  PermissionCatalogue,
  type PermissionKey,
  PRODUCTION_PERMISSIONS,
  UnknownPermissionError,
} from '../../src/access/permissions.ts';
import { isGranted } from '../../src/access/principal.ts';
import { PRODUCTION_GRANTS, ROLES } from '../../src/access/roles.ts';
import { Contract } from '../../src/platform/contract/index.ts';
import { buildTestApp, offlineDb, testContract } from '../support.ts';
import {
  BRANCH_1,
  BRANCH_2,
  HeaderAuthAdapter,
  headersFor,
  ProbeController,
  principalFor,
  TENANT_A,
  TEST_GRANTS,
  TEST_PERMISSIONS,
} from './probe.ts';

const NOTES = 'clinical.notes.view' as PermissionKey;
const MANAGE = 'members.manage' as PermissionKey;
const production = new PermissionCatalogue(PRODUCTION_PERMISSIONS);
const tenantScope = { tenantId: TENANT_A, branchId: null };

describe('the A-01 catalogue and grants', () => {
  it('lists the keys; clinical.notes.view and appointments.overbook are sensitive', () => {
    expect(PRODUCTION_PERMISSIONS.map((p) => [p.key, p.sensitive])).toEqual([
      ['members.view', false],
      ['members.manage', false],
      ['branches.manage', false],
      ['clinic.settings.manage', false],
      ['clinical.notes.view', true],
      // A-02-03
      ['clinic.capabilities.view', false],
      // A-02-05 (PLT-46): reserved, granted to nobody
      ['support.elevate', false],
      // A-03-02: charts (spec A-03 Permissions)
      ['patients.view', false],
      ['patients.manage', false],
      ['patients.archive', false],
      ['patients.merge', false],
      ['patients.fields.manage', false],
      ['patients.read_log.view', false],
      // A-04-02: scheduling setup (owner) and booking (every role but the accountant)
      ['scheduling.setup.manage', false],
      ['appointments.manage', false],
      // A-04-03: every doctor's hours (owner, receptionist) and one's own (owner, doctor)
      ['schedules.manage', false],
      ['schedules.manage_own', false],
      // A-04-04: «حجز إضافي», sensitive (owner and doctor by default, switchable per member)
      ['appointments.overbook', true],
      // A-04-05: reading appointments (every clinic role; a doctor their own)
      ['appointments.view', false],
      // A-05-02: the day's queues (spec A-05 Permissions)
      ['queue.view', false],
      ['queue.manage', false],
      ['queue.call', false],
      ['queue.setup.manage', false],
      ['queue.offline', false],
      // A-06-02: billing (spec A-06 Permissions)
      ['billing.view', false],
      ['billing.charge', true],
      ['billing.cash.session', true],
      ['billing.rates.manage', true],
      ['billing.rates.override', true],
      ['billing.discount.above_limit', true],
      ['billing.refund', true],
      ['billing.void', true],
      ['billing.cash.approve', false],
      ['billing.setup.manage', false],
      // A-07-02: the clinical record (spec A-07 Permissions)
      ['clinical.intake.write', false],
      ['clinical.notes.write', false],
      ['clinical.attachments.upload', false],
      ['clinical.setup.manage', false],
      // A-07-08: sending and opening files (every clinic role; the purpose is checked in the handler)
      ['files.use', false],
      // A-08-02: printing issued prescriptions and reports (OD-261), switchable per member
      ['clinical.documents.print', true],
      // A-11b-03: choosing what the patient sees in the app (spec A-11b Permissions)
      ['clinical.release', true],
      // B-01-02: recording on the dental chart for its dentist (OD-331); of no role
      ['dental.chart.assist', true],
      // B-02-02: a plan at reception, and what the patient says of it (spec B-02a Permissions)
      ['dental.plans.view', false],
      ['dental.plans.accept', false],
      // A-11a-02: the public page (owner); the online rules (a doctor their own)
      ['public.page.manage', false],
      ['booking.online.manage', false],
      // A-11a-04: answering online requests and joining the charts they made
      ['booking.requests.decide', false],
      // A-09-02: messages and a patient's phone at reception (spec A-09 Permissions)
      ['messages.view', false],
      ['messages.send', false],
      ['messages.setup.manage', true],
      ['patients.phone.verify', true],
      // A-11b-04: linking a chart to a patient's app, and undoing it (owner and reception)
      ['patients.app_links.manage', true],
      // A-12-02: the clinic's money reports, switchable per member, and the visit reports
      ['reports.finance', true],
      ['reports.activity', false],
      // A-12-03: a report as a file, the doctors' statements and their payments
      ['reports.export', true],
      ['commissions.view', false],
      ['commissions.approve', false],
      ['commissions.pay', true],
      ['commissions.own', false],
      ['commissions.own_live', true],
      ['clinic.export', false],
    ]);
  });

  it('grants the owner the management keys; notes to doctor and assistant only', () => {
    expect([...PRODUCTION_GRANTS.owner].sort()).toEqual([
      'appointments.manage',
      'appointments.overbook',
      'appointments.view',
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.setup.manage',
      'billing.view',
      'billing.void',
      'booking.online.manage',
      'booking.requests.decide',
      'branches.manage',
      'clinic.capabilities.view',
      'clinic.export',
      'clinic.settings.manage',
      'clinical.setup.manage',
      'commissions.approve',
      'commissions.pay',
      'commissions.view',
      'dental.plans.accept',
      'dental.plans.view',
      'files.use',
      'members.manage',
      'members.view',
      'messages.send',
      'messages.setup.manage',
      'messages.view',
      'patients.app_links.manage',
      'patients.archive',
      'patients.fields.manage',
      'patients.manage',
      'patients.merge',
      'patients.phone.verify',
      'patients.read_log.view',
      'patients.view',
      'public.page.manage',
      'queue.call',
      'queue.manage',
      'queue.offline',
      'queue.setup.manage',
      'queue.view',
      'reports.activity',
      'reports.export',
      'reports.finance',
      'schedules.manage',
      'schedules.manage_own',
      'scheduling.setup.manage',
    ]);
    // A-03-02 (spec A-03 Permissions): every clinic role views charts; all but the accountant
    // register and edit them; archive, merge, fields and the read log are the owner's. A-04-02:
    // all but the accountant book (appointments.manage). A-04-03: a doctor sets their own hours,
    // the receptionist every doctor's.
    // A-07-02: a doctor alone writes the note and signs; vitals and history with the assistant;
    // reception attaches a file without reading the record.
    const intake = ['clinical.intake.write', 'clinical.attachments.upload'];
    const capabilities = 'clinic.capabilities.view';
    // A-04-05: every clinic role reads appointments (appointments.view).
    const charts = ['patients.view', 'patients.manage', 'appointments.view', 'appointments.manage'];
    // A-04-04: the owner and the doctor overbook by default (sensitive, switchable).
    // A-05-02 (spec A-05 Permissions): every clinic role reads the queues; all but the accountant
    // move and call in them (a doctor their own); offline reception for the desk roles.
    const queue = ['queue.view', 'queue.manage', 'queue.call'];
    expect(PRODUCTION_GRANTS.doctor).toEqual([
      'clinical.notes.view',
      'clinical.notes.write',
      ...intake,
      capabilities,
      ...charts,
      'appointments.overbook',
      'schedules.manage_own',
      ...queue,
      'billing.view',
      'billing.charge',
      'clinical.documents.print',
      'clinical.release',
      'files.use',
      'booking.online.manage',
      // A-09-02: all but the accountant see how messages stand
      'messages.view',
      // A-12-02: the visit reports of their own patients.
      'reports.activity',
      // A-12-03: their own approved statements; nobody has the open month by their role.
      'commissions.own',
      // B-02-02: what the patient says of an offered plan (spec B-02a Permissions).
      'dental.plans.accept',
    ]);
    expect(PRODUCTION_GRANTS.assistant).toEqual([
      'clinical.notes.view',
      ...intake,
      capabilities,
      ...charts,
      ...queue,
      'queue.offline',
      'clinical.documents.print',
      'files.use',
      'messages.view',
    ]);
    // A-02-03: every clinic role reads what its clinic may use; a super admin never does.
    expect(PRODUCTION_GRANTS.receptionist).toEqual([
      'clinic.capabilities.view',
      ...charts,
      'schedules.manage',
      ...queue,
      'queue.offline',
      'billing.view',
      'billing.charge',
      'billing.cash.session',
      'clinical.attachments.upload',
      'files.use',
      'booking.online.manage',
      'booking.requests.decide',
      // A-09-02: reception sends messages by hand and verifies a patient's phone
      'messages.view',
      'messages.send',
      'patients.phone.verify',
      'patients.app_links.manage',
      // B-02-02: a plan without the notes, and the patient's answer.
      'dental.plans.view',
      'dental.plans.accept',
    ]);
    // A-06-02: billing to every role but the assistant (spec A-06 Permissions).
    expect(PRODUCTION_GRANTS.accountant).toEqual([
      'clinic.capabilities.view',
      'patients.view',
      'appointments.view',
      'queue.view',
      'billing.view',
      'billing.charge',
      'billing.cash.session',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.discount.above_limit',
      'billing.refund',
      'billing.void',
      'billing.cash.approve',
      'files.use',
      'reports.finance',
      'reports.export',
      // A-12-03: the statements to read and pay; approving them is the owner's.
      'commissions.view',
      'commissions.pay',
      'dental.plans.view',
    ]);
    expect(PRODUCTION_GRANTS.platform_admin).toEqual([]);
  });

  it('the production grants name catalogue keys only', () => {
    expect(() => {
      assertGrantsKnown(production, PRODUCTION_GRANTS);
    }).not.toThrow();
  });
});

describe('unknown keys', () => {
  it('a catalogue refuses a duplicate or malformed key', () => {
    expect(
      () =>
        new PermissionCatalogue([
          { key: 'a.b', sensitive: false },
          { key: 'a.b', sensitive: true },
        ]),
    ).toThrow();
    expect(() => new PermissionCatalogue([{ key: 'NotAKey', sensitive: false }])).toThrow();
  });

  it('grants naming an unknown key are refused', () => {
    const grants = Object.fromEntries(ROLES.map((r) => [r, []])) as unknown as Record<
      string,
      string[]
    >;
    grants['doctor'] = ['made.up'];
    expect(() => {
      assertGrantsKnown(production, grants);
    }).toThrow(UnknownPermissionError);
  });

  it('the app refuses to start with a route on an unknown key', async () => {
    @Controller('__unknown')
    class UnknownKeyController {
      @RequirePermission('made.up' as PermissionKey)
      @Contract(testContract('GET', '/__unknown'))
      @Get()
      handler(): { ok: true } {
        return { ok: true };
      }
    }
    await expect(
      buildTestApp({ db: offlineDb(), controllers: [UnknownKeyController] }),
    ).rejects.toThrow(/made\.up/);
  });

  it('the app refuses to start with grants on an unknown key', async () => {
    // TEST_GRANTS without TEST_PERMISSIONS: the test keys are not in the catalogue.
    await expect(
      buildTestApp({
        db: offlineDb(),
        controllers: [ProbeController],
        auth: new HeaderAuthAdapter(),
        grants: TEST_GRANTS,
      }),
    ).rejects.toThrow(UnknownPermissionError);
  });
});

describe('effective grants = role grants ± overrides', () => {
  it('an override switches a sensitive key off and on', () => {
    const off = principalFor('doctor', { overrides: [{ key: NOTES, granted: false }] });
    expect(
      isGranted(principalFor('doctor'), NOTES, tenantScope, PRODUCTION_GRANTS, production),
    ).toBe(true);
    expect(isGranted(off, NOTES, tenantScope, PRODUCTION_GRANTS, production)).toBe(false);
    const on = principalFor('receptionist', { overrides: [{ key: NOTES, granted: true }] });
    expect(isGranted(on, NOTES, tenantScope, PRODUCTION_GRANTS, production)).toBe(true);
  });

  it('an override of a non-sensitive key is ignored', () => {
    const forged = principalFor('doctor', { overrides: [{ key: MANAGE, granted: true }] });
    expect(isGranted(forged, MANAGE, tenantScope, PRODUCTION_GRANTS, production)).toBe(false);
    const removed = principalFor('owner', { overrides: [{ key: MANAGE, granted: false }] });
    expect(isGranted(removed, MANAGE, tenantScope, PRODUCTION_GRANTS, production)).toBe(true);
  });

  it('an override grants nothing where the member holds no role', () => {
    const branchOnly = principalFor('receptionist', {
      branchId: BRANCH_2,
      roles: [{ role: 'receptionist', tenantId: TENANT_A, branchId: BRANCH_1 }],
      overrides: [{ key: NOTES, granted: true }],
    });
    const at = (branchId: string) => ({ tenantId: TENANT_A, branchId });
    expect(isGranted(branchOnly, NOTES, at(BRANCH_1), PRODUCTION_GRANTS, production)).toBe(true);
    expect(isGranted(branchOnly, NOTES, at(BRANCH_2), PRODUCTION_GRANTS, production)).toBe(false);
    const superAdmin = principalFor('platform_admin', {
      overrides: [{ key: NOTES, granted: true }],
    });
    expect(isGranted(superAdmin, NOTES, tenantScope, PRODUCTION_GRANTS, production)).toBe(false);
  });

  it('the guard applies overrides per request (toggle on and off)', async () => {
    const app = await buildTestApp({
      db: offlineDb(),
      controllers: [ProbeController],
      auth: new HeaderAuthAdapter(),
      grants: TEST_GRANTS,
      permissions: TEST_PERMISSIONS,
    });
    try {
      const call = (principal: ReturnType<typeof principalFor>) =>
        app.app.inject({ method: 'GET', url: '/__probe/notes', headers: headersFor(principal) });
      expect((await call(principalFor('doctor'))).statusCode).toBe(200);
      const off = principalFor('doctor', { overrides: [{ key: NOTES, granted: false }] });
      expect((await call(off)).statusCode).toBe(403);
      expect((await call(principalFor('receptionist'))).statusCode).toBe(403);
      const on = principalFor('receptionist', { overrides: [{ key: NOTES, granted: true }] });
      expect((await call(on)).statusCode).toBe(200);
    } finally {
      await app.app.close();
    }
  });
});
