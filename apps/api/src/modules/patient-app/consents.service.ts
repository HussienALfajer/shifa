// An adult's consent to a relative's account (spec A-11b criteria 10, 11, 37, 38, 39, 72; slice
// A-11b-04): six digits the adult makes on their own phone and reads out, typed once within ten
// minutes, and what they show anybody can be taken back at once. The other account hears nothing of
// the end, and a wrong code never says why it is wrong. A code opens charts that are the giver's own
// and agree with the person it was typed for. It reaches every clinic, so a phone that a reception
// confirmed neither makes one nor types one (ADR-0069).
import { createHmac } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AccountPerson,
  type ConsentCode,
  FAMILY_RULES,
  type FileViewer,
  type FileViewerList,
  type TypeConsentCode,
} from '@shifa/contracts';
import { type AuthDb, type PatientDb, patientConsentCode, patientPerson, type Tx } from '@shifa/db';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { type PatientPrincipal, wholeAccount } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { AUTH_DB, ChartHashKey } from '../identity/index.ts';
import { MyPlaces } from '../online-booking/index.ts';
import {
  assertPhoneProven,
  PATIENT_DB,
  type PersonRow,
  personsIn,
  phoneIn,
} from '../patient-account/index.ts';
import {
  agrees,
  asciiDigits,
  damascusToday,
  holdChart,
  isMinor,
  type LinkActor,
  type LinkRow,
  lastLinksOfChart,
  linkPhoneKey,
  linksOfChart,
  openLink,
  setFile,
} from '../patients/index.ts';
import { addAppNews } from '../realtime/index.ts';
import { Families, lockPeople } from './families.service.ts';
import { type BookLink, LinkBooks, linksIn } from './link-books.ts';
import { forgetTry, takeTry } from './tries.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Codes an account makes in an hour. */
const CODES_PER_HOUR = 10;
/** Six digits taken by a code that waits elsewhere: the next ones are tried. */
const ATTEMPTS = 8;

type CodeRow = typeof patientConsentCode.$inferSelect;
/** An account that sees one of my files by my consent. */
interface Viewing {
  link: LinkRow;
  clinicName: string;
}

@Injectable()
export class Consents {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(AUTH_DB) private readonly authDb: AuthDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(Families) private readonly families: Families,
  ) {}

  /** 409 `no_own_chart` without an open chart of one's own, or under 18. */
  async give(patient: PatientPrincipal, commandId: string): Promise<ConsentCode> {
    assertPhoneProven(patient);
    const { accountId } = patient;
    const { books } = await this.links.all(patient);
    if (!books.some((b) => b.links.some((l) => this.#isOwn(l)))) {
      throw new ApiError(409, 'no_own_chart');
    }
    const now = this.clock.now();
    return this.db.withAccount(accountId, async (tx) => {
      await lockPeople(tx, accountId);
      const { commandId: command, createdAt, endedAt, usedAt } = patientConsentCode;
      const [again] = await tx.select().from(patientConsentCode).where(eq(command, commandId));
      if (again) return this.#codeOf(accountId, again);
      const lately = await tx.$count(
        patientConsentCode,
        gt(createdAt, new Date(now.getTime() - HOUR)),
      );
      if (lately >= CODES_PER_HOUR) throw ApiError.rateLimited(HOUR / 1000);
      await tx
        .update(patientConsentCode)
        .set({ endedAt: now })
        .where(and(isNull(endedAt), isNull(usedAt)));
      const expiresAt = new Date(now.getTime() + FAMILY_RULES.consentCodeMinutes * MINUTE);
      for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        const [made] = await tx
          .insert(patientConsentCode)
          .values({
            accountId,
            commandId,
            codeHmac: this.#hmacOf(this.#digits(accountId, commandId, attempt)),
            expiresAt,
            createdAt: now,
          })
          .onConflictDoNothing()
          .returning();
        if (made) return this.#codeOf(accountId, made);
      }
      throw new Error('no consent code free');
    });
  }

  async endCode({ accountId }: PatientPrincipal): Promise<void> {
    const { endedAt, usedAt } = patientConsentCode;
    await this.db.withAccount(accountId, (tx) =>
      tx
        .update(patientConsentCode)
        .set({ endedAt: this.clock.now() })
        .where(and(isNull(endedAt), isNull(usedAt))),
    );
  }

  /** The same command goes on where it stopped; 409 `code_invalid` for every other reason. */
  async type(
    patient: PatientPrincipal,
    personId: string,
    { commandId, code }: TypeConsentCode,
    requestId: string,
  ): Promise<AccountPerson> {
    assertPhoneProven(patient);
    const { accountId } = patient;
    const { person, tryId } = await this.#try(accountId, personId);
    const typed = asciiDigits(code).replace(/\D/gu, '');
    const found = await this.#find(typed, { accountId, personId, commandId });
    const charts =
      found && person.relation !== 'self' ? await this.#chartsOf(found, accountId, person) : [];
    const used =
      found && charts.length > 0
        ? await this.#use(found, { accountId, personId, commandId })
        : null;
    if (!used) throw new ApiError(409, 'code_invalid');
    await forgetTry(this.db, accountId, tryId);
    const phone = await this.db.withAccount(accountId, (tx) => phoneIn(tx, accountId));
    const phoneHmac = linkPhoneKey(this.hashKey.key, phone);
    for (const { clinicId, patientId } of charts) {
      await this.links.run(clinicId, requestId, (tx, actor) =>
        this.#open(tx, actor, { accountId, phoneHmac, person, patientId, commandId, code: used }),
      );
    }
    await this.families.settle(accountId, person, requestId);
    return this.families.one(patient, personId);
  }

  async viewers(patient: PatientPrincipal): Promise<FileViewerList> {
    const { all, unavailable } = await this.#viewings(patient);
    const items: FileViewer[] = [];
    for (const [personId, of] of all) {
      const [first] = of.toSorted((a, b) => sinceOf(a) - sinceOf(b));
      if (!first) continue;
      const { link } = first;
      items.push({
        id: personId,
        name: await this.#nameOf(link.accountId),
        relation: link.relation,
        since: new Date(sinceOf(first)).toISOString(),
        clinics: of.map((v) => v.clinicName),
        way: link.consentWay ?? 'in_person',
      });
    }
    items.sort((a, b) => b.since.localeCompare(a.since));
    return { items, unavailable };
  }

  /** How many see it, for «حسابي». */
  async countViewers(patient: PatientPrincipal): Promise<number> {
    return (await this.#viewings(patient)).all.size;
  }

  /**
   * From the other account's next request on, in every clinic, whatever this session reads (ADR-0069).
   * The same again answers as things stand.
   */
  async end(patient: PatientPrincipal, id: string, requestId: string): Promise<FileViewerList> {
    const { accountId } = patient;
    const known = new Set<string>();
    for (const clinicId of await this.places.clinics(wholeAccount(accountId))) {
      await this.links.run(clinicId, requestId, async (tx, actor) => {
        for (const own of await this.#own(tx, actor, accountId)) {
          const theirs = (await lastLinksOfChart(tx, own.row.patientId)).filter(
            (l) => l.personId === id && l.accountId !== accountId,
          );
          for (const link of theirs) {
            known.add(link.id);
            if (link.endedAt !== null || link.why !== 'consent') continue;
            await setFile(tx, actor, link, { why: null, closed: true, because: 'stopped' });
          }
        }
      });
    }
    if (known.size === 0) throw new NotFoundException();
    return this.viewers(patient);
  }

  /** Every open consent on a chart that is the account's own, by the person it was given for. */
  async #viewings(patient: PatientPrincipal) {
    const { accountId } = patient;
    const { books, unavailable } = await this.links.each(
      await this.places.clinics(patient),
      async (clinicId) => {
        const name = await this.links.nameOf(clinicId);
        const viewing = await this.links.run(clinicId, 'patient-consents', async (tx, actor) => {
          const rows: LinkRow[] = [];
          for (const own of await this.#own(tx, actor, accountId)) {
            const links = await linksOfChart(tx, own.row.patientId);
            rows.push(...links.filter((l) => l.accountId !== accountId && l.why === 'consent'));
          }
          return rows;
        });
        return { name, viewing };
      },
    );
    const all = new Map<string, Viewing[]>();
    for (const { name, viewing } of books) {
      for (const link of viewing) {
        all.set(link.personId, [...(all.get(link.personId) ?? []), { link, clinicName: name }]);
      }
    }
    return { all, unavailable };
  }

  /** The charts of the clinic of `tx` that are the account's own, with the file open to it. */
  async #own(tx: Tx, actor: LinkActor, accountId: string): Promise<BookLink[]> {
    const links = await linksIn(tx, accountId, damascusToday(this.clock), actor);
    return links.filter((l) => l.why === 'holder');
  }

  #isOwn({ why, chart }: BookLink): boolean {
    return why === 'holder' && !isMinor(chart, damascusToday(this.clock));
  }

  /** Counts a try before it is known to be wrong; five in an hour, two at once one after the other. */
  #try(accountId: string, personId: string): Promise<{ person: PersonRow; tryId: string }> {
    const now = this.clock.now();
    return this.db.withAccount(accountId, async (tx) => {
      const person = (await personsIn(tx)).find((p) => p.id === personId);
      if (!person) throw new NotFoundException();
      const max = FAMILY_RULES.consentTries;
      return { person, tryId: await takeTry(tx, { accountId, kind: 'consent_code', max, now }) };
    });
  }

  /** A code of somebody else's that waits, or the one this very command used a moment ago. */
  async #find(
    code: string,
    by: { accountId: string; personId: string; commandId: string },
  ): Promise<CodeRow | null> {
    const now = this.clock.now();
    const rows = await this.authDb.withAuth((tx) =>
      tx
        .select()
        .from(patientConsentCode)
        .where(eq(patientConsentCode.codeHmac, this.#hmacOf(code)))
        .orderBy(desc(patientConsentCode.createdAt))
        .limit(20),
    );
    const mine = rows.find(
      (r) =>
        r.usedBy === by.accountId &&
        r.usedFor === by.personId &&
        r.usedCommandId === by.commandId &&
        r.usedAt !== null &&
        now.getTime() - r.usedAt.getTime() < FAMILY_RULES.consentCodeMinutes * MINUTE,
    );
    const waits = rows.find((r) => r.usedAt === null && r.endedAt === null && r.expiresAt > now);
    const row = mine ?? waits;
    return row && row.accountId !== by.accountId ? row : null;
  }

  /**
   * The giver's own open charts that agree with the person, as they are now; none that is linked to
   * another of the people of the account that typed the code, which could not open it.
   */
  async #chartsOf(
    { accountId: giver }: CodeRow,
    accountId: string,
    person: PersonRow,
  ): Promise<{ clinicId: string; patientId: string }[]> {
    // Both phones proved themselves: neither code nor typing is a session's that a reception opened.
    const { books } = await this.links.all(wholeAccount(giver));
    const taken = new Set(
      (await this.links.all(wholeAccount(accountId))).books.flatMap(({ links }) =>
        links.filter((l) => l.row.personId !== person.id).map((l) => l.row.patientId),
      ),
    );
    return books.flatMap(({ clinicId, links }) =>
      links
        .filter((l) => this.#isOwn(l) && agrees(person, l.chart) && !taken.has(l.row.patientId))
        .map((l) => ({ clinicId, patientId: l.row.patientId })),
    );
  }

  async #use(
    row: CodeRow,
    by: { accountId: string; personId: string; commandId: string },
  ): Promise<{ giver: string; usedAt: Date; repeated: boolean } | null> {
    if (row.usedAt !== null) return { giver: row.accountId, usedAt: row.usedAt, repeated: true };
    const now = this.clock.now();
    const { id, usedAt, endedAt, expiresAt } = patientConsentCode;
    const [used] = await this.authDb.withAuth((tx) =>
      tx
        .update(patientConsentCode)
        .set({
          usedAt: now,
          usedBy: by.accountId,
          usedFor: by.personId,
          usedCommandId: by.commandId,
        })
        .where(and(eq(id, row.id), isNull(usedAt), isNull(endedAt), gt(expiresAt, now)))
        .returning({ id }),
    );
    return used ? { giver: row.accountId, usedAt: now, repeated: false } : null;
  }

  async #open(
    tx: Tx,
    actor: LinkActor,
    of: {
      accountId: string;
      phoneHmac: string;
      person: PersonRow;
      patientId: string;
      commandId: string;
      code: { giver: string; usedAt: Date; repeated: boolean };
    },
  ): Promise<void> {
    const { accountId, person, patientId, commandId, code } = of;
    await holdChart(tx, patientId);
    const links = await linksOfChart(tx, patientId, true);
    // Ended or closed since the giver was asked: they agree no more.
    if (!links.some((l) => l.accountId === code.giver && l.why === 'holder')) return;
    const mine = links.filter((l) => l.accountId === accountId);
    const theirs = mine.find((l) => l.personId === person.id);
    if (mine.length > 0 && !theirs) return;
    if (theirs && theirs.why !== null) return;
    if (code.repeated) {
      // What was closed after the code was used stays closed: this is no new consent.
      const since = (await lastLinksOfChart(tx, patientId)).filter(
        (l) => l.accountId === accountId,
      );
      const closed = since.some((l) =>
        [l.endedAt, l.fileClosedAt].some((at) => at !== null && at >= code.usedAt),
      );
      if (closed) return;
    }
    const consent = { way: 'own_phone', from: code.giver } as const;
    const link = theirs
      ? await setFile(tx, actor, theirs, { why: 'consent', consent, commandId, because: 'consent' })
      : await openLink(tx, actor, {
          accountId,
          personId: person.id,
          patientId,
          phoneHmac: of.phoneHmac,
          relation: person.relation,
          why: 'consent',
          how: 'code',
          consent,
          commandId,
        });
    await addAppNews(tx, {
      tenantId: actor.scope.tenantId,
      kind: 'access_changed',
      accountId: code.giver,
      linkId: link.id,
      now: actor.now,
    });
  }

  /** The other account's holder, by the name they gave themselves. */
  async #nameOf(accountId: string): Promise<string | null> {
    const [self] = await this.db.withAccount(accountId, (tx) =>
      tx.select().from(patientPerson).where(eq(patientPerson.relation, 'self')),
    );
    return self ? `${self.givenName} ${self.familyName}` : null;
  }

  #codeOf(accountId: string, row: CodeRow): ConsentCode {
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const code = this.#digits(accountId, row.commandId, attempt);
      if (this.#hmacOf(code) === row.codeHmac) {
        return { code, expiresAt: row.expiresAt.toISOString() };
      }
    }
    throw new Error('a consent code nobody made');
  }

  /** The same six digits for the same command, so an answer that was lost can be asked again. */
  #digits(accountId: string, commandId: string, attempt: number): string {
    const seed = createHmac('sha256', this.hashKey.key)
      .update(`consent-digits:${accountId}:${commandId}:${String(attempt)}`)
      .digest();
    return String(seed.readUIntBE(0, 6) % 1_000_000).padStart(6, '0');
  }

  #hmacOf(code: string): string {
    return createHmac('sha256', this.hashKey.key).update(`consent-code:${code}`).digest('hex');
  }
}

const sinceOf = ({ link }: Viewing): number => (link.consentAt ?? link.createdAt).getTime();
