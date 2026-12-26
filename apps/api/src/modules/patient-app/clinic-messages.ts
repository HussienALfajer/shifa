// The clinics' messages in the app (spec A-11b criteria 28, 29; ADR-0038; slice A-11b-04), as the message
// worker asks for them: which phones a chart's messages reach, and the line in each inbox. A chart is
// followed by every account linked to it, but only the account on the chart's own number stands for
// its WhatsApp: a relative's phone hears too, and takes no other channel's place. What is said of a
// follow-up or an installment goes to that account, or to one the file is open to.
import {
  type AuthDb,
  chartLink,
  type PatientDb,
  patientDevice,
  patientInbox,
  type Tx,
  tenant,
} from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import {
  type AppChartPhone,
  type AppDevice,
  type InboxMessage,
  type PatientAppPort,
  PRIVATE_EVENTS,
} from '../messaging/index.ts';
import { reachOf, writeLine } from '../patient-account/index.ts';
import { heardBy } from './followers.ts';

type LinkRow = typeof chartLink.$inferSelect;

/** The open links of these charts, one for each account of a chart, the first made. */
async function linksOf(tx: Tx, patientIds: readonly string[]): Promise<LinkRow[]> {
  const ids = [...new Set(patientIds)];
  if (ids.length === 0) return [];
  const rows = await tx
    .select()
    .from(chartLink)
    .where(and(inArray(chartLink.patientId, ids), isNull(chartLink.endedAt)))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
  const seen = new Set<string>();
  return rows.filter(({ patientId, accountId }) => {
    const key = `${patientId}:${accountId}`;
    return !seen.has(key) && seen.add(key);
  });
}

export class ClinicMessages implements PatientAppPort {
  constructor(
    private readonly db: PatientDb,
    private readonly authDb: AuthDb,
  ) {}

  async devices(
    tx: Tx,
    charts: readonly AppChartPhone[],
    now: Date,
  ): Promise<ReadonlyMap<string, AppDevice[]>> {
    const links = await linksOf(
      tx,
      charts.map((c) => c.patientId),
    );
    const reach = await reachOf(
      this.authDb,
      links.map((l) => l.accountId),
      now,
    );
    const phones = new Map(charts.map((c) => [c.patientId, c.phoneE164]));
    const found = new Map<string, AppDevice[]>();
    for (const { tenantId, patientId, accountId, access } of links) {
      const account = reach.get(accountId);
      if (!account) continue;
      const own = account.phoneE164 === phones.get(patientId);
      const devices = heardBy(account.devices, tenantId).map(({ id, token, silent }) => ({
        id,
        accountId,
        token,
        silent: silent || !own,
        hearsPrivate: own || access === 'file',
      }));
      found.set(patientId, [...(found.get(patientId) ?? []), ...devices]);
    }
    return found;
  }

  async inbox(tx: Tx, of: InboxMessage, now: Date): Promise<boolean> {
    const links = await linksOf(tx, [of.patientId]);
    const ids = links.map((l) => l.accountId);
    const reach = await reachOf(this.authDb, ids, now);
    const [clinic] = await tx.select({ id: tenant.id, name: tenant.name }).from(tenant);
    if (!clinic) throw new Error('a message without its clinic');
    const { event, appointmentId, subjectAt, queueNumber, expectedAt, delayMinutes } = of;
    let written = false;
    for (const { accountId, personId, access } of links) {
      const account = reach.get(accountId);
      if (!account) continue;
      const own = account.phoneE164 === of.phoneE164;
      if (PRIVATE_EVENTS.has(event) && !own && access !== 'file') continue;
      const subject = {
        ...(subjectAt ? { startsAt: (expectedAt ?? subjectAt).toISOString() } : {}),
        ...(queueNumber === null ? {} : { number: queueNumber }),
        ...(expectedAt ? { expectedAt: expectedAt.toISOString() } : {}),
        ...(delayMinutes === null ? {} : { delayMinutes }),
      };
      const line = {
        sourceId: of.id,
        event,
        personId,
        clinic,
        subject: subjectAt ? subject : null,
        target: appointmentId === null ? null : { kind: 'appointment' as const, id: appointmentId },
      };
      await writeLine(this.db, accountId, line, now);
      written = true;
    }
    return written;
  }

  async carried(
    tx: Tx,
    { id, patientId, phoneE164 }: AppChartPhone & { id: string },
  ): Promise<void> {
    const links = await linksOf(tx, [patientId]);
    const accounts = links.map((l) => l.accountId);
    for (const [accountId, account] of await reachOf(this.authDb, accounts, new Date())) {
      if (account.phoneE164 !== phoneE164) continue;
      await this.db.withAccount(accountId, (own) =>
        own.update(patientInbox).set({ whatsapp: true }).where(eq(patientInbox.sourceId, id)),
      );
    }
  }

  async dead(_tx: Tx, deviceId: string): Promise<void> {
    await this.authDb.withAuth((tx) =>
      tx.update(patientDevice).set({ pushToken: null }).where(eq(patientDevice.id, deviceId)),
    );
  }
}
