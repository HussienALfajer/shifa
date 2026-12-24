// One look at what a clinic has due (spec A-09 criteria 3, 10, 16, 19, 32, 46; slice A-09-03;
// ADR-0036, ADR-0064), in one transaction that holds the clinic's WhatsApp row: what is no longer
// true is dropped, what no channel carries becomes a task, and at most one message is claimed to be
// sent. The appointment, the chart's phone, its opt-in and the installment are read now, not when
// the message was planned. Nothing is sent here: the gateway is called after the commit.
import type { WhatsAppStateName } from '@shifa/contracts';
import {
  appointment,
  message,
  messageAttempt,
  queueDelay,
  type TaskReason,
  type Tx,
  tenant,
  whatsappOptIn,
} from '@shifa/db';
import { and, asc, desc, eq, inArray, lte } from 'drizzle-orm';
import { featureOn } from '../../entitlements/index.ts';
import { WHATSAPP_FEATURE } from '../opt-ins.ts';
import { platformStop, type SessionRow, sessionRow } from '../session-store.ts';
import { stateName } from '../state.ts';
import { zonesOf } from './appointments.ts';
import { type ChartFacts, chartFacts, textFacts, textOf } from './content.ts';
import { sentLastHour } from './counts.ts';
import { drop, type MessageRow, toTasks } from './ledger.ts';
import type { AppDevice, InstallmentsPort, PatientAppPort } from './ports.ts';
import { HOURLY_CAP, isQuiet, postponed } from './timing.ts';

/** How long messages wait for a gateway that is away before members take over. */
const GATEWAY_WAIT = 30 * 60_000;
/** A send holds the clinic's turn until its outcome is written. */
export const SEND_MS = 120_000;
const BATCH = 500;

export interface Ports {
  installments: InstallmentsPort;
  app: PatientAppPort;
  /** The push service has credentials. */
  pushOn: boolean;
}

/** One message to hand to its channel once the transaction has committed. */
export type Claimed = {
  row: MessageRow;
  attemptId: string;
  phoneE164: string;
  text: string;
} & ({ channel: 'whatsapp' } | { channel: 'push'; devices: AppDevice[] });

export interface Look {
  claimed: Claimed[];
  /** How many became a member's task. */
  tasks: number;
}

/** How the clinic's WhatsApp stands for a message now. */
export interface Carrier {
  session: SessionRow | null;
  state: WhatsAppStateName;
}

export async function carrierOf(
  tx: Tx,
  tenantId: string,
  now: Date,
  { lock = false } = {},
): Promise<Carrier> {
  const session = await sessionRow(tx, { lock });
  const included = await featureOn(tx, tenantId, WHATSAPP_FEATURE, now);
  const stopped = included && (await platformStop(tx)) !== null;
  return { session, state: stateName(session, { included, stopped, now }) };
}

/** What the phones said to the clinic's number, or to an earlier one for those who said stop. */
export async function wordsOf(
  tx: Tx,
  phones: readonly string[],
  number: string | null,
): Promise<ReadonlyMap<string, 'on' | 'stopped'>> {
  const asked = [...new Set(phones)];
  if (asked.length === 0) return new Map();
  const rows = await tx
    .select({
      phone: whatsappOptIn.phoneE164,
      number: whatsappOptIn.numberE164,
      state: whatsappOptIn.state,
    })
    .from(whatsappOptIn)
    .where(inArray(whatsappOptIn.phoneE164, asked));
  const words = new Map<string, 'on' | 'stopped'>();
  for (const row of rows) {
    if (row.number === number) words.set(row.phone, row.state);
    // Who stopped the messages of the number before wants no message from a member's phone either.
    else if (row.state === 'stopped' && !words.has(row.phone)) words.set(row.phone, 'stopped');
  }
  return words;
}

/** Why a chart gets no message by itself; null when WhatsApp may carry one. */
export function refusalOf(
  word: 'on' | 'stopped' | undefined,
  state: WhatsAppStateName,
): Extract<TaskReason, 'opted_out' | 'whatsapp_stopped' | 'no_opt_in'> | null {
  if (word === 'stopped') return 'opted_out';
  if (state !== 'linked') return 'whatsapp_stopped';
  return word === 'on' ? null : 'no_opt_in';
}

/** Ends what the clinic has due; `claim`: and takes the next to send. */
export async function lookAt(
  tx: Tx,
  tenantId: string,
  ports: Ports,
  now: Date,
  { claim }: { claim: boolean },
): Promise<Look> {
  const carrier = await carrierOf(tx, tenantId, now, { lock: true });
  const due = await tx
    .select()
    .from(message)
    .where(and(eq(message.state, 'waiting'), lte(message.dueAt, now)))
    .orderBy(desc(message.priority), asc(message.dueAt), asc(message.id))
    .limit(BATCH)
    .for('update');
  if (due.length === 0) return { claimed: [], tasks: 0 };
  const [own] = await tx
    .select({ status: tenant.status })
    .from(tenant)
    .where(eq(tenant.id, tenantId));
  if (own?.status === 'suspended') {
    await drop(tx, due, 'clinic_suspended', now);
    return { claimed: [], tasks: 0 };
  }
  const { live, stale } = await sortTruth(tx, due, ports.installments);
  for (const [reason, rows] of stale) await drop(tx, rows, reason, now);
  const zones = await zonesOf(
    tx,
    live.map((r) => r.branchId),
  );
  const charts = await chartFacts(
    tx,
    live.map((r) => r.patientId),
  );
  const phones = [...charts.values()].map((c) => c.phone);
  const words = await wordsOf(tx, phones, carrier.session?.numberE164 ?? null);
  const accounts = await ports.app.devices(tx, phones);
  const tried = await triedInApp(tx, live, accounts.size > 0);
  await inboxFirst(tx, tenantId, { live, charts, accounts, tried, carrier, app: ports.app }, now);

  const tasks: { row: MessageRow; reason: TaskReason }[] = [];
  const pushes: Ready[] = [];
  const sends: Ready[] = [];
  for (const row of live) {
    const chart = charts.get(row.patientId);
    if (chart === undefined) continue;
    const refusal = refusalOf(words.get(chart.phone), carrier.state);
    if (row.latestAt <= now) {
      const asked = refusal === 'opted_out' || refusal === 'no_opt_in' ? refusal : 'too_late';
      tasks.push({ row, reason: asked });
      continue;
    }
    const of = ports.pushOn ? (accounts.get(chart.phone) ?? []) : [];
    const zone = zones.get(row.branchId) ?? 'UTC';
    const push = of.length > 0 && !tried.has(`push:${row.id}`);
    // Nothing leaves in the quiet hours; what a member must do shows at once.
    if ((push || refusal === null) && isQuiet(now, zone)) {
      const window = postponed(row, now, zone);
      if (window === null) tasks.push({ row, reason: 'too_late' });
      else {
        await tx
          .update(message)
          .set({ ...window, updatedAt: now })
          .where(eq(message.id, row.id));
      }
    } else if (push) pushes.push({ row, chart, devices: of });
    else if (refusal === null) sends.push({ row, chart, devices: [] });
    else if (refusal !== 'whatsapp_stopped' || !waitsForGateway(carrier, now)) {
      tasks.push({ row, reason: refusal });
    }
  }
  const made = await toTasks(tx, tasks, now);
  if (!claim) return { claimed: [], tasks: made };
  const next = (await hasTurn(tx, carrier.session, now)) ? sends.slice(0, 1) : [];
  const claimed = await claimAll(tx, tenantId, { pushes, sends: next, carrier }, now);
  return { claimed, tasks: made };
}

interface Ready {
  row: MessageRow;
  chart: ChartFacts;
  devices: AppDevice[];
}

const waitsForGateway = ({ session, state }: Carrier, now: Date): boolean =>
  state === 'gateway_down' &&
  session !== null &&
  session.gatewayDownAt !== null &&
  now.getTime() - session.gatewayDownAt.getTime() < GATEWAY_WAIT;

/** One at a time, a gap between two, and no more than the hour allows (ADR-0036). */
async function hasTurn(tx: Tx, session: SessionRow | null, now: Date): Promise<boolean> {
  if (session === null) return false;
  if (session.nextSendAt !== null && session.nextSendAt > now) return false;
  const [busy] = await tx
    .select({ id: message.id })
    .from(message)
    .where(and(eq(message.state, 'sending'), eq(message.channel, 'whatsapp')))
    .limit(1);
  if (busy) return false;
  return (await sentLastHour(tx, now)).length < HOURLY_CAP;
}

/** `inbox:<id>` and `push:<id>` of the messages the app already has. */
async function triedInApp(
  tx: Tx,
  rows: readonly MessageRow[],
  anyAccount: boolean,
): Promise<ReadonlySet<string>> {
  if (!anyAccount || rows.length === 0) return new Set();
  const found = await tx
    .select({ id: messageAttempt.messageId, channel: messageAttempt.channel })
    .from(messageAttempt)
    .where(
      and(
        inArray(
          messageAttempt.messageId,
          rows.map((r) => r.id),
        ),
        inArray(messageAttempt.channel, ['inbox', 'push']),
      ),
    );
  return new Set(found.map((f) => `${f.channel}:${f.id}`));
}

/** The app's inbox has every message of its account before any other channel is tried (ADR-0038). */
async function inboxFirst(
  tx: Tx,
  tenantId: string,
  of: {
    live: readonly MessageRow[];
    charts: ReadonlyMap<string, ChartFacts>;
    accounts: ReadonlyMap<string, AppDevice[]>;
    tried: ReadonlySet<string>;
    carrier: Carrier;
    app: PatientAppPort;
  },
  now: Date,
): Promise<void> {
  const phoneOf = (row: MessageRow) => of.charts.get(row.patientId)?.phone ?? '';
  const rows = of.live.filter((r) => of.accounts.has(phoneOf(r)) && !of.tried.has(`inbox:${r.id}`));
  if (rows.length === 0) return;
  const facts = await textFacts(tx, tenantId, rows, of.carrier.session?.numberE164 ?? null);
  for (const row of rows) {
    const { text } = textOf(row, facts, now);
    const { id: messageId, event } = row;
    if (!(await of.app.inbox(tx, { phoneE164: phoneOf(row), messageId, event, text }))) continue;
    await tx.insert(messageAttempt).values({
      tenantId,
      messageId,
      channel: 'inbox',
      state: 'sent',
      startedAt: now,
      sentAt: now,
    });
  }
}

async function claimAll(
  tx: Tx,
  tenantId: string,
  of: { pushes: Ready[]; sends: Ready[]; carrier: Carrier },
  now: Date,
): Promise<Claimed[]> {
  const ready = [
    ...of.pushes.map((r) => ({ ...r, channel: 'push' as const })),
    ...of.sends.map((r) => ({ ...r, channel: 'whatsapp' as const })),
  ];
  if (ready.length === 0) return [];
  const facts = await textFacts(
    tx,
    tenantId,
    ready.map((r) => r.row),
    of.carrier.session?.numberE164 ?? null,
  );
  const claimed: Claimed[] = [];
  for (const { row, chart, channel, devices } of ready) {
    const { text, version, index } = textOf(row, facts, now);
    await tx
      .update(message)
      .set({
        state: 'sending',
        channel,
        wordingVersion: version,
        wordingIndex: index,
        updatedAt: now,
      })
      .where(eq(message.id, row.id));
    const [attempt] = await tx
      .insert(messageAttempt)
      .values({
        tenantId,
        messageId: row.id,
        channel,
        state: 'waiting',
        phoneE164: chart.phone,
        startedAt: now,
      })
      .returning({ id: messageAttempt.id });
    if (!attempt) throw new Error('message attempt not written');
    const base = { row, attemptId: attempt.id, phoneE164: chart.phone, text };
    claimed.push(channel === 'push' ? { ...base, channel, devices } : { ...base, channel });
  }
  return claimed;
}

/** What still holds, and why the rest does not (criterion 3). */
async function sortTruth(tx: Tx, due: readonly MessageRow[], installments: InstallmentsPort) {
  const live: MessageRow[] = [];
  const stale = new Map<'changed' | 'settled' | 'replaced', MessageRow[]>([
    ['changed', []],
    ['settled', []],
    ['replaced', []],
  ]);
  const ids = due.flatMap((r) => (r.appointmentId === null ? [] : [r.appointmentId]));
  const appointments =
    ids.length === 0
      ? []
      : await tx
          .select()
          .from(appointment)
          .where(inArray(appointment.id, [...new Set(ids)]));
  const byId = new Map(appointments.map((a) => [a.id, a]));
  const cleared = await clearedDelays(tx, due);
  const days = [
    ...new Set(due.flatMap((r) => (r.event === 'installment' && r.dueDay ? [r.dueDay] : []))),
  ];
  const owed = new Set<string>();
  for (const day of days) {
    const charts = due.filter((r) => r.dueDay === day).map((r) => r.patientId);
    for (const o of await installments.due(tx, day, charts)) owed.add(`${o.patientId}:${day}`);
  }
  for (const row of due) {
    if (row.event === 'installment') {
      const holds = owed.has(`${row.patientId}:${row.dueDay ?? ''}`);
      (holds ? live : stale.get('settled'))?.push(row);
      continue;
    }
    if (row.appointmentId === null) {
      live.push(row);
      continue;
    }
    const now = byId.get(row.appointmentId);
    const same =
      now !== undefined &&
      now.startsAt.getTime() === row.subjectAt?.getTime() &&
      now.queueNumber === row.queueNumber;
    const wanted =
      row.event === 'cancelled'
        ? now?.status === 'cancelled'
        : now?.status === 'booked' || now?.status === 'confirmed';
    if (!same || !wanted) stale.get('changed')?.push(row);
    else if (row.delayId !== null && cleared.has(row.delayId)) stale.get('replaced')?.push(row);
    else live.push(row);
  }
  return { live, stale };
}

/** The delays among `rows` after which another was recorded for the same shift. */
async function clearedDelays(tx: Tx, rows: readonly MessageRow[]): Promise<ReadonlySet<string>> {
  const ids = [...new Set(rows.flatMap((r) => (r.delayId === null ? [] : [r.delayId])))];
  if (ids.length === 0) return new Set();
  const own = await tx
    .select({ id: queueDelay.id, queueId: queueDelay.queueId })
    .from(queueDelay)
    .where(inArray(queueDelay.id, ids));
  const newest = await tx
    .selectDistinctOn([queueDelay.queueId], { id: queueDelay.id, queueId: queueDelay.queueId })
    .from(queueDelay)
    .where(inArray(queueDelay.queueId, [...new Set(own.map((o) => o.queueId))]))
    .orderBy(queueDelay.queueId, desc(queueDelay.at));
  const last = new Set(newest.map((n) => n.id));
  return new Set(ids.filter((id) => !last.has(id)));
}
