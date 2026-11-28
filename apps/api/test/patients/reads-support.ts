// Helpers for the A-03-07 tests: "my patients only" switched by the owner, a support tab opened
// on a clinic of the team world, the chart read log and the recent list, and the clinic's
// `patient.chart_viewed` rows.
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import { exchange, handoffToken, supportCookie } from '../support-access/support.ts';
import { type Clinic, get, patch, post, type TeamWorld } from '../team/support.ts';

/** The owner turns «مرضاي فقط» on or off (200 expected). */
export async function setMyPatientsOnly(world: TeamWorld, clinic: Clinic, value: boolean) {
  const res = await patch(
    world.app,
    '/clinic/settings',
    { myPatientsOnly: value },
    clinic.owner.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`setting: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ myPatientsOnly: { value: boolean; source: string; locked: boolean } }>();
}

/** A support tab on `clinic`: a 60-minute grant opened by the world's super admin, exchanged. */
export async function supportTabOn(
  world: TeamWorld,
  clinic: Clinic,
): Promise<{ grantId: string; tab: string }> {
  const res = await post(
    world.app,
    `/platform/clinics/${clinic.clinicId}/support-grants`,
    { reason: 'مشكلة في ملفات المرضى تحتاج فحصًا', minutes: 60 },
    world.admin.cookie,
  );
  if (res.statusCode !== 201) throw new Error(`grant: ${String(res.statusCode)} ${res.body}`);
  const body = res.json<{ grant: { id: string }; handoffUrl: string }>();
  const exchanged = await exchange(
    { app: world.app } as Parameters<typeof exchange>[0],
    handoffToken(body.handoffUrl),
  );
  if (exchanged.statusCode !== 200) throw new Error(`exchange: ${exchanged.body}`);
  return { grantId: body.grant.id, tab: supportCookie(exchanged) };
}

/** One opening in the log (contract `GET /patients/:id/reads`). */
export interface ChartRead {
  at: string;
  actorName: string | null;
  roles: string[];
  branchName: string | null;
  support: boolean;
  supportAgentName: string | null;
  sensitiveIncluded: boolean;
}

export interface ReadPage {
  reads: ChartRead[];
  page: number;
  pageSize: number;
  total: number;
  supportTotal: number;
}

export function readsOf(world: TeamWorld, cookie: string, id: string, query = '') {
  return get(world.app, `/patients/${id}/reads${query}`, cookie);
}

/** The log page (200 expected). */
export async function readPage(
  world: TeamWorld,
  cookie: string,
  id: string,
  query = '',
): Promise<ReadPage> {
  const res = await readsOf(world, cookie, id, query);
  if (res.statusCode !== 200) throw new Error(`reads: ${String(res.statusCode)} ${res.body}`);
  return res.json<ReadPage>();
}

export interface RecentItem {
  id: string;
  fileNumber: number;
  state: string;
  openedAt: string;
}

/** The member's recently opened charts (200 expected). */
export async function recentOf(world: TeamWorld, cookie: string): Promise<RecentItem[]> {
  const res = await get(world.app, '/patients/recent', cookie);
  if (res.statusCode !== 200) throw new Error(`recent: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ items: RecentItem[] }>().items;
}

/** The clinic's `patient.chart_viewed` rows (of one chart when given), oldest first. */
export function viewRows(clinic: Clinic, chartId?: string) {
  return superuserDb(workerDatabaseName())
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, clinic.clinicId),
        eq(auditEvent.event, 'patient.chart_viewed'),
        chartId === undefined ? undefined : eq(auditEvent.targetId, chartId),
      ),
    )
    .orderBy(asc(auditEvent.at));
}
