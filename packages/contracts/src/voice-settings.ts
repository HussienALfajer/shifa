// «الصوت» and what screens report (spec A-10 criteria 2, 3, 21, 25–28, 30, 36, 41; slice A-10-03;
// the screen contract's rows). One voice document per branch is read and saved whole against its
// `updatedAt`. The rules a page checks while typing are voice-rules.ts's; the API answers them with
// their reason at the field. No patient, in any of it.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { VoicePackVersion } from './voice-packs.ts';
import { VOICE_PHRASE_GROUPS } from './voice-phrases.ts';
import { VOICE_RULES } from './voice-rules.ts';
import {
  CallOutcome,
  CallOutcomeReason,
  SoundReport,
  VOICE_SOUND_RULES,
  VoicePeriod,
  VoiceSettings,
} from './voice-sound.ts';

const Stamp = z.iso.datetime();

export const VoicePhraseGroup = z.enum(VOICE_PHRASE_GROUPS).meta({ id: 'VoicePhraseGroup' });

export const VoicePhrase = z
  .object({ key: z.string(), text: z.string(), group: VoicePhraseGroup })
  .meta({ id: 'VoicePhrase' });

/** What applies now and why (criterion 38), before any screen's correction. */
export const VoiceNow = z
  .object({
    /** Null: silent. */
    volume: z.int().min(10).max(100).nullable(),
    source: z.enum(['general', 'period', 'mute']).meta({ id: 'VoiceNowSource' }),
    /** When it changes by itself; null when it does not. */
    until: Stamp.nullable(),
  })
  .meta({ id: 'VoiceNow' });
export type VoiceNow = z.infer<typeof VoiceNow>;

export const QueueVoice = z
  .object({
    settings: VoiceSettings,
    phrases: z.array(VoicePhrase),
    /** Null: nothing is published yet, and voice cannot be switched on. */
    pack: z.object({ version: VoicePackVersion }).meta({ id: 'VoicePackInUse' }).nullable(),
    now: VoiceNow,
  })
  .meta({ id: 'QueueVoice' });
export type QueueVoice = z.infer<typeof QueueVoice>;

export const QueueVoiceQuery = z.object({ branchId: z.uuid() }).meta({ id: 'QueueVoiceQuery' });

/** Beyond four periods the answer names the extra ones; far beyond, the shape refuses. */
const PERIODS_SHAPE_MAX = 20;
const allDiffer = (ids: readonly (string | null)[]) => new Set(ids).size === ids.length;

export const SaveQueueVoice = z
  .strictObject({
    branchId: z.uuid(),
    /** `settings.updatedAt` as read: null at the first save. */
    expectedUpdatedAt: Stamp.nullable(),
    enabled: z.boolean(),
    times: z.int().min(1).max(2),
    volume: z.int().min(10).max(100).multipleOf(10),
    periods: z.array(VoicePeriod).max(PERIODS_SHAPE_MAX),
    /** The rooms looked at, changed or not: each takes its phrase and its present name. */
    rooms: z
      .array(
        z
          .strictObject({ roomId: z.uuid(), phraseKey: z.string().max(40).nullable() })
          .meta({ id: 'SaveVoiceRoom' }),
      )
      .max(200)
      .refine((rooms) => allDiffer(rooms.map((r) => r.roomId))),
    /** `screenId` null: the reception's window. */
    screens: z
      .array(
        z
          .strictObject({
            screenId: z.uuid().nullable(),
            speaks: z.boolean(),
            correction: z.int().min(-50).max(50).multipleOf(10),
          })
          .meta({ id: 'SaveVoiceScreen' }),
      )
      .max(100)
      .refine((screens) => allDiffer(screens.map((s) => s.screenId))),
  })
  .meta({ id: 'SaveQueueVoice' });
export type SaveQueueVoice = z.infer<typeof SaveQueueVoice>;

/** For 15, 30 or 60 minutes, for the rest of the day, or off: exactly one of them. */
export const MuteQueueVoice = z
  .strictObject({
    branchId: z.uuid(),
    minutes: z
      .int()
      .refine((n) => VOICE_RULES.muteMinutes.some((m) => m === n))
      .optional(),
    restOfDay: z.literal(true).optional(),
    off: z.literal(true).optional(),
  })
  .refine((v) => [v.minutes, v.restOfDay, v.off].filter((x) => x !== undefined).length === 1, {
    path: ['minutes'],
  })
  .meta({ id: 'MuteQueueVoice' });
export type MuteQueueVoice = z.infer<typeof MuteQueueVoice>;

export const VoiceMute = z
  .object({ mutedUntil: Stamp.nullable(), mutedByName: z.string().nullable() })
  .meta({ id: 'VoiceMute' });
export type VoiceMute = z.infer<typeof VoiceMute>;

/** A device's word on one call: written once, a second one is ignored. */
export const CallReport = z
  .strictObject({
    /** The call, or the command that made it offline: they are one id. */
    callId: z.uuid(),
    result: CallOutcome,
    reason: CallOutcomeReason.nullable(),
    at: Stamp,
  })
  .meta({ id: 'CallReport' });
export type CallReport = z.infer<typeof CallReport>;

const reports = {
  results: z.array(CallReport).max(VOICE_SOUND_RULES.resultsMax),
  sound: SoundReport,
};

export const ScreenVoiceReport = z.strictObject(reports).meta({ id: 'ScreenVoiceReport' });
export type ScreenVoiceReport = z.infer<typeof ScreenVoiceReport>;

export const WindowVoiceReport = z
  .strictObject({ branchId: z.uuid(), ...reports })
  .meta({ id: 'WindowVoiceReport' });
export type WindowVoiceReport = z.infer<typeof WindowVoiceReport>;

// Every `/queue/voice` route answers 403 `feature_unavailable` without the entitlement
// `queue.voice`, and 404 for a branch the member does not reach.

export const queueVoice = defineContract({
  operationId: 'queueVoice',
  method: 'GET',
  path: '/queue/voice',
  summary: 'A branch’s voice document, the ready phrases and what applies now',
  request: { query: QueueVoiceQuery },
  responses: { 200: QueueVoice, 403: ErrorEnvelope, 404: ErrorEnvelope },
});

export const queueVoiceSave = defineContract({
  operationId: 'queueVoiceSave',
  method: 'PUT',
  path: '/queue/voice',
  summary: 'Save the branch’s voice document; its screens follow within seconds',
  // 400 `validation_failed` with the `reason` at the field: `periods_overlap`, `period_empty`,
  // `too_many_periods`, `unknown_phrase`, `unknown_room`, `unknown_screen`. 409 `stale` with the
  // document now (`voice`); `no_pack` when switched on before a version is published.
  request: { body: SaveQueueVoice },
  responses: { 200: QueueVoice, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueVoiceMute = defineContract({
  operationId: 'queueVoiceMute',
  method: 'PUT',
  path: '/queue/voice/mute',
  summary: 'Mute the branch’s screens for a while, or give the sound back',
  // 409 `voice_off`: nothing speaks.
  request: { body: MuteQueueVoice },
  responses: { 200: VoiceMute, 403: ErrorEnvelope, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueVoiceResults = defineContract({
  operationId: 'queueVoiceResults',
  method: 'POST',
  path: '/queue/voice/results',
  summary: 'What the reception’s own window did with the calls, and its sound',
  // A call of another branch or day, or one answered before, is ignored. Sent every minute while
  // the window is open, with or without results.
  request: { body: WindowVoiceReport },
  responses: { 202: null, 403: ErrorEnvelope, 404: ErrorEnvelope, 429: ErrorEnvelope },
});

export const screenVoiceResults = defineContract({
  operationId: 'screenVoiceResults',
  method: 'POST',
  path: '/screen/voice/results',
  summary: 'What the paired screen did with the calls, and its sound',
  // Public by its device token, as the screen's other routes. A call the screen does not show, or
  // one answered before, is ignored.
  public: true,
  request: { body: ScreenVoiceReport },
  responses: { 202: null, 401: ErrorEnvelope, 429: ErrorEnvelope },
});
