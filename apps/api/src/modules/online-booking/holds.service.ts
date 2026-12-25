// Holding a time while booking online (spec A-11a criteria 17, 25, 33; ADR-0063; slice A-11a-04): five
// minutes, five more when asked, fifteen in all, one hold a device. It keeps other online patients
// away and nobody else: reception books over it, and then the device is told that the time was just
// taken and which ones are nearest. Before the proof nothing is written to the clinic but the hold.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { type CreateHoldRequest, HOLD_RULES, type Hold, timeOf } from '@shifa/contracts';
import type { PatientDb } from '@shifa/db';
import { publicScope, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError, describeError } from '../../platform/errors.ts';
import type { Apart, HoldRow } from '../appointments/index.ts';
import { PhoneProofs } from '../identity/index.ts';
import { PATIENT_DB, PatientSessions, type SessionCredential } from '../patient-account/index.ts';
import {
  branchOf,
  doctorOf,
  type FoundClinic,
  onlineOfferOf,
  PublicSiteLimiter,
  PublicTimes,
  PublishedCopies,
  takesOnline,
} from '../public-page/index.ts';
import { lockAccount } from './booked-chart.ts';
import {
  addHold,
  holdOfDevice,
  isCrowded,
  isLive,
  lastOf,
  lockHolds,
  prolongHold,
  proveHolds,
  releaseHolds,
} from './hold-store.ts';
import { type OnlinePlace, onlineChoice, onlinePlace, type Wanted } from './online-choice.ts';

/** Who asks: the network, and what the device holds. */
export interface Device {
  ip: string;
  proofCookie: string | undefined;
  session: SessionCredential;
}

/** What the hold is of. */
export const wantedOf = (hold: HoldRow): Wanted =>
  hold.queueDate === null || hold.queueShiftStart === null
    ? { startsAt: hold.startsAt }
    : { date: hold.queueDate, shiftId: timeOf(hold.queueShiftStart) };

/** Its own hold leaves its place free to it, whoever held one after it. */
export const ownHold = (hold: HoldRow): Apart => ({ deviceHmac: hold.deviceHmac, before: hold });

@Injectable()
export class Holds {
  readonly #limits = new PublicSiteLimiter();
  readonly #log = new Logger('OnlineBooking');

  constructor(
    @Inject(PATIENT_DB) private readonly patientDb: PatientDb,
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PhoneProofs) private readonly proofs: PhoneProofs,
    @Inject(PatientSessions) private readonly sessions: PatientSessions,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
  ) {}

  async create(input: CreateHoldRequest, device: Device): Promise<{ hold: Hold; cookie: string }> {
    const network = this.#limits.keyOf(device.ip);
    this.#limits.take('holds', network, this.clock.now());
    const found = await this.copies.find(input.address);
    if (found?.copy.state !== 'published') {
      this.#limits.take('misses', network, this.clock.now());
      throw new NotFoundException();
    }
    const doctor = doctorOf(found, input.doctorSlug);
    if (doctor.halted) throw new ApiError(409, 'online_off');
    const place = branchOf(found, doctor, input.branch);
    if (!place) throw new ApiError(400, 'branch_required');
    const patient = await this.sessions.find(device.session);
    if (patient) this.#limits.take('holds', patient.accountId, this.clock.now());
    const { hmac: deviceHmac, cookie } = this.proofs.device(device.proofCookie);
    const row = await this.#hold(found, { doctor, place }, input, {
      deviceHmac,
      askerHmac: this.proofs.askerHmac(patient ?? { ip: device.ip }),
      proven: patient !== null,
    });
    // The device had one of another time: it is free for others again.
    await releaseHolds(this.patientDb, deviceHmac, { except: row.id }, this.clock.now());
    return { hold: await this.view(row), cookie };
  }

  #hold(
    found: FoundClinic,
    at: OnlinePlace,
    input: CreateHoldRequest,
    asker: { deviceHmac: string; askerHmac: string; proven: boolean },
  ): Promise<HoldRow> {
    const { tenantId } = found.scope;
    const memberId = at.doctor.memberId;
    // The one row a stranger writes: a time, for minutes, and nothing of a person.
    const scope = publicScope({ tenantId });
    return this.tenants.run(scope, async (tx) => {
      // What an account holds is counted over all doctors.
      if (asker.proven) await lockAccount(tx, asker.askerHmac);
      await lockHolds(tx, tenantId, memberId);
      const choice = await onlineChoice(tx, scope, this.times, {
        at,
        typeId: input.typeId,
        wanted: input.queue ?? { startsAt: new Date(input.startsAt ?? '') },
        apart: { deviceHmac: asker.deviceHmac },
      });
      if (!choice) {
        const { rule } = await onlineOfferOf(tx, at.doctor, at.place.id);
        if (!takesOnline(rule)) throw new ApiError(409, 'online_off');
        throw new RequestValidationError([
          { path: 'body.typeId', code: 'custom', reason: 'not_offered' },
        ]);
      }
      const { free } = choice;
      if (!free || !choice.inOffer) {
        const code = input.queue ? 'queue_full' : 'slot_taken';
        throw ApiError.online(code, { nearest: await choice.nearest() });
      }
      const now = this.clock.now();
      const crowd = { memberId, day: free.day, ...asker, now };
      if (await isCrowded(tx, crowd)) throw new ApiError(409, 'busy');
      return addHold(tx, now, {
        ...asker,
        clinicId: tenantId,
        memberId,
        branchId: at.place.id,
        typeId: choice.type.id,
        startsAt: free.startsAt,
        busyUntil: free.busyUntil,
        queueDate: free.queue?.date ?? null,
        queueShiftStart: free.queue?.shift.startMinute ?? null,
        queueNumber: free.queue?.number ?? null,
        day: free.day,
      });
    });
  }

  async read(id: string, device: Device): Promise<Hold> {
    this.#limits.take('reads', this.#limits.keyOf(device.ip), this.clock.now());
    return this.view(await this.own(id, device.proofCookie));
  }

  async extend(id: string, device: Device): Promise<Hold> {
    this.#limits.take('holds', this.#limits.keyOf(device.ip), this.clock.now());
    const hold = await this.own(id, device.proofCookie);
    if (!(await this.view(hold)).extendable) throw new ApiError(409, 'hold_ended');
    const until = new Date(hold.until.getTime() + HOLD_RULES.minutes * 60_000);
    const longer = await prolongHold(this.patientDb, hold, until, this.clock.now());
    if (!longer) throw new ApiError(409, 'hold_ended');
    return this.view(longer);
  }

  async release(id: string, device: Device): Promise<void> {
    this.#limits.take('reads', this.#limits.keyOf(device.ip), this.clock.now());
    const hold = await this.own(id, device.proofCookie);
    await releaseHolds(this.patientDb, hold.deviceHmac, { id }, this.clock.now());
  }

  /** The hold of this device, whatever became of it; 404 for another's or none. */
  async own(id: string, proofCookie: string | undefined): Promise<HoldRow> {
    const hold = await this.#find(id, proofCookie);
    if (!hold) throw new NotFoundException();
    return hold;
  }

  /** What a sign-in goes on with: its hold while the row stands, or null. */
  async ofSignIn(id: string | null, proofCookie: string | undefined): Promise<Hold | null> {
    const hold = id === null ? undefined : await this.#find(id, proofCookie);
    return hold ? this.view(hold) : null;
  }

  /** The code has its own minutes: the hold lasts with it, fifteen in all. */
  async lastWith(id: string, proofCookie: string | undefined, until: Date): Promise<void> {
    const hold = await this.#find(id, proofCookie);
    if (hold) await prolongHold(this.patientDb, hold, until, this.clock.now());
  }

  /** The device signed in to `accountId`: what it holds is the account's. */
  async proven(proofCookie: string | undefined, accountId: string): Promise<void> {
    const hmac = this.proofs.deviceHmac(proofCookie);
    if (hmac === null) return;
    await proveHolds(this.patientDb, hmac, this.proofs.askerHmac({ accountId }));
  }

  async #find(id: string, proofCookie: string | undefined): Promise<HoldRow | undefined> {
    const hmac = this.proofs.deviceHmac(proofCookie);
    return hmac === null ? undefined : holdOfDevice(this.patientDb, hmac, id);
  }

  async view(hold: HoldRow): Promise<Hold> {
    const now = this.clock.now();
    const queue = hold.queueNumber !== null;
    const { state, nearest } = await this.#standing(hold, now);
    return {
      id: hold.id,
      state,
      until: hold.until.toISOString(),
      extendable: state === 'held' && hold.until < lastOf(hold),
      kind: queue ? 'queue' : 'slot',
      startsAt: queue ? null : hold.startsAt.toISOString(),
      number: hold.queueNumber,
      expectedAt: queue ? hold.startsAt.toISOString() : null,
      nearest,
    };
  }

  /** Whether it stands: reception may have booked its time meanwhile. */
  async #standing(hold: HoldRow, now: Date): Promise<Pick<Hold, 'state' | 'nearest'>> {
    const live = isLive(hold, now);
    if (hold.usedBy !== null) return { state: 'ended', nearest: [] };
    const over: Pick<Hold, 'state' | 'nearest'> = { state: 'ended', nearest: [] };
    try {
      const found = await this.copies.ofClinic(hold.clinicId);
      const at = onlinePlace(found, hold);
      if (!found || !at) return over;
      const scope: RequestScope = found.scope;
      return await this.tenants.read(scope, async (tx) => {
        const choice = await onlineChoice(tx, scope, this.times, {
          at,
          typeId: hold.typeId,
          wanted: wantedOf(hold),
          apart: ownHold(hold),
        });
        if (!choice) return over;
        if (live && choice.free) return { state: 'held' as const, nearest: [] };
        const state = live ? ('taken_by_clinic' as const) : ('ended' as const);
        return { state, nearest: await choice.nearest() };
      });
    } catch (err) {
      // The hold is the device's whatever the clinic's times say now: the booking checks again.
      this.#log.warn({ err: describeError(err), tenantId: hold.clinicId }, 'hold not checked');
      return live ? { state: 'held', nearest: [] } : over;
    }
  }
}
