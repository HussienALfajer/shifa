// «تطبيق المريض» in the clinic's settings (spec A-11b criteria 21, 24, 56; slice A-11b-03):
// `clinic.settings.manage` (the owner; a support session reads). One row for the clinic, saved over the
// version it was read at; the command of the last save answers again without a second one. What is
// kept here holds for papers issued from now on, and says nothing about any patient.
import { Inject, Injectable } from '@nestjs/common';
import {
  PATIENT_APP_DEFAULTS,
  type PatientAppSettings,
  type SavePatientAppRequest,
} from '@shifa/contracts';
import { auditEvent, branch, patientAppSetup, queueScreen, type Tx } from '@shifa/db';
import { and, asc, eq, isNotNull, isNull, notExists, sql } from 'drizzle-orm';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { type AppSetupRow, appSetup, kindsOf, PatientApp } from './patient-app.ts';

const FIELDS = [
  'prescription',
  'sickLeave',
  'medicalReport',
  'referral',
  'nearDefault',
  'selfCheckIn',
] as const;

type Values = Pick<AppSetupRow, (typeof FIELDS)[number]>;

const valuesOf = (row: AppSetupRow | undefined): Values => ({
  ...kindsOf(row),
  nearDefault: row?.nearDefault ?? PATIENT_APP_DEFAULTS.nearDefault,
  selfCheckIn: row?.selfCheckIn ?? PATIENT_APP_DEFAULTS.selfCheckIn,
});

@Injectable()
export class PatientAppSettingsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PatientApp) private readonly app: PatientApp,
  ) {}

  read(scope: RequestScope): Promise<PatientAppSettings> {
    return this.tenants.run(scope, async (tx) => this.#view(tx, await appSetup(tx)));
  }

  save(
    scope: RequestScope,
    { commandId, expectVersion, kinds, nearDefault, selfCheckIn }: SavePatientAppRequest,
    requestId: string,
  ): Promise<PatientAppSettings> {
    const { tenantId, userId } = scope;
    const values: Values = { ...kinds, nearDefault, selfCheckIn };
    return this.tenants.run(scope, async (tx) => {
      const before = await appSetup(tx);
      const now = this.clock.now();
      const set = { ...values, lastCommandId: commandId, updatedBy: userId, updatedAt: now };
      // Of two saves over one version the database lets one through; the other finds no row.
      const [row] =
        expectVersion === 0
          ? await tx
              .insert(patientAppSetup)
              .values({ tenantId, ...set, createdAt: now })
              .onConflictDoNothing()
              .returning()
          : await tx
              .update(patientAppSetup)
              .set({ ...set, version: sql`${patientAppSetup.version} + 1` })
              .where(eq(patientAppSetup.version, expectVersion))
              .returning();
      if (!row) return this.#view(tx, await savedOrStale(tx, commandId, userId));
      const old = valuesOf(before);
      const fields = FIELDS.filter((field) => old[field] !== values[field]);
      await tx.insert(auditEvent).values({
        tenantId,
        actorId: userId,
        targetId: tenantId,
        event: 'clinic.patient_app_changed',
        requestId,
        data: { version: row.version, fields },
      });
      return this.#view(tx, row);
    });
  }

  async #view(tx: Tx, row: AppSetupRow | undefined): Promise<PatientAppSettings> {
    const { nearDefault, selfCheckIn } = valuesOf(row);
    return {
      kinds: kindsOf(row),
      nearDefault,
      selfCheckIn,
      appSince: await this.app.appSince(tx),
      branches: await withoutScreen(tx),
      version: row?.version ?? 0,
    };
  }
}

/** The settings as this very command saved them, or 409 `stale` with who changed them. */
async function savedOrStale(tx: Tx, commandId: string, userId: string): Promise<AppSetupRow> {
  const row = await appSetup(tx);
  if (!row) throw new ApiError(409, 'stale');
  if (row.lastCommandId === commandId && row.updatedBy === userId) return row;
  const names = await namesByUser(tx, [row.updatedBy]);
  throw ApiError.stale({
    updatedAt: row.updatedAt.toISOString(),
    updatedByName: names.get(row.updatedBy) ?? null,
  });
}

/** Active branches with no paired waiting-room screen. */
function withoutScreen(tx: Tx): Promise<{ id: string; name: string }[]> {
  const { branchId, pairedAt, revokedAt } = queueScreen;
  const paired = tx
    .select({ branchId })
    .from(queueScreen)
    .where(and(eq(branchId, branch.id), isNotNull(pairedAt), isNull(revokedAt)));
  return tx
    .select({ id: branch.id, name: branch.name })
    .from(branch)
    .where(and(isNull(branch.archivedAt), notExists(paired)))
    .orderBy(asc(branch.createdAt), asc(branch.id));
}
