// «واتساب العيادة» (spec A-09 criteria 13–16, 18, 34, 42, 48, 49; slice A-09-02; the screen contract's
// rows of that page). One number per clinic, linked by its owner alone. A number leaves the API
// masked, except the clinic's own on the poster and papers; the QR value is answered to the owner
// only, never stored or logged. Counts of a queue (`sentToday`, `roomThisHour`, `waiting`,
// `movedToTasks`) are 0 until A-09-03 builds it.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { OptInInvite } from './messaging-shapes.ts';

const Stamp = z.iso.datetime();
const count = z.int().min(0);
const version = z.int().min(0);

/** The word that turns messages on again after «إيقاف» (ADR-0060), prefilled in the opt-in link. */
export const OPT_IN_KEYWORD = 'اشتراك';

export const WHATSAPP_RULES = {
  /** A QR nobody scans stops renewing after this long (criterion 34). */
  scanSeconds: 300,
  /** A warning pauses sending this long; then the owner resumes (ADR-0036). */
  pauseHours: 24,
  /** A phone not seen this long is named on the page (criterion 14). */
  unseenDays: 10,
  /** Trial messages one clinic may start in an hour (criterion 48). */
  testsPerHour: 5,
} as const;

export const WhatsAppStateName = z
  .enum([
    'not_included',
    'not_linked',
    'scanning',
    'linking',
    'linked',
    'unlinked_by_phone',
    'paused',
    'awaiting_resume',
    'gateway_down',
    'stopped_by_platform',
  ])
  .meta({ id: 'WhatsAppStateName' });
export type WhatsAppStateName = z.infer<typeof WhatsAppStateName>;

/**
 * Why sending stands: WhatsApp's own refusals (`restricted`, 463; `capped`, 475) or warning on the
 * account (`warned`); `platform` is the super admin's stop of this clinic, `platform_all` of every
 * clinic, both with their words in `note`.
 */
export const WhatsAppCauseKind = z
  .enum(['restricted', 'capped', 'warned', 'platform', 'platform_all'])
  .meta({ id: 'WhatsAppCauseKind' });

export const WhatsAppStateCause = z
  .object({ at: Stamp, kind: WhatsAppCauseKind, note: z.string().nullable() })
  .meta({ id: 'WhatsAppStateCause' });

/** What the owner may do now; the page draws only these. */
export const WhatsAppAction = z
  .enum(['link', 'unlink', 'link_other', 'resume', 'test'])
  .meta({ id: 'WhatsAppAction' });
export type WhatsAppAction = z.infer<typeof WhatsAppAction>;

export const WhatsAppOptIns = z
  .object({
    /** Of `ofActivePatients`, those whose phone turned messages on with the linked number. */
    count,
    /** The clinic's charts that are not archived. */
    ofActivePatients: count,
    /** Of `count`, turned on in the last 7 days. */
    lastWeek: count,
  })
  .meta({ id: 'WhatsAppOptIns' });

export const WhatsAppState = z
  .object({
    state: WhatsAppStateName,
    phoneMasked: z.string().nullable(),
    linkedAt: Stamp.nullable(),
    /** The owner who linked it; null when they are no longer a member. */
    linkedBy: z.string().nullable(),
    lastSeenAt: Stamp.nullable(),
    /** Whole days since the phone was last seen, from 10; else null. */
    unseenDays: z.int().min(WHATSAPP_RULES.unseenDays).nullable(),
    sentToday: count,
    roomThisHour: count,
    waiting: count,
    pausedUntil: Stamp.nullable(),
    cause: WhatsAppStateCause.nullable(),
    optIns: WhatsAppOptIns,
    version,
    allowed: z.array(WhatsAppAction),
  })
  .meta({ id: 'WhatsAppState' });
export type WhatsAppState = z.infer<typeof WhatsAppState>;

/** The points of the risk text, in order; their words come from i18n. */
export const WhatsAppRiskPoint = z
  .enum(['may_be_banned', 'dedicated_number', 'keep_online', 'no_personal_use'])
  .meta({ id: 'WhatsAppRiskPoint' });

export const WhatsAppRisk = z
  .object({ version: z.int().min(1), points: z.array(WhatsAppRiskPoint).min(1) })
  .meta({ id: 'WhatsAppRisk' });
export type WhatsAppRisk = z.infer<typeof WhatsAppRisk>;

export const LinkWhatsApp = z
  .strictObject({
    commandId: z.uuid(),
    /** The version of the risk text the owner read and accepts. */
    riskVersion: z.int().min(1),
    /** True to link another number in place of the linked one. */
    replace: z.boolean(),
  })
  .meta({ id: 'LinkWhatsApp' });
export type LinkWhatsApp = z.infer<typeof LinkWhatsApp>;

export const WhatsAppQr = z
  .object({
    /** The QR's text; null once scanned, and while it is being prepared (then `renewsAt` is set). */
    value: z.string().nullable(),
    /** When to ask again; null once scanned. */
    renewsAt: Stamp.nullable(),
  })
  .meta({ id: 'WhatsAppQr' });
export type WhatsAppQr = z.infer<typeof WhatsAppQr>;

export const WhatsAppVersion = z
  .strictObject({ expectVersion: version })
  .meta({ id: 'WhatsAppVersion' });
export type WhatsAppVersion = z.infer<typeof WhatsAppVersion>;

export const WhatsAppUnlinked = z
  .object({ whatsapp: WhatsAppState, movedToTasks: count })
  .meta({ id: 'WhatsAppUnlinked' });
export type WhatsAppUnlinked = z.infer<typeof WhatsAppUnlinked>;

export const ResumeWhatsApp = z
  .strictObject({ commandId: z.uuid(), expectVersion: version })
  .meta({ id: 'ResumeWhatsApp' });
export type ResumeWhatsApp = z.infer<typeof ResumeWhatsApp>;

export const TestWhatsApp = z.strictObject({ commandId: z.uuid() }).meta({ id: 'TestWhatsApp' });
export type TestWhatsApp = z.infer<typeof TestWhatsApp>;

export const WhatsAppTestState = z
  .enum(['waiting_opt_in', 'sending', 'sent', 'delivered', 'failed'])
  .meta({ id: 'WhatsAppTestState' });

export const WhatsAppTest = z
  .object({
    id: z.uuid(),
    state: WhatsAppTestState,
    /** The clinic's number and the word to send it first, from the owner's own phone. */
    phone: z.string(),
    keyword: z.string(),
    /** The owner's own phone, which alone answers this trial. */
    phoneMasked: z.string(),
    /** The message as sent. */
    text: z.string(),
  })
  .meta({ id: 'WhatsAppTest' });
export type WhatsAppTest = z.infer<typeof WhatsAppTest>;

export const WhatsAppTestParams = z.object({ id: z.uuid() }).meta({ id: 'WhatsAppTestParams' });

/** The poster and the card reception shows (improvement 3). */
export const OptInPoster = OptInInvite.extend({ clinicName: z.string() }).meta({
  id: 'OptInPoster',
});
export type OptInPoster = z.infer<typeof OptInPoster>;

export const whatsappState = defineContract({
  operationId: 'whatsappState',
  method: 'GET',
  path: '/messaging/whatsapp',
  summary: 'The clinic’s WhatsApp: its state, last contact and opt-ins (owner)',
  responses: { 200: WhatsAppState, 403: ErrorEnvelope },
});

export const whatsappRisk = defineContract({
  operationId: 'whatsappRisk',
  method: 'GET',
  path: '/messaging/whatsapp/risk',
  summary: 'The risk text an owner accepts before linking a number',
  responses: { 200: WhatsAppRisk, 403: ErrorEnvelope },
});

export const whatsappLink = defineContract({
  operationId: 'whatsappLink',
  method: 'POST',
  path: '/messaging/whatsapp/link',
  summary: 'Accept the risk and start linking the clinic’s number, or another in its place',
  request: { body: LinkWhatsApp },
  // 409 `risk_changed`, `already_linked`, `stopped_by_platform`; 503 `gateway_down`.
  responses: {
    200: WhatsAppState,
    403: ErrorEnvelope,
    409: ErrorEnvelope,
    503: ErrorEnvelope,
  },
});

export const whatsappQr = defineContract({
  operationId: 'whatsappQr',
  method: 'GET',
  path: '/messaging/whatsapp/qr',
  summary: 'The QR to scan with the clinic’s phone (owner, never support; never stored)',
  // 409 `scan_expired` (5 minutes unscanned), `not_linked` (no link started); 503 `gateway_down`.
  responses: { 200: WhatsAppQr, 403: ErrorEnvelope, 409: ErrorEnvelope, 503: ErrorEnvelope },
});

export const whatsappStopLinking = defineContract({
  operationId: 'whatsappStopLinking',
  method: 'DELETE',
  path: '/messaging/whatsapp/link',
  summary: 'Stop a link that was not finished',
  request: { body: WhatsAppVersion },
  responses: { 200: WhatsAppState, 403: ErrorEnvelope, 409: ErrorEnvelope },
});

export const whatsappUnlink = defineContract({
  operationId: 'whatsappUnlink',
  method: 'DELETE',
  path: '/messaging/whatsapp',
  summary: 'Unlink the clinic’s number',
  request: { body: WhatsAppVersion },
  // 409 `stale`, `not_linked`.
  responses: { 200: WhatsAppUnlinked, 403: ErrorEnvelope, 409: ErrorEnvelope },
});

export const whatsappResume = defineContract({
  operationId: 'whatsappResume',
  method: 'POST',
  path: '/messaging/whatsapp/resume',
  summary: 'Resume sending after WhatsApp’s warning, once 24 hours passed',
  request: { body: ResumeWhatsApp },
  // 409 `still_paused`, `stale`, `stopped_by_platform`.
  responses: { 200: WhatsAppState, 403: ErrorEnvelope, 409: ErrorEnvelope },
});

export const whatsappTestStart = defineContract({
  operationId: 'whatsappTestStart',
  method: 'POST',
  path: '/messaging/whatsapp/test',
  summary: 'Try a real message on the owner’s own phone',
  request: { body: TestWhatsApp },
  // 409 `not_linked`; 429 `rate_limited`.
  responses: { 201: WhatsAppTest, 403: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const whatsappTestRead = defineContract({
  operationId: 'whatsappTestRead',
  method: 'GET',
  path: '/messaging/whatsapp/test/:id',
  summary: 'How the owner’s trial message stands',
  request: { params: WhatsAppTestParams },
  responses: { 200: WhatsAppTest, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const messagingOptIn = defineContract({
  operationId: 'messagingOptIn',
  method: 'GET',
  path: '/messaging/opt-in',
  summary: 'What a patient writes to turn the clinic’s messages on: poster, card and QR',
  // 409 `not_linked`.
  responses: { 200: OptInPoster, 403: ErrorEnvelope, 409: ErrorEnvelope },
});
