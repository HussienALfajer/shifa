// What a signed-in patient reads and writes of their own account (spec A-11a criteria 19, 27, 34, 37,
// 52, 60; ADR-0063; slice A-11a-04), as shifa_patient: the database shows this account's rows alone.
// A person is saved with the booking that first named them; the same person typed again is the one
// already there, so a family never fills with copies.
import { Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {
  cleanPatientNamePart,
  maskPhone,
  type NewPerson,
  PATIENT_RULES,
  type PatientSession,
  type Person,
} from '@shifa/contracts';
import { type PatientDb, patientAccount, patientConsent, patientPerson, type Tx } from '@shifa/db';
import { asc, eq, max } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { derivedId } from '../../platform/derived-id.ts';
import { ApiError } from '../../platform/errors.ts';
import { birthOf, damascusToday } from '../patients/index.ts';
import { PRIVACY_TEXT } from '../public-page/index.ts';
import { type HealthRow, healthIn } from './health-rows.ts';

/** The process's one PatientDb (createPatientDb() as shifa_patient, ADR-0063). */
export const PATIENT_DB = Symbol('PATIENT_DB');

export type PersonRow = typeof patientPerson.$inferSelect;
/** Whom a booking is for: `known` when the account has booked for them before. */
export type BookedPerson = Omit<PersonRow, 'createdAt' | 'version' | 'savedAt'> & {
  known: boolean;
};
export type AccountHead = Omit<
  PatientSession,
  'family' | 'fileViewers' | 'sharedClinics' | 'devices'
>;

/** Ten people besides the holder. */
export const isFamilyFull = (rows: readonly PersonRow[]): boolean =>
  rows.filter((r) => r.relation !== 'self').length >= PATIENT_RULES.familyMax;

export const personOf = (p: BookedPerson | PersonRow): Person => ({
  id: p.id,
  name: { given: p.givenName, father: p.fatherName, family: p.familyName },
  sex: p.sex,
  birthDate: p.birthDate,
  birthDateEstimated: p.birthDateEstimated,
  relation: p.relation,
});

/** The person a booking names for the first time: the same id for the same booking, always. */
export const personIdOf = (accountId: string, commandId: string): string =>
  derivedId(`person:${accountId}:${commandId}`);

/** The people of the account of `tx`, the first named first. */
export const personsIn = (tx: Tx): Promise<PersonRow[]> =>
  tx.select().from(patientPerson).orderBy(asc(patientPerson.createdAt), asc(patientPerson.id));

@Injectable()
export class PatientAccounts {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** The account itself; what its clinics and devices add is the patient-app module's. */
  session(patient: PatientPrincipal): Promise<AccountHead> {
    return this.db.withAccount(patient.accountId, async (tx) => ({
      phoneMasked: maskPhone(await phoneIn(tx, patient.accountId)),
      // Until it is restored it answers nothing else.
      persons: patient.deletesOn === null ? (await personsIn(tx)).map(personOf) : [],
      consentVersion: await consentIn(tx),
      currentVersion: PRIVACY_TEXT.version,
      expiresAt: patient.expiresAt.toISOString(),
      deletesOn: patient.deletesOn?.toISOString() ?? null,
      inOneClinic: patient.provenIn !== null,
    }));
  }

  /** The people of the account as they are kept, the first named first. */
  persons(accountId: string): Promise<PersonRow[]> {
    return this.db.withAccount(accountId, personsIn);
  }

  /** What the account says of a person's health; null while nobody answered. */
  health(accountId: string, personId: string): Promise<HealthRow | null> {
    return this.db.withAccount(accountId, (tx) => healthIn(tx, personId));
  }

  /** The account's own proven number: for the clinic's chart, never for an answer or a log. */
  phone(accountId: string): Promise<string> {
    return this.db.withAccount(accountId, (tx) => phoneIn(tx, accountId));
  }

  /** The accounts its number opened before it, for the limits alone. */
  async earlier(accountId: string): Promise<string[]> {
    const [row] = await this.db.withAccount(accountId, (tx) =>
      tx.select({ ids: patientAccount.earlierIds }).from(patientAccount),
    );
    return row?.ids ?? [];
  }

  /** 409 `privacy_changed` unless it is the text in force. */
  async consent(accountId: string, version: number): Promise<void> {
    if (version !== PRIVACY_TEXT.version) throw new ApiError(409, 'privacy_changed');
    await this.db.withAccount(accountId, (tx) =>
      tx
        .insert(patientConsent)
        .values({ accountId, version, at: this.clock.now() })
        .onConflictDoNothing(),
    );
  }

  /**
   * Whom to book for: one the account knows (404 for another's), or someone typed now. The account
   * has one holder: «لي» again is the one there. Nothing is written.
   */
  async whom(
    accountId: string,
    asked: { person?: NewPerson | undefined; personId?: string | undefined },
    bookingId: string,
  ): Promise<BookedPerson> {
    const rows = await this.db.withAccount(accountId, personsIn);
    const { person, personId } = asked;
    if (!person) {
      const row = rows.find((r) => r.id === personId);
      if (!row) throw new NotFoundException();
      return { ...row, known: true };
    }
    const birth = birthOf(
      person.ageYears === undefined
        ? { birthDate: person.birthDate }
        : { age: { value: person.ageYears, unit: 'years' } },
      damascusToday(this.clock),
      'body.person.birthDate',
    );
    if (!birth) throw new Error('a person without a birth date');
    const typed: BookedPerson = {
      id: personIdOf(accountId, bookingId),
      accountId,
      relation: person.relation,
      givenName: cleanPatientNamePart(person.name.given),
      fatherName: person.name.father === null ? null : cleanPatientNamePart(person.name.father),
      familyName: cleanPatientNamePart(person.name.family),
      sex: person.sex,
      birthDate: birth.birthDate,
      birthDateEstimated: birth.estimated,
      renamedAt: null,
      known: false,
    };
    const there = rows.find(
      (r) =>
        r.id === typed.id ||
        (r.relation === 'self' && typed.relation === 'self') ||
        samePerson(r, typed),
    );
    if (there) return { ...there, known: true };
    if (typed.relation !== 'self' && isFamilyFull(rows)) {
      // Never a silent refusal of a booking: the reception takes it from here.
      throw ApiError.online('limit_reached', { bookingLimit: { kind: 'account', own: null } });
    }
    return typed;
  }

  /** Keeps a person once their booking is written; the same booking again keeps nobody twice. */
  async keep(person: BookedPerson): Promise<void> {
    if (person.known) return;
    await this.db.withAccount(person.accountId, async (tx) => {
      await tx
        .insert(patientPerson)
        .values({ ...person, createdAt: this.clock.now() })
        .onConflictDoNothing();
      const kept = await tx.$count(patientPerson, eq(patientPerson.id, person.id));
      // No booking may stand for nobody.
      if (kept === 0) throw new ApiError(409, 'conflict');
    });
  }

  /** The persons by id, for the appointments of this account. */
  async byId(accountId: string): Promise<ReadonlyMap<string, Person>> {
    const rows = await this.db.withAccount(accountId, personsIn);
    return new Map(rows.map((r) => [r.id, personOf(r)]));
  }
}

const samePerson = (a: PersonRow, b: BookedPerson): boolean =>
  a.relation === b.relation &&
  a.givenName === b.givenName &&
  a.fatherName === b.fatherName &&
  a.familyName === b.familyName &&
  a.sex === b.sex &&
  a.birthDateEstimated === b.birthDateEstimated &&
  // An age typed on another day gives another day: the year is what it says.
  (b.birthDateEstimated
    ? a.birthDate.slice(0, 4) === b.birthDate.slice(0, 4)
    : a.birthDate === b.birthDate);

/** The proven number of the account of `tx`: for the clinic's chart, never for an answer or a log. */
export async function phoneIn(tx: Tx, accountId: string): Promise<string> {
  const [row] = await tx
    .select({ phone: patientAccount.phoneE164 })
    .from(patientAccount)
    .where(eq(patientAccount.id, accountId));
  // An account that lost its number has no session left.
  if (!row?.phone) throw new UnauthorizedException();
  return row.phone;
}

async function consentIn(tx: Tx): Promise<number | null> {
  const [row] = await tx.select({ version: max(patientConsent.version) }).from(patientConsent);
  return row?.version ?? null;
}
