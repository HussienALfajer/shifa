// «مواعيدي» (spec A-11a criteria 27, 28, 59; slice A-11a-04): what this account booked, read clinic by
// clinic, so one that cannot be read is named and hides no other. Soonest first of what is to come,
// with the requests that were not accepted until their time; then what is over, by page, with what
// was cancelled ahead of its time on top of the first one.
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type MyAppointment,
  type MyAppointmentDetail,
  type MyAppointmentList,
  type MyTurn,
  type NextFree,
  type Person,
  timeOf,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type PatientPrincipal, patientScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError, describeError } from '../../platform/errors.ts';
import { type AppointmentRow, isWaiting } from '../appointments/index.ts';
import { PatientAccounts } from '../patient-account/index.ts';
import {
  clinicFace,
  type FoundClinic,
  PublicTimes,
  PublishedCopies,
} from '../public-page/index.ts';
import { myTurn } from '../queue/index.ts';
import { cursorOf, type PageEnd, pageEndOf } from './cursor.ts';
import { type MyPlace, MyPlaces } from './my-places.ts';
import { type Mine, minesOf, myViews } from './my-view.ts';
import { onlineChoice, onlinePlace, type Wanted } from './online-choice.ts';

const PAGE = 20;

/** The time or the shift an appointment has. */
const wantedOfRow = (row: AppointmentRow): Wanted =>
  row.queueDate === null || row.queueShiftStart === null
    ? { startsAt: row.startsAt }
    : { date: row.queueDate, shiftId: timeOf(row.queueShiftStart) };

/** What one clinic adds to the list: the page's rows with when each was, to sort them by. */
interface Part {
  views: MyAppointment[];
  over: { view: MyAppointment; at: Date }[];
}

@Injectable()
export class MyAppointments {
  readonly #log = new Logger('OnlineBooking');

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(PublicTimes) private readonly times: PublicTimes,
    @Inject(MyPlaces) private readonly places: MyPlaces,
  ) {}

  async list(
    { accountId }: PatientPrincipal,
    query: { address?: string | undefined; cursor?: string | undefined },
  ): Promise<MyAppointmentList> {
    const after = pageEndOf(query.cursor);
    if (after === undefined) {
      throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
    }
    let clinics = await this.places.clinics(accountId);
    if (query.address !== undefined) {
      const only = (await this.copies.find(query.address))?.scope.tenantId;
      clinics = clinics.filter((id) => id === only);
    }
    const persons = await this.accounts.byId(accountId);
    const parts: Part[] = [];
    const failed: MyAppointmentList['failed'] = [];
    for (const clinicId of clinics) {
      let found: FoundClinic | null = null;
      try {
        found = await this.copies.ofClinic(clinicId);
        parts.push(await this.#part({ accountId, clinicId, found, persons, after }));
      } catch (err) {
        this.#log.warn({ err: describeError(err), tenantId: clinicId }, 'appointments not read');
        failed.push({ name: await this.#nameOf(clinicId, found) });
      }
    }
    const views = parts.flatMap((p) => p.views);
    const isOver = (v: MyAppointment) => v.state === 'past' || v.state === 'cancelled';
    const soonest = (a: MyAppointment, b: MyAppointment) =>
      a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id);
    const over = parts
      .flatMap((p) => p.over)
      .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.view.id < b.view.id ? 1 : -1));
    const page = over.slice(0, PAGE);
    const last = page.at(-1);
    return {
      upcoming: views.filter((v) => !isOver(v)).sort(soonest),
      past: [
        ...views.filter(isOver).sort((a, b) => soonest(b, a)),
        ...page.map(({ view }) => view),
      ],
      nextCursor:
        last && over.length > page.length ? cursorOf({ at: last.at, id: last.view.id }) : null,
      failed,
    };
  }

  async #part(of: {
    accountId: string;
    clinicId: string;
    found: FoundClinic | null;
    persons: ReadonlyMap<string, Person>;
    after: PageEnd | null;
  }): Promise<Part> {
    const { accountId, clinicId, after } = of;
    const now = this.clock.now();
    // Only the first page has what is to come.
    const ahead = after === null ? await this.places.ahead(accountId, clinicId, now) : [];
    const over = await this.places.over(accountId, clinicId, { now, after, limit: PAGE + 1 });
    const views = await this.#read(of, [...ahead, ...over], now);
    const byId = new Map(views.map((v) => [v.id, v]));
    const seen = (places: readonly MyPlace[]) =>
      places.flatMap(({ id, startsAt }) => {
        const view = byId.get(id);
        return view ? [{ view, at: startsAt }] : [];
      });
    return { views: seen(ahead).map((s) => s.view), over: seen(over) };
  }

  #read(
    of: {
      accountId: string;
      clinicId: string;
      found: FoundClinic | null;
      persons: ReadonlyMap<string, Person>;
    },
    places: readonly MyPlace[],
    now: Date,
  ): Promise<MyAppointment[]> {
    if (places.length === 0) return Promise.resolve([]);
    const ids = places.map((p) => p.id);
    const scope = patientScope({ tenantId: of.clinicId, actor: 'patient' });
    return this.tenants.read(scope, async (tx) =>
      myViews(tx, { ...of, mines: await minesOf(tx, of.accountId, ids), now }),
    );
  }

  /** The name to say a clinic could not be read by; empty when not even that is known. */
  async #nameOf(clinicId: string, found: FoundClinic | null): Promise<string> {
    if (found) return found.copy.name;
    try {
      const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
      return await this.tenants.read(scope, async (tx) => (await clinicFace(tx, null)).clinic.name);
    } catch {
      return '';
    }
  }

  async one({ accountId }: PatientPrincipal, id: string): Promise<MyAppointmentDetail> {
    const { clinicId, found } = await this.#clinic(accountId, id);
    const persons = await this.accounts.byId(accountId);
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    const now = this.clock.now();
    return this.tenants.read(scope, async (tx) => {
      const mines = await minesOf(tx, accountId, [id]);
      const [view] = await myViews(tx, { found, mines, persons, now });
      const [mine] = mines;
      if (!view || !mine) throw new NotFoundException();
      return { ...view, nearest: await this.#nearest(tx, found, mine, view) };
    });
  }

  /** After a decline or no answer, of a booking or of a move, while its time is still ahead. */
  async #nearest(
    tx: Tx,
    found: FoundClinic | null,
    { row }: Mine,
    view: MyAppointment,
  ): Promise<NextFree[]> {
    const refused = [view.state, view.move?.state].some(
      (s) => s === 'declined' || s === 'unanswered',
    );
    const at = onlinePlace(found, row);
    if (!refused || view.state === 'past' || !found || !at) return [];
    const choice = await onlineChoice(tx, found.scope, this.times, {
      at,
      typeId: row.typeId,
      wanted: wantedOfRow(row),
      // After a refused move it has its own time already.
      apart: { moving: row.id, keeps: true },
    });
    return choice ? choice.nearest() : [];
  }

  async turn({ accountId }: PatientPrincipal, id: string): Promise<MyTurn> {
    const { clinicId } = await this.#clinic(accountId, id);
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    return this.tenants.read(scope, async (tx) => {
      const [mine] = await minesOf(tx, accountId, [id]);
      if (!mine) throw new NotFoundException();
      const { row } = mine;
      const turn =
        row.status === 'cancelled' || isWaiting(row)
          ? null
          : await myTurn(tx, clinicId, row, this.clock.now());
      if (!turn) throw new ApiError(409, 'not_today');
      return turn;
    });
  }

  /** The clinic where this account booked `id`; 404 for another's, as for none. */
  async #clinic(
    accountId: string,
    id: string,
  ): Promise<{ clinicId: string; found: FoundClinic | null }> {
    const clinicId = await this.places.clinicOf(accountId, id);
    if (clinicId === null) throw new NotFoundException();
    return { clinicId, found: await this.copies.ofClinic(clinicId) };
  }
}
