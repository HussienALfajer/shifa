// Which appointments are the signed-in patient's, by its booking or by a link to the chart (spec A-11a
// criteria 21, 27, spec A-11b criterion 15; ADR-0063; slices A-11a-04, A-11b-04), asked as shifa_patient: the database shows this account's alone, one clinic at a time, so
// another account's id finds nothing. What was found here is then read and changed in its clinic.
import { Inject, Injectable } from '@nestjs/common';
import {
  appointment,
  chartLink,
  onlineBooking,
  type PatientDb,
  patientClinics,
  type Tx,
} from '@shifa/db';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNull,
  lte,
  ne,
  not,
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

/**
 * Whose an appointment is: the person it was booked for by this account, else the one whose chart it
 * is on. Of both tables the patient's role reads its own account's rows alone.
 */
function ofPerson(tx: Tx, personId: string | undefined): SQL | undefined {
  if (personId === undefined) return undefined;
  const booked = (whom?: SQL) =>
    exists(
      tx
        .select({ one: sql`1` })
        .from(onlineBooking)
        .where(and(eq(onlineBooking.appointmentId, appointment.id), whom)),
    );
  const onTheirChart = exists(
    tx
      .select({ one: sql`1` })
      .from(chartLink)
      .where(
        and(
          eq(chartLink.patientId, appointment.patientId),
          eq(chartLink.personId, personId),
          isNull(chartLink.endedAt),
        ),
      ),
  );
  return or(booked(eq(onlineBooking.personId, personId)), and(not(booked()), onTheirChart));
}

function read(tx: Tx, where: SQL | undefined, order: 'soonest' | 'latest', limit: number) {
  const by = order === 'soonest' ? asc : desc;
  return (
    tx
      .select({ id: appointment.id, startsAt: appointment.startsAt })
      .from(appointment)
      // A move that is asked for is shown on the appointment it is of.
      .where(and(isNull(appointment.moveOfId), where))
      .orderBy(by(appointment.startsAt), by(appointment.id))
      .limit(limit)
  );
}

@Injectable()
export class MyPlaces {
  constructor(@Inject(PATIENT_DB) private readonly db: PatientDb) {}

  clinics(accountId: string): Promise<string[]> {
    return this.db.withAccount(accountId, patientClinics);
  }

  /** The clinic where `id` is the account's, booked by it or on a linked chart; else null. */
  async clinicOf(accountId: string, id: string): Promise<string | null> {
    for (const clinicId of await this.clinics(accountId)) {
      const [row] = await this.db.withAccountIn(accountId, clinicId, (tx) =>
        read(tx, eq(appointment.id, id), 'soonest', 1),
      );
      if (row) return clinicId;
    }
    return null;
  }

  /** How many each person of the account has to come in a clinic. */
  countAhead(accountId: string, clinicId: string, now: Date): Promise<Map<string, number>> {
    return this.db.withAccountIn(accountId, clinicId, async (tx) => {
      const rows = await tx
        .select({
          id: appointment.id,
          bookedFor: onlineBooking.personId,
          onChartOf: chartLink.personId,
        })
        .from(appointment)
        .leftJoin(onlineBooking, eq(onlineBooking.appointmentId, appointment.id))
        .leftJoin(
          chartLink,
          and(eq(chartLink.patientId, appointment.patientId), isNull(chartLink.endedAt)),
        )
        .where(and(isNull(appointment.moveOfId), ne(appointment.status, 'cancelled'), toCome(now)))
        .orderBy(asc(chartLink.createdAt), asc(chartLink.id));
      const counts = new Map<string, number>();
      const seen = new Set<string>();
      for (const { id, bookedFor, onChartOf } of rows) {
        const personId = bookedFor ?? onChartOf;
        if (personId === null || seen.has(id)) continue;
        seen.add(id);
        counts.set(personId, (counts.get(personId) ?? 0) + 1);
      }
      return counts;
    });
  }

  /** What is still to come in a clinic, and what was cancelled of it. */
  ahead(
    accountId: string,
    clinicId: string,
    { now, personId }: { now: Date; personId?: string | undefined },
  ): Promise<MyPlace[]> {
    return this.db.withAccountIn(accountId, clinicId, async (tx) => {
      const ahead = and(toCome(now), ofPerson(tx, personId));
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
    of: {
      now: Date;
      after: { at: Date; id: string } | null;
      limit: number;
      personId?: string | undefined;
    },
  ): Promise<MyPlace[]> {
    const { now, after, limit, personId } = of;
    const behind =
      after === null
        ? undefined
        : sql`(${appointment.startsAt}, ${appointment.id}) < (${after.at.toISOString()}::timestamptz, ${after.id}::uuid)`;
    return this.db.withAccountIn(accountId, clinicId, (tx) =>
      read(
        tx,
        and(
          lte(appointment.endsAt, now),
          notInArray(appointment.status, [...HERE]),
          behind,
          ofPerson(tx, personId),
        ),
        'latest',
        limit,
      ),
    );
  }
}
