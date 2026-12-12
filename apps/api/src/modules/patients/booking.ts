// What booking (A-04-04, A-04-05) needs of charts, through the patients module's public surface:
// the chart a member may book ("my patients only" applies, A-03-07; an archived or merged chart is
// not booked: not found), the chart as an appointment names it (id, name, file number: as a search
// result shows it, no `patient.chart_viewed` row), and the booked doctor added to the chart's
// treating doctors (A-03 criterion 10) with its `patient.doctors_changed` row. All in the caller's
// transaction (RLS).
import { patientDisplayName } from '@shifa/contracts';
import { patient, patientTreatingDoctor, type Tx } from '@shifa/db';
import { and, inArray, ne } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { audit } from './chart-input.ts';
import { findChart } from './charts.ts';
import { activeDoctors } from './doctors.ts';
import { viewerOf, visibleIds } from './visibility.ts';

/** A chart as an appointment names it. */
export interface BookedChart {
  id: string;
  displayName: string;
  fileNumber: number;
}

const bookedOf = (row: typeof patient.$inferSelect): BookedChart => ({
  id: row.id,
  displayName: patientDisplayName(row),
  fileNumber: row.fileNumber,
});

/** The active chart `id` that the member (`roles` in the scope) may see, or null. */
export async function chartToBook(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
  id: string,
): Promise<BookedChart | null> {
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
  const row = await findChart(tx, id, viewer);
  if (row?.state !== 'active') return null;
  return bookedOf(row);
}

/** A chart as an appointment's detail shows it (A-04-05): the line under the name and the phone. */
export interface DetailChart extends BookedChart {
  sex: 'male' | 'female';
  birthDate: string;
  contactPhone: string;
}

/**
 * The chart `id` (any state) as the detail of one of its appointments shows it, when the member
 * (`roles` in the scope) may see it ("my patients only", A-03-07), else null. Like a search
 * result, it writes no `patient.chart_viewed` row (the chart's summary does).
 */
export async function chartForDetail(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
  id: string,
): Promise<DetailChart | null> {
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
  const row = await findChart(tx, id, viewer);
  if (!row) return null;
  return {
    ...bookedOf(row),
    sex: row.sex,
    birthDate: row.birthDate,
    contactPhone: row.contactPhone,
  };
}

/**
 * The charts `ids` as appointments name them (any state; ids not found are left out). Unfiltered:
 * callers have checked the member may see each (a booking's chart, its replay); A-04-05's calendar
 * reads must apply "my patients only" and criterion 38 before naming a chart.
 */
export async function bookedCharts(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, BookedChart>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(patient)
    .where(inArray(patient.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, bookedOf(r)]));
}

/**
 * A chart as today's queue names it (A-05-02): the age line and the phone the search matches; the
 * sex for the offline store (A-05-08).
 */
export interface QueueChart extends BookedChart {
  birthDate: string;
  contactPhone: string;
  sex: (typeof patient.$inferSelect)['sex'];
}

/**
 * The charts `ids` as today's queue names them (any state). Unfiltered, as `bookedCharts`: the
 * queue reads apply "my patients only" through `chartVisibility` before naming a chart.
 */
export async function queueCharts(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, QueueChart>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(patient)
    .where(inArray(patient.id, [...new Set(ids)]));
  return new Map(
    rows.map((r) => [
      r.id,
      { ...bookedOf(r), birthDate: r.birthDate, contactPhone: r.contactPhone, sex: r.sex },
    ]),
  );
}

/** Which of the charts `ids` are archived or merged (A-05-08: an offline device drops them). */
export async function inactiveCharts(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ id: patient.id })
    .from(patient)
    .where(and(inArray(patient.id, [...new Set(ids)]), ne(patient.state, 'active')));
  return new Set(rows.map((r) => r.id));
}

/**
 * The contact phone of each chart `ids` (A-04-05: «مواعيد تحتاج نقلاً» rows call and message the
 * patient; the list is for members who book those appointments). Unfiltered, as `bookedCharts`.
 */
export async function chartPhones(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: patient.id, phone: patient.contactPhone })
    .from(patient)
    .where(inArray(patient.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.phone]));
}

/**
 * "My patients only" (A-03-07) for the appointment reads that name charts in bulk (A-04-05
 * security review M1): whether the member (`roles` in the clinic) is limited now, and the ids among
 * `ids` they may see.
 */
export async function chartVisibility(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
): Promise<{ limited: boolean; visible: (ids: readonly string[]) => Promise<Set<string>> }> {
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
  return { limited: viewer.limited, visible: (ids) => visibleIds(tx, viewer, ids) };
}

/** True when `memberId` is an active doctor member of the clinic (A-03 criterion 10). */
export async function isActiveDoctor(tx: Tx, memberId: string): Promise<boolean> {
  return (await activeDoctors(tx, [memberId])).has(memberId);
}

/**
 * Adds `memberId` (an active doctor) to the chart's treating doctors when missing, with its audit
 * row. Two bookings of one chart and doctor at the same moment add the doctor once (the list's
 * unique key; the second insert does nothing and writes no row).
 */
export async function joinTreatingDoctor(
  tx: Tx,
  scope: RequestScope,
  chartId: string,
  memberId: string,
  requestId: string,
): Promise<void> {
  const [added] = await tx
    .insert(patientTreatingDoctor)
    .values({ tenantId: scope.tenantId, patientId: chartId, memberId, addedBy: scope.userId })
    .onConflictDoNothing()
    .returning({ id: patientTreatingDoctor.id });
  if (!added) return;
  await audit(tx, scope, 'patient.doctors_changed', chartId, requestId, {
    added: [memberId],
    removed: [],
  });
}

/**
 * The charts among `ids` whose treating doctors list `memberId`: a doctor's "own patients" for
 * billing (spec A-06 Permissions, A-06-04b), whatever "my patients only" is set to.
 */
export async function chartsTreatedBy(
  tx: Tx,
  memberId: string | null,
  ids: readonly string[],
): Promise<Set<string>> {
  return visibleIds(tx, { limited: true, memberId }, ids);
}
