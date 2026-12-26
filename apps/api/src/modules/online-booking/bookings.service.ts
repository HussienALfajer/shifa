// Reviewing and confirming what a device holds (spec A-11a criteria 16, 20 to 23, 25, 26, 34, 36, 64;
// slice A-11a-04). Order of checks at the confirmation: a replay of the client's id first, then the
// privacy text, the hold, the time itself, whether the clinic books this person online, and the
// limits; then the booking, the chart it goes on and what the clinic hears of it, in one transaction
// of the clinic. The body names a person and a hold and nothing else: price, rights and notes are
// the clinic's. The account is locked for it, so its limits hold however many requests come at once.
import { createHmac } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  BookedAppointment,
  BookingReview,
  ConfirmBookingRequest,
  Fee,
  NextFree,
  Person,
  ReviewBookingRequest,
} from '@shifa/contracts';
import { onlineBooking, type ShownFee, type Tx } from '@shifa/db';
import {
  type PatientPrincipal,
  patientScope,
  type RequestScope,
  TenantDb,
} from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import {
  type AppointmentRow,
  findAppointment,
  type HoldRow,
  insertAppointment,
  isIdTaken,
  isMergedChart,
  type Placed,
  TODAY_CHANGES_PORT,
  type TodayChangesPort,
  withDeadlockRetry,
} from '../appointments/index.ts';
import { ToldByPatient } from '../clinical/index.ts';
import { ChartHashKey } from '../identity/index.ts';
import { addNotice, appointmentTold, optInInvites } from '../messaging/index.ts';
import {
  PATIENT_APP_OPTIONS,
  PatientAccounts,
  type PatientAppConfig,
  personOf,
} from '../patient-account/index.ts';
import {
  clinicFace,
  type FoundClinic,
  PublicSiteLimiter,
  PublicTimes,
  PublishedCopies,
} from '../public-page/index.ts';
import { signal } from '../realtime/index.ts';
import {
  assertWithinLimits,
  type Booker,
  chartOfPlan,
  lockAccount,
  planChart,
} from './booked-chart.ts';
import { asksHealth, tellHealth } from './booked-health.ts';
import { isLive, lockHold, lockHolds, useHold } from './hold-store.ts';
import { Holds, ownHold, wantedOf } from './holds.service.ts';
import { minesOf } from './mines.ts';
import { MyPlaces } from './my-places.ts';
import { myViews } from './my-view.ts';
import { type OnlineChoice, type OnlinePlace, onlineChoice, onlinePlace } from './online-choice.ts';
import { answerTo, placeFree, TimeGone } from './placing.ts';
import { arriveBefore, changeUntil, decideBy } from './terms.ts';

/** Who asks: the account, its device and which of the two clients. */
export interface Caller {
  patient: PatientPrincipal;
  proofCookie: string | undefined;
  source: 'web' | 'app';
  requestId: string;
}

/** What is held, and the clinic as its page shows it. */
interface Held {
  hold: HoldRow;
  found: FoundClinic;
  at: OnlinePlace;
  scope: RequestScope;
}

/** The fee as it is kept: `feeView` reads it back. */
const shownFee = ({ kind, name, amount, currency }: Fee): ShownFee =>
  kind === 'service' && name !== undefined && amount !== undefined && currency !== undefined
    ? { kind, name, amount: Number(amount), currency }
    : { kind: 'at_clinic' };

@Injectable()
export class OnlineBookings {
  readonly #limits = new PublicSiteLimiter();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(Holds) private readonly holds: Holds,
    @Inject(PatientAccounts) readonly accounts: PatientAccounts,
    @Inject(ToldByPatient) readonly told: ToldByPatient,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
    @Inject(TODAY_CHANGES_PORT) private readonly today: TodayChangesPort,
    @Inject(PATIENT_APP_OPTIONS) private readonly app: PatientAppConfig,
  ) {}

  async review(caller: Caller, input: ReviewBookingRequest): Promise<BookingReview> {
    this.#count(caller);
    const { accountId } = caller.patient;
    const held = await this.#held(caller, input.holdId);
    // The hold's own id stands for the booking to come: nothing is written.
    const person = await this.accounts.whom(accountId, input, input.holdId);
    const who = { ...(await this.#account(caller.patient)), person };
    try {
      return await this.tenants.read(held.scope, async (tx) => {
        const now = this.clock.now();
        const choice = await this.#choice(tx, held);
        const { free, rule, type } = choice;
        const plan = await planChart(tx, who, held.hold.branchId);
        await this.#withinLimits(tx, who, plan.patientId, { held, choice, now });
        const face = await clinicFace(tx, held.found);
        const time = free.queue === null;
        return {
          clinic: face.clinic,
          branch: face.branch(held.hold.branchId),
          doctor: face.doctor(held.hold.memberId),
          type: { id: type.id, name: type.name, minutes: type.durationMinutes },
          startsAt: free.startsAt.toISOString(),
          queue: free.queue
            ? {
                date: free.queue.date,
                shiftId: free.queue.shiftId,
                number: free.queue.number,
                expectedAt: free.startsAt.toISOString(),
              }
            : null,
          person: { id: person.id, name: personOf(person).name, relation: person.relation },
          fee: await choice.feeOf(type),
          changeUntil: time ? changeUntil(free.startsAt, rule.deadlineHours).toISOString() : null,
          needsApproval: rule.approval,
          decideBy: rule.approval ? decideByOf(free, now).toISOString() : null,
          arriveBefore: time ? arriveBefore(free.startsAt).toISOString() : null,
          bring: type.bring,
          askShareHealth: await asksHealth(tx, this.accounts, who),
        };
      });
    } catch (err) {
      throw await this.#answer(err, held);
    }
  }

  /** The same id again answers the same booking, however often the answer is lost. */
  async confirm(caller: Caller, input: ConfirmBookingRequest): Promise<BookedAppointment> {
    this.#count(caller);
    const { accountId } = caller.patient;
    const hash = this.#hashOf(input);
    const clinicId = await this.places.clinicOf(caller.patient, input.id);
    if (clinicId !== null) return this.#replay(accountId, clinicId, input.id, hash);
    let held: Held;
    try {
      held = await this.#held(caller, input.holdId);
    } catch (err) {
      // The hold may have become this very booking since: its first answer is still on the way.
      const booked = await this.places.clinicOf(caller.patient, input.id);
      if (booked === null) throw err;
      return this.#replay(accountId, booked, input.id, hash);
    }
    const person = await this.accounts.whom(accountId, input, input.id);
    const forSelf = person.relation === 'self';
    if (!forSelf && input.booker === null) {
      throw new RequestValidationError([{ path: 'body.booker', code: 'custom' }]);
    }
    await this.accounts.consent(accountId, input.privacyVersion);
    const account = await this.#account(caller.patient);
    /** The row this request wrote, for the board after commit; none for a replay. */
    let written: AppointmentRow[] = [];
    const attempt = () =>
      this.tenants.run(held.scope, async (tx) => {
        written = [];
        await lockAccount(tx, accountId);
        const stored = await findAppointment(tx, input.id);
        if (stored) return this.#answered(tx, accountId, held.found, stored, hash);
        // Again under the lock: another device of the account may have named this person meanwhile.
        const person = await this.accounts.whom(accountId, input, input.id);
        const row = await this.#book(
          tx,
          held,
          { ...account, person },
          {
            id: input.id,
            hash,
            bookerName: forSelf ? null : input.booker,
            privacyVersion: input.privacyVersion,
            share: input.shareHealth,
            caller,
          },
        );
        written = [row];
        // Last, in a transaction of the account: a booking that failed leaves nobody there.
        await this.accounts.keep(person);
        return this.#view(tx, accountId, held.found, row, new Map([[person.id, personOf(person)]]));
      });
    try {
      const booked = await withDeadlockRetry(attempt);
      await this.today.changed(held.scope, written);
      return booked;
    } catch (err) {
      if (isIdTaken(err)) throw new ApiError(409, 'appointment_id_taken');
      // The chart was merged while this waited for it: the next try finds the kept one.
      if (isMergedChart(err)) throw new ApiError(409, 'conflict');
      throw await this.#answer(err, held);
    }
  }

  async #book(
    tx: Tx,
    held: Held,
    who: Booker,
    of: {
      id: string;
      hash: string;
      bookerName: string | null;
      privacyVersion: number;
      share: boolean | undefined;
      caller: Caller;
    },
  ): Promise<AppointmentRow> {
    const { scope } = held;
    const { tenantId } = scope;
    const { requestId, source } = of.caller;
    const now = this.clock.now();
    const hold = await lockHold(tx, held.hold.id);
    if (!hold || !isLive(hold, now)) throw new ApiError(409, 'hold_ended');
    const { memberId, branchId } = hold;
    // Online bookings of a doctor one at a time: the shift's limit counts each of them.
    await lockHolds(tx, tenantId, memberId);
    const choice = await this.#choice(tx, held);
    const { free, rule, type } = choice;
    const plan = await planChart(tx, who, branchId, { lock: true });
    await this.#withinLimits(tx, who, plan.patientId, { held, choice, now });
    const fee = await choice.feeOf(type);
    const patientId = await chartOfPlan(tx, scope, plan, who, {
      branchId,
      doctorId: memberId,
      hashKey: this.hashKey.key,
      now,
      requestId,
    });
    const write = (into: Tx, placed: Placed) =>
      insertAppointment(
        into,
        scope,
        {
          ...placed,
          id: of.id,
          tenantId,
          patientId,
          memberId,
          branchId,
          typeId: type.id,
          source,
          createHash: of.hash,
          createdBy: scope.userId,
          updatedBy: scope.userId,
          ...(rule.approval ? { approval: 'waiting', decideBy: decideByOf(free, now) } : {}),
        },
        requestId,
      );
    const where = { tenantId, now, doctorId: memberId, branchId, typeId: type.id, free };
    const row = await placeFree(tx, where, write);
    await tx.insert(onlineBooking).values({
      tenantId,
      appointmentId: row.id,
      accountId: who.accountId,
      personId: who.person.id,
      sessionId: who.sessionId,
      forSelf: who.person.relation === 'self',
      bookerName: of.bookerName,
      shownFee: shownFee(fee),
      privacyVersion: of.privacyVersion,
      deadlineHours: rule.deadlineHours,
    });
    await useHold(tx, hold.id, row.id, now);
    const { share } = of;
    await tellHealth(tx, this, { scope, requestId, now }, { who, patientId, share });
    // A request is not a booking yet: its patient hears once the clinic has answered.
    if (!rule.approval) await appointmentTold(tx, 'booked', { row, now });
    await addNotice(tx, {
      tenantId,
      kind: rule.approval ? 'booking_request' : 'online_booking',
      branchId,
      appointmentId: row.id,
      at: now,
    });
    if (rule.approval) await signal(tx, tenantId, branchId, { kind: 'booking.requests' });
    return row;
  }

  async #account(patient: PatientPrincipal): Promise<Omit<Booker, 'person'>> {
    const { accountId, sessionId, provenIn } = patient;
    const phone = await this.accounts.phone(accountId);
    const earlier = await this.accounts.earlier(accountId);
    return { accountId, sessionId, provenIn, phone, earlier };
  }

  /** What is held while it is this device's, the page is up and the doctor takes bookings. */
  async #held(caller: Caller, holdId: string): Promise<Held> {
    const hold = await this.holds.own(holdId, caller.proofCookie);
    if (!isLive(hold, this.clock.now())) throw new ApiError(409, 'hold_ended');
    const found = await this.copies.ofClinic(hold.clinicId);
    const at = onlinePlace(found, hold);
    if (!found || !at) throw new ApiError(409, 'online_off');
    // The clinic of a hold that is this device's.
    const scope = patientScope({ tenantId: hold.clinicId, actor: 'patient' });
    return { hold, found, at, scope };
  }

  /** What is held, still free but for this hold. It was in the days offered when it was held. */
  async #choice(tx: Tx, { hold, at, scope }: Held): Promise<Taken> {
    const choice = await onlineChoice(tx, scope, this.times, {
      at,
      typeId: hold.typeId,
      wanted: wantedOf(hold),
      apart: ownHold(hold),
    });
    if (!choice) throw new ApiError(409, 'online_off');
    const { free, rule } = choice;
    if (!free) throw new TimeGone(hold.queueNumber !== null);
    // The doctor asks first since it was held, and nobody could answer in time.
    const now = this.clock.now();
    if (rule.approval && decideByOf(free, now) <= now) throw new TimeGone(free.queue !== null);
    return { ...choice, free };
  }

  #withinLimits(
    tx: Tx,
    who: Booker,
    patientId: string | null,
    { held, choice, now }: { held: Held; choice: Taken; now: Date },
  ): Promise<void> {
    const { hold } = held;
    const { memberId, branchId, clinicId: tenantId } = hold;
    const at = {
      tenantId,
      branchId,
      memberId,
      startsAt: choice.free.startsAt,
      zone: choice.zone,
    };
    return assertWithinLimits(tx, who, patientId, at, now);
  }

  #answer(err: unknown, held: Held): Promise<unknown> {
    const nearest = async (): Promise<NextFree[]> =>
      this.tenants.read(held.scope, async (tx) => {
        const choice = await onlineChoice(tx, held.scope, this.times, {
          at: held.at,
          typeId: held.hold.typeId,
          wanted: wantedOf(held.hold),
          apart: { deviceHmac: held.hold.deviceHmac },
        });
        return choice ? choice.nearest() : [];
      });
    return answerTo(err, { queue: held.hold.queueNumber !== null, nearest });
  }

  async #replay(
    accountId: string,
    tenantId: string,
    id: string,
    hash: string,
  ): Promise<BookedAppointment> {
    const found = await this.copies.ofClinic(tenantId);
    return this.tenants.read(patientScope({ tenantId, actor: 'patient' }), async (tx) => {
      const stored = await findAppointment(tx, id);
      if (!stored) throw new Error('a booking found and not read');
      return this.#answered(tx, accountId, found, stored, hash);
    });
  }

  /** The stored booking for the same body by the same account; anything else 409. */
  async #answered(
    tx: Tx,
    accountId: string,
    found: FoundClinic | null,
    stored: AppointmentRow,
    hash: string,
  ): Promise<BookedAppointment> {
    if (stored.createHash !== hash) throw new ApiError(409, 'appointment_id_taken');
    return this.#view(tx, accountId, found, stored, await this.accounts.byId(accountId));
  }

  async #view(
    tx: Tx,
    accountId: string,
    found: FoundClinic | null,
    row: AppointmentRow,
    persons: ReadonlyMap<string, Person>,
  ): Promise<BookedAppointment> {
    const now = this.clock.now();
    const mines = await minesOf(tx, accountId, [row.id], now);
    const [view] = await myViews(tx, { found, mines, persons, now });
    // Another account's booking under this id: said as for any id that is taken.
    if (!view) throw new ApiError(409, 'appointment_id_taken');
    const phone = await this.accounts.phone(accountId);
    const invite = await optInInvites(tx, row.tenantId, [phone], now);
    return { ...view, optIn: invite(phone), appLink: this.app.url };
  }

  /** An account books and cancels as often as people do, not as programs do. */
  #count({ patient }: Caller): void {
    this.#limits.take('holds', patient.accountId, this.clock.now());
  }

  /** Of what the body says of the person: a keyed hash, since it holds a name and a birth date. */
  #hashOf({ holdId, person, personId, booker }: ConfirmBookingRequest): string {
    return createHmac('sha256', this.hashKey.key)
      .update(JSON.stringify([holdId, person ?? null, personId ?? null, booker]))
      .digest('hex');
  }
}

type Taken = OnlineChoice & { free: NonNullable<OnlineChoice['free']> };

const decideByOf = (free: Taken['free'], now: Date): Date =>
  decideBy(
    free.queue === null
      ? { startsAt: free.startsAt }
      : { expectedAt: free.startsAt, shiftEnd: free.busyUntil },
    now,
  );
