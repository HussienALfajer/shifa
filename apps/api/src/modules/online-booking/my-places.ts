// Which appointments are the signed-in patient's (spec A-11a criteria 21, 27; ADR-0063; slice
// A-11a-04), asked as shifa_patient: the database shows this account's alone, one clinic at a time, so
// another account's id finds nothing. What was found here is then read and changed in its clinic.
import { Inject, Injectable } from '@nestjs/common';
import { appointment, onlineBooking, type PatientDb, patientClinics, type Tx } from '@shifa/db';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { PATIENT_DB } from '../patient-account/index.ts';

/** An appointment of the account, as far as the patient's role reads it. */
export interface MyPlace {
  id: string;
  startsAt: Date;
}

/** Statuses of someone who is in the clinic now, whatever the clock says. */
const HERE = ['waiting', 'in_room'] as const;
/** Those a clinic answers at once of what is still to come: more than any account may hold. */
const AHEAD_MAX = 60;

const toCome = (now: Date): SQL | undefined =>
  or(gt(appointment.endsAt, now), inArray(appointment.status, [...HERE]));

function read(tx: Tx, where: SQL | undefined, order: 'soonest' | 'latest', limit: number) {
  const by = order === 'soonest' ? asc : desc;
  return tx
    .select({ id: appointment.id, startsAt: appointment.startsAt })
    .from(appointment)
    .innerJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
    .where(where)
    .orderBy(by(appointment.startsAt), by(appointment.id))
    .limit(limit);
}

@Injectable()
export class MyPlaces {
  constructor(@Inject(PATIENT_DB) private readonly db: PatientDb) {}

  clinics(accountId: string): Promise<string[]> {
    return this.db.withAccount(accountId, patientClinics);
  }

  /** The clinic where the account booked `id`, or null. */
  async clinicOf(accountId: string, id: string): Promise<string | null> {
    for (const clinicId of await this.clinics(accountId)) {
      const [row] = await this.db.withAccountIn(accountId, clinicId, (tx) =>
        read(tx, eq(appointment.id, id), 'soonest', 1),
      );
      if (row) return clinicId;
    }
    return null;
  }

  /** What is still to come in a clinic, and what was cancelled of it. */
  ahead(accountId: string, clinicId: string, now: Date): Promise<MyPlace[]> {
    return this.db.withAccountIn(accountId, clinicId, async (tx) => {
      const ahead = toCome(now);
      const [is, isNot] = [eq, ne].map((than) => than(appointment.status, 'cancelled'));
      const active = await read(tx, and(ahead, isNot), 'soonest', AHEAD_MAX);
      const ended = await read(tx, and(ahead, is), 'latest', AHEAD_MAX);
      return [...active, ...ended];
    });
  }

  /** The latest of what is over in a clinic, behind `after`. */
  over(
    accountId: string,
    clinicId: string,
    of: { now: Date; after: { at: Date; id: string } | null; limit: number },
  ): Promise<MyPlace[]> {
    const { now, after, limit } = of;
    const behind =
      after === null
        ? undefined
        : sql`(${appointment.startsAt}, ${appointment.id}) < (${after.at.toISOString()}::timestamptz, ${after.id}::uuid)`;
    return this.db.withAccountIn(accountId, clinicId, (tx) =>
      read(
        tx,
        and(lte(appointment.endsAt, now), notInArray(appointment.status, [...HERE]), behind),
        'latest',
        limit,
      ),
    );
  }
}
