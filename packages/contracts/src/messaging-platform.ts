// Messaging as the super admin sees it (spec A-09 criteria 31, 46, 58; PLT-16, PLT-17; slice A-09-02).
// States, times and counts: never a clinic's number, a patient's number or a text. `sentToday`,
// `failedToday`, `waiting`, `movedToTasks` and `days` count a queue that A-09-03 builds: 0 or empty
// until then.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { WhatsAppQr, WhatsAppStateName } from './messaging-whatsapp.ts';
import { ClinicIdParams } from './platform.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
/** The super admin's words; a clinic's owner reads the reason of a stop. */
const Reason = z.string().trim().min(3).max(500);

export const MessagingDay = z
  .object({ date: z.iso.date(), sent: count, failed: count })
  .meta({ id: 'MessagingDay' });

export const ClinicMessaging = z
  .object({
    state: WhatsAppStateName,
    /** Since when it stands so; null when never linked. */
    since: Stamp.nullable(),
    lastSeenAt: Stamp.nullable(),
    pausedUntil: Stamp.nullable(),
    warnings30d: count,
    /** Messages of the last 30 days from people whose number WhatsApp hides. */
    hiddenNumbers: count,
    /** Phones that turned messages on with the linked number, a patient's or not. */
    optIns: count,
    days: z.array(MessagingDay).max(30),
    stopped: z.boolean(),
    stopReason: z.string().nullable(),
    stoppedAt: Stamp.nullable(),
    version: z.int().min(0),
  })
  .meta({ id: 'ClinicMessaging' });
export type ClinicMessaging = z.infer<typeof ClinicMessaging>;

export const StopClinicMessaging = z
  .strictObject({
    commandId: z.uuid(),
    expectVersion: z.int().min(0),
    stopped: z.boolean(),
    /** Required to stop. */
    reason: Reason.nullable(),
  })
  .refine((v) => !v.stopped || v.reason !== null, { path: ['reason'] })
  .meta({ id: 'StopClinicMessaging' });
export type StopClinicMessaging = z.infer<typeof StopClinicMessaging>;

export const ClinicMessagingStopped = z
  .object({ messaging: ClinicMessaging, movedToTasks: count })
  .meta({ id: 'ClinicMessagingStopped' });
export type ClinicMessagingStopped = z.infer<typeof ClinicMessagingStopped>;

export const PlatformNumberToday = z
  .object({
    /** Phones proven today. */
    verified: count,
    /** Started today and expired unproven. */
    incomplete: count,
    /** Messages today whose sender's number WhatsApp hides. */
    hidden: count,
  })
  .meta({ id: 'PlatformNumberToday' });

export const PlatformNumberState = z
  .enum(['not_linked', 'scanning', 'linking', 'linked', 'unlinked_by_phone', 'gateway_down'])
  .meta({ id: 'PlatformNumberState' });
export type PlatformNumberState = z.infer<typeof PlatformNumberState>;

export const PlatformNumber = z
  .object({
    state: PlatformNumberState,
    phoneMasked: z.string().nullable(),
    lastSeenAt: Stamp.nullable(),
    today: PlatformNumberToday,
  })
  .meta({ id: 'PlatformNumber' });

export const MessagingAttentionState = z
  .enum(['paused', 'awaiting_resume', 'unlinked_by_phone', 'gateway_down', 'unseen'])
  .meta({ id: 'MessagingAttentionState' });
export type MessagingAttentionState = z.infer<typeof MessagingAttentionState>;

export const MessagingClinicsToday = z
  .object({ linked: count, sentToday: count, failedToday: count })
  .meta({ id: 'MessagingClinicsToday' });

export const MessagingStoppedAll = z
  .object({ stopped: z.boolean(), reason: z.string().nullable(), at: Stamp.nullable() })
  .meta({ id: 'MessagingStoppedAll' });

/** A clinic that needs someone to look (criterion 58). */
export const MessagingAttention = z
  .object({
    clinicId: z.uuid(),
    name: z.string(),
    state: MessagingAttentionState,
    since: Stamp,
  })
  .meta({ id: 'MessagingAttention' });

export const PlatformMessaging = z
  .object({
    number: PlatformNumber,
    clinics: MessagingClinicsToday,
    attention: z.array(MessagingAttention),
    stoppedAll: MessagingStoppedAll,
    /** Messages waiting to leave: shown before all sending is stopped. */
    waiting: count,
  })
  .meta({ id: 'PlatformMessaging' });
export type PlatformMessaging = z.infer<typeof PlatformMessaging>;

export const LinkPlatformNumber = z
  .strictObject({ commandId: z.uuid() })
  .meta({ id: 'LinkPlatformNumber' });
export type LinkPlatformNumber = z.infer<typeof LinkPlatformNumber>;

export const StopAllMessaging = z
  .strictObject({ commandId: z.uuid(), stopped: z.boolean(), reason: Reason })
  .meta({ id: 'StopAllMessaging' });
export type StopAllMessaging = z.infer<typeof StopAllMessaging>;

export const clinicMessaging = defineContract({
  operationId: 'clinicMessaging',
  method: 'GET',
  path: '/platform/clinics/:id/messaging',
  summary: 'A clinic’s messaging health: states and counts, no number',
  request: { params: ClinicIdParams },
  responses: { 200: ClinicMessaging, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const clinicMessagingStop = defineContract({
  operationId: 'clinicMessagingStop',
  method: 'PUT',
  path: '/platform/clinics/:id/messaging/stop',
  summary: 'Stop a clinic’s automatic messages, or allow them again',
  request: { params: ClinicIdParams, body: StopClinicMessaging },
  // 409 `stale`.
  responses: {
    200: ClinicMessagingStopped,
    403: ErrorEnvelope,
    404: ErrorEnvelope,
    409: ErrorEnvelope,
  },
});

export const platformMessaging = defineContract({
  operationId: 'platformMessaging',
  method: 'GET',
  path: '/platform/messaging',
  summary: 'The platform’s number, the clinics that need attention and the stop of all sending',
  responses: { 200: PlatformMessaging, 403: ErrorEnvelope },
});

export const platformNumberLink = defineContract({
  operationId: 'platformNumberLink',
  method: 'POST',
  path: '/platform/messaging/link',
  summary: 'Start linking the platform’s number',
  request: { body: LinkPlatformNumber },
  // 409 `already_linked`; 503 `gateway_down`.
  responses: {
    200: PlatformMessaging,
    403: ErrorEnvelope,
    409: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const platformNumberUnlink = defineContract({
  operationId: 'platformNumberUnlink',
  method: 'DELETE',
  path: '/platform/messaging/link',
  summary: 'Unlink the platform’s number, or stop a link that was not finished',
  responses: { 200: PlatformMessaging, 403: ErrorEnvelope },
});

export const platformNumberQr = defineContract({
  operationId: 'platformNumberQr',
  method: 'GET',
  path: '/platform/messaging/qr',
  summary: 'The QR to scan with the platform’s phone (never stored)',
  // As the clinic's: 409 `scan_expired`, `not_linked`; 503 `gateway_down`.
  responses: { 200: WhatsAppQr, 403: ErrorEnvelope, 409: ErrorEnvelope, 503: ErrorEnvelope },
});

export const platformMessagingStopAll = defineContract({
  operationId: 'platformMessagingStopAll',
  method: 'PUT',
  path: '/platform/messaging/stop-all',
  summary: 'Stop every clinic’s automatic messages, or allow them again; verification goes on',
  request: { body: StopAllMessaging },
  responses: { 200: PlatformMessaging, 403: ErrorEnvelope },
});
