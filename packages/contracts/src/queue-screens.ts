// «الشاشات» (spec A-05 criteria 19, 29, 37, 45; SCH-29; slice A-05-06; the screen contract's
// rows «الشاشات» and the screens strip's test): the owner adds a waiting-room screen to a branch
// with what it shows (doctors or rooms, 1–8; more than 4 page on the TV), pairs it with the
// 6-digit code the TV shows (wrong codes count: 400 `code_invalid` with `attemptsLeft`, 423
// `code_locked` after 5, 410 `code_expired`), renames it or changes what it shows, and revokes it
// (the TV's next read answers 401 `screen_revoked`). Reception tests a paired screen («اختبار»
// for 3 s). Keys only: `deviceKind` is a key the client names («Android TV», «Fully Kiosk»).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { QueueScreenCall } from './queue.ts';
import { SoundState } from './voice-sound.ts';

const Stamp = z.iso.datetime();
/** Control, format and line-separator characters (NUL, bidi overrides): never in a name. */
const HIDDEN = /[\p{C}\p{Zl}\p{Zp}]/u;

export const SCREEN_RULES = {
  nameMax: 40,
  /** Doctors or rooms one screen shows; more than `columnsPerPage` alternate in pages. */
  itemsMax: 8,
  columnsPerPage: 4,
  /** A pairing code lives this long (criterion 19). */
  codeMinutes: 10,
  /** Wrong codes a screen may take in `codeMinutes` before 423 `code_locked` (G19). */
  attempts: 5,
  /** Wrong codes a clinic may take across its screens in the same window. */
  clinicAttempts: 20,
  /** New pairing codes per IP per `codeRateMinutes` (then 429 `rate_limited`). */
  codesPerIp: 10,
  codeRateMinutes: 15,
  /** Live, unpaired codes at once across the platform (2% of the space; then 429). */
  liveCodesMax: 20_000,
  /** The TV polls its code this often (s). */
  pollSeconds: 3,
  /** A screen read this recently is `online` (with a socket) or `polling` (without). */
  seenSeconds: 90,
  /** A TV with a socket still reads this often (s), as a heartbeat. */
  heartbeatSeconds: 60,
  pollMs: 15_000,
  /** «اختبار» shows this long (improvement 9). */
  testSeconds: 3,
  /** The TV shows this many last calls. */
  lastCalls: 5,
  /** Next numbers per column. */
  nextNumbers: 3,
} as const;

/** What a screen shows: a column per doctor, or per room. */
export const ScreenShowBy = z.enum(['doctor', 'room']).meta({ id: 'ScreenShowBy' });
export type ScreenShowBy = z.infer<typeof ScreenShowBy>;

/** A screen in «الشاشات»: paired (and how it is reached now) or still waiting for its code. */
export const ScreenListStatus = z
  .enum(['online', 'polling', 'offline', 'unpaired'])
  .meta({ id: 'ScreenListStatus' });
export type ScreenListStatus = z.infer<typeof ScreenListStatus>;

/** The kind of device, from its user agent when it asked for a code. */
export const ScreenDeviceKind = z
  .enum(['android_tv', 'fully_kiosk', 'browser', 'other'])
  .meta({ id: 'ScreenDeviceKind' });
export type ScreenDeviceKind = z.infer<typeof ScreenDeviceKind>;

export const ScreenItemRef = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'ScreenItemRef' });

export const QueueScreen = z
  .object({
    id: z.uuid(),
    branchId: z.uuid(),
    name: z.string(),
    showBy: ScreenShowBy,
    /** The doctors shown (`showBy: doctor`), in order, with their names; else empty. */
    members: z.array(ScreenItemRef),
    /** The rooms shown (`showBy: room`), in order, with their names; else empty. */
    rooms: z.array(ScreenItemRef),
    status: ScreenListStatus,
    lastSeenAt: Stamp.nullable(),
    lastCall: QueueScreenCall.nullable(),
    /** What it said of its sound (A-10-03); `status` says only that it reads. */
    sound: SoundState,
    deviceKind: ScreenDeviceKind.nullable(),
    pairedAt: Stamp.nullable(),
    updatedAt: Stamp,
  })
  .meta({ id: 'QueueScreen' });
export type QueueScreen = z.infer<typeof QueueScreen>;

export const QueueScreenList = z
  .object({ items: z.array(QueueScreen) })
  .meta({ id: 'QueueScreenList' });
export type QueueScreenList = z.infer<typeof QueueScreenList>;

export const QueueScreensQuery = z.object({ branchId: z.uuid() }).meta({ id: 'QueueScreensQuery' });

export const QueueScreenParams = z.object({ id: z.uuid() }).meta({ id: 'QueueScreenParams' });

const ScreenName = z
  .string()
  .trim()
  .min(1)
  .max(SCREEN_RULES.nameMax)
  .refine((v) => !HIDDEN.test(v));
const Items = z
  .array(z.uuid())
  .min(1)
  .max(SCREEN_RULES.itemsMax)
  .refine((ids) => new Set(ids).size === ids.length);

/**
 * What a screen shows: `memberIds` with `showBy: doctor`, `roomIds` with `showBy: room`; the
 * other list absent. A missing list, or one given for the other kind, answers 400
 * `validation_failed` at that field (reason `show_by`).
 */
const selection = {
  showBy: ScreenShowBy,
  memberIds: Items.optional(),
  roomIds: Items.optional(),
};

export const CreateQueueScreen = z
  .strictObject({ branchId: z.uuid(), name: ScreenName, ...selection })
  .meta({ id: 'CreateQueueScreen' });
export type CreateQueueScreen = z.infer<typeof CreateQueueScreen>;

export const UpdateQueueScreen = z
  .strictObject({ name: ScreenName, ...selection, expectedUpdatedAt: Stamp })
  .meta({ id: 'UpdateQueueScreen' });
export type UpdateQueueScreen = z.infer<typeof UpdateQueueScreen>;

/** The code the TV shows (6 digits; ASCII after the client folds Arabic-Indic digits). */
export const PairQueueScreen = z
  .strictObject({ code: z.string().regex(/^\d{6}$/) })
  .meta({ id: 'PairQueueScreen' });
export type PairQueueScreen = z.infer<typeof PairQueueScreen>;

/** `sound`: «اختبار الصوت», the chime and «الرقم واحد». It is no call and enters no log. */
export const TestQueueScreen = z
  .strictObject({ sound: z.literal(true).optional() })
  .meta({ id: 'TestQueueScreen' });
export type TestQueueScreen = z.infer<typeof TestQueueScreen>;

export const QueueScreenResult = z
  .object({ screen: QueueScreen })
  .meta({ id: 'QueueScreenResult' });
export type QueueScreenResult = z.infer<typeof QueueScreenResult>;

// Routes: `queue.setup.manage` (the owner) in the screen's branch, 404 for a branch or screen
// the clinic does not hold (or revoked); a support session reads the list. The test is
// `queue.manage` (reception).

export const queueScreens = defineContract({
  operationId: 'queueScreens',
  method: 'GET',
  path: '/queue/screens',
  summary: 'The branch’s waiting-room screens with their status, last call and device',
  request: { query: QueueScreensQuery },
  responses: { 200: QueueScreenList, 404: ErrorEnvelope },
});

export const queueScreenCreate = defineContract({
  operationId: 'queueScreenCreate',
  method: 'POST',
  path: '/queue/screens',
  summary: 'Add a screen to a branch with the doctors or rooms it shows (unpaired)',
  // 409 `name_taken` in the branch; 404 a doctor or room not active in the branch.
  request: { body: CreateQueueScreen },
  responses: { 201: QueueScreenResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueScreenUpdate = defineContract({
  operationId: 'queueScreenUpdate',
  method: 'PATCH',
  path: '/queue/screens/:id',
  summary: 'Rename a screen or change what it shows',
  // 409 `stale`, `name_taken`; 404 a doctor or room not active in the branch.
  request: { params: QueueScreenParams, body: UpdateQueueScreen },
  responses: { 200: QueueScreenResult, 404: ErrorEnvelope, 409: ErrorEnvelope },
});

export const queueScreenPair = defineContract({
  operationId: 'queueScreenPair',
  method: 'POST',
  path: '/queue/screens/:id/pair',
  summary: 'Pair a screen with the code its TV shows',
  // 400 `code_invalid` (attemptsLeft); 410 `code_expired`; 423 `code_locked`.
  request: { params: QueueScreenParams, body: PairQueueScreen },
  responses: {
    200: QueueScreenResult,
    400: ErrorEnvelope,
    404: ErrorEnvelope,
    410: ErrorEnvelope,
    423: ErrorEnvelope,
  },
});

export const queueScreenRevoke = defineContract({
  operationId: 'queueScreenRevoke',
  method: 'POST',
  path: '/queue/screens/:id/revoke',
  summary: 'Revoke a screen: it leaves the list and its TV’s token stops working',
  request: { params: QueueScreenParams },
  responses: { 204: null, 404: ErrorEnvelope },
});

export const queueScreenTest = defineContract({
  operationId: 'queueScreenTest',
  method: 'POST',
  path: '/queue/screens/:id/test',
  summary: 'Show «اختبار» on a paired screen for 3 s, or test its sound',
  // 409 `screen_offline` (unpaired, or not seen for 90 s). With `sound` (A-10-03) also `no_pack`,
  // `voice_off`, `muted`; quiet time does not refuse it (it plays at the general volume).
  request: { params: QueueScreenParams, body: TestQueueScreen },
  responses: { 202: null, 404: ErrorEnvelope, 409: ErrorEnvelope },
});
