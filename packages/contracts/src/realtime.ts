// Realtime (spec A-05 criteria 19, 20; SCH-29; ADR-0015; slice A-05-05; the screen contract's
// "Realtime" rows): after a change commits, the API publishes a minimal signal on Centrifugo and
// clients refetch what they may read. A signal holds kinds, ids and integers only, never a name,
// phone, file number, note or appointment id: every shape is `.strict()` and no string field can
// hold free text (the leak test parses every payload the queue suite writes against it).
// * Staff: `GET /realtime/token` gives a 5-minute connection token whose `channels` claim names
//   `queue:<tenant>:<branch>` of the session's current branch and, for each open visit asked for
//   that the member may read, `clinical:<tenant>:<visit>` (A-07-02). Subscriptions are
//   server-side: a client cannot ask for another. A branch switch or an opened visit fetches a
//   new token.
// * Signals: `queue` (a queue changed; `version` its occurrence's new version), `screens` (the
//   branch's screens changed), `billing.rates` (a rate entered or a branch rate ended;
//   A-06-03), `billing.invoice` (an invoice changed; A-06-04b), `billing.session` (a cash session
//   changed; A-06-05), `clinical.visit` (a visit changed; A-07-02), `clinical.unsigned`
//   (a doctor's list to sign; A-07-07), `clinical.attachment` (a chart's files; A-07-09), `clinical.prescription`
//   (a visit's draft or issued prescription; A-08-03), `clinical.documents` (the branch's papers of
//   the day; A-08-04), `call_result` (what a screen did with a call; A-10-03). `screen`, `call` and `test` go to a screen's own channel and are published
//   by A-05-06 (`GET /screen/realtime-token`); `voice` as well (A-10-02).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';

const version = z.int().min(0);

export const QueueSignal = z
  .object({ kind: z.literal('queue'), queueId: z.uuid(), version })
  .strict()
  .meta({ id: 'QueueSignal' });
export const ScreensSignal = z
  .object({ kind: z.literal('screens'), version })
  .strict()
  .meta({ id: 'ScreensSignal' });
export const ScreenSignal = z
  .object({ kind: z.literal('screen'), version })
  .strict()
  .meta({ id: 'ScreenSignal' });
export const CallSignal = z
  .object({ kind: z.literal('call'), callId: z.uuid() })
  .strict()
  .meta({ id: 'CallSignal' });
/** A rate was entered or a branch rate ended (A-06-03): refetch `GET /billing/rates/now`. */
export const BillingRatesSignal = z
  .object({ kind: z.literal('billing.rates'), version })
  .strict()
  .meta({ id: 'BillingRatesSignal' });
/** An invoice changed (A-06-04b): an open drawer refetches `GET /billing/invoices/:id`. */
export const BillingInvoiceSignal = z
  .object({
    kind: z.literal('billing.invoice'),
    invoiceId: z.uuid(),
    version,
    /** The invoice's appointment, or null: the queue board refetches the card holding it. */
    appointmentId: z.uuid().nullable(),
  })
  .strict()
  .meta({ id: 'BillingInvoiceSignal' });
/** A cash session changed (A-06-05): «صندوقي» and «الصناديق» refetch what they may read. */
export const BillingSessionSignal = z
  .object({ kind: z.literal('billing.session'), sessionId: z.uuid(), version })
  .strict()
  .meta({ id: 'BillingSessionSignal' });
/**
 * A visit changed (A-07-02), on its own channel `clinical:<tenant>:<visit>`: the open visit screen
 * refetches `GET /clinical/visits/:id`.
 */
export const ClinicalVisitSignal = z
  .object({ kind: z.literal('clinical.visit'), visitId: z.uuid(), version })
  .strict()
  .meta({ id: 'ClinicalVisitSignal' });
/**
 * A doctor's drafts to sign or new addenda changed (A-07-07), on the branch's channel: that member
 * refetches `GET /queue/mine` and `GET /clinical/visits/unsigned`.
 */
export const ClinicalUnsignedSignal = z
  .object({ kind: z.literal('clinical.unsigned'), memberId: z.uuid() })
  .strict()
  .meta({ id: 'ClinicalUnsignedSignal' });
/**
 * A chart's attachments changed (A-07-09), on the chart's channel `clinical:<tenant>:<patient>` and
 * its visit's: the open screen refetches its attachments.
 */
export const ClinicalAttachmentSignal = z
  .object({ kind: z.literal('clinical.attachment'), patientId: z.uuid() })
  .strict()
  .meta({ id: 'ClinicalAttachmentSignal' });
/**
 * A prescription of a visit changed (A-08-03), on the visit's channel: an open prescription screen
 * refetches it, and the visit screen its card. `version` is that prescription's own.
 */
export const ClinicalPrescriptionSignal = z
  .object({
    kind: z.literal('clinical.prescription'),
    visitId: z.uuid(),
    prescriptionId: z.uuid(),
    version,
  })
  .strict()
  .meta({ id: 'ClinicalPrescriptionSignal' });
/**
 * The branch's issued documents changed (A-08-04: one issued, printed, cancelled or taken back), on
 * the branch's channel: «أوراق اليوم» refetches `POST /clinical/documents/today`.
 */
export const ClinicalDocumentsSignal = z
  .object({ kind: z.literal('clinical.documents'), branchId: z.uuid() })
  .strict()
  .meta({ id: 'ClinicalDocumentsSignal' });
/**
 * The clinic's WhatsApp changed (A-09-02), on each owner's own channel: «واتساب العيادة» refetches
 * `GET /messaging/whatsapp` (and its trial).
 */
export const MessagingWhatsAppSignal = z
  .object({ kind: z.literal('messaging.whatsapp'), version })
  .strict()
  .meta({ id: 'MessagingWhatsAppSignal' });
/** A member has new notices (A-09-04), on their own channel: the bell refetches. */
export const NoticesSignal = z
  .object({ kind: z.literal('notices') })
  .strict()
  .meta({ id: 'NoticesSignal' });
/** The branch's «رسائل بانتظار الإرسال» changed (A-09-03), on its queue channel. */
export const MessagingTasksSignal = z
  .object({ kind: z.literal('messaging.tasks') })
  .strict()
  .meta({ id: 'MessagingTasksSignal' });
/** The branch's cancel requests or unclear replies changed (A-09-04), on its queue channel. */
export const MessagingRepliesSignal = z
  .object({ kind: z.literal('messaging.replies') })
  .strict()
  .meta({ id: 'MessagingRepliesSignal' });
/** The branch's «طلبات الحجز» changed (A-11a-04), on its queue channel. */
export const BookingRequestsSignal = z
  .object({ kind: z.literal('booking.requests') })
  .strict()
  .meta({ id: 'BookingRequestsSignal' });
/** `sound`: the chime and «الرقم واحد» as well (A-10-03). */
export const TestSignal = z
  .object({ kind: z.literal('test'), sound: z.literal(true).optional() })
  .strict()
  .meta({ id: 'TestSignal' });

/** A screen said what it did with a call (A-10-03): refetch the board, «دوري» or the open log. */
export const CallResultSignal = z
  .object({ kind: z.literal('call_result'), callId: z.uuid() })
  .strict()
  .meta({ id: 'CallResultSignal' });

/**
 * What the screens may say changed: a voice pack published, returned to, or one of its clips
 * stopped (A-10-02), or the branch's voice saved or muted (A-10-03). Read `GET /screen/state` and
 * `GET /screen/voice/clips` again on every one: the two kinds count `version` apart, so one is not
 * to be compared with another.
 */
export const VoiceSignal = z
  .object({ kind: z.literal('voice'), version })
  .strict()
  .meta({ id: 'VoiceSignal' });

/**
 * A queue moved (A-11b-04), on its patients' channel `turn:<tenant>:<queue>`: the app reads its turn
 * again. It holds nothing else, so nobody learns another's place from it.
 */
export const TurnSignal = z
  .object({ kind: z.literal('turn') })
  .strict()
  .meta({ id: 'TurnSignal' });

/** Every payload the relay may publish (A-05-05 `queue`, `screens`; A-05-06 the rest). */
export const RealtimeSignal = z
  .discriminatedUnion('kind', [
    QueueSignal,
    ScreensSignal,
    BillingRatesSignal,
    BillingInvoiceSignal,
    BillingSessionSignal,
    ClinicalVisitSignal,
    ClinicalUnsignedSignal,
    ClinicalAttachmentSignal,
    ClinicalPrescriptionSignal,
    ClinicalDocumentsSignal,
    MessagingWhatsAppSignal,
    NoticesSignal,
    MessagingTasksSignal,
    MessagingRepliesSignal,
    BookingRequestsSignal,
    CallResultSignal,
    ScreenSignal,
    CallSignal,
    TestSignal,
    VoiceSignal,
    TurnSignal,
  ])
  .meta({ id: 'RealtimeSignal' });
export type RealtimeSignal = z.infer<typeof RealtimeSignal>;

/** Signals of a staff member's channels: `queue:<tenant>:<branch>`, `clinical:<tenant>:<visit or chart>`. */
export const StaffSignal = z
  .discriminatedUnion('kind', [
    QueueSignal,
    ScreensSignal,
    BillingRatesSignal,
    BillingInvoiceSignal,
    BillingSessionSignal,
    ClinicalVisitSignal,
    ClinicalUnsignedSignal,
    ClinicalAttachmentSignal,
    ClinicalPrescriptionSignal,
    ClinicalDocumentsSignal,
    MessagingWhatsAppSignal,
    NoticesSignal,
    MessagingTasksSignal,
    MessagingRepliesSignal,
    BookingRequestsSignal,
    CallResultSignal,
  ])
  .meta({ id: 'StaffSignal' });
export type StaffSignal = z.infer<typeof StaffSignal>;

/** Signals of a screen's channel `screen:<tenant>:<screen>` (A-05-06). */
export const ScreenChannelSignal = z
  .discriminatedUnion('kind', [ScreenSignal, CallSignal, TestSignal, VoiceSignal])
  .meta({ id: 'ScreenChannelSignal' });
export type ScreenChannelSignal = z.infer<typeof ScreenChannelSignal>;

export const REALTIME_RULES = {
  /** A connection token lives this long; clients refresh it before it ends. */
  tokenSeconds: 300,
  /** While the socket is down this long, staff screens poll (criterion 19's fallback). */
  offlineBeforePollMs: 5000,
  pollMs: 15_000,
  /** Open visits one token may listen to (A-07-02). */
  visitsMax: 5,
} as const;

const idList = z
  .string()
  .max(200)
  .refine((list) => {
    const ids = list.split(',');
    return (
      ids.length <= REALTIME_RULES.visitsMax && ids.every((id) => z.uuid().safeParse(id).success)
    );
  });

/**
 * `visitIds`: the open visits (A-07-02); `chartIds`: the open charts (A-07-09). Ids separated by
 * commas, at most `visitsMax` of each.
 */
export const RealtimeTokenQuery = z
  .object({ visitIds: idList.optional(), chartIds: idList.optional() })
  .meta({ id: 'RealtimeTokenQuery' });
export type RealtimeTokenQuery = z.infer<typeof RealtimeTokenQuery>;

export const RealtimeToken = z
  .object({
    /** Connection JWT for Centrifugo (HS256). */
    token: z.string().min(1).max(4096),
    expiresAt: z.iso.datetime({ offset: true }),
    /**
     * The channels the token subscribes to (server-side): the member's own (A-09-02), the branch's
     * queue with `queue.view` in it, the open visits' and charts'.
     */
    channels: z
      .array(z.string().regex(/^(queue|clinical|member):[0-9a-f-]{36}:[0-9a-f-]{36}$/))
      .min(1),
    /** The WebSocket path on the same origin, e.g. `/connection/websocket`. */
    url: z.string().regex(/^\/(?!\/)[A-Za-z0-9/_-]*$/),
  })
  .meta({ id: 'RealtimeToken' });
export type RealtimeToken = z.infer<typeof RealtimeToken>;

export const realtimeToken = defineContract({
  operationId: 'realtimeToken',
  method: 'GET',
  path: '/realtime/token',
  summary: 'A short-lived Centrifugo connection token for the member’s and the branch’s channels',
  // Without an active branch, or on an archived one, the member's own channel alone (A-09-02). As on
  // every clinic route, a member whose roles are only in branches needs an active branch they hold:
  // 403. 503 `realtime_unavailable`.
  // A visit or chart the member may not read is left out of `channels`, never an error (A-07-02).
  request: { query: RealtimeTokenQuery },
  responses: { 200: RealtimeToken, 403: ErrorEnvelope, 404: ErrorEnvelope, 503: ErrorEnvelope },
});
