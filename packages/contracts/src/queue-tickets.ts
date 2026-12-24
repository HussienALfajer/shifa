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
import { OptInInvite } from './messaging-shapes.ts';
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
    /** «راسلنا لتصلك تذكيرات مواعيدك» (A-09-02): null when the phone wrote before or none is linked. */
    optIn: OptInInvite.nullable(),
  })
  .meta({ id: 'Ticket' });
export type Ticket = z.infer<typeof Ticket>;

export const QueueTicketParams = z
  .object({ appointmentId: z.uuid() })
  .meta({ id: 'QueueTicketParams' });

/**
 * The public status page's state (criterion 16): `waiting`; `called` once in the room; `done`
 * after the visit or a no-show after arrival («انتهى دورك»; OD-178: the page never says the
 * patient was marked absent); `cancelled`.
 */
export const PublicQueueState = z
  .enum(['waiting', 'called', 'done', 'cancelled'])
  .meta({ id: 'PublicQueueState' });
export type PublicQueueState = z.infer<typeof PublicQueueState>;

/** How often the public page reads again (seconds). */
export const PUBLIC_QUEUE_REFRESH_SECONDS = 20;

/**
 * What anyone holding the QR sees (criterion 16; contract row "Public QR page"): numbers and the
 * place only. Strict: no name, phone, file number or id field exists. `nowNumber` the number in
 * the room; `ahead`, `expectedAt` only while waiting; `delayMinutes` the doctor's delay (0 once
 * «بدأ», null without one); `clinicPhone` the branch's phone (I22); `provisionalOrigin` true when
 * the ticket was printed offline (A-05-13) and its link remapped at sync. Open as every response
 * (clients accept fields added later); the leak test parses each answer strictly.
 */
export const PublicQueueStatus = z
  .object({
    clinicName: z.string(),
    branchName: z.string(),
    label: z.string(),
    state: PublicQueueState,
    ticketNumber: z.int().min(1),
    nowNumber: z.int().min(1).nullable(),
    ahead: z.int().min(0).nullable(),
    expectedAt: Stamp.nullable(),
    delayMinutes: z.int().min(0).nullable(),
    clinicPhone: z.string().nullable(),
    refreshSeconds: z.int().min(1),
    provisionalOrigin: z.boolean(),
  })
  .meta({ id: 'PublicQueueStatus' });
export type PublicQueueStatus = z.infer<typeof PublicQueueStatus>;

/** Any string: the format is checked by the route, which answers 404 for anything else. */
export const PublicQueueParams = z.object({ token: z.string() }).meta({ id: 'PublicQueueParams' });

export const publicQueueStatus = defineContract({
  operationId: 'publicQueueStatus',
  method: 'GET',
  path: '/public/queue/:token',
  summary: 'A ticket’s place in the queue, for the QR page: numbers only, no personal data',
  public: true,
  // 404 `not_found` (unknown), 410 `expired` (after the branch day), 404 `not_synced` (an
  // offline ticket not yet synced), 429 `rate_limited` with Retry-After, 503 `service_unavailable`
  // (the kill switch `queue.public_page` is off).
  request: { params: PublicQueueParams },
  responses: {
    200: PublicQueueStatus,
    404: ErrorEnvelope,
    410: ErrorEnvelope,
    429: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const queueTicket = defineContract({
  operationId: 'queueTicket',
  method: 'GET',
  path: '/queue/entries/:appointmentId/ticket',
  summary: 'Reprint a waiting patient’s ticket: the same link, marked as a copy',
  // 409 `not_waiting` (done, no-show or cancelled); 404 (not today, another clinic, or another
  // doctor's patient for a doctor); 403 `branch_not_held` (a branch of the clinic the member
  // holds no role in), as every queue write.
  request: { params: QueueTicketParams },
  responses: { 200: Ticket, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
