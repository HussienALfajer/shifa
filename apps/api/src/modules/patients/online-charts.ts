// The charts of people who book online (spec A-11a criteria 20, 26, 40; slice A-11a-04), in the
// caller's transaction (RLS). A person's first booking makes a chart with what they typed and the
// phone they proved; whether it looks like another chart is for the clinic's eyes, never an answer
// to the patient. Nothing here names a member: a patient made the chart.
import type { ComparedChart } from '@shifa/contracts';
import { patientDisplayName } from '@shifa/contracts';
import { onlineChart, patient, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { Birth } from './birth.ts';
import { joinTreatingDoctor } from './booking.ts';
import { audit } from './chart-input.ts';
import { type ChartRow, findChart, nextStamp, requestHash, takeFileNumber } from './charts.ts';
import { type Candidate, findCandidates } from './duplicates.ts';
import { relationOn } from './family.ts';
import { writeNameKey } from './name-keys.ts';
import { chartNoShows } from './no-shows.ts';
import { savedQuery } from './register.ts';
import { SEES_ALL } from './visibility.ts';

/** Who books, as they typed it. */
export interface OnlinePerson {
  givenName: string;
  fatherName: string | null;
  familyName: string;
  sex: 'male' | 'female';
  birth: Birth;
  /** The account's proven number. */
  phoneE164: string;
}

/** The charts a person typed online looks like, those on their own phone first. */
export function alikeOnline(tx: Tx, id: string, person: OnlinePerson): Promise<Candidate[]> {
  return findCandidates(
    tx,
    savedQuery({
      id,
      givenName: person.givenName,
      fatherName: person.fatherName,
      familyName: person.familyName,
      contactPhone: person.phoneE164,
      birthDate: person.birth.birthDate,
    }),
  );
}

/**
 * Whether the clinic takes no online booking of them (criterion 26): a chart on the same phone with
 * the same given name is the same person until reception says otherwise.
 */
export const isBlockedAlike = (alike: readonly Candidate[]): boolean =>
  alike.some(
    ({ row, reason }) => reason === 'same_phone_similar_name' && row.onlineBlockedAt !== null,
  );

/** The new chart; `similarId` the active chart it looks like most, for reception. */
export async function registerOnlineChart(
  tx: Tx,
  scope: RequestScope,
  of: {
    id: string;
    person: OnlinePerson;
    alike: readonly Candidate[];
    branchId: string;
    doctorId: string;
    hashKey: Buffer;
    now: Date;
    requestId: string;
  },
): Promise<{ similarId: string | null }> {
  const { id, person, requestId } = of;
  const { tenantId } = scope;
  const { birth, phoneE164: contactPhone, ...name } = person;
  const relation = await relationOn(tx, tenantId, contactPhone, id, {
    requested: undefined,
    samePhone: false,
  });
  const at = nextStamp(of.now);
  const [row] = await tx
    .insert(patient)
    .values({
      ...name,
      id,
      tenantId,
      contactPhone,
      birthDate: birth.birthDate,
      birthDateEstimated: birth.estimated,
      fileNumber: await takeFileNumber(tx, tenantId),
      relation,
      registeredBranchId: of.branchId,
      createHash: requestHash(of.hashKey, { id, ...name, contactPhone, ...birth }),
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: at,
      updatedAt: at,
    })
    .returning();
  if (!row) throw new Error('chart not written');
  await writeNameKey(tx, row);
  await audit(tx, scope, 'patient.created', id, requestId);
  await joinTreatingDoctor(tx, scope, id, of.doctorId, requestId);
  return { similarId: of.alike.find((c) => c.row.state === 'active')?.row.id ?? null };
}

/** What a booking asks of the chart a person is linked to. */
export interface LinkedChart {
  id: string;
  active: boolean;
  contactPhone: string;
  blocked: boolean;
}

export async function linkedChart(tx: Tx, id: string, lock = false): Promise<LinkedChart | null> {
  const row = await findChart(tx, id, SEES_ALL, { lock });
  return row
    ? {
        id,
        active: row.state === 'active',
        contactPhone: row.contactPhone,
        blocked: row.onlineBlockedAt !== null,
      }
    : null;
}

/** Whether online booking made the chart («من الإنترنت»). */
export async function madeOnline(tx: Tx, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: onlineChart.patientId })
    .from(onlineChart)
    .where(eq(onlineChart.patientId, id));
  return row !== undefined;
}

/**
 * The chart each of these looks like, while nobody has said whether they are one person: both are
 * active, so neither was archived, merged or joined since.
 */
export async function similarCharts(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, { patientId: string; fileNumber: number }>> {
  const distinct = [...new Set(ids)];
  if (distinct.length === 0) return new Map();
  const rows = await tx
    .select({ id: onlineChart.patientId, similarId: onlineChart.similarId })
    .from(onlineChart)
    .innerJoin(patient, eq(patient.id, onlineChart.patientId))
    .where(
      and(
        inArray(onlineChart.patientId, distinct),
        isNull(onlineChart.answer),
        eq(patient.state, 'active'),
      ),
    );
  const others = rows.flatMap((r) => (r.similarId === null ? [] : [r.similarId]));
  if (others.length === 0) return new Map();
  const charts = await tx
    .select({ id: patient.id, fileNumber: patient.fileNumber })
    .from(patient)
    .where(and(inArray(patient.id, others), eq(patient.state, 'active')));
  const numbers = new Map(charts.map((c) => [c.id, c.fileNumber]));
  return new Map(
    rows.flatMap(({ id, similarId }) => {
      const fileNumber = similarId === null ? undefined : numbers.get(similarId);
      return similarId === null || fileNumber === undefined
        ? []
        : [[id, { patientId: similarId, fileNumber }] as const];
    }),
  );
}

/** A chart beside another, for «أهو الشخص نفسه؟»; the caller logs both as opened. */
export async function comparedChart(
  tx: Tx,
  row: ChartRow,
  of: { named: boolean; lastVisitAt: Date | null },
): Promise<ComparedChart> {
  return {
    patientId: row.id,
    fileNumber: row.fileNumber,
    name: of.named ? patientDisplayName(row) : null,
    sex: row.sex,
    birthDate: row.birthDate,
    birthDateEstimated: row.birthDateEstimated,
    phone: of.named ? row.contactPhone : null,
    lastVisitAt: of.lastVisitAt?.toISOString() ?? null,
    noShows: (await chartNoShows(tx, [row.id])).get(row.id) ?? 0,
  };
}

/** The empty chart an online booking made, once its bookings are on the existing one. */
export async function archiveJoined(
  tx: Tx,
  scope: RequestScope,
  row: ChartRow,
  now: Date,
  requestId: string,
): Promise<void> {
  const at = nextStamp(now, row.updatedAt);
  await tx
    .update(patient)
    .set({
      state: 'archived',
      archivedAt: at,
      archivedBy: scope.userId,
      updatedBy: scope.userId,
      updatedAt: at,
    })
    .where(eq(patient.id, row.id));
  await audit(tx, scope, 'patient.archived', row.id, requestId);
}
