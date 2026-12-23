// A chart's visits as its timeline and cards show them, and its vitals over time (spec A-07 criteria
// 16, 35, 46, 48; slice A-07-05). A visit is shown only where the member reads visits: `branches`
// are those among the chart's, checked by the caller's permissions, so a doctor of one branch does
// not learn of another's visits. The vitals trend is the chart's, as the vitals dialog's previous
// values are.
import {
  canonicalVital,
  RANGED_VITALS,
  type RangedVital,
  VITALS,
  type VitalBand,
} from '@shifa/clinical-templates';
import type { ChartVisit, TimelineDoctor, TrendVital, VitalTrend } from '@shifa/contracts';
import { CHART_RULES } from '@shifa/contracts';
import { membership, type Tx, visit, visitDiagnosis, vitalSet } from '@shifa/db';
import { and, asc, desc, eq, inArray, lt, ne, or, type SQL, sql } from 'drizzle-orm';
import { fileNumbersOf } from '../patients/index.ts';
import { typeRefs } from '../scheduling/index.ts';
import { visitsWithAddenda } from './addenda-store.ts';
import { type DiagnosisLists, namedOf } from './diagnosis-list.ts';
import { type ClinicalWho, mayRead } from './visit-access.ts';
import { standing, type VisitRow } from './visit-store.ts';
import { type RangesInForce, rangeOf } from './vital-ranges.ts';

/** The branches of the chart's visits where the member reads them. */
export async function readableBranches(
  tx: Tx,
  who: ClinicalWho,
  patientId: string,
): Promise<string[]> {
  const rows = await tx
    .selectDistinct({ branchId: visit.branchId })
    .from(visit)
    .where(and(eq(visit.patientId, patientId), standing));
  return rows.map((r) => r.branchId).filter((branchId) => mayRead(who, branchId));
}

/** Where a page starts: just after this visit or attachment, newest first. */
export interface Cursor {
  readonly at: Date;
  readonly id: string;
}

export function cursorOf(before: string): Cursor {
  const [at = '', id = ''] = before.split('_');
  return { at: new Date(at), id };
}
export const cursorAt = ({ at, id }: Cursor): string => `${at.toISOString()}_${id}`;

/** One page of several lists, each newest first and one longer than a page: `limit` in one order. */
export function newestOf<T extends Cursor>(
  lists: readonly (readonly T[])[],
  limit: number,
): { page: T[]; next: string | null } {
  const all = lists
    .flat()
    .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1));
  const page = all.slice(0, limit);
  const last = page.at(-1);
  return { page, next: all.length > limit && last ? cursorAt(last) : null };
}

export interface VisitFilter {
  readonly doctorId?: string | undefined;
  readonly before?: Cursor | undefined;
  /** Signed, and written before this visit («آخر زيارة» beside its note). */
  readonly signedBefore?: Pick<VisitRow, 'createdAt' | 'id'> | undefined;
  readonly limit: number;
}

/** The chart's visits in `branches`, newest first. */
export async function chartVisitRows(
  tx: Tx,
  patientId: string,
  branches: readonly string[],
  { doctorId, before, signedBefore, limit }: VisitFilter,
): Promise<VisitRow[]> {
  if (branches.length === 0) return [];
  const where: (SQL | undefined)[] = [
    eq(visit.patientId, patientId),
    inArray(visit.branchId, [...branches]),
    standing,
  ];
  if (doctorId !== undefined) where.push(eq(visit.doctorMemberId, doctorId));
  if (before) {
    where.push(
      or(
        lt(visit.createdAt, before.at),
        and(eq(visit.createdAt, before.at), lt(visit.id, before.id)),
      ),
    );
  }
  if (signedBefore) {
    where.push(
      eq(visit.state, 'signed'),
      lt(visit.createdAt, signedBefore.createdAt),
      ne(visit.id, signedBefore.id),
    );
  }
  return tx
    .select()
    .from(visit)
    .where(and(...where))
    .orderBy(desc(visit.createdAt), desc(visit.id))
    .limit(limit);
}

/** The doctors of the chart's visits in `branches`, by name (also those who left). */
export async function chartDoctors(
  tx: Tx,
  patientId: string,
  branches: readonly string[],
): Promise<TimelineDoctor[]> {
  if (branches.length === 0) return [];
  return tx
    .selectDistinct({ memberId: membership.id, name: membership.displayName })
    .from(visit)
    .innerJoin(membership, eq(membership.id, visit.doctorMemberId))
    .where(and(eq(visit.patientId, patientId), inArray(visit.branchId, [...branches]), standing))
    .orderBy(asc(membership.displayName), asc(membership.id));
}

/** A diagnosis' name: Arabic from the list, or as typed. */
export function labelOf(lists: DiagnosisLists, row: Parameters<typeof namedOf>[1]): string {
  const { list, text } = namedOf(lists, row);
  return list?.nameAr ?? text ?? '';
}

/** The rows as the timeline and the cards show them. */
export async function chartVisits(
  tx: Tx,
  lists: DiagnosisLists,
  rows: readonly VisitRow[],
): Promise<ChartVisit[]> {
  if (rows.length === 0) return [];
  const diagnoses = await tx
    .select()
    .from(visitDiagnosis)
    .where(
      inArray(
        visitDiagnosis.visitId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(visitDiagnosis.addedAt), asc(visitDiagnosis.id));
  const types = await typeRefs(
    tx,
    rows.map((r) => r.typeId),
  );
  const doctors = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, [...new Set(rows.map((r) => r.doctorMemberId))]));
  const files = await fileNumbersOf(
    tx,
    rows.map((r) => r.fromPatientId),
  );
  const withAddenda = await visitsWithAddenda(
    tx,
    rows.map((r) => r.id),
  );
  return rows.map((row) => {
    const type = types.get(row.typeId);
    const doctor = doctors.find((d) => d.id === row.doctorMemberId);
    if (!type || !doctor) throw new Error('a visit without its doctor or type');
    const own = diagnoses.filter((d) => d.visitId === row.id);
    return {
      visitId: row.id,
      at: row.createdAt.toISOString(),
      visitType: type.name,
      doctorMemberId: doctor.id,
      doctorName: doctor.name,
      state: row.state,
      hasAddenda: withAddenda.has(row.id),
      diagnosisLabel: own[0] ? labelOf(lists, own[0]) : null,
      diagnosisCount: own.length,
      fromFileNumber: row.fromPatientId === null ? null : (files.get(row.fromPatientId) ?? null),
    };
  });
}

const TREND: readonly TrendVital[] = [...VITALS, 'bmi'];
const isRanged = (vital: TrendVital): vital is RangedVital =>
  (RANGED_VITALS as readonly string[]).includes(vital);

/** Each vital's last readings over the chart, oldest first, with its range now for `band`. */
export async function trendOf(
  tx: Tx,
  patientId: string,
  band: VitalBand,
  ranges: RangesInForce,
): Promise<VitalTrend[]> {
  const readings = TREND.map(
    (vital) =>
      sql`(${sql.raw(`'${vital}'`)}, ${vitalSet[vital]}, ${vitalSet.marks} ->> ${sql.raw(`'${vital}'`)})`,
  );
  const numbered = tx.$with('numbered').as(
    tx
      .select({
        vital: sql<TrendVital>`reading.vital`.as('vital'),
        value: sql<string>`reading.value::text`.as('value'),
        mark: sql<VitalTrend['points'][number]['mark']>`reading.mark`.as('mark'),
        takenAt: vitalSet.takenAt,
        nth: sql<number>`row_number() over (partition by reading.vital order by ${vitalSet.takenAt} desc, ${vitalSet.createdAt} desc, ${vitalSet.id} desc)`.as(
          'nth',
        ),
      })
      .from(vitalSet)
      .innerJoin(visit, eq(visit.id, vitalSet.visitId))
      .innerJoin(
        sql`lateral (values ${sql.join(readings, sql`, `)}) as reading(vital, value, mark)`,
        sql`reading.value is not null`,
      )
      .where(eq(visit.patientId, patientId)),
  );
  const rows = await tx
    .with(numbered)
    .select()
    .from(numbered)
    .where(sql`${numbered.nth} <= ${CHART_RULES.trendMax}`)
    .orderBy(desc(numbered.nth));
  return TREND.flatMap((vital) => {
    const own = rows.filter((r) => r.vital === vital);
    if (own.length === 0) return [];
    const range = isRanged(vital) ? rangeOf(ranges, vital, band).range : null;
    return [
      {
        vital,
        points: own.map((r) => ({
          takenAt: r.takenAt.toISOString(),
          value: canonicalVital(vital, r.value),
          mark: r.mark,
        })),
        low: range?.low ?? null,
        high: range?.high ?? null,
      },
    ];
  });
}
