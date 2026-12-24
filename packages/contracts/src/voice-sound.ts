// What the waiting room heard (spec A-10 criteria 21, 22, 32, 40; the screen contract's shared
// shapes; slice A-10-03), apart from the routes so that the queue's card can carry it. "Heard" means
// that a device said it played the sound; whether the TV's own volume was up is known only by ear.
// The reception's own second window is the screen whose id and name are null: the client names it.
import { z } from 'zod';

const Stamp = z.iso.datetime();
const Percent = z.int().min(0).max(100);
const PackVersion = z.string().regex(/^20\d{2}\.[1-9]\d{0,2}$/);

export const VOICE_SOUND_RULES = {
  /** Without a result this long after a call, it is «لم يؤكَّد» (criterion 22). */
  confirmSeconds: 15,
  /** An older call is not spoken; it stays in «آخر النداءات» (criterion 14). */
  staleCallSeconds: 60,
  /** The reception's window says how it is this often, results or none. */
  windowReportSeconds: 60,
  /** Results sent in one request. */
  resultsMax: 50,
} as const;

/** `unknown`: a screen that never said. */
export const SoundStateName = z
  .enum(['on', 'blocked', 'downloading', 'quiet', 'muted', 'show_only', 'off', 'unknown'])
  .meta({ id: 'SoundStateName' });
export type SoundStateName = z.infer<typeof SoundStateName>;

/** A screen's sound as the branch sees it now. */
export const SoundState = z
  .object({
    state: SoundStateName,
    /** With `downloading`. */
    percent: Percent.nullable(),
    /** With `quiet` and `muted`: when it speaks again. */
    until: Stamp.nullable(),
    /** The first call it did not say since the last one heard from it, while it ought to speak. */
    silentSince: Stamp.nullable(),
    /** The version it holds whole. */
    packVersion: z.string().nullable(),
  })
  .meta({ id: 'SoundState' });
export type SoundState = z.infer<typeof SoundState>;

/** What a device says of its own sound. */
export const SoundReport = z
  .strictObject({
    state: SoundStateName.exclude(['unknown']).meta({ id: 'SoundReportState' }),
    percent: Percent.nullable(),
    packVersion: PackVersion.nullable(),
  })
  .meta({ id: 'SoundReport' });
export type SoundReport = z.infer<typeof SoundReport>;

/** `partial`: something of it was missing; `silent`: nothing played; `missed`: too old to say. */
export const CallOutcome = z
  .enum(['voice', 'partial', 'chime', 'silent', 'missed'])
  .meta({ id: 'CallOutcome' });
export type CallOutcome = z.infer<typeof CallOutcome>;

/** The outcomes somebody could hear. */
export const HEARD_OUTCOMES: readonly CallOutcome[] = ['voice', 'partial', 'chime'];

export const CallOutcomeReason = z
  .enum([
    'blocked',
    'quiet',
    'muted',
    'show_only',
    'clip_missing',
    'clip_stopped',
    'undone',
    'late',
    'voice_off',
  ])
  .meta({ id: 'CallOutcomeReason' });
export type CallOutcomeReason = z.infer<typeof CallOutcomeReason>;

/** What one screen did with one call. */
export const CallResult = z
  .object({
    screenId: z.uuid().nullable(),
    screenName: z.string().nullable(),
    result: CallOutcome,
    reason: CallOutcomeReason.nullable(),
    at: Stamp,
  })
  .meta({ id: 'CallResult' });
export type CallResult = z.infer<typeof CallResult>;

/** `not_expected`: nothing ought to say it (off, muted, quiet time, a call brought in late). */
export const CallConfirmState = z
  .enum(['waiting', 'heard', 'unconfirmed', 'not_expected'])
  .meta({ id: 'CallConfirmState' });
export type CallConfirmState = z.infer<typeof CallConfirmState>;

/** Why an unconfirmed call was not heard, which names its remedy (criterion 32). */
export const CallConfirmCause = z
  .enum(['offline', 'blocked', 'no_answer'])
  .meta({ id: 'CallConfirmCause' });
export type CallConfirmCause = z.infer<typeof CallConfirmCause>;

/** Whether a call was heard: `waiting` turns to `unconfirmed` by itself at `confirmBy`. */
export const CallConfirm = z
  .object({
    state: CallConfirmState,
    results: z.array(CallResult),
    /** Server time. */
    confirmBy: Stamp,
    /** Only with `unconfirmed`. */
    cause: CallConfirmCause.nullable(),
  })
  .meta({ id: 'CallConfirm' });
export type CallConfirm = z.infer<typeof CallConfirm>;

/** A daily time of its own volume, `HH:mm` in the branch's zone; null is «صامت». */
export const VoicePeriod = z
  .object({
    from: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    to: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    volume: z.int().min(10).max(100).multipleOf(10).nullable(),
  })
  .meta({ id: 'VoicePeriod' });
export type VoicePeriod = z.infer<typeof VoicePeriod>;

const Volume = z.int().min(10).max(100).multipleOf(10);

/** What a screen needs to speak: its own volumes, the correction already in them. */
export const ScreenVoice = z
  .object({
    /** The version in use; the clips come from the play list. */
    packVersion: z.string(),
    speaks: z.boolean(),
    /** Once or twice. */
    times: z.int().min(1).max(2),
    volume: Volume,
    periods: z.array(VoicePeriod),
    mutedUntil: Stamp.nullable(),
  })
  .meta({ id: 'ScreenVoice' });
export type ScreenVoice = z.infer<typeof ScreenVoice>;

export const VoiceRoomRef = z
  .object({ roomId: z.uuid(), name: z.string() })
  .meta({ id: 'VoiceRoomRef' });

/** A room and what is said of it. */
export const VoiceRoom = z
  .object({
    roomId: z.uuid(),
    name: z.string(),
    /** The doctor whose room it is by default. */
    doctorName: z.string().nullable(),
    /** A key of the ready phrases; null: «بلا عبارة صوتية». */
    phraseKey: z.string().nullable(),
    /** The phrase its name matches (criterion 2): offered, never set. */
    suggestedKey: z.string().nullable(),
    /** Its name when the phrase was saved, once it has another: to be checked. */
    renamedFrom: z.string().nullable(),
    /** The other rooms with the same phrase: to be checked. */
    sharedWith: z.array(VoiceRoomRef),
  })
  .meta({ id: 'VoiceRoom' });
export type VoiceRoom = z.infer<typeof VoiceRoom>;

export const VoiceScreen = z
  .object({
    screenId: z.uuid().nullable(),
    name: z.string().nullable(),
    speaks: z.boolean(),
    correction: z.int().min(-50).max(50).multipleOf(10),
    sound: SoundState,
  })
  .meta({ id: 'VoiceScreen' });
export type VoiceScreen = z.infer<typeof VoiceScreen>;

/** A branch's voice document: read and saved whole. `updatedAt` null before its first save. */
export const VoiceSettings = z
  .object({
    enabled: z.boolean(),
    times: z.int().min(1).max(2),
    volume: Volume,
    periods: z.array(VoicePeriod),
    rooms: z.array(VoiceRoom),
    /** The paired screens, then the reception's window. */
    screens: z.array(VoiceScreen),
    updatedAt: Stamp.nullable(),
    allowed: z.array(z.enum(['save']).meta({ id: 'VoiceAction' })),
  })
  .meta({ id: 'VoiceSettings' });
export type VoiceSettings = z.infer<typeof VoiceSettings>;
