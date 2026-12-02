// A waiting patient's ticket (spec A-05 criteria 14, 15, 40; SCH-28; slice A-05-07; the screen
// contract's `Ticket` and the row "Reprint a ticket"): what the printed ticket shows, from the
// arrival and walk-in answers and from a reprint. `url` is the public link of the QR,
// `<clinic web>/q/<token>`: a 22-character token the API derives (HMAC under a server key) and
// stores only as a hash, so a reprint prints the same QR. `provisional` is false from the server
// (the reception device sets it on a ticket printed offline, A-05-13); `copy` true on a reprint.
// Keys and values only, never Arabic text: labels come from i18n on the client.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { QueueTicketWidth } from './queue-settings.ts';

const Stamp = z.iso.datetime();

/** 128 bits, base64url: the server's ticket token (the path of the QR link). */
export const TICKET_TOKEN = /^[A-Za-z0-9_-]{22}$/;
/** The offline format (A-05-13): `p`, the branch's local date `YYYYMMDD`, then 22 characters. */
export const PROVISIONAL_TICKET_TOKEN = /^p(\d{8})([A-Za-z0-9_-]{22})$/;

export const Ticket = z
  .object({
    clinicName: z.string(),
    branchName: z.string(),
    /**
     * By the branch's `ticketLabel`: the doctor's name and the room («… · العيادة 3»), or the
     * room alone; the doctor's name when the doctor has no room today (criterion 44).
     */
    label: z.string(),
    ticketNumber: z.int().min(1),
    /** Patients waiting before this one (null once called into the room). */
    ahead: z.int().min(0).nullable(),
    /** When this patient is expected in the room (null without an estimate). */
    expectedAt: Stamp.nullable(),
    printedAt: Stamp,
    width: QueueTicketWidth,
    /** The public status page of this ticket (the QR). */
    url: z.string(),
    provisional: z.boolean(),
    copy: z.boolean(),
  })
  .meta({ id: 'Ticket' });
export type Ticket = z.infer<typeof Ticket>;

export const QueueTicketParams = z
  .object({ appointmentId: z.uuid() })
  .meta({ id: 'QueueTicketParams' });

export const queueTicket = defineContract({
  operationId: 'queueTicket',
  method: 'GET',
  path: '/queue/entries/:appointmentId/ticket',
  summary: 'Reprint a waiting patient’s ticket: the same link, marked as a copy',
  // 409 `not_waiting` (done, no-show or cancelled); 404 (not today, or out of reach).
  request: { params: QueueTicketParams },
  responses: { 200: Ticket, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
