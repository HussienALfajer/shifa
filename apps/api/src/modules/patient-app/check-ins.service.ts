// «سجّل وصولي» (spec A-11b criteria 20, 47, 73; slice A-11b-04): the code of the day on the screen of one of
// the account's clinics, read there and then, marks arrived whoever of the family has an appointment
// in that branch today. Several are asked who came; each reason it cannot be done says so by itself.
import { Inject, Injectable } from '@nestjs/common';
import { type CheckInRequest, type CheckInResult, PATIENT_DAY_RULES } from '@shifa/contracts';
import { branch, type PatientDb, type Tx } from '@shifa/db';
import { isNull } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { entriesByAppointment, isWaiting } from '../appointments/index.ts';
import { appDay } from '../clinical/index.ts';
import { CheckInCodes } from '../identity/index.ts';
import { checkInOpens, MyPlaces, myViews } from '../online-booking/index.ts';
import { PATIENT_DB, PatientAccounts } from '../patient-account/index.ts';
import type { LinkActor } from '../patients/index.ts';
import { PublishedCopies } from '../public-page/index.ts';
import { arriveBySelf } from '../queue/index.ts';
import { LinkBooks } from './link-books.ts';
import { dateIn, type TodaysMine, todaysOf } from './todays.ts';
import { forgetTry, takeTry } from './tries.ts';

interface Place {
  clinicId: string;
  branchId: string;
}

const comes = ({ row }: TodaysMine): boolean =>
  row.status === 'booked' || row.status === 'confirmed';
const isHere = ({ row }: TodaysMine): boolean =>
  row.status === 'waiting' || row.status === 'in_room';

@Injectable()
export class CheckIns {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(CheckInCodes) private readonly codes: CheckInCodes,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
  ) {}

  /** The same again answers the arrival there is. */
  async arrive(
    patient: PatientPrincipal,
    { code, appointmentIds }: CheckInRequest,
    requestId: string,
  ): Promise<CheckInResult> {
    const { accountId } = patient;
    const now = this.clock.now();
    const max = PATIENT_DAY_RULES.checkInTries;
    const tryId = await this.db.withAccount(accountId, (tx) =>
      takeTry(tx, { accountId, kind: 'check_in', max, now }),
    );
    const place = await this.#placeOf(patient, this.codes.read(code), requestId);
    // Of another clinic, of another day, or of none: nothing says which.
    if (!place) throw new ApiError(409, 'code_invalid');
    await forgetTry(this.db, accountId, tryId);
    const { clinicId } = place;
    const [mine, persons, found] = await Promise.all([
      this.places.ahead(patient, clinicId, { now }),
      this.accounts.byId(accountId),
      this.copies.ofClinic(clinicId),
    ]);
    const ids = mine.map((m) => m.id);
    return this.links.run(clinicId, requestId, async (tx, actor) => {
      if (!(await appDay(tx)).selfCheckIn) throw new ApiError(409, 'check_in_off');
      const today = (await todaysOf(tx, accountId, ids, now)).filter(
        ({ row }) => row.branchId === place.branchId,
      );
      const chosen = appointmentIds && today.filter(({ row }) => appointmentIds.includes(row.id));
      if (chosen && chosen.length !== new Set(appointmentIds).size) {
        throw new ApiError(409, 'nothing_today');
      }
      const of = chosen ?? today;
      const people = new Set(of.map((m) => m.booking.personId));
      const able = await this.#able(tx, of, now);
      if (!chosen && people.size > 1 && able.some(comes)) {
        const mines = able.filter(comes);
        return { arrived: [], choose: await myViews(tx, { found, mines, persons, now }) };
      }
      return { arrived: await this.#arrive(tx, actor, clinicId, able), choose: [] };
    });
  }

  /** The branch of one of the account's clinics whose code of today this is. */
  async #placeOf(
    patient: PatientPrincipal,
    code: string,
    requestId: string,
  ): Promise<Place | null> {
    const now = this.clock.now();
    for (const clinicId of await this.places.visited(patient)) {
      const branches = await this.links.run(clinicId, requestId, (tx) =>
        tx
          .select({ id: branch.id, zone: branch.timeZone })
          .from(branch)
          .where(isNull(branch.archivedAt)),
      );
      const here = branches.find(({ id, zone }) => {
        const date = dateIn(now, zone);
        return this.codes.of({ tenantId: clinicId, branchId: id, date }) === code;
      });
      if (here) return { clinicId, branchId: here.id };
    }
    return null;
  }

  /** Those that can be marked arrived now, or were; else the reason why none can. */
  async #able(tx: Tx, today: readonly TodaysMine[], now: Date): Promise<TodaysMine[]> {
    const here = today.filter(isHere);
    const coming = today.filter(comes);
    const set = coming.filter(({ row }) => !isWaiting(row));
    const entries = await entriesByAppointment(
      tx,
      set.map(({ row }) => row.id),
    );
    const own = set.filter(({ row }) => !entries.get(row.id)?.arrivalUndoneAt);
    const open = own.filter(({ row }) => checkInOpens(row) <= now);
    if (open.length > 0 || here.length > 0) return [...here, ...open];
    const [next] = own
      .map(({ row }) => checkInOpens(row))
      .sort((a, b) => a.getTime() - b.getTime());
    if (next) throw ApiError.online('too_early', { opensAt: next.toISOString() });
    if (set.length > 0) throw new ApiError(409, 'reception_only');
    throw new ApiError(409, coming.length > 0 ? 'approval_waiting' : 'nothing_today');
  }

  async #arrive(
    tx: Tx,
    { requestId, now }: LinkActor,
    tenantId: string,
    able: readonly TodaysMine[],
  ): Promise<CheckInResult['arrived']> {
    const arrived: CheckInResult['arrived'] = [];
    // In one order, so that two requests of a family do not wait for each other.
    for (const { row } of able.toSorted((a, b) => (a.row.id < b.row.id ? -1 : 1))) {
      const { appointmentId, at, number } = await arriveBySelf(tx, {
        tenantId,
        appointmentId: row.id,
        requestId,
        now,
      });
      arrived.push({ appointmentId, at: at.toISOString(), number });
    }
    return arrived;
  }
}
