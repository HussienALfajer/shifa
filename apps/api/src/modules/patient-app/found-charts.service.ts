// «ملفات على رقمك» (spec A-11b criteria 8, 9, 66, 71; slice A-11b-04): the charts whose first or second
// phone is the account's proven number, told by a given name and a clinic, and linked by a birth year
// that agrees with the chart and with the person chosen. What differed is never said. Three wrong
// answers for a chart and a phone, whatever the account, leave it to the reception.
import { createHmac } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type ChartLink,
  FAMILY_RULES,
  type FoundChart,
  type FoundChartList,
  type LinkFoundChart,
} from '@shifa/contracts';
import {
  auditEvent,
  chartLinkAttempt,
  chartsOnMyPhone,
  type LinkMismatch,
  type PatientDb,
  type Tx,
} from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import { isInReach, type PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { ChartHashKey } from '../identity/index.ts';
import { PATIENT_DB, type PersonRow, personsIn, phoneIn } from '../patient-account/index.ts';
import {
  type AppChart,
  agrees,
  appCharts,
  chartsOfPhone,
  damascusToday,
  holdChart,
  isUnproven,
  type LinkActor,
  type LinkRow,
  linkPhoneKey,
  linksOfChart,
  openLink,
  opensAs,
  proveLink,
  sameYear,
} from '../patients/index.ts';
import { clinicFace, PublicSiteLimiter, PublishedCopies } from '../public-page/index.ts';
import { Families } from './families.service.ts';
import { LinkBooks, linkView } from './link-books.ts';

interface FoundIn {
  clinicId: string;
  name: string;
  suspended: boolean;
  items: FoundChart[];
}
type Outcome =
  | { linkId: string }
  | { triesLeft: number; clinicPhone: string | null }
  | 'taken'
  | 'gone';

@Injectable()
export class FoundCharts {
  readonly #limits = new PublicSiteLimiter();

  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(PublishedCopies) private readonly copies: PublishedCopies,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
    @Inject(Families) private readonly families: Families,
  ) {}

  async list(patient: PatientPrincipal): Promise<FoundChartList> {
    const { accountId } = patient;
    const { phone, clinicIds } = await this.#mine(patient);
    const { books, unavailable } = await this.links.each(clinicIds, (clinicId) =>
      this.#foundIn(accountId, clinicId, phone),
    );
    const up = books.filter((b) => !b.suspended);
    return {
      items: up.flatMap((b) => b.items),
      unavailable: [...unavailable, ...books.filter((b) => b.suspended).map((b) => b.name)],
    };
  }

  /** 409 `no_match` with the tries left, then `reception_needed`; neither says what differed. */
  async link(
    patient: PatientPrincipal,
    id: string,
    body: LinkFoundChart,
    requestId: string,
  ): Promise<ChartLink> {
    const { accountId } = patient;
    this.#limits.take('holds', accountId, this.clock.now());
    const { phone, clinicIds, persons } = await this.#mine(patient);
    const person = persons.find((p) => p.id === body.personId);
    if (!person) throw new NotFoundException();
    for (const clinicId of clinicIds) {
      const outcome = await this.links.run(clinicId, requestId, async (tx, actor) => {
        const charts = await chartsOfPhone(tx, phone);
        const found = charts.find((c) => this.#idOf(accountId, clinicId, c.id) === id);
        return found
          ? this.#tryLink(tx, actor, { accountId, person, phone, patientId: found.id, body })
          : null;
      });
      if (outcome === null) continue;
      if (outcome === 'gone') break;
      if (outcome === 'taken') throw new ApiError(409, 'conflict');
      if ('linkId' in outcome) {
        await this.families.settle(accountId, person, requestId);
        return this.#linked(accountId, clinicId, outcome.linkId, requestId);
      }
      // Thrown here: the try is kept.
      const { triesLeft, clinicPhone } = outcome;
      throw triesLeft > 0
        ? ApiError.noMatch(triesLeft)
        : ApiError.online('reception_needed', { clinicPhone });
    }
    throw new NotFoundException();
  }

  /** A number that a reception confirmed finds the charts of that clinic alone (A-09 criterion 44). */
  #mine(patient: PatientPrincipal) {
    return this.db.withAccount(patient.accountId, async (tx) => ({
      phone: await phoneIn(tx, patient.accountId),
      persons: await personsIn(tx),
      clinicIds: (await chartsOnMyPhone(tx)).filter((id) => isInReach(patient, id)),
    }));
  }

  async #foundIn(accountId: string, clinicId: string, phone: string): Promise<FoundIn> {
    const published = await this.copies.ofClinic(clinicId);
    return this.links.run(clinicId, 'patient-charts', async (tx) => {
      const { clinic, unavailable } = await clinicFace(tx, published);
      const items: FoundChart[] = [];
      for (const chart of unavailable ? [] : await chartsOfPhone(tx, phone)) {
        const link = (await linksOfChart(tx, chart.id)).find((l) => l.accountId === accountId);
        const mine = link !== undefined && !waitsForProof(link);
        const misses = await this.#misses(tx, chart.id, phone);
        const triesLeft = Math.max(0, FAMILY_RULES.matchTries - misses);
        items.push({
          id: this.#idOf(accountId, clinicId, chart.id),
          givenName: chart.givenName,
          clinicName: clinic.name,
          clinicPhone: clinic.phone,
          state: mine ? 'linked' : triesLeft === 0 ? 'reception_needed' : 'free',
          triesLeft,
        });
      }
      return { clinicId, name: clinic.name, suspended: unavailable, items };
    });
  }

  async #tryLink(
    tx: Tx,
    actor: LinkActor,
    of: {
      accountId: string;
      person: PersonRow;
      phone: string;
      patientId: string;
      body: LinkFoundChart;
    },
  ): Promise<Outcome> {
    const { accountId, person, phone, patientId, body } = of;
    const published = await this.copies.ofClinic(actor.scope.tenantId);
    const { clinic, unavailable } = await clinicFace(tx, published);
    if (unavailable) return 'gone';
    // A merge or a correction of the chart is before this or after it.
    await holdChart(tx, patientId);
    const chart = (await appCharts(tx, [patientId])).get(patientId);
    const isTheirs = chart?.contactPhone === phone || chart?.secondPhone === phone;
    if (chart?.state !== 'active' || !isTheirs) return 'gone';
    const attempt = await this.#attempt(tx, patientId, phone);
    const mine = (await linksOfChart(tx, patientId, true)).find((l) => l.accountId === accountId);
    if (mine && mine.personId !== person.id) return 'taken';
    if (mine && !waitsForProof(mine)) return { linkId: mine.id };
    const refused = { clinicPhone: clinic.phone };
    const misses = attempt?.misses ?? 0;
    const who = { accountId, personId: person.id, phoneTail: phone.slice(-3), at: actor.now };
    if (attempt && misses >= FAMILY_RULES.matchTries) {
      // The number is this account's now: the reception links whoever has it.
      if (attempt.accountId !== accountId) {
        await tx.update(chartLinkAttempt).set(who).where(eq(chartLinkAttempt.id, attempt.id));
      }
      return { ...refused, triesLeft: 0 };
    }
    const phoneHmac = linkPhoneKey(this.hashKey.key, phone);
    const differs = differenceOf(person, chart, body.birthYear);
    if (differs === null) {
      if (attempt) await tx.delete(chartLinkAttempt).where(eq(chartLinkAttempt.id, attempt.id));
      const { commandId } = body;
      const why = opensAs(person, chart, damascusToday(this.clock));
      const { relation } = person;
      const by = { accountId, personId: person.id, patientId, relation, how: 'match' } as const;
      const link = mine
        ? await proveLink(tx, actor, mine, { phoneHmac, why, commandId })
        : await openLink(tx, actor, { ...by, phoneHmac, why, commandId });
      return { linkId: link.id };
    }
    const next = { ...who, misses: misses + 1, mismatch: differs };
    const { tenantId } = actor.scope;
    await tx
      .insert(chartLinkAttempt)
      .values({ tenantId, patientId, phoneHmac, ...next })
      .onConflictDoUpdate({
        target: [chartLinkAttempt.tenantId, chartLinkAttempt.patientId, chartLinkAttempt.phoneHmac],
        set: next,
      });
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: null,
      targetId: patientId,
      event: 'patient.app_link_failed',
      requestId: actor.requestId,
      data: { misses: next.misses, mismatch: differs },
    });
    return { ...refused, triesLeft: FAMILY_RULES.matchTries - next.misses };
  }

  async #linked(
    accountId: string,
    clinicId: string,
    linkId: string,
    requestId: string,
  ): Promise<ChartLink> {
    const book = await this.links.one(accountId, clinicId, requestId);
    const link = book.links.find((l) => l.row.id === linkId);
    if (!link) throw new NotFoundException();
    return linkView(book, link);
  }

  /** Held for this try: two at once are one after the other. */
  async #attempt(tx: Tx, patientId: string, phone: string) {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended('shifa.link:' || ${patientId}, 0))`,
    );
    const [row] = await tx.select().from(chartLinkAttempt).where(this.#triesOf(patientId, phone));
    return row;
  }

  async #misses(tx: Tx, patientId: string, phone: string): Promise<number> {
    const [row] = await tx
      .select({ misses: chartLinkAttempt.misses })
      .from(chartLinkAttempt)
      .where(this.#triesOf(patientId, phone));
    return row?.misses ?? 0;
  }

  #triesOf(patientId: string, phone: string) {
    return and(
      eq(chartLinkAttempt.patientId, patientId),
      eq(chartLinkAttempt.phoneHmac, linkPhoneKey(this.hashKey.key, phone)),
    );
  }

  /** For this account alone: it says nothing of the clinic's ids. */
  #idOf(accountId: string, clinicId: string, patientId: string): string {
    return createHmac('sha256', this.hashKey.key)
      .update(`found-chart:${accountId}:${clinicId}:${patientId}`)
      .digest('base64url');
  }
}

/** Linked by a booking on another clinic's word: offered as one not linked, until its year is said. */
const waitsForProof = (link: LinkRow): boolean => isUnproven(link) && link.fileClosedAt === null;

/** What keeps the chart from being this person's, for the reception alone. */
function differenceOf(person: PersonRow, chart: AppChart, typedYear: number): LinkMismatch | null {
  const typedAgrees = [person, chart].every((of) =>
    sameYear(typedYear, { day: of.birthDate, estimated: of.birthDateEstimated }),
  );
  if (!typedAgrees) return 'birth_year';
  if (person.sex !== chart.sex) return 'sex';
  return agrees(person, chart) ? null : 'birth_year';
}
