// «دورك الآن» (spec A-11a criterion 28, spec A-11b criteria 16, 20, 46, 47; slices A-11a-04, A-11b-04):
// the turn as the queue has it, with what this account asked to be told of it, when to leave, and what
// may be done now. A choice is remembered for the next appointment; before any, the clinic's own
// distance holds.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { MyTurn, MyTurnAct, SaveTurnAlerts } from '@shifa/contracts';
import { type PatientDb, patientAccount, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type PatientPrincipal, patientScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { type AppointmentRow, isWaiting } from '../appointments/index.ts';
import { appDay } from '../clinical/index.ts';
import { PATIENT_DB, PatientAccounts } from '../patient-account/index.ts';
import { PublishedCopies } from '../public-page/index.ts';
import {
  type AlertChoice,
  alertsOf,
  keepAlerts,
  leaveAtOf,
  myTurn,
  saveAlerts,
  type TurnNow,
  turnDay,
} from '../queue/index.ts';
import { type Mine, minesOf } from './mines.ts';
import { MyPlaces } from './my-places.ts';
import { myViews } from './my-view.ts';

/** As the account last chose: `near` 0 is «لا تنبهني», null never asked. */
interface Remembered {
  near: number | null;
  travel: number | null;
}

/** May still be told of: before the arrival, or among those who wait. */
const isAhead = (turn: TurnNow): boolean =>
  turn.state === 'before_arrival' || turn.state === 'waiting';

@Injectable()
export class MyTurns {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(PatientAccounts) private readonly accounts: PatientAccounts,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(MyPlaces) private readonly places: MyPlaces,
  ) {}

  async read(patient: PatientPrincipal, id: string): Promise<MyTurn> {
    const { accountId } = patient;
    const { clinicId, last } = await this.#open(patient, id);
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    const { turn, row, isStored } = await this.tenants.read(scope, (tx) =>
      this.#turn(tx, { accountId, clinicId, id, last }),
    );
    // «متى أنطلق؟» goes on from the travel time chosen last, once its turn is looked at.
    if (!isStored && last.travel && turn.state === 'before_arrival') {
      await this.tenants.run(scope, async (tx) => {
        const until = (await turnDay(tx, clinicId, row, this.clock.now()))?.occurrence.end;
        if (!until) return;
        const of = { tenantId: clinicId, appointmentId: id, accountId, until };
        await keepAlerts(tx, of, turn.alerts);
      });
    }
    return turn;
  }

  async save(patient: PatientPrincipal, id: string, choice: SaveTurnAlerts): Promise<MyTurn> {
    const { accountId } = patient;
    const { clinicId, last } = await this.#open(patient, id);
    const scope = patientScope({ tenantId: clinicId, actor: 'patient' });
    const saved = await this.tenants.run(scope, async (tx) => {
      const { turn, row } = await this.#turn(tx, { accountId, clinicId, id, last });
      if (!turn.allowed.includes('alerts')) throw new ApiError(409, 'not_active');
      const day = await turnDay(tx, clinicId, row, this.clock.now());
      if (!day) throw new ApiError(409, 'not_today');
      const until = day.occurrence.end;
      await saveAlerts(tx, { tenantId: clinicId, appointmentId: id, accountId, until }, choice);
      const leaveAt = leaveAtOf(turn, choice.travelMinutes);
      return { ...turn, alerts: { ...choice }, leaveAt: leaveAt?.toISOString() ?? null };
    });
    await this.db.withAccount(accountId, (tx) =>
      tx
        .update(patientAccount)
        .set({ lastNear: choice.near ?? 0, lastTravel: choice.travelMinutes ?? 0 })
        .where(eq(patientAccount.id, accountId)),
    );
    return saved;
  }

  async #open(
    patient: PatientPrincipal,
    id: string,
  ): Promise<{ clinicId: string; last: Remembered }> {
    const { accountId } = patient;
    const clinicId = await this.places.clinicOf(patient, id);
    if (clinicId === null) throw new NotFoundException();
    const [last] = await this.db.withAccount(accountId, (tx) =>
      tx
        .select({ near: patientAccount.lastNear, travel: patientAccount.lastTravel })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId)),
    );
    return { clinicId, last: last ?? { near: null, travel: null } };
  }

  /** 409 `not_today` for another day's, and for a request that waits for the clinic. */
  async #turn(
    tx: Tx,
    of: { accountId: string; clinicId: string; id: string; last: Remembered },
  ): Promise<{ turn: MyTurn; row: AppointmentRow; isStored: boolean }> {
    const { accountId, clinicId, id, last } = of;
    const now = this.clock.now();
    const [mine] = await minesOf(tx, accountId, [id], now);
    if (!mine) throw new NotFoundException();
    const { row } = mine;
    const turn = isWaiting(row) ? null : await myTurn(tx, clinicId, row, now);
    if (!turn) throw new ApiError(409, 'not_today');
    const stored = await alertsOf(tx, id, accountId);
    const alerts = stored ?? (await this.#before(tx, last));
    return {
      row,
      isStored: stored !== undefined,
      turn: {
        ...turn,
        alerts,
        leaveAt: leaveAtOf(turn, alerts.travelMinutes)?.toISOString() ?? null,
        allowed: [
          ...(await this.#allowed(tx, { accountId, clinicId, mine, now })),
          ...(isAhead(turn) ? (['alerts'] as const) : []),
        ],
      },
    };
  }

  /** Before a choice for this appointment: the last one made, else the clinic's distance. */
  async #before(tx: Tx, last: Remembered): Promise<AlertChoice> {
    // Zero is «off».
    const chosen = (n: number | null) => (n === 0 ? null : n);
    return {
      near: last.near === null ? (await appDay(tx)).nearDefault : chosen(last.near),
      travelMinutes: chosen(last.travel),
    };
  }

  async #allowed(
    tx: Tx,
    of: { accountId: string; clinicId: string; mine: Mine; now: Date },
  ): Promise<MyTurnAct[]> {
    const [persons, found] = await Promise.all([
      this.accounts.byId(of.accountId),
      this.copies.ofClinic(of.clinicId),
    ]);
    const [view] = await myViews(tx, { found, persons, mines: [of.mine], now: of.now });
    return (['check_in', 'cancel'] as const).filter((act) => view?.allowed.includes(act));
  }
}
