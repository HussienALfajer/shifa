// Chart reads (spec A-03 criteria 18, 19, 25, 33, 36, 41; slice A-03-07; OD-141), in the
// transaction TenantDb opened (RLS bounds every row to the clinic):
// - the `patient.chart_viewed` row of an answer carrying a chart's summary: actor (the audit row's
//   actor), the role keys in the scope, the branch, whether a sensitive custom field value was in
//   the answer, and a support session's grant id. No name, value or label;
// - the chart's log, newest first by page, from those rows (the partial index on
//   `(tenant_id, target_id, at)`), names joined at read time;
// - the member's recently opened charts, from their own rows (`(tenant_id, actor_id, at)`);
// - the impact of "my patients only": numbers only.
import type {
  ChartReadEntry,
  ChartReadPage,
  MyPatientsImpact,
  PatientChart,
  RecentPatient,
  SessionRole,
} from '@shifa/contracts';
import {
  auditEvent,
  branch,
  CHART_READ_EVENTS,
  patient,
  patientTreatingDoctor,
  roleAssignment,
  supportAccessGrant,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, isNull, notExists, type SQL, sql } from 'drizzle-orm';
import type { ReadAudit, RequestScope } from '../../access/index.ts';
import { cardOf } from './cards.ts';
import { type ChartRow, type MemberAccess, namesOf } from './charts.ts';
import { doctorChoices } from './doctors.ts';
import { onlyVisible, type Viewer } from './visibility.ts';

const VIEWED = 'patient.chart_viewed';
/** The recent list's length (criterion 25), and how many own rows are read to fill it. */
const RECENT = 8;
const RECENT_ROWS = 200;
/** A merge chain is followed at most this far (A-03-08 merges into active charts only). */
const MERGE_HOPS = 5;

/** The read row of `view` (criterion 18): ids, role keys and flags only. */
export function chartViewRow(
  view: Pick<PatientChart, 'id' | 'fields'>,
  scope: RequestScope,
  access: MemberAccess,
  requestId: string,
): ReadAudit {
  return {
    event: VIEWED,
    targetId: view.id,
    requestId,
    data: {
      roles: [...new Set(access.roles)].sort(),
      branchId: scope.branchId,
      sensitiveIncluded: view.fields.some((f) => f.sensitive && f.value !== null),
      ...(access.grantId === null ? {} : { grantId: access.grantId }),
    },
  };
}

/** Writes `row` in `tx`, the read's own transaction (every scope but a support session's). */
export async function writeChartView(tx: Tx, scope: RequestScope, row: ReadAudit): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: row.targetId,
    event: row.event,
    requestId: row.requestId,
    data: row.data,
  });
}

/**
 * The events the log lists: the chart's summary and, from A-07-02, its clinical reads (the chart is
 * their target). Constants, so the partial index's predicate matches them.
 */
const chartRead = sql`${auditEvent.event} in (${sql.raw(CHART_READ_EVENTS.map((e) => `'${e}'`).join(', '))})`;

const supportRow = sql`(${auditEvent.data} ->> 'grantId') is not null`;

/** The log's rows of one chart, newest first (exported for the plan check). */
export function readLogQuery(
  chartId: string,
  page: { limit: number; offset: number; supportOnly: boolean },
): SQL {
  return sql`select ${auditEvent.id} as id, ${auditEvent.at} as at,
      ${auditEvent.actorId} as actor_id, ${auditEvent.data} as data
    from ${auditEvent}
    where ${chartRead} and ${auditEvent.targetId} = ${chartId}::uuid
      ${page.supportOnly ? sql`and ${supportRow}` : sql``}
    order by ${auditEvent.at} desc, ${auditEvent.id} desc
    limit ${page.limit} offset ${page.offset}`;
}

interface LogRow {
  id: string;
  at: Date | string;
  actor_id: string | null;
  data: Record<string, unknown>;
}

const SESSION_ROLES: readonly string[] = [
  'owner',
  'doctor',
  'receptionist',
  'assistant',
  'accountant',
];
const text = (value: unknown) => (typeof value === 'string' ? value : null);

/** Criteria 19, 33, 36: one page of the chart's log, with both counts. */
export async function readLog(
  tx: Tx,
  chartId: string,
  query: { page: number; pageSize: number; supportOnly: boolean },
): Promise<ChartReadPage> {
  const { rows } = await tx.execute<LogRow>(
    readLogQuery(chartId, {
      limit: query.pageSize,
      offset: (query.page - 1) * query.pageSize,
      supportOnly: query.supportOnly,
    }),
  );
  const [counts] = await tx
    .select({
      total: sql<number>`count(*)::int`,
      support: sql<number>`(count(*) filter (where ${supportRow}))::int`,
    })
    .from(auditEvent)
    .where(and(chartRead, eq(auditEvent.targetId, chartId)));
  const grants = [...new Set(rows.flatMap((r) => text(r.data['grantId']) ?? []))];
  const branches = [...new Set(rows.flatMap((r) => text(r.data['branchId']) ?? []))];
  const agents = new Map(
    grants.length === 0
      ? []
      : (
          await tx
            .select({ id: supportAccessGrant.id, name: supportAccessGrant.adminName })
            .from(supportAccessGrant)
            .where(inArray(supportAccessGrant.id, grants))
        ).map((g) => [g.id, g.name] as const),
  );
  const branchNames = new Map(
    branches.length === 0
      ? []
      : (
          await tx
            .select({ id: branch.id, name: branch.name })
            .from(branch)
            .where(inArray(branch.id, branches))
        ).map((b) => [b.id, b.name] as const),
  );
  const names = await namesOf(
    tx,
    rows.flatMap((r) => (r.actor_id && !text(r.data['grantId']) ? [r.actor_id] : [])),
  );
  const reads = rows.map((r): ChartReadEntry => {
    const grantId = text(r.data['grantId']);
    const branchId = text(r.data['branchId']);
    const roles = Array.isArray(r.data['roles']) ? (r.data['roles'] as unknown[]) : [];
    return {
      at: new Date(r.at).toISOString(),
      actorName: grantId || !r.actor_id ? null : (names.get(r.actor_id) ?? null),
      roles: roles.filter((x): x is SessionRole => SESSION_ROLES.includes(String(x))),
      branchName: branchId ? (branchNames.get(branchId) ?? null) : null,
      support: grantId !== null,
      supportAgentName: grantId ? (agents.get(grantId) ?? null) : null,
      sensitiveIncluded: r.data['sensitiveIncluded'] === true,
    };
  });
  return {
    reads,
    page: query.page,
    pageSize: query.pageSize,
    total: counts?.total ?? 0,
    supportTotal: counts?.support ?? 0,
  };
}

/** The chart a merged chart leads to (any state), or null when the chain ends nowhere. */
async function keptOf(tx: Tx, row: ChartRow): Promise<ChartRow | null> {
  let current: ChartRow | undefined = row;
  for (let hop = 0; current?.state === 'merged' && hop < MERGE_HOPS; hop += 1) {
    const next: string | null = current.mergedIntoId;
    if (!next) return null;
    [current] = await tx.select().from(patient).where(eq(patient.id, next));
  }
  return current && current.state !== 'merged' ? current : null;
}

/**
 * Criterion 25: the last RECENT distinct charts `userId` opened, newest first; a merged one
 * replaced by the chart it leads to, charts `viewer` may not see left out. Writes nothing.
 */
export async function recentCharts(
  tx: Tx,
  userId: string,
  viewer: Viewer,
): Promise<RecentPatient[]> {
  const rows = await tx
    .select({ id: auditEvent.targetId, at: auditEvent.at })
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.event, VIEWED),
        eq(auditEvent.actorId, userId),
        // Reading a chart's messages from an appointment opens no chart (A-09-04).
        sql`${auditEvent.data} ->> 'part' is null`,
      ),
    )
    .orderBy(sql`${auditEvent.at} desc`)
    .limit(RECENT_ROWS);
  const opened = new Map<string, Date>();
  for (const r of rows) if (r.id && !opened.has(r.id)) opened.set(r.id, r.at);
  if (opened.size === 0) return [];
  const charts = await tx
    .select()
    .from(patient)
    .where(inArray(patient.id, [...opened.keys()]));
  const byId = new Map(charts.map((c) => [c.id, c]));
  const picked: { row: ChartRow; at: Date }[] = [];
  const seen = new Set<string>();
  for (const [id, at] of opened) {
    const found = byId.get(id);
    const kept = found ? await keptOf(tx, found) : null;
    if (!kept || seen.has(kept.id)) continue;
    seen.add(kept.id);
    picked.push({ row: kept, at });
  }
  const visible = new Set(
    (
      await onlyVisible(
        tx,
        viewer,
        picked.map((p) => p.row),
      )
    ).map((r) => r.id),
  );
  return picked
    .filter((p) => visible.has(p.row.id))
    .slice(0, RECENT)
    .map((p) => ({ ...cardOf(p.row), openedAt: p.at.toISOString() }));
}

/** Criterion 41: doctors covered and not, and active charts with no treating doctor. */
export async function myPatientsImpact(tx: Tx): Promise<MyPatientsImpact> {
  const doctors = (await doctorChoices(tx)).filter((d) => d.active).map((d) => d.memberId);
  const owners =
    doctors.length === 0
      ? []
      : await tx
          .selectDistinct({ id: roleAssignment.membershipId })
          .from(roleAssignment)
          .where(
            and(
              inArray(roleAssignment.membershipId, doctors),
              eq(roleAssignment.role, 'owner'),
              isNull(roleAssignment.branchId),
            ),
          );
  const [charts] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(patient)
    .where(
      and(
        eq(patient.state, 'active'),
        notExists(
          tx
            .select({ id: patientTreatingDoctor.memberId })
            .from(patientTreatingDoctor)
            .where(eq(patientTreatingDoctor.patientId, patient.id)),
        ),
      ),
    );
  return {
    doctorsCovered: doctors.length - owners.length,
    doctorsTotal: doctors.length,
    ownerDoctors: owners.length,
    chartsWithoutDoctor: charts?.count ?? 0,
  };
}
