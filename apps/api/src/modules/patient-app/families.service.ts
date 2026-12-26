// «عائلتي» (spec A-11b criteria 7, 9, 11, 37, 39, 44; slice A-11b-04): the holder and up to ten people,
// each with the charts linked to them. Who somebody is decides which files open, so what is changed
// here closes a file that no longer agrees and never opens one: a holder who becomes somebody else
// needs a reception from then on. What closes does so in every clinic; what is shown is in the
// session's reach alone (ADR-0069).
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AccountPerson,
  type AddAccountPerson,
  type ChangeAccountPerson,
  cleanPatientNamePart,
  FAMILY_RULES,
  PATIENT_RULES,
  type PersonList,
  type SaveSelfRequest,
} from '@shifa/contracts';
import { type PatientDb, patientPerson, type Tx } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { type PatientPrincipal, type PatientReach, wholeAccount } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { endSharing } from '../clinical/index.ts';
import { MyPlaces } from '../online-booking/index.ts';
import {
  isFamilyFull,
  PATIENT_DB,
  type PersonRow,
  personIdOf,
  personOf,
  personsIn,
} from '../patient-account/index.ts';
import {
  adultOn,
  agrees,
  birthOf,
  damascusToday,
  endLink,
  isMinor,
  opensAs,
  sameName,
  setFile,
  yearOf,
} from '../patients/index.ts';
import { addDays } from '../usage/index.ts';
import { type BookLink, type LinkBookList, LinkBooks, linkView } from './link-books.ts';

type Typed = Pick<AddAccountPerson, 'name' | 'sex' | 'birthDate'>;

/** One change of an account's people at a time, and none while it books. */
export const lockPeople = (tx: Tx, accountId: string) =>
  tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('shifa.account:' || ${accountId}, 0))`,
  );

@Injectable()
export class Families {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(LinkBooks) private readonly links: LinkBooks,
  ) {}

  async list(patient: PatientPrincipal): Promise<PersonList> {
    const { persons, unavailable } = await this.view(patient);
    return { items: persons, limit: PATIENT_RULES.familyMax, unavailable };
  }

  /** The people with their links and appointments in reach, the holder first. */
  async view(reach: PatientReach): Promise<{ persons: AccountPerson[]; unavailable: string[] }> {
    const rows = await this.db.withAccount(reach.accountId, personsIn);
    const { books, unavailable } = await this.links.all(reach);
    const now = this.clock.now();
    const counts: ReadonlyMap<string, number>[] = [];
    for (const { clinicId } of books) {
      counts.push(await this.places.countAhead(reach, clinicId, now));
    }
    const today = damascusToday(this.clock);
    const persons = [...rows]
      .sort((a, b) => Number(b.relation === 'self') - Number(a.relation === 'self'))
      .map((row) => personView(row, { books, today, counts }));
    return { persons, unavailable };
  }

  async one(reach: PatientReach, id: string): Promise<AccountPerson> {
    const person = (await this.view(reach)).persons.find((p) => p.id === id);
    if (!person) throw new NotFoundException();
    return person;
  }

  /** The same command adds nobody twice; 409 `family_full` past ten. */
  async add(patient: PatientPrincipal, body: AddAccountPerson): Promise<AccountPerson> {
    const { accountId } = patient;
    const id = personIdOf(accountId, body.commandId);
    const typed = { ...this.#typed(body), relation: body.relation };
    await this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      const rows = await personsIn(tx);
      if (rows.some((r) => r.id === id)) return;
      if (isFamilyFull(rows)) throw new ApiError(409, 'family_full');
      const now = this.clock.now();
      await tx
        .insert(patientPerson)
        .values({ id, accountId, ...typed, savedAt: now, createdAt: now });
    });
    return this.one(patient, id);
  }

  /** Who the holder is; `expectVersion` 0 until somebody is. */
  async saveSelf(
    patient: PatientPrincipal,
    body: SaveSelfRequest,
    requestId: string,
  ): Promise<AccountPerson> {
    const { accountId } = patient;
    const typed = this.#typed(body);
    const { books } = await this.links.all(wholeAccount(accountId), requestId);
    const { row, renamed } = await this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      const now = this.clock.now();
      const before = (await personsIn(tx)).find((r) => r.relation === 'self');
      if (!before) {
        if (body.expectVersion !== 0) throw new ApiError(409, 'stale');
        const [made] = await tx
          .insert(patientPerson)
          .values({
            id: personIdOf(accountId, 'self'),
            accountId,
            ...typed,
            relation: 'self',
            savedAt: now,
            createdAt: now,
          })
          .returning();
        if (!made) throw new Error('person not written');
        return { row: made, renamed: false };
      }
      if (isSame(before, typed) && before.savedAt !== null) return { row: before, renamed: false };
      if (before.version !== body.expectVersion) throw new ApiError(409, 'stale');
      // Named by a booking alone, they may still say who they are; with a chart of their own, not.
      const isOther =
        !sameName(before, typed) ||
        before.sex !== typed.sex ||
        yearOf(before.birthDate) !== yearOf(typed.birthDate);
      const own = books.some((b) =>
        b.links.some((l) => l.row.personId === before.id && l.why === 'holder'),
      );
      const renames = isOther && (before.savedAt !== null || own);
      const [saved] = await tx
        .update(patientPerson)
        .set({
          ...typed,
          savedAt: now,
          version: before.version + 1,
          renamedAt: renames ? now : before.renamedAt,
        })
        .where(eq(patientPerson.id, before.id))
        .returning();
      if (!saved) throw new Error('person not written');
      return { row: saved, renamed: renames };
    });
    await this.#narrow(accountId, row, requestId, renamed ? 'renamed' : 'corrected');
    return this.one(patient, row.id);
  }

  /** 409 `is_holder` for the holder, `stale` when it changed since. */
  async change(
    patient: PatientPrincipal,
    id: string,
    body: ChangeAccountPerson,
    requestId: string,
  ): Promise<AccountPerson> {
    const { accountId } = patient;
    const typed = { ...this.#typed(body), relation: body.relation };
    const row = await this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      const before = (await personsIn(tx)).find((r) => r.id === id);
      if (!before) throw new NotFoundException();
      if (before.relation === 'self') throw new ApiError(409, 'is_holder');
      if (isSame(before, typed) && before.relation === typed.relation) return before;
      if (before.version !== body.expectVersion) throw new ApiError(409, 'stale');
      const [saved] = await tx
        .update(patientPerson)
        .set({ ...typed, savedAt: this.clock.now(), version: before.version + 1 })
        .where(eq(patientPerson.id, id))
        .returning();
      if (!saved) throw new Error('person not written');
      return saved;
    });
    await this.#narrow(accountId, row, requestId, 'corrected');
    return this.one(patient, id);
  }

  /**
   * Links and health answers go, the clinics' appointments stay. The person goes last, so a clinic
   * that does not answer now leaves them there to be removed again.
   */
  async remove({ accountId }: PatientPrincipal, id: string, requestId: string): Promise<void> {
    const row = (await this.db.withAccount(accountId, personsIn)).find((r) => r.id === id);
    if (!row) return;
    if (row.relation === 'self') throw new ApiError(409, 'is_holder');
    await this.leave(accountId, (link) => link.row.personId === id, [id], requestId);
    await this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      await tx.delete(patientPerson).where(eq(patientPerson.id, id));
    });
  }

  /** Ends links in every clinic and sends these people's health answers nowhere. */
  async leave(
    accountId: string,
    which: (link: BookLink) => boolean,
    personIds: readonly string[],
    requestId: string,
  ): Promise<void> {
    for (const clinicId of await this.places.clinics(wholeAccount(accountId))) {
      const book = await this.links.one(accountId, clinicId, requestId);
      await this.links.run(clinicId, requestId, async (tx, actor) => {
        for (const link of book.links.filter(which)) await endLink(tx, actor, link.row);
        await endSharing(tx, actor, { accountId, personIds });
      });
    }
  }

  /**
   * Another clinic's reception found the account's holder by a paper: every file but in `clinicId` is
   * closed until that clinic agrees too (ADR-0069). One that cannot be closed now fails it all.
   */
  async closeElsewhere(
    accountId: string,
    clinicId: string | null,
    requestId: string,
  ): Promise<void> {
    const clinics = await this.places.clinics(wholeAccount(accountId));
    for (const other of clinics.filter((id) => id !== clinicId)) {
      const { links } = await this.links.one(accountId, other, requestId);
      const open = links.filter((l) => l.why !== null);
      if (open.length === 0) continue;
      const to = { why: null, closed: true, because: 'recovered' } as const;
      await this.links.run(other, requestId, async (tx, actor) => {
        for (const link of open) await setFile(tx, actor, link.row, to);
      });
    }
  }

  /** 204 also for a link that ended already. */
  async unlink(patient: PatientPrincipal, id: string, requestId: string): Promise<void> {
    const found = await this.links.find(patient, id).catch((err: unknown) => {
      if (err instanceof NotFoundException) return null;
      throw err;
    });
    if (!found) return;
    await this.links.run(found.clinicId, requestId, (tx, actor) => endLink(tx, actor, found.row));
  }

  /**
   * After a chart was linked to `linked`: the clinic's transaction could not hold who they are, so
   * somebody removed meanwhile keeps no link, and somebody changed no file that agrees no more.
   */
  async settle(accountId: string, linked: PersonRow, requestId: string): Promise<void> {
    const now = (await this.db.withAccount(accountId, personsIn)).find((r) => r.id === linked.id);
    if (!now) {
      await this.leave(accountId, (l) => l.row.personId === linked.id, [linked.id], requestId);
    } else if (now.version !== linked.version) {
      await this.#narrow(accountId, now, requestId, 'corrected');
    }
  }

  /** Closes the files that opened by who somebody was and do not agree with who they are now. */
  async #narrow(
    accountId: string,
    row: PersonRow,
    requestId: string,
    because: 'renamed' | 'corrected',
  ): Promise<void> {
    const today = damascusToday(this.clock);
    // What the reception settled with them there stands until they say somebody else again.
    const settledAt = ({ row: link }: BookLink) =>
      link.consentWay === 'in_person'
        ? link.consentAt
        : link.linkedBy === 'staff'
          ? link.createdAt
          : null;
    const stands = (link: BookLink) =>
      (settledAt(link) ?? 0) > (row.savedAt ?? 0) || agreesStill(link);
    const agreesStill = ({ why, chart }: BookLink) =>
      why === null || (why === 'consent' ? agrees(row, chart) : opensAs(row, chart, today) === why);
    for (const clinicId of await this.places.clinics(wholeAccount(accountId))) {
      const { links } = await this.links.one(accountId, clinicId, requestId);
      const closing = links.filter((l) => l.row.personId === row.id && !stands(l));
      if (closing.length === 0) continue;
      await this.links.run(clinicId, requestId, async (tx, actor) => {
        for (const link of closing) await setFile(tx, actor, link.row, { why: null, because });
      });
    }
  }

  #typed({ name, sex, birthDate }: Typed) {
    const birth = birthOf({ birthDate }, damascusToday(this.clock));
    return {
      givenName: cleanPatientNamePart(name.given),
      fatherName: name.father === null ? null : cleanPatientNamePart(name.father),
      familyName: cleanPatientNamePart(name.family),
      sex,
      birthDate: birth.birthDate,
      birthDateEstimated: birth.estimated,
    };
  }
}

type SavedPerson = Omit<
  PersonRow,
  'id' | 'accountId' | 'relation' | 'version' | 'createdAt' | 'savedAt' | 'renamedAt'
>;
const isSame = (a: PersonRow, b: SavedPerson): boolean =>
  a.givenName === b.givenName &&
  a.fatherName === b.fatherName &&
  a.familyName === b.familyName &&
  a.sex === b.sex &&
  a.birthDate === b.birthDate &&
  a.birthDateEstimated === b.birthDateEstimated;

function personView(
  row: PersonRow,
  of: {
    books: LinkBookList['books'];
    today: string;
    counts: readonly ReadonlyMap<string, number>[];
  },
): AccountPerson {
  const links = of.books.flatMap((book) =>
    book.links.filter((l) => l.row.personId === row.id).map((link) => ({ book, link })),
  );
  // The chart that makes them an adult first is the one that closes the file.
  const [adult = adultOn(row)] = links.map(({ link }) => adultOn(link.chart)).sort();
  const minor = links.length === 0 ? isMinor(row, of.today) : of.today < adult;
  const soon = minor && adult <= addDays(of.today, FAMILY_RULES.soonDays);
  return {
    ...personOf(row),
    isHolder: row.relation === 'self',
    minor,
    turns18On: soon ? adult : null,
    links: links.map(({ book, link }) => linkView(book, link)),
    appointments: of.counts.reduce((sum, counts) => sum + (counts.get(row.id) ?? 0), 0),
    version: row.version,
  };
}
