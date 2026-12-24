// Who turned the clinic's messages on (spec A-09 criteria 15, 16, 42; ADR-0060), in the caller's
// transaction: one row per phone and clinic number. The first message of any kind turns them on;
// after «إيقاف» only «اشتراك» does. Messages are ordered by their own time, and at the same second
// the opt-out wins, so a late or repeated delivery never turns messages on against the person.
import { OPT_IN_KEYWORD, type OptInInvite } from '@shifa/contracts';
import { type Tx, whatsappOptIn, whatsappSession } from '@shifa/db';
import { and, eq, inArray } from 'drizzle-orm';
import { featureOn } from '../entitlements/index.ts';

/** The entitlement of criterion 32. */
export const WHATSAPP_FEATURE = 'messaging.whatsapp';

const HOUR = 3_600_000;

export type Word = 'in' | 'out' | null;

export interface OptInResult {
  state: 'on' | 'stopped';
  /** The person stopped messages now, and hears it once. */
  confirmStop: boolean;
}

const later = (a: Date | null, b: Date): Date => (a !== null && a > b ? a : b);

/** Records one message from `phoneE164` to the clinic's number `numberE164`. */
export async function recordInbound(
  tx: Tx,
  of: { tenantId: string; numberE164: string; phoneE164: string; word: Word; sentAt: Date },
): Promise<OptInResult> {
  const { word, sentAt, ...key } = of;
  const first = word === 'out' ? 'stopped' : 'on';
  const [created] = await tx
    .insert(whatsappOptIn)
    .values({
      ...key,
      state: first,
      stateAt: sentAt,
      askedOnAt: word === 'in' ? sentAt : null,
      askedOffAt: word === 'out' ? sentAt : null,
      firstAt: sentAt,
      lastInboundAt: sentAt,
    })
    .onConflictDoNothing({
      target: [whatsappOptIn.tenantId, whatsappOptIn.numberE164, whatsappOptIn.phoneE164],
    })
    .returning({ id: whatsappOptIn.id });
  if (created) return { state: first, confirmStop: first === 'stopped' };
  const [row] = await tx
    .select()
    .from(whatsappOptIn)
    .where(
      and(eq(whatsappOptIn.numberE164, of.numberE164), eq(whatsappOptIn.phoneE164, of.phoneE164)),
    )
    .for('update');
  if (!row) throw new Error('opt-in row not found');
  // The two words alone decide, each by its latest time, so messages may arrive in any order.
  const on = word === 'in' ? later(row.askedOnAt, sentAt) : row.askedOnAt;
  const off = word === 'out' ? later(row.askedOffAt, sentAt) : row.askedOffAt;
  const firstAt = sentAt < row.firstAt ? sentAt : row.firstAt;
  const stopped = off !== null && (on === null || off >= on);
  const state = stopped ? 'stopped' : 'on';
  const stateAt = stopped ? off : off === null || on === null ? firstAt : on;
  await tx
    .update(whatsappOptIn)
    .set({
      state,
      stateAt,
      askedOnAt: on,
      askedOffAt: off,
      firstAt,
      lastInboundAt: later(row.lastInboundAt, sentAt),
    })
    .where(eq(whatsappOptIn.id, row.id));
  // Someone switching on and off again and again hears the confirmation once an hour at most.
  const toggling =
    row.stateAt.getTime() > row.firstAt.getTime() &&
    sentAt.getTime() - row.stateAt.getTime() < HOUR;
  return { state, confirmStop: state === 'stopped' && row.state === 'on' && !toggling };
}

/** What a patient writes, and where: the poster, the card and the papers' QR. */
export const inviteTo = (numberE164: string): OptInInvite => ({
  link: `https://wa.me/${numberE164.slice(1)}?text=${encodeURIComponent(OPT_IN_KEYWORD)}`,
  phone: numberE164,
  keyword: OPT_IN_KEYWORD,
});

/** The clinic's linked number while the clinic has the feature, or null. */
export async function linkedNumber(tx: Tx, tenantId: string, now: Date): Promise<string | null> {
  const [row] = await tx
    .select({ number: whatsappSession.numberE164 })
    .from(whatsappSession)
    .where(and(eq(whatsappSession.tenantId, tenantId), eq(whatsappSession.status, 'linked')));
  if (!row?.number) return null;
  return (await featureOn(tx, tenantId, WHATSAPP_FEATURE, now)) ? row.number : null;
}

/** The invitation a paper carries for each phone, null for one that already wrote (criterion 42). */
export async function optInInvites(
  tx: Tx,
  tenantId: string,
  phones: readonly string[],
  now: Date,
): Promise<(phoneE164: string | null | undefined) => OptInInvite | null> {
  const asked = [...new Set(phones)];
  const number = asked.length === 0 ? null : await linkedNumber(tx, tenantId, now);
  if (number === null) return () => null;
  const known = await tx
    .select({ phone: whatsappOptIn.phoneE164 })
    .from(whatsappOptIn)
    .where(and(eq(whatsappOptIn.numberE164, number), inArray(whatsappOptIn.phoneE164, asked)));
  const wrote = new Set(known.map((k) => k.phone));
  const invite = inviteTo(number);
  return (phone) => (phone && !wrote.has(phone) ? invite : null);
}
