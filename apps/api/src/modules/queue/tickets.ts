// A waiting patient's ticket (spec A-05 criteria 14, 15, 40, 44; SCH-28; slice A-05-07; contract
// `Ticket`): minted in the arrival's and the walk-in's transaction and rebuilt on a reprint. The
// token is derived (ticket-token.ts), so minting only records its hash: one `server` row per
// appointment and day (a repeat is ON CONFLICT DO NOTHING, so a replay or a no-show undone keeps
// the same link), expiring at the end of the branch's day; rows two days past their day are
// deleted then, per clinic. The ticket reads what the member's answer already holds (the entry's
// number, `ahead` and expected time, the card's doctor and room), so it equals the board, and
// the branch's `ticketLabel` and `ticketWidth`. The label: the doctor and the room, or the room
// alone; the doctor's name when the doctor has no room today (criterion 44).
import {
  PROVISIONAL_TICKET_TOKEN,
  type QueueCard,
  type QueueEntry,
  type QueueTicketLabel,
  type QueueTicketWidth,
  type Ticket,
} from '@shifa/contracts';
import { branch, queueTicketToken, type Tx, tenant } from '@shifa/db';
import { and, eq, lt } from 'drizzle-orm';
import type { TicketLinks } from '../identity/index.ts';
import { optInInvites } from '../messaging/index.ts';
import { chartPhones } from '../patients/index.ts';
import { branchValues, QUEUE_TICKET_LABEL_KEY, QUEUE_TICKET_WIDTH_KEY } from '../settings/index.ts';
import type { DayOccurrence } from './day.ts';
import { ticketExpiry, ticketRowId, ticketToken, ticketTokenHash } from './ticket-token.ts';

const DAY_MS = 86_400_000;
/** A token answers 410 this long after its day, then its row is gone (404). */
export const TICKET_GRACE_MS = 2 * DAY_MS;

export interface TicketPlace {
  clinicName: string;
  branchName: string;
  /** The branch's phone (E.164), or null. */
  phone: string | null;
}

/** The clinic's and the branch's names and the branch's phone. */
export async function placeOf(tx: Tx, branchId: string): Promise<TicketPlace> {
  const [row] = await tx
    .select({ clinic: tenant.name, branch: branch.name, phone: branch.phone })
    .from(branch)
    .innerJoin(tenant, eq(tenant.id, branch.tenantId))
    .where(eq(branch.id, branchId));
  return {
    clinicName: row?.clinic ?? '',
    branchName: row?.branch ?? '',
    phone: row?.phone ?? null,
  };
}

/** The label a ticket and the public page show for the card's doctor and room. */
export function labelOf(card: QueueCard, label: QueueTicketLabel): string {
  const room = card.room?.name ?? null;
  if (room === null) return card.doctor.name;
  return label === 'doctor_and_room' ? `${card.doctor.name} · ${room}` : room;
}

/** The branch's ticket label and width settings. */
export async function ticketSettings(
  tx: Tx,
  tenantId: string,
  branchId: string,
): Promise<{ label: QueueTicketLabel; width: QueueTicketWidth }> {
  const { values } = await branchValues(tx, tenantId, branchId, [
    QUEUE_TICKET_LABEL_KEY,
    QUEUE_TICKET_WIDTH_KEY,
  ]);
  return {
    label: values.get(QUEUE_TICKET_LABEL_KEY) as QueueTicketLabel,
    width: values.get(QUEUE_TICKET_WIDTH_KEY) as QueueTicketWidth,
  };
}

/**
 * Records the appointment's server token for the occurrence's day (once) and clears the
 * clinic's rows two days past their day; the token.
 */
export async function mintTicket(
  tx: Tx,
  links: TicketLinks,
  tenantId: string,
  appointmentId: string,
  o: DayOccurrence,
  zone: string,
  now: Date,
): Promise<string> {
  const token = ticketToken(links.key, { tenantId, appointmentId, date: o.date });
  const hash = ticketTokenHash(token);
  await tx
    .delete(queueTicketToken)
    .where(
      and(
        eq(queueTicketToken.tenantId, tenantId),
        lt(queueTicketToken.expiresAt, new Date(now.getTime() - TICKET_GRACE_MS)),
      ),
    );
  await tx
    .insert(queueTicketToken)
    .values({
      id: ticketRowId(hash),
      tenantId,
      appointmentId,
      queueId: o.queueId,
      tokenHash: hash,
      origin: 'server',
      expiresAt: ticketExpiry(o.date, zone),
    })
    .onConflictDoNothing({ target: queueTicketToken.id });
  return token;
}

/**
 * Records a ticket printed offline (A-05-13), for the sync of A-05-09: its token (`p`, the
 * branch's local date `YYYYMMDD`, 22 characters) as a `provisional` row of the appointment,
 * expiring at the end of that day as the server's. A repeat for the same appointment is ON
 * CONFLICT DO NOTHING; a token already held by another appointment or clinic is never taken
 * over (security review L2): false then (A-05-09: the device reprints with the server's token).
 */
export async function registerProvisionalToken(
  tx: Tx,
  input: {
    tenantId: string;
    appointmentId: string;
    queueId: string;
    /** The occurrence's local date (YYYY-MM-DD). */
    date: string;
    zone: string;
    token: string;
  },
): Promise<boolean> {
  const match = PROVISIONAL_TICKET_TOKEN.exec(input.token);
  if (match?.[1] !== input.date.replaceAll('-', '')) {
    throw new Error('not an offline ticket token of the occurrence’s day');
  }
  const hash = ticketTokenHash(input.token);
  const id = ticketRowId(hash);
  const added = await tx
    .insert(queueTicketToken)
    .values({
      id,
      tenantId: input.tenantId,
      appointmentId: input.appointmentId,
      queueId: input.queueId,
      tokenHash: hash,
      origin: 'provisional',
      expiresAt: ticketExpiry(input.date, input.zone),
    })
    .onConflictDoNothing({ target: queueTicketToken.id })
    .returning({ id: queueTicketToken.id });
  if (added.length > 0) return true;
  // Held already: only this clinic's row of this appointment is a repeat (RLS hides another's).
  const [held] = await tx
    .select({ appointmentId: queueTicketToken.appointmentId })
    .from(queueTicketToken)
    .where(and(eq(queueTicketToken.id, id), eq(queueTicketToken.tenantId, input.tenantId)));
  return held?.appointmentId === input.appointmentId;
}

/** The ticket of `entry` as its card shows it now. */
export async function buildTicket(
  tx: Tx,
  links: TicketLinks,
  input: {
    tenantId: string;
    branchId: string;
    token: string;
    entry: QueueEntry;
    card: QueueCard;
    now: Date;
    copy: boolean;
  },
): Promise<Ticket> {
  const { entry, card } = input;
  if (entry.ticketNumber === null) throw new Error('a ticket without a number');
  const place = await placeOf(tx, input.branchId);
  const settings = await ticketSettings(tx, input.tenantId, input.branchId);
  // A-09-02: how to turn the clinic's messages on, for a phone that never wrote to it.
  const phone = (await chartPhones(tx, [entry.patient.id])).get(entry.patient.id);
  const optIn = await optInInvites(tx, input.tenantId, phone ? [phone] : [], input.now);
  return {
    clinicName: place.clinicName,
    branchName: place.branchName,
    label: labelOf(card, settings.label),
    ticketNumber: entry.ticketNumber,
    ahead: entry.status === 'waiting' ? entry.ahead : null,
    expectedAt: entry.status === 'waiting' ? entry.expectedAt : null,
    printedAt: input.now.toISOString(),
    width: settings.width,
    url: links.url(input.token),
    provisional: false,
    copy: input.copy,
    optIn: optIn(phone),
  };
}
