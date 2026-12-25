// Holding a time while booking online (spec A-11a criteria 17, 25, 33; slice A-11a-04; the screen
// contract's rows of `A11Book`). A hold binds other online patients only: reception books over it. It
// is the device's, by an HttpOnly cookie, and holds nothing personal; a device has one, and a new one
// frees the last. A held number is an estimate: the booking's answer carries the one given.
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { NextFree, PublicDay } from './public-shapes.ts';
import { WallTime } from './shift-mode.ts';

const Stamp = z.iso.datetime();

export const HOLD_RULES = {
  minutes: 5,
  /** From the first minute, extensions and the proof's time included. */
  totalMinutes: 15,
  /** Free times offered beside a taken one. */
  nearestMax: 3,
} as const;

export const HoldState = z.enum(['held', 'taken_by_clinic', 'ended']).meta({ id: 'HoldState' });
export type HoldState = z.infer<typeof HoldState>;
export const HoldKind = z.enum(['slot', 'queue']).meta({ id: 'HoldKind' });

export const Hold = z
  .object({
    id: z.uuid(),
    state: HoldState,
    until: Stamp,
    /** «أحتاج وقتًا أكثر» still adds minutes. */
    extendable: z.boolean(),
    kind: HoldKind,
    /** Of a time; null of a number. */
    startsAt: Stamp.nullable(),
    /** Of a number, as it stood when it was held. */
    number: z.int().min(1).nullable(),
    expectedAt: Stamp.nullable(),
    /** The nearest free times once it is not held any more; else empty. */
    nearest: z.array(NextFree),
  })
  .meta({ id: 'Hold' });
export type Hold = z.infer<typeof Hold>;

/** A queue shift by its date and its start, as the free-time read names it. */
export const HoldQueue = z
  .strictObject({ date: PublicDay, shiftId: WallTime })
  .meta({ id: 'HoldQueue' });

export const CreateHoldRequest = z
  .strictObject({
    address: z.string().min(1).max(100),
    doctorSlug: z.string().regex(/^[a-z0-9-]{1,40}$/),
    /** May be left out for a doctor in one branch. */
    branch: z
      .string()
      .regex(/^[a-z0-9-]{1,40}$/)
      .optional(),
    typeId: z.uuid(),
    startsAt: Stamp.optional(),
    queue: HoldQueue.optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.startsAt === undefined) === (value.queue === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['startsAt'] });
    }
  })
  .meta({ id: 'CreateHoldRequest' });
export type CreateHoldRequest = z.infer<typeof CreateHoldRequest>;

export const HoldParams = z.object({ id: z.uuid() }).meta({ id: 'HoldParams' });

export const publicHoldCreate = defineContract({
  operationId: 'publicHoldCreate',
  method: 'POST',
  path: '/public/holds',
  summary: 'Hold a time or a number for five minutes while booking',
  public: true,
  request: { body: CreateHoldRequest },
  // 409 `slot_taken` and `queue_full` with `nearest`, `online_off`, `busy`; 404 a page not there.
  responses: { 201: Hold, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const publicHoldRead = defineContract({
  operationId: 'publicHoldRead',
  method: 'GET',
  path: '/public/holds/:id',
  summary: 'Whether the hold still stands, for the device that made it',
  public: true,
  request: { params: HoldParams },
  responses: { 200: Hold, 404: ErrorEnvelope, 429: ErrorEnvelope },
});

export const publicHoldExtend = defineContract({
  operationId: 'publicHoldExtend',
  method: 'POST',
  path: '/public/holds/:id/extend',
  summary: 'Five more minutes, fifteen in all',
  public: true,
  request: { params: HoldParams },
  // 409 `hold_ended`: over, taken by the clinic, or at its fifteen minutes.
  responses: { 200: Hold, 404: ErrorEnvelope, 409: ErrorEnvelope, 429: ErrorEnvelope },
});

export const publicHoldRelease = defineContract({
  operationId: 'publicHoldRelease',
  method: 'DELETE',
  path: '/public/holds/:id',
  summary: 'Leave the time to others',
  public: true,
  request: { params: HoldParams },
  responses: { 204: null, 404: ErrorEnvelope, 429: ErrorEnvelope },
});
