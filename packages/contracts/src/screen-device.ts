// The waiting-room TV (spec A-05 criteria 17, 19, 45; SCH-29; slice A-05-06; the screen
// contract's rows «شاشة الانتظار»): a device with no session asks for a 6-digit pairing code
// (public, 10 per IP per 15 minutes), polls it every 3 s with its poll token (in the body, never
// a path or a log) and receives its device token once the owner enters the code. The token reads
// that screen only: numbers, room labels and (by the branch's setting) doctors' names, never a
// patient's name, phone, file number or an appointment id. A revoked or replaced token answers
// 401 `screen_revoked` and the TV returns to pairing. Updates come over Centrifugo
// (`screen:<tenant>:<screen>`), with polling every 15 s as the fallback.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { ScreenVoice } from './voice-sound.ts';

const Stamp = z.iso.datetime();
/** 32 random bytes, base64url. */
const Secret = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

/** `v1.<tenant>.<screen>.<secret>.<mac>`: minted and signed by the API only. */
export const SCREEN_TOKEN = new RegExp(
  `^v1\\.(${UUID})\\.(${UUID})\\.([A-Za-z0-9_-]{43})\\.([A-Za-z0-9_-]{43})$`,
);

export const ScreenPairingCode = z
  .object({
    /** Six digits, shown large with a QR to «إضافة شاشة» holding it (I19). */
    code: z.string().regex(/^\d{6}$/),
    expiresAt: Stamp,
    /** The TV's own secret for polling; never shown. */
    pollToken: Secret,
  })
  .meta({ id: 'ScreenPairingCode' });
export type ScreenPairingCode = z.infer<typeof ScreenPairingCode>;

export const ScreenPairingPoll = z
  .strictObject({ pollToken: Secret })
  .meta({ id: 'ScreenPairingPoll' });
export type ScreenPairingPoll = z.infer<typeof ScreenPairingPoll>;

export const ScreenPairingStatus = z
  .enum(['pending', 'paired', 'expired'])
  .meta({ id: 'ScreenPairingStatus' });

/** `deviceToken` only with `paired`, once: a later poll answers 404. */
export const ScreenPairingState = z
  .object({
    status: ScreenPairingStatus,
    deviceToken: z.string().regex(SCREEN_TOKEN).optional(),
  })
  .meta({ id: 'ScreenPairingState' });
export type ScreenPairingState = z.infer<typeof ScreenPairingState>;

export const ScreenColumnState = z
  .enum(['before', 'live', 'ended'])
  .meta({ id: 'ScreenColumnState' });

/** A column: a doctor, or a room and the doctor in it today. Numbers only. */
export const ScreenColumn = z
  .object({
    /** The room's name, or the doctor's name for a doctor column. */
    label: z.string(),
    /** The doctor's name, only when the branch's label is `doctor_and_room`. */
    doctorName: z.string().nullable(),
    state: ScreenColumnState,
    /** With `before`: when the shift starts. */
    startsAt: Stamp.nullable(),
    nowNumber: z.int().min(1).nullable(),
    /** The next numbers, at most 3. */
    next: z.array(z.int().min(1)).max(3),
    /** The delay in minutes (0 once «بدأ»), or null for none. */
    delayMinutes: z.int().min(0).nullable(),
    waitingCount: z.int().min(0),
  })
  .meta({ id: 'ScreenColumn' });
export type ScreenColumn = z.infer<typeof ScreenColumn>;

/** A call as the TV flashes it: no device, no patient. */
export const ScreenCall = z
  .object({
    callId: z.uuid(),
    ticketNumber: z.int().min(1),
    label: z.string(),
    at: Stamp,
    recall: z.boolean(),
    /** The destination said (A-10-03); null: «انظر إلى الشاشة». */
    phraseKey: z.string().nullable(),
    /** Taken back: not spoken, and not among «آخر النداءات». */
    undone: z.boolean(),
    /** Not to be spoken: this screen said what it did, or an offline device brought it in late. */
    reported: z.boolean(),
  })
  .meta({ id: 'ScreenCall' });
export type ScreenCall = z.infer<typeof ScreenCall>;

export const ScreenNextShift = z
  .object({ startsAt: Stamp, label: z.string() })
  .meta({ id: 'ScreenNextShift' });

/** The day's code of this branch (A-11b-04); `qr`: plain text the app's own camera reads. */
export const ScreenCheckIn = z
  .object({ code: z.string().length(4), qr: z.string() })
  .meta({ id: 'ScreenCheckIn' });

export const ScreenState = z
  .object({
    clinicName: z.string(),
    branchName: z.string(),
    timeZone: z.string(),
    now: Stamp,
    columns: z.array(ScreenColumn),
    /**
     * Newest first: the five newest that stand, for the strip, and every call under a minute old,
     * undone ones too, for the voice (A-10-03).
     */
    lastCalls: z.array(ScreenCall).max(50),
    /** When no column is live: the soonest start today, else null («لا دوام الآن»). */
    nextShift: ScreenNextShift.nullable(),
    /** Null: the branch does not call by voice, and the screen flashes alone. */
    voice: ScreenVoice.nullable(),
    /** Null: the clinic takes no self check-in. Taken off the wall with the figures when stale. */
    checkIn: ScreenCheckIn.nullable(),
  })
  .meta({ id: 'ScreenState' });
export type ScreenState = z.infer<typeof ScreenState>;

/** `live=true` when the TV holds a socket (its status shows «متصلة», else «تحديث كل 15 ث»). */
export const ScreenStateQuery = z
  .object({ live: z.stringbool().optional() })
  .meta({ id: 'ScreenStateQuery' });

export const ScreenRealtimeToken = z
  .object({
    token: z.string().min(1).max(4096),
    expiresAt: z.iso.datetime({ offset: true }),
    channels: z.array(z.string().regex(new RegExp(`^screen:${UUID}:${UUID}$`))).length(1),
    url: z.string().regex(/^\/(?!\/)[A-Za-z0-9/_-]*$/),
  })
  .meta({ id: 'ScreenRealtimeToken' });
export type ScreenRealtimeToken = z.infer<typeof ScreenRealtimeToken>;

// Routes: public. The device token travels in `Authorization: Screen <token>`; without one, or
// with a token the API did not mint, 401 `unauthorized`; revoked or replaced, 401
// `screen_revoked`.

export const screenPairingCreate = defineContract({
  operationId: 'screenPairingCreate',
  method: 'POST',
  path: '/screen-devices/pairing-codes',
  summary: 'A new 6-digit pairing code for this TV, valid 10 minutes',
  public: true,
  responses: { 201: ScreenPairingCode, 429: ErrorEnvelope },
});

export const screenPairingPoll = defineContract({
  operationId: 'screenPairingPoll',
  method: 'POST',
  path: '/screen-devices/pairing-codes/poll',
  summary: 'Whether the owner entered the code yet; the device token once paired',
  public: true,
  request: { body: ScreenPairingPoll },
  responses: { 200: ScreenPairingState, 404: ErrorEnvelope },
});

export const screenState = defineContract({
  operationId: 'screenState',
  method: 'GET',
  path: '/screen/state',
  summary: 'The paired screen’s numbers: columns, last calls, the next shift',
  public: true,
  request: { query: ScreenStateQuery },
  responses: { 200: ScreenState, 401: ErrorEnvelope },
});

export const screenRealtimeToken = defineContract({
  operationId: 'screenRealtimeToken',
  method: 'GET',
  path: '/screen/realtime-token',
  summary: 'A short-lived Centrifugo token for the paired screen’s own channel',
  public: true,
  responses: { 200: ScreenRealtimeToken, 401: ErrorEnvelope, 503: ErrorEnvelope },
});
