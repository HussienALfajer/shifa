// One look at what a clinic has due (spec A-09 criteria 3, 10, 16, 19, 32, 46; slice A-09-03;
// ADR-0036, ADR-0064), in one transaction that holds the clinic's WhatsApp row: what is no longer
// true is dropped, what no channel carries becomes a task, and at most one message is claimed to be
// sent. The appointment, the chart's phone, its opt-in and the installment are read now, not when
// the message was planned. Nothing is sent here: the gateway is called after the commit, and asks
// once more (`stillToSend`), as other work of the clinic may have gone before it.
import { message, messageAttempt, type TaskReason, type Tx, tenant } from '@shifa/db';
import { and, asc, desc, eq, inArray, lte } from 'drizzle-orm';
import type { SessionRow } from '../session-store.ts';
import { zonesOf } from './appointments.ts';
import { type Carrier, carrierOf, lateReason, refusalOf, wordsOf } from './carrier.ts';
import { type ChartFacts, chartFacts, textFacts, textOf } from './content.ts';
import { fullPhones, sentLastHour } from './counts.ts';
import { drop, type MessageRow, toTasks } from './ledger.ts';
import type { AppDevice, InstallmentsPort, PatientAppPort } from './ports.ts';
import { HOURLY_CAP, isQuiet, postponed } from './timing.ts';
import { sortTruth } from './truth.ts';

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
      tasks.push({ row, reason: lateReason(refusal) });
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
  const next = await nextToSend(tx, carrier.session, sends, now);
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

/**
 * One at a time, a gap between two, and no more than the hour allows, for the clinic (ADR-0036) and
 * for one phone: a phone that had its share waits, and those behind it go first.
 */
async function nextToSend(
  tx: Tx,
  session: SessionRow | null,
  sends: readonly Ready[],
  now: Date,
): Promise<Ready[]> {
  if (session === null || sends.length === 0) return [];
  if (session.nextSendAt !== null && session.nextSendAt > now) return [];
  const [busy] = await tx
    .select({ id: message.id })
    .from(message)
    .where(and(eq(message.state, 'sending'), eq(message.channel, 'whatsapp')))
    .limit(1);
  if (busy || (await sentLastHour(tx, now)).length >= HOURLY_CAP) return [];
  const full = await fullPhones(tx, now);
  return sends.filter((s) => !full.has(s.chart.phone)).slice(0, 1);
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

/**
 * Asked right before the gateway is called: the claim may have waited behind other work of the
 * clinic. True holds the message for two minutes more. Taken by a member since then, it is left to
 * them; anything else that changed puts it back for the next look, which says why it does not go.
 */
export async function stillToSend(
  tx: Tx,
  tenantId: string,
  { row: { id }, attemptId, phoneE164 }: Claimed,
  installments: InstallmentsPort,
  now: Date,
): Promise<boolean> {
  const { session, state } = await carrierOf(tx, tenantId, now, { lock: true });
  const [row] = await tx
    .select()
    .from(message)
    .where(and(eq(message.id, id), eq(message.state, 'sending')))
    .for('update');
  if (!row) return false;
  const { live } = await sortTruth(tx, [row], installments);
  const words = await wordsOf(tx, [phoneE164], session?.numberE164 ?? null);
  const goes = live.length === 1 && refusalOf(words.get(phoneE164), state) === null;
  if (!goes) await tx.delete(messageAttempt).where(eq(messageAttempt.id, attemptId));
  await tx
    .update(message)
    .set(goes ? { updatedAt: now } : { state: 'waiting', channel: null, updatedAt: now })
    .where(eq(message.id, id));
  return goes;
}
