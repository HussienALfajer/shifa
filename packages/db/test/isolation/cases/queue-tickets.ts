// Isolation case of the A-05-07 ticket tokens: `queue_ticket_token` holds a ticket's QR token as
// its SHA-256 only (read, added, deleted two days after its day; never updated). Its key is the
// hash's first 128 bits, unique across clinics, so each clinic's row has its own token here. The
// public read finds a row across clinics only through queue_ticket_lookup() (privileges-ticket).
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { queueTicketToken } from '../../../src/index.ts';
import { defineIsolationCase } from '../define.ts';
import { ISOLATION_APPOINTMENT } from './appointments.ts';
import { prepareOccurrences, QUEUE } from './queue.ts';

const hashOf = (tenantId: string) =>
  createHash('sha256').update(`isolation ticket ${tenantId}`).digest('hex');
const idOf = (hash: string) =>
  `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;

export const queueTicketTokenCase = defineIsolationCase({
  table: 'queue_ticket_token',
  prepare: prepareOccurrences,
  withoutPrivilege: ['update'],
  seed: async (tx, tenantId) => {
    const hash = hashOf(tenantId);
    await tx.insert(queueTicketToken).values({
      id: idOf(hash),
      tenantId,
      appointmentId: ISOLATION_APPOINTMENT,
      queueId: QUEUE,
      tokenHash: hash,
      origin: 'server',
      expiresAt: new Date('2026-12-05T21:00:00Z'),
    });
  },
  paths: {
    'an appointment’s tokens (reprint, provisional origin)': (tx) =>
      tx
        .select()
        .from(queueTicketToken)
        .where(eq(queueTicketToken.appointmentId, ISOLATION_APPOINTMENT)),
    'a clinic’s tokens past their day (clean-up)': (tx) =>
      tx
        .select()
        .from(queueTicketToken)
        .where(eq(queueTicketToken.expiresAt, new Date('2026-12-05T21:00:00Z'))),
  },
});
