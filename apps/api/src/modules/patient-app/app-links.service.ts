// «حساب المريض» (spec A-11b criteria 10 to 12, 39, 65, 66, 73; slice A-11b-04): whose accounts see a
// chart, for the reception. It records the consent of an adult who is there, closes a file, ends a
// link, and links after three wrong tries once it saw the identity paper. Each change holds the
// chart, is made once for its command and is audited by ids. Whose account it is is read after the
// clinic's transaction, from that account alone.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AppLink,
  AppLinkCard,
  AppLinks,
  EndAppLink,
  LinkAppAttempt,
  RecordAppConsent,
  StopAppFile,
} from '@shifa/contracts';
import { FAMILY_RULES } from '@shifa/contracts';
import {
  auditEvent,
  chartLinkAttempt,
  type PatientDb,
  patientAccount,
  patientPerson,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, gte, ne } from 'drizzle-orm';
import { NO_PERSON, type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { ChartHashKey } from '../identity/index.ts';
import {
  PATIENT_APP_OPTIONS,
  PATIENT_DB,
  type PatientAppConfig,
} from '../patient-account/index.ts';
import {
  type AppChart,
  adultOn,
  appCharts,
  chartForLinks,
  damascusToday,
  endLink,
  fileNumbersOf,
  holdChart,
  isMinor,
  type LinkActor,
  type LinkRow,
  lastLinksOfChart,
  linkPhoneKey,
  linksOfChart,
  openLink,
  openWhy,
  setFile,
} from '../patients/index.ts';
import { addAppNews } from '../realtime/index.ts';
import { damascusDay } from '../usage/index.ts';
import { fileOf } from './link-books.ts';

export interface LinkWho {
  scope: RequestScope;
  roles: readonly string[];
  sees: 'card' | 'count' | 'linked';
  requestId: string;
}
interface Of {
  id: string;
  linkId: string;
}
type AttemptRow = typeof chartLinkAttempt.$inferSelect;

/** What the clinic itself knows; the accounts are asked afterwards. */
interface InClinic {
  chart: AppChart;
  links: LinkRow[];
  names: ReadonlyMap<string, string>;
  attempt: AttemptRow | undefined;
  mergedFrom: number | null;
}
interface Held {
  tx: Tx;
  actor: LinkActor;
  chart: AppChart;
  links: LinkRow[];
  link: LinkRow;
}

@Injectable()
export class AppLinksService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ChartHashKey) private readonly hashKey: ChartHashKey,
    @Inject(PATIENT_APP_OPTIONS) private readonly app: PatientAppConfig,
  ) {}

  async read(who: LinkWho, id: string): Promise<AppLinks> {
    const found = await this.tenants.run(who.scope, async (tx) => {
      const chart = await this.#chart(tx, who, id);
      if (who.sees !== 'card') return { links: await linksOfChart(tx, chart.id) };
      await tx.insert(auditEvent).values({
        tenantId: who.scope.tenantId,
        actorId: who.scope.userId,
        targetId: chart.id,
        event: 'patient.app_links_viewed',
        requestId: who.requestId,
        data: { roles: [...who.roles] },
      });
      return { links: [], card: await this.#inClinic(tx, chart) };
    });
    if (found.card) return this.#card(found.card);
    const count = found.links.length;
    return { linked: count > 0, count: who.sees === 'count' ? count : null, card: null };
  }

  /** An adult's file still waits for their consent; a child's opens to who proved to be theirs. */
  async linkAttempt(who: LinkWho, id: string, body: LinkAppAttempt): Promise<AppLinks> {
    const done = await this.tenants.run(who.scope, async (tx) => {
      const chart = await this.#held(tx, who, id);
      const links = await linksOfChart(tx, chart.id, true);
      if (links.some((l) => l.commandId === body.commandId)) return this.#inClinic(tx, chart);
      const [attempt] = await tx
        .select()
        .from(chartLinkAttempt)
        .where(
          and(eq(chartLinkAttempt.id, body.attemptId), eq(chartLinkAttempt.patientId, chart.id)),
        );
      const gone = new ApiError(409, 'attempt_gone');
      if (!attempt || attempt.misses < FAMILY_RULES.matchTries) throw gone;
      if (links.some((l) => l.accountId === attempt.accountId)) throw gone;
      // The number may be somebody else's since, and the person of the account gone.
      const person = await this.#whoTried(attempt);
      if (!person) throw gone;
      // Only the account's own holder is «self», whatever the reception was told.
      const isSelf = body.relation === 'self' && person.relation === 'self';
      const relation = body.relation === 'self' ? person.relation : body.relation;
      const minor = isMinor(chart, damascusToday(this.clock));
      await openLink(tx, this.#actor(who), {
        accountId: attempt.accountId,
        personId: attempt.personId,
        patientId: chart.id,
        phoneHmac: attempt.phoneHmac,
        relation,
        why: minor ? (isSelf ? 'holder' : 'child') : null,
        how: 'reception',
        commandId: body.commandId,
      });
      await tx.delete(chartLinkAttempt).where(eq(chartLinkAttempt.id, attempt.id));
      return this.#inClinic(tx, chart);
    });
    return this.#card(done);
  }

  /** The patient is here and agreed. What a parent had closed opens the same way. */
  consent(who: LinkWho, of: Of, body: RecordAppConsent): Promise<AppLinks> {
    return this.#change(who, of, body, async ({ tx, actor, chart, links, link }) => {
      const today = damascusToday(this.clock);
      const minor = isMinor(chart, today);
      if (minor && link.fileClosedAt === null) throw new ApiError(409, 'is_minor');
      const isSelf = link.relation === 'self';
      const { phone } = await this.#account(link.accountId);
      if (hasOtherPhone(link, phone, chart, today)) throw new ApiError(409, 'other_phone');
      await setFile(tx, actor, link, {
        why: isSelf ? 'holder' : minor ? 'child' : 'consent',
        consent: { way: 'in_person', by: who.scope.userId },
        commandId: body.commandId,
        because: 'consent',
      });
      for (const holder of links) {
        if (holder.why !== 'holder' || holder.accountId === link.accountId) continue;
        await addAppNews(tx, {
          tenantId: actor.scope.tenantId,
          kind: 'access_changed',
          accountId: holder.accountId,
          linkId: link.id,
          now: actor.now,
        });
      }
    });
  }

  stopFile(who: LinkWho, of: Of, body: StopAppFile): Promise<AppLinks> {
    return this.#change(who, of, body, async ({ tx, actor, link }) => {
      await setFile(tx, actor, link, {
        why: null,
        closed: true,
        commandId: body.commandId,
        because: 'stopped',
      });
    });
  }

  end(who: LinkWho, of: Of, body: EndAppLink): Promise<AppLinks> {
    return this.#change(who, of, body, ({ tx, actor, link }) =>
      endLink(tx, actor, link, { reason: body.reason, commandId: body.commandId }),
    );
  }

  /** One change of a link at the version the member read; its command again answers as things stand. */
  async #change(
    who: LinkWho,
    { id, linkId }: Of,
    { commandId, expectVersion }: { commandId: string; expectVersion: number },
    work: (held: Held) => Promise<void>,
  ): Promise<AppLinks> {
    const done = await this.tenants.run(who.scope, async (tx) => {
      const chart = await this.#held(tx, who, id);
      const links = await linksOfChart(tx, chart.id, true);
      const link =
        links.find((l) => l.id === linkId) ??
        (await lastLinksOfChart(tx, chart.id)).find((l) => l.id === linkId);
      if (!link) throw new NotFoundException();
      if (link.commandId !== commandId) {
        if (link.endedAt !== null || link.version !== expectVersion) {
          throw new ApiError(409, 'stale');
        }
        await work({ tx, actor: this.#actor(who), chart, links, link });
      }
      return this.#inClinic(tx, chart);
    });
    return this.#card(done);
  }

  #actor({ scope, requestId }: LinkWho): LinkActor {
    return { scope, requestId, now: this.clock.now() };
  }

  async #chart(tx: Tx, { scope, roles }: LinkWho, id: string): Promise<AppChart> {
    const chart = await chartForLinks(tx, scope, roles, id);
    if (!chart) throw new NotFoundException();
    return chart;
  }

  /** Held against a merge and a correction, read again under the hold. */
  async #held(tx: Tx, who: LinkWho, id: string): Promise<AppChart> {
    await this.#chart(tx, who, id);
    await holdChart(tx, id);
    const chart = (await appCharts(tx, [id])).get(id);
    if (!chart) throw new NotFoundException();
    return chart;
  }

  async #inClinic(tx: Tx, chart: AppChart): Promise<InClinic> {
    const links = await linksOfChart(tx, chart.id);
    const from = links.map((l) => l.mergedFrom);
    const numbers = await fileNumbersOf(tx, from);
    const [attempt] = await tx
      .select()
      .from(chartLinkAttempt)
      .where(
        and(
          eq(chartLinkAttempt.patientId, chart.id),
          gte(chartLinkAttempt.misses, FAMILY_RULES.matchTries),
          // Of an account that was deleted: the tries still count, there is nobody to link.
          ne(chartLinkAttempt.accountId, NO_PERSON),
        ),
      )
      .orderBy(desc(chartLinkAttempt.at))
      .limit(1);
    return {
      chart,
      links,
      names: await namesByUser(
        tx,
        links.flatMap((l) => [l.linkedByUser, l.consentBy]),
      ),
      attempt,
      mergedFrom: [...numbers.values()][0] ?? null,
    };
  }

  async #card({ chart, links, names, attempt, mergedFrom }: InClinic): Promise<AppLinks> {
    const today = damascusToday(this.clock);
    const nameOf = (id: string | null) => (id === null ? null : (names.get(id) ?? null));
    const items: AppLink[] = [];
    let provenPhone: string | null = null;
    for (const link of links) {
      const { phone, holderName } = await this.#account(link.accountId);
      const why = openWhy(link, chart, today);
      const otherPhone = hasOtherPhone(link, phone, chart, today);
      // Not once the clinic itself wrote another number: whose the older one is now, nobody asked.
      if (why === 'holder' && otherPhone && link.phoneChangedAt === null) provenPhone ??= phone;
      items.push({
        id: link.id,
        holderName,
        phoneTail: phone === null ? null : phone.slice(-3),
        relation: link.relation,
        since: link.createdAt.toISOString(),
        linkedBy: { how: link.linkedBy, name: nameOf(link.linkedByUser) },
        file: fileOf({ row: link, why }),
        why,
        consent:
          link.consentAt !== null && link.consentWay !== null && why !== null
            ? {
                at: link.consentAt.toISOString(),
                way: link.consentWay,
                byName: nameOf(link.consentBy),
              }
            : null,
        phoneChangedAt: link.phoneChangedAt?.toISOString() ?? null,
        otherPhone,
        version: link.version,
        allowed: [
          ...(why === null && (!isMinor(chart, today) || link.fileClosedAt !== null)
            ? (['record_consent'] as const)
            : []),
          ...(why === null ? [] : (['stop_file'] as const)),
          'end',
        ],
      });
    }
    const card: AppLinkCard = {
      items,
      attempt: attempt ? this.#attemptView(attempt, chart) : null,
      provenPhone,
      mergedFrom,
      turned18On: turned18On(chart, links, today),
      appQr: this.app.url,
    };
    return { linked: items.length > 0, count: items.length, card };
  }

  #attemptView(attempt: AttemptRow, { contactPhone, secondPhone }: AppChart) {
    const phones = [contactPhone, secondPhone].filter((p) => p !== null);
    return {
      id: attempt.id,
      at: attempt.at.toISOString(),
      phoneTail: attempt.phoneTail,
      samePhone: phones.some((p) => linkPhoneKey(this.hashKey.key, p) === attempt.phoneHmac),
      mismatch: attempt.mismatch === 'sex' ? ('sex' as const) : ('birth_year' as const),
    };
  }

  /** Whom the account that tried chose, while it still has that number and that person. */
  async #whoTried({ accountId, personId, phoneHmac }: AttemptRow) {
    const { phone, persons } = await this.#people(accountId);
    if (phone === null || linkPhoneKey(this.hashKey.key, phone) !== phoneHmac) return undefined;
    return persons.find((p) => p.id === personId);
  }

  async #account(accountId: string): Promise<{ phone: string | null; holderName: string | null }> {
    const { phone, persons } = await this.#people(accountId);
    const self = persons.find((p) => p.relation === 'self');
    return { phone, holderName: self ? `${self.givenName} ${self.familyName}` : null };
  }

  /** One that lost its number, or is gone, has none. */
  #people(accountId: string) {
    return this.db.withAccount(accountId, async (tx) => {
      const [account] = await tx
        .select({ phone: patientAccount.phoneE164 })
        .from(patientAccount)
        .where(eq(patientAccount.id, accountId));
      return { phone: account?.phone ?? null, persons: await tx.select().from(patientPerson) };
    });
  }
}

/**
 * Whether the account that a file opens to without the patient's own word, their own or, of a child, a
 * parent's, has a number that the chart has not. After an account came back by a paper read elsewhere,
 * that is all a reception sees of it: it corrects the chart first, once it saw who asks, and no consent
 * is recorded before (ADR-0069).
 */
const hasOtherPhone = (
  link: Pick<LinkRow, 'relation'>,
  phone: string | null,
  chart: AppChart,
  today: string,
): boolean =>
  (link.relation === 'self' || isMinor(chart, today)) &&
  phone !== chart.contactPhone &&
  phone !== chart.secondPhone;

/** The day a file that was a parent's to see closed, while a link from before that day is left. */
function turned18On(chart: AppChart, links: readonly LinkRow[], today: string): string | null {
  const day = adultOn(chart);
  if (day > today) return null;
  const closed = links.some(
    (l) =>
      l.relation !== 'self' &&
      l.fileClosedAt === null &&
      (l.why === 'child' || (l.why === null && damascusDay(l.createdAt) < day)),
  );
  return closed ? day : null;
}
