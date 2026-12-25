// What an account says of a patient's health, in the chart of a clinic it is shared with (spec A-11b
// criteria 27, 48, 49; slice A-11b-04). Each thing said is an item of the history marked as the
// patient's own until a doctor confirms it, and counts in the allergy check as one. An item the
// clinic wrote, changed or confirmed is never touched, and «لا يوجد» or «لا أعرف» is no item: it is
// kept beside the history, so nobody takes it for the clinic's «لا حساسية معروفة».
import { Inject, Injectable } from '@nestjs/common';
import { type AlertChip, HISTORY_RULES, type PatientSays } from '@shifa/contracts';
import {
  auditEvent,
  type BloodGroupName,
  type HealthAnswer,
  type HealthSaid,
  type HistoryItemFields,
  healthSharing,
  historyItem,
  historyItemRevision,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { NO_PERSON } from '../../access/index.ts';
import { appCharts, holdChart, isMinor, type LinkActor, linksOfChart } from '../patients/index.ts';
import { alertsOf } from './alerts.ts';
import { DIAGNOSIS_LISTS, type DiagnosisLists, namesOf, squashed } from './diagnosis-list.ts';
import { ALLERGEN_LISTS, type AllergenLists, namesOfAgent } from './history-input.ts';
import {
  activeHistory,
  clinicDay,
  diseaseOf,
  endItem,
  type HistoryRow,
  type HistoryWriter,
  historyCount,
  insertItem,
  lockHistory,
} from './history-store.ts';

export interface HealthAnswers {
  allergies: HealthAnswer | null;
  chronic: HealthAnswer | null;
  medicines: HealthAnswer | null;
  blood: BloodGroupName | null;
  version: number;
}
export type SharingRow = typeof healthSharing.$inferSelect;

const TOLD = ['allergy', 'chronic', 'medication', 'blood_group'] as const;
type Told = (typeof TOLD)[number];
/** Shown to the clinic as why the item ended. */
const TAKEN_AWAY = 'أزاله المريض من معلوماته في التطبيق';

const listed = (answer: HealthAnswer | null): readonly string[] =>
  answer?.says === 'items' ? answer.items : [];
const word = (answer: HealthAnswer | null): 'none' | 'unknown' | undefined =>
  answer === null || answer.says === 'items' ? undefined : answer.says;

function saidOf({ allergies, chronic, medicines }: HealthAnswers): HealthSaid {
  const said = {
    allergies: word(allergies),
    chronic: word(chronic),
    medicines: word(medicines),
  };
  return Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined));
}

const wantedOf = (answers: HealthAnswers): Readonly<Record<Told, readonly string[]>> => ({
  allergy: listed(answers.allergies),
  chronic: listed(answers.chronic),
  medication: listed(answers.medicines),
  blood_group: answers.blood === null || answers.blood === 'unknown' ? [] : [answers.blood],
});

const fieldsOf = (type: Told, text: string): HistoryItemFields =>
  type === 'allergy' ? { agent: text } : type === 'medication' ? { name: text } : { text };

@Injectable()
export class ToldByPatient {
  constructor(
    @Inject(DIAGNOSIS_LISTS) private readonly diagnoses: DiagnosisLists,
    @Inject(ALLERGEN_LISTS) private readonly allergens: AllergenLists,
  ) {}

  /**
   * Shares the answers with the clinic of `tx`, or brings what it has up to date. `previous`: those
   * just replaced, so that what is said anew is known from what was said all along. Nothing is
   * written of an adult who is here on their own account: they speak for themselves.
   */
  async tell(
    tx: Tx,
    actor: LinkActor,
    of: {
      accountId: string;
      personId: string;
      patientId: string;
      answers: HealthAnswers;
      previous?: HealthAnswers | null | undefined;
    },
  ): Promise<void> {
    const { accountId, personId, patientId, answers, previous } = of;
    const { tenantId } = actor.scope;
    await holdChart(tx, patientId);
    if (await speaksForThemselves(tx, { accountId, patientId, today: clinicDay(actor.now) })) {
      return;
    }
    await lockHistory(tx, patientId);
    const [before] = await tx
      .select({ shared: healthSharing.shared, sent: healthSharing.sentVersion })
      .from(healthSharing)
      .where(eq(healthSharing.personId, personId));
    // Newer answers came first.
    if (before?.shared === true && (before.sent ?? 0) > answers.version) return;
    const next = {
      accountId,
      patientId,
      shared: true,
      said: saidOf(answers),
      sentVersion: answers.version,
      updatedAt: actor.now,
    };
    await tx
      .insert(healthSharing)
      .values({ tenantId, personId, ...next })
      .onConflictDoUpdate({
        target: [healthSharing.tenantId, healthSharing.personId],
        set: next,
      });
    if (before?.shared !== true) {
      await record(tx, actor, 'patient.health_shared', patientId, { version: answers.version });
    }
    const isNext = before?.shared === true && before.sent === (previous?.version ?? 0);
    const had = isNext && previous ? wantedOf(previous) : null;
    const isNew = (type: Told, text: string) => isNext && !(had?.[type] ?? []).includes(text);
    await this.#items(tx, actor, { personId, patientId, answers, isNew });
  }

  /** They were asked for this clinic and said no: it is not asked again. */
  async decline(
    tx: Tx,
    actor: LinkActor,
    of: { accountId: string; personId: string; patientId: string },
  ): Promise<void> {
    await tx
      .insert(healthSharing)
      .values({ tenantId: actor.scope.tenantId, ...of, shared: false, updatedAt: actor.now })
      .onConflictDoNothing();
  }

  async #items(
    tx: Tx,
    actor: LinkActor,
    of: {
      personId: string;
      patientId: string;
      answers: HealthAnswers;
      isNew: (type: Told, text: string) => boolean;
    },
  ): Promise<void> {
    const { patientId, personId } = of;
    const writer: HistoryWriter = {
      tenantId: actor.scope.tenantId,
      userId: NO_PERSON,
      at: actor.now,
      today: clinicDay(actor.now),
    };
    const active = await activeHistory(tx, patientId);
    const settled = await settledItems(tx, patientId);
    const wanted = wantedOf(of.answers);
    let room = HISTORY_RULES.itemsMax - (await historyCount(tx, patientId));
    // Two parents may each say something of one child: neither takes away what the other said.
    const others = await tx.$count(
      healthSharing,
      and(eq(healthSharing.patientId, patientId), ne(healthSharing.personId, personId)),
    );
    for (const type of TOLD) {
      const rows = active.filter((row) => row.type === type);
      const said = wanted[type].map((text) => ({ text, names: this.#names(type, text) }));
      const says = (row: Pick<HistoryRow, 'fields'>, names: ReadonlySet<string>) =>
        this.#namesIn(type, row).some((name) => names.has(name));
      if (others === 0) {
        for (const row of rows) {
          const own = row.source === 'self_reported' && row.savedBy === NO_PERSON;
          if (!own || said.some(({ names }) => says(row, names))) continue;
          const ended = await endItem(tx, writer, row, writer.today, TAKEN_AWAY);
          await record(tx, actor, 'clinical.history_ended', ended.id, {
            patientId,
            version: ended.version,
          });
        }
      }
      for (const { text, names } of said) {
        if (room <= 0 || rows.some((row) => says(row, names))) continue;
        const isSettled = settled.some((row) => row.type === type && says(row, names));
        if (isSettled && !of.isNew(type, text)) continue;
        const row = await insertItem(tx, writer, {
          patientId,
          type,
          fields: fieldsOf(type, text),
          flagged: false,
          source: 'self_reported',
        });
        rows.push(row);
        room -= 1;
        await record(tx, actor, 'clinical.history_added', row.id, {
          patientId,
          version: row.version,
          type,
        });
      }
    }
  }

  #names(type: Told, text: string): ReadonlySet<string> {
    return type === 'allergy' ? namesOfAgent(this.allergens, text) : new Set([squashed(text)]);
  }

  #namesIn(type: Told, { fields }: Pick<HistoryRow, 'fields'>): readonly string[] {
    if (type === 'chronic') return namesOf(diseaseOf(this.diagnoses, fields));
    return [squashed(fields.agent ?? fields.name ?? fields.text ?? '')];
  }
}

/** An adult's chart that is linked to another account as its holder's own, and to this one as not. */
async function speaksForThemselves(
  tx: Tx,
  of: { accountId: string; patientId: string; today: string },
): Promise<boolean> {
  const chart = (await appCharts(tx, [of.patientId])).get(of.patientId);
  if (!chart || isMinor(chart, of.today)) return false;
  const links = await linksOfChart(tx, of.patientId);
  const isSelf = (l: (typeof links)[number]) => l.relation === 'self';
  const own = links.filter((l) => l.accountId === of.accountId);
  return !own.some(isSelf) && links.some((l) => l.accountId !== of.accountId && isSelf(l));
}

/** What an account said and a member ended or changed: said still, it is not written again. */
async function settledItems(
  tx: Tx,
  patientId: string,
): Promise<Pick<HistoryRow, 'type' | 'fields'>[]> {
  const told = and(eq(historyItem.patientId, patientId), eq(historyItem.recordedBy, NO_PERSON));
  const ended = await tx
    .select({ type: historyItem.type, fields: historyItem.fields })
    .from(historyItem)
    .where(and(told, ne(historyItem.endedBy, NO_PERSON)));
  const changed = await tx
    .select({ type: historyItem.type, fields: historyItemRevision.fields })
    .from(historyItemRevision)
    .innerJoin(historyItem, eq(historyItem.id, historyItemRevision.itemId))
    .where(and(told, ne(historyItemRevision.replacedBy, NO_PERSON)));
  return [...ended, ...changed];
}

/** Stops sharing these people's answers with the clinic of `tx`; what it has stays with it. */
export async function endSharing(
  tx: Tx,
  actor: LinkActor,
  of: { accountId: string; personIds: readonly string[] },
): Promise<void> {
  if (of.personIds.length === 0) return;
  const ended = await tx
    .update(healthSharing)
    .set({ shared: false, updatedAt: actor.now })
    .where(
      and(
        eq(healthSharing.accountId, of.accountId),
        inArray(healthSharing.personId, [...of.personIds]),
        eq(healthSharing.shared, true),
      ),
    )
    .returning({ patientId: healthSharing.patientId });
  for (const { patientId } of ended) {
    await record(tx, actor, 'patient.health_stopped', patientId, {});
  }
}

/** Whether this clinic sees what the account says of each of its people; none: never asked. */
export async function sharingsOf(
  tx: Tx,
  accountId: string,
): Promise<ReadonlyMap<string, SharingRow>> {
  const rows = await tx.select().from(healthSharing).where(eq(healthSharing.accountId, accountId));
  return new Map(rows.map((row) => [row.personId, row]));
}

/** What was last said of the questions without items. */
export async function patientSays(tx: Tx, patientId: string): Promise<PatientSays | null> {
  const [row] = await tx
    .select({ said: healthSharing.said, at: healthSharing.updatedAt })
    .from(healthSharing)
    .where(and(eq(healthSharing.patientId, patientId), sql`${healthSharing.said} <> '{}'::jsonb`))
    .orderBy(desc(healthSharing.updatedAt))
    .limit(1);
  if (!row) return null;
  const { allergies = null, chronic = null, medicines = null } = row.said;
  return { allergies, chronic, medicines, at: row.at.toISOString() };
}

/** The alert chips of a chart; one without allergies says whether the patient said «لا يوجد». */
export async function alertsWith(
  tx: Tx,
  lists: DiagnosisLists,
  patientId: string,
  rows: readonly HistoryRow[],
  today: string,
): Promise<AlertChip[]> {
  const known = rows.some((r) => r.type === 'allergy' || r.type === 'no_known_allergy');
  const said = known ? null : await patientSays(tx, patientId);
  return alertsOf(lists, rows, today, said?.allergies === 'none');
}

async function record(
  tx: Tx,
  { scope, requestId }: LinkActor,
  event:
    | 'patient.health_shared'
    | 'patient.health_stopped'
    | 'clinical.history_added'
    | 'clinical.history_ended',
  targetId: string,
  data: Record<string, string | number>,
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.actor === undefined ? scope.userId : null,
    targetId,
    event,
    requestId,
    data,
  });
}
