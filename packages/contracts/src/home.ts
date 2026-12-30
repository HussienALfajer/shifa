// The clinic's home page (spec A-13; slice A-13-02; the screen contract's "Shared shapes"): one answer
// for the member's day and for what waits for them. It holds counts, ids, dates, currency codes and
// branch names, never a patient's name, phone, file number, clinical word or an amount (criterion 6).
// A role chooses each block and its permission key admits it: a block that is not there is null, and
// a part that could not be read is named in `failed` while the others stay (criterion 5).
import { z } from 'zod';
import { defineContract } from './define.ts';
import { ErrorEnvelope } from './errors.ts';
import { BillingCurrency } from './money-shapes.ts';
import { CalendarDate } from './patient-input.ts';

const count = z.number().int().min(0);

export const HomeMain = z.enum(['my_queue', 'queue', 'billing']).meta({ id: 'HomeMain' });
export type HomeMain = z.infer<typeof HomeMain>;

export const HomeSecond = z.enum(['reports', 'papers']).meta({ id: 'HomeSecond' });
export type HomeSecond = z.infer<typeof HomeSecond>;

export const HomePart = z
  .enum(['mine', 'queue', 'billing', 'waiting', 'plan_answers', 'branches', 'setup'])
  .meta({ id: 'HomePart' });
export type HomePart = z.infer<typeof HomePart>;

export const HomeQueue = z
  .object({
    waiting: count,
    inRoom: count,
    /** «لم يحضروا بعد» of the board: booked for today, not marked present, cancelled or absent. */
    toCome: count,
    done: count,
    /** Null in `mine`. */
    noShow: count.nullable(),
    /** From arrival to the call; null before anyone was called, and for several branches. */
    avgWaitMinutes: count.nullable(),
    /** When the next of `toCome` is expected, after now; null when none is. */
    nextAt: z.iso.datetime().nullable(),
    /** False: «لا دوام اليوم» (no shift today and nobody came). */
    working: z.boolean(),
  })
  .meta({ id: 'HomeQueue' });
export type HomeQueue = z.infer<typeof HomeQueue>;

export const HomeBilling = z
  .object({
    /** Today's drafts too: the length of `GET /billing/invoices?state=unpaid_today`. */
    unpaidToday: count,
    /** Drawers open or being counted now, those of an earlier day too. */
    openSessions: count,
  })
  .meta({ id: 'HomeBilling' });
export type HomeBilling = z.infer<typeof HomeBilling>;

/** In the order the page shows them. */
export const HomeItemKey = z
  .enum([
    'own_drawer',
    'unsigned',
    'own_moving',
    'drawers',
    'rates_stale',
    'requests',
    'moving',
    'messages',
    'follow_ups',
    'overdue',
    'statements',
    'late_visits',
  ])
  .meta({ id: 'HomeItemKey' });
export type HomeItemKey = z.infer<typeof HomeItemKey>;

export const HomeItemParts = z
  .object({
    /** Only of `unsigned`: visits past the clinic's hours, and addenda not seen yet. */
    overdue: count.optional(),
    addenda: count.optional(),
    /** Only of `rates_stale`: the currencies whose rate is out of date. */
    currencies: z.array(BillingCurrency).optional(),
  })
  .meta({ id: 'HomeItemParts' });
export type HomeItemParts = z.infer<typeof HomeItemParts>;

export const HomeItemBranch = z
  .object({ branchId: z.uuid(), count: count.min(1) })
  .meta({ id: 'HomeItemBranch' });

/**
 * «ردود جديدة من التطبيق» (B-02a criterion 20): of reception and the owner, where the clinic has
 * such answers. Beside `waiting`, so that an older page is as it was.
 */
export const HomePlanAnswers = z
  .object({
    /** Patients' answers nobody followed up; never 0. */
    count: count.min(1),
    /** Those that took back a treatment whose appointment stands. */
    takesBack: count,
    /** The nearest of those appointments. */
    nextBooked: z.iso.datetime().nullable(),
    oldestAt: z.iso.datetime(),
    /** The branches they wait in, in the order of `Home.branches`. */
    branches: z.array(HomeItemBranch),
  })
  .meta({ id: 'HomePlanAnswers' });
export type HomePlanAnswers = z.infer<typeof HomePlanAnswers>;

export const HomeItem = z
  .object({
    key: HomeItemKey,
    /** The length of the list the item opens, for the same reader and branch; never 0. */
    count: count.min(1),
    /**
     * Since when the oldest waits; of an appointment to move, when the nearest is. A due day is the
     * first moment of that day in its branch, a month (`statements`) its first in the clinic's zone.
     */
    oldestAt: z.iso.datetime().nullable(),
    parts: HomeItemParts.nullable(),
    /**
     * The branches it waits in, in the order of `Home.branches`. Empty for what belongs to the whole
     * clinic. What the sum lacks of `count` belongs to the clinic, or to an archived branch.
     */
    branches: z.array(HomeItemBranch),
  })
  .meta({ id: 'HomeItem' });
export type HomeItem = z.infer<typeof HomeItem>;

export const HomeBranchQueue = z
  .object({ waiting: count, done: count })
  .meta({ id: 'HomeBranchQueue' });

export const HomeBranch = z
  .object({
    branchId: z.uuid(),
    name: z.string(),
    working: z.boolean(),
    /** The branch's; a doctor's own patients there when the answer has only `mine`. */
    queue: HomeBranchQueue.nullable(),
    /** Where the reader has no queue (the accountant). */
    billing: HomeBilling.nullable(),
    /** The sum of this branch in `waiting[].branches`; null when `waiting` failed. */
    items: count.nullable(),
  })
  .meta({ id: 'HomeBranch' });
export type HomeBranch = z.infer<typeof HomeBranch>;

/** «تجهيز العيادة»: what is done, worked out from the whole clinic's data. */
export const HomeSetup = z
  .object({
    doctor: z.boolean(),
    hours: z.boolean(),
    appointmentType: z.boolean(),
    pricedService: z.boolean(),
    rates: z.boolean(),
    /** The enabled currencies that never had a clinic rate; empty when `rates`. */
    missingRates: z.array(BillingCurrency),
  })
  .meta({ id: 'HomeSetup' });
export type HomeSetup = z.infer<typeof HomeSetup>;

export const Home = z
  .object({
    /** Null: every branch the reader covers. */
    branchId: z.uuid().nullable(),
    /** Today in the branch, or in the first of several. */
    day: CalendarDate,
    timeZone: z.string(),
    generatedAt: z.iso.datetime(),
    main: HomeMain,
    second: HomeSecond.nullable(),
    /** The doctor's own patients. */
    mine: HomeQueue.nullable(),
    queue: HomeQueue.nullable(),
    billing: HomeBilling.nullable(),
    /** «المقبوض اليوم» may be asked for: `GET /reports/revenue?period=today`. */
    received: z.boolean(),
    waiting: z.array(HomeItem),
    /** Null: none waits, or the reader does not take answers. */
    planAnswers: HomePlanAnswers.nullable(),
    /** A line for each branch in «كل الفروع»; empty for one branch and for a solo clinic. */
    branches: z.array(HomeBranch),
    /** Null for anyone but an owner, and once every step is done. */
    setup: HomeSetup.nullable(),
    failed: z.array(HomePart),
  })
  .meta({ id: 'Home' });
export type Home = z.infer<typeof Home>;

export const HomeQuery = z.object({ branchId: z.uuid().optional() }).meta({ id: 'HomeQuery' });
export type HomeQuery = z.infer<typeof HomeQuery>;

export const homeRead = defineContract({
  operationId: 'homeRead',
  method: 'GET',
  path: '/home',
  summary: 'The signed-in member’s home: the day’s figures and what waits for them, as counts',
  background: true,
  // Without `branchId`: the session's branch, or every branch the member covers.
  // 403 `branch_not_held` for a branch the member does not cover, an archived or unknown one too.
  request: { query: HomeQuery },
  responses: { 200: Home, 403: ErrorEnvelope, 429: ErrorEnvelope },
});
