// A chart's registration inside the caller's transaction (spec A-03 criteria 1–3, 7, 9, 10, 16,
// 17; slices A-03-02, A-03-04, A-03-06; A-05-03 registers a walk-in's new chart with its
// appointment in one transaction). The clinic's next file number, the relation on the phone, the
// treating doctors (a doctor who registers is added) and the custom field values, with the
// duplicate check of the candidates acknowledged; audit `patient.created` (the chart's id and field
// keys only). The same client id and body again returns the stored chart and takes no number;
// another body, or another member, under that id answers 409 `patient_id_taken`.

import { NotFoundException } from '@nestjs/common';
import {
  type CreatePatientRequest,
  cleanPatientNamePart,
  type PatientChart,
} from '@shifa/contracts';
import { patient, type Tx } from '@shifa/db';
import type { PermissionCheck, Principal, RequestScope } from '../../access/index.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { birthOf, damascusToday } from './birth.ts';
import { audit, optionalPart, optionalPhone, phoneAt, previousOf } from './chart-input.ts';
import {
  CHART_KEY,
  type ChartReader,
  type ChartRow,
  findChart,
  type MemberAccess,
  nextStamp,
  readerIn,
  registeringBranch,
  requestHash,
  takeFileNumber,
  violates,
} from './charts.ts';
import { registeringDoctor, setTreatingDoctors } from './doctors.ts';
import { acknowledgedCandidates, duplicateQuery, findCandidates } from './duplicates.ts';
import { relationOn } from './family.ts';
import { loadFields, purgeExpired } from './fields/field-store.ts';
import { planFieldValues, writeFieldValues } from './fields/field-values.ts';
import { rolesInScope } from './fields/fields.controller.ts';
import { writeNameKey } from './name-keys.ts';
import { SEES_ALL } from './visibility.ts';

/** The custom field keys written, as audit data (none: no entry). */
const fieldData = (keys: readonly string[]) => (keys.length > 0 ? { fields: keys } : {});

/** The duplicate check of a chart's identity as it will be saved. */
export function savedQuery(
  chart: Pick<
    ChartRow,
    'id' | 'givenName' | 'fatherName' | 'familyName' | 'contactPhone' | 'birthDate'
  >,
) {
  return duplicateQuery(
    {
      givenName: chart.givenName,
      fatherName: chart.fatherName,
      familyName: chart.familyName,
      contactPhone: chart.contactPhone,
      birthDate: chart.birthDate,
      excludeId: chart.id,
    },
    chart.birthDate,
  );
}

/**
 * A stored chart under the request's id is a replay only for the member who registered it with
 * the same body (security review M1: the hash covers `fields`); 409 `patient_id_taken` otherwise.
 */
export function assertReplay(row: ChartRow, scope: { userId: string }, hash: string): void {
  if (row.createdBy !== scope.userId || row.createHash !== hash) {
    throw new ApiError(409, 'patient_id_taken');
  }
}

export interface Registered {
  row: ChartRow;
  reader: ChartReader;
  /** False when the id held this member's same registration already (a replay). */
  created: boolean;
  /** The probable duplicates registered anyway (every candidate, hidden ones too). */
  candidates: string[];
}

/** Registers the chart in `tx` (or finds the same registration made before). */
export async function registerChart(
  tx: Tx,
  scope: RequestScope,
  access: MemberAccess,
  input: CreatePatientRequest,
  now: Date,
  requestId: string,
  /** The chart replay hash's key (identity's ChartHashKey; A-05-08). */
  hashKey: Buffer,
  /**
   * `refuse`: candidates not acknowledged answer 409 `possible_duplicate` (criteria 7, 11);
   * `flag`: a registration made offline is never refused (the patient is in the clinic now): its
   * candidates are returned for the owner's flags (A-05-09, OD-179).
   */
  duplicates: 'refuse' | 'flag' = 'refuse',
  /** A short registration: required custom fields wait for the full form (audit PAT-03). */
  quick = input.quick === true,
): Promise<Registered> {
  const contactPhone = phoneAt(input.contactPhone, 'body.contactPhone');
  const secondPhone = optionalPhone(input.secondPhone, 'body.secondPhone') ?? null;
  const birth = birthOf(input, damascusToday({ now: () => now }));
  if (!birth) throw new RequestValidationError([{ path: 'body.birthDate', code: 'custom' }]);
  const hash = requestHash(hashKey, input);
  const reader = await readerIn(tx, scope, access, now);
  // Any chart with this id, seen or not: the id is taken either way.
  const existing = await findChart(tx, input.id, SEES_ALL);
  if (existing) {
    assertReplay(existing, scope, hash);
    return { row: existing, reader, created: false, candidates: [] };
  }
  const identity = {
    id: input.id,
    givenName: cleanPatientNamePart(input.givenName),
    fatherName: optionalPart(input.fatherName) ?? null,
    familyName: optionalPart(input.familyName) ?? null,
    contactPhone,
    birthDate: birth.birthDate,
  };
  await purgeExpired(tx, scope.tenantId, now, requestId);
  const fields = await loadFields(tx, now);
  const missing = quick ? 'defer' : 'refuse';
  const values = await planFieldValues(tx, access.roles, null, fields, input.fields, missing);
  const relation = await relationOn(tx, scope.tenantId, contactPhone, input.id, {
    requested: input.relation,
    samePhone: false,
  });
  const anyway =
    duplicates === 'flag'
      ? (await findCandidates(tx, savedQuery(identity))).map((c) => c.row.id)
      : await acknowledgedCandidates(
          tx,
          savedQuery(identity),
          input.acknowledgedCandidateIds,
          reader.viewer,
        );
  const fileNumber = await takeFileNumber(tx, scope.tenantId);
  const at = nextStamp(now);
  const [row] = await tx
    .insert(patient)
    .values({
      ...identity,
      tenantId: scope.tenantId,
      fileNumber,
      previousFileNumber: previousOf(input.previousFileNumber) ?? null,
      motherName: optionalPart(input.motherName) ?? null,
      secondPhone,
      sex: input.sex,
      birthDateEstimated: birth.estimated,
      relation,
      registeredBranchId: await registeringBranch(tx, scope.branchId),
      createHash: hash,
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: at,
      updatedAt: at,
    })
    .returning();
  if (!row) throw new Error('chart not written');
  await writeNameKey(tx, row);
  const writer = { tenantId: scope.tenantId, userId: scope.userId, at };
  const written = await writeFieldValues(tx, writer, row.id, values);
  const doctor = await registeringDoctor(tx, scope.userId);
  await setTreatingDoctors(tx, scope, row.id, [
    ...(input.treatingDoctorIds ?? []),
    ...(doctor ? [doctor] : []),
  ]);
  await audit(tx, scope, 'patient.created', row.id, requestId, fieldData(written));
  if (anyway.length > 0 && duplicates === 'refuse') {
    await audit(tx, scope, 'patient.duplicate_registered', row.id, requestId, {
      candidateIds: anyway,
    });
  }
  return { row, reader, created: true, candidates: anyway };
}

/** The chart's id and file number, as the walk-in's answer names it (A-05-03). */
export type RegisteredRef = Pick<PatientChart, 'id' | 'fileNumber'>;

/** What the member may do with charts, as the patients routes see it (their roles in scope). */
export function memberAccessOf(
  permissions: PermissionCheck,
  principal: Principal,
  scope: RequestScope,
): MemberAccess {
  return {
    roles: rolesInScope(principal, scope),
    holds: {
      manage: permissions.holds(principal, 'patients.manage'),
      archive: permissions.holds(principal, 'patients.archive'),
      merge: permissions.holds(principal, 'patients.merge'),
      readLog: permissions.holds(principal, 'patients.read_log.view'),
      requests: permissions.holds(principal, 'booking.requests.decide'),
    },
    grantId: principal.support?.grantId ?? null,
  };
}

/** A walk-in's chart (A-05-03): registered now, or an active chart the member sees (404). */
export async function walkInChart(
  tx: Tx,
  scope: RequestScope,
  access: MemberAccess,
  chart: { patientId: string } | { newPatient: CreatePatientRequest },
  now: Date,
  requestId: string,
  hashKey: Buffer,
): Promise<RegisteredRef> {
  let id: string;
  if ('newPatient' in chart) {
    const done = await registerChart(
      tx,
      scope,
      access,
      chart.newPatient,
      now,
      requestId,
      hashKey,
      'refuse',
      true,
    );
    if (done.created) return { id: done.row.id, fileNumber: done.row.fileNumber };
    // The same registration made before: the chart as it is now (security review N2).
    id = done.row.id;
  } else {
    id = chart.patientId;
  }
  const reader = await readerIn(tx, scope, access, now);
  const row = await findChart(tx, id, reader.viewer);
  if (row?.state !== 'active') throw new NotFoundException();
  return { id: row.id, fileNumber: row.fileNumber };
}

/** A chart's client id taken by a registration at the same moment (23505 on its key). */
export const isChartIdTaken = (err: unknown): boolean => violates(err, CHART_KEY);
