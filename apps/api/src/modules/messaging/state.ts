// How the clinic's WhatsApp stands (spec A-09 criteria 14, 32, 46, 49), read in the caller's
// transaction: the one name every screen shows, in a fixed order of importance, and what its owner
// may do in it. A number leaves here masked; a support session gets none.
import {
  maskPhone,
  WHATSAPP_RULES,
  type WhatsAppAction,
  type WhatsAppState,
  type WhatsAppStateName,
} from '@shifa/contracts';
import { membership, patient, type Tx, tenant, whatsappOptIn } from '@shifa/db';
import { and, count, eq, gte, sql } from 'drizzle-orm';
import { featureOn } from '../entitlements/index.ts';
import { sendingCounts } from './engine/counts.ts';
import { WHATSAPP_FEATURE } from './opt-ins.ts';
import { type PlatformStop, platformStop, type SessionRow, sessionRow } from './session-store.ts';

const DAY = 86_400_000;

/** The parts of a session that name its state (the platform reads only these). */
export type StateFacts = Pick<
  SessionRow,
  'status' | 'gatewayDownAt' | 'needsResume' | 'pausedUntil'
>;

/** The state's name; a clinic that never linked has no row. */
export function stateName(
  row: StateFacts | null,
  of: { included: boolean; stopped: boolean; now: Date },
): WhatsAppStateName {
  if (!of.included) return 'not_included';
  if (of.stopped) return 'stopped_by_platform';
  if (row === null || row.status === 'not_linked') return 'not_linked';
  if (row.status !== 'linked') return row.status;
  if (row.gatewayDownAt !== null) return 'gateway_down';
  if (row.needsResume) {
    return row.pausedUntil !== null && row.pausedUntil > of.now ? 'paused' : 'awaiting_resume';
  }
  return 'linked';
}

const ALLOWED: Record<WhatsAppStateName, readonly WhatsAppAction[]> = {
  not_included: [],
  not_linked: ['link'],
  scanning: [],
  linking: [],
  linked: ['unlink', 'link_other', 'test'],
  unlinked_by_phone: ['link', 'unlink'],
  paused: ['unlink', 'link_other'],
  awaiting_resume: ['unlink', 'link_other', 'resume'],
  gateway_down: ['unlink'],
  stopped_by_platform: [],
};

/** Whole days since the phone was last seen, once there are ten; else null. */
export function unseenDays(
  row: Pick<SessionRow, 'status' | 'lastSeenAt' | 'linkedAt'>,
  now: Date,
): number | null {
  const seen = row.lastSeenAt ?? row.linkedAt;
  if (row.status !== 'linked' || seen === null) return null;
  const days = Math.floor((now.getTime() - seen.getTime()) / DAY);
  return days >= WHATSAPP_RULES.unseenDays ? days : null;
}

const iso = (at: Date | null): string | null => at?.toISOString() ?? null;

async function optInCounts(tx: Tx, numberE164: string | null, now: Date) {
  const [charts] = await tx.select({ n: count() }).from(patient).where(eq(patient.state, 'active'));
  const ofActivePatients = charts?.n ?? 0;
  if (numberE164 === null) return { count: 0, ofActivePatients, lastWeek: 0 };
  const week = new Date(now.getTime() - 7 * DAY);
  // Charts, as the total beside it: people who wrote and are no patient here are in neither.
  const [on] = await tx
    .select({
      all: count(),
      lastWeek: sql<number>`(count(*) filter (where ${gte(whatsappOptIn.stateAt, week)}))::integer`,
    })
    .from(patient)
    .innerJoin(whatsappOptIn, eq(whatsappOptIn.phoneE164, patient.contactPhone))
    .where(
      and(
        eq(patient.state, 'active'),
        eq(whatsappOptIn.numberE164, numberE164),
        eq(whatsappOptIn.state, 'on'),
      ),
    );
  return { count: on?.all ?? 0, ofActivePatients, lastWeek: on?.lastWeek ?? 0 };
}

/** The page's whole answer; `support`: a support session, which sees no number and may do nothing. */
export async function readState(
  tx: Tx,
  tenantId: string,
  now: Date,
  { support = false } = {},
): Promise<WhatsAppState> {
  const row = await sessionRow(tx);
  const included = await featureOn(tx, tenantId, WHATSAPP_FEATURE, now);
  const stop = included ? await platformStop(tx) : null;
  const state = stateName(row, { included, stopped: stop !== null, now });
  const paused = state === 'paused' || state === 'awaiting_resume';
  // A clinic the platform stopped, or whose plan lost the feature, may still take its number back.
  const linkedNow = row !== null && (row.status === 'linked' || row.status === 'unlinked_by_phone');
  const held = state === 'stopped_by_platform' || state === 'not_included';
  const allowed = held && linkedNow ? (['unlink'] as const) : ALLOWED[state];
  const shown = linkedNow ? row : null;
  return {
    state,
    phoneMasked: support || !shown?.numberE164 ? null : maskPhone(shown.numberE164),
    linkedAt: iso(shown?.linkedAt ?? null),
    linkedBy: shown?.linkedBy ? await memberName(tx, shown.linkedBy) : null,
    lastSeenAt: iso(shown?.lastSeenAt ?? null),
    unseenDays: shown ? unseenDays(shown, now) : null,
    ...(await sendingCounts(tx, now)),
    pausedUntil: paused ? iso(row?.pausedUntil ?? null) : null,
    cause: causeOf(paused ? row : null, stop),
    optIns: await optInCounts(tx, shown?.numberE164 ?? null, now),
    version: row?.version ?? 0,
    allowed: support ? [] : [...allowed],
  };
}

function causeOf(row: SessionRow | null, stop: PlatformStop | null): WhatsAppState['cause'] {
  if (stop) return { at: stop.at.toISOString(), kind: stop.kind, note: stop.note };
  if (!row?.cause || !row.causeAt) return null;
  return { at: row.causeAt.toISOString(), kind: row.cause, note: null };
}

async function memberName(tx: Tx, userId: string): Promise<string | null> {
  const [member] = await tx
    .select({ name: membership.displayName })
    .from(membership)
    .where(and(eq(membership.userId, userId), eq(membership.status, 'active')));
  return member?.name ?? null;
}

export async function clinicNameOf(tx: Tx, tenantId: string): Promise<string> {
  const [own] = await tx.select({ name: tenant.name }).from(tenant).where(eq(tenant.id, tenantId));
  return own?.name ?? '';
}

/** Whether a message may leave now by itself (criteria 19, 32, 46; a suspended clinic sends none). */
export async function maySend(tx: Tx, row: SessionRow, now: Date): Promise<boolean> {
  const [own] = await tx
    .select({ status: tenant.status })
    .from(tenant)
    .where(eq(tenant.id, row.tenantId));
  if (!own || own.status === 'suspended') return false;
  const included = await featureOn(tx, row.tenantId, WHATSAPP_FEATURE, now);
  const stopped = included && (await platformStop(tx)) !== null;
  return stateName(row, { included, stopped, now }) === 'linked';
}
