// The dental chart read and written (spec B-01a criteria 1–17, 19; slices B-01-02, B-01-03; the B-01 screen
// contract's «The mouth in the visit» rows). A write is one transaction: the locks of its command
// ids, of the visit and of the chart's mouth; the events read once; the commands decided one after
// the other in memory (teeth-commands.ts); what they made written together. The visit moves to a new
// version, so a screen that read an older one reads again before it signs. Reads and audit rows
// name charts, visits, commands and records, never a tooth, an item or a word.
import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  Mouth as MouthView,
  ToothCommand,
  WriteTeethRequest,
  WriteTeethResult,
} from '@shifa/contracts';
import { clinicalCommand, type Tx } from '@shifa/db';
import { type Context, type Held, type Mouth, mouthOf, type Subject } from '@shifa/dental-chart';
import { inArray, sql } from 'drizzle-orm';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { featureOn } from '../entitlements/index.ts';
import { ClinicalHashKey } from '../identity/index.ts';
import { type ClinicalChart, holdMouth } from '../patients/index.ts';
import { visitSignal } from '../realtime/index.ts';
import {
  appointmentBranch,
  DEFAULT_TIME_ZONE,
  memberOfUser,
  todayIn,
} from '../scheduling/index.ts';
import { AttachmentViews } from './attachment-views.ts';
import { chartAttachments } from './attachments-store.ts';
import { auditedRead, keptRecord, mouthViewRow, visibleRecord } from './chart-access.ts';
import { CONSENTS_PORT, type ConsentsPort } from './consents-port.ts';
import {
  DENTAL_DIAGNOSIS_LISTS,
  type DentalDiagnosisLists,
  liveDentalDiagnoses,
  pickedDiagnoses,
} from './dental-diagnosis-list.ts';
import { DENTAL_PACK, printsMouth, toothWriter } from './teeth-access.ts';
import {
  type Decided,
  decideAll,
  isKept,
  keptResult,
  NOTHING_KEPT,
  newRecords,
  type Refused,
  refusedTeeth,
} from './teeth-commands.ts';
import { ageOn, mouthOfChart } from './teeth-mouth.ts';
import {
  eventsOf,
  insertEvents,
  mergesOf,
  type StoredEvent,
  takenRecords,
  visitMarks,
} from './teeth-store.ts';
import { allRecords, authorsOf, type MouthFacts, mouthPart, orderOf } from './teeth-view.ts';
import {
  TREATMENT_WORK_PORT,
  type TreatmentWorkPort,
  type WorkKept,
} from './treatment-work-port.ts';
import { type ClinicalWho, mayRead, readable } from './visit-access.ts';
import {
  auditVisit,
  type ClinicalActor,
  findVisit,
  lockVisit,
  touchVisit,
  type VisitRow,
} from './visit-store.ts';
import { writeView } from './visit-view.ts';

/** The visit's zone, its day there, and today. */
async function daysOf(tx: Tx, row: VisitRow, clock: Clock) {
  const branch = await appointmentBranch(tx, row.branchId);
  if (!branch) throw new Error('a visit without its branch');
  const { timeZone } = branch;
  const day = todayIn(timeZone, { now: () => row.createdAt });
  return { timeZone, day, today: todayIn(timeZone, clock) };
}

/** A request waits here for another that carries one of its commands. */
async function lockCommands(tx: Tx, tenantId: string, ids: readonly string[]): Promise<void> {
  // As `heldCommand`, in one order for everyone, so two requests never wait in a circle.
  for (const id of ids.toSorted()) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${tenantId}), hashtext(${id}))`);
  }
}
/** The commands with these ids that were answered before. */
async function heldCommands(
  tx: Tx,
  ids: readonly string[],
): Promise<Map<string, typeof clinicalCommand.$inferSelect>> {
  const rows = await tx
    .select()
    .from(clinicalCommand)
    .where(inArray(clinicalCommand.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** The most record ids an audit row names: it holds 1 kB. */
const AUDITED = 15;

@Injectable()
export class TeethService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ClinicalHashKey) private readonly hashes: ClinicalHashKey,
    @Inject(DENTAL_DIAGNOSIS_LISTS) private readonly lists: DentalDiagnosisLists,
    @Inject(AttachmentViews) private readonly attachments: AttachmentViews,
    @Inject(TREATMENT_WORK_PORT) private readonly work: TreatmentWorkPort,
    @Inject(CONSENTS_PORT) private readonly consents: ConsentsPort,
  ) {}

  /** The mouth of the chart, with what the member may do in `visitId`, where that is of it. */
  read(
    who: ClinicalWho,
    id: string,
    visitId: string | undefined,
    requestId: string,
  ): Promise<MouthView> {
    return auditedRead(this.tenants, who, async (tx) => {
      const chart = await keptRecord(tx, who, id);
      const open = visitId === undefined ? null : await this.#open(tx, who, chart, visitId);
      const { timeZone, today } = open?.days ?? {
        timeZone: DEFAULT_TIME_ZONE,
        today: todayIn(DEFAULT_TIME_ZONE, this.clock),
      };
      const writing = open && { visitId: open.visitId, day: open.days.day, by: open.by };
      const { mouth, events, visits } = await mouthOfChart(tx, chart, today);
      const photos = await chartAttachments(tx, chart.id, { ofTeeth: true });
      const names = await namesByUser(tx, authorsOf(events));
      const facts = { visits, names, order: orderOf(events), writing };
      return {
        answer: {
          patientId: chart.id,
          ageYears: ageOn(chart, today),
          ...mouthPart(mouth, facts),
          today,
          timeZone,
          writing,
          diagnosisList: open?.by === 'dentist' ? await liveDentalDiagnoses(tx, this.lists) : null,
          consents: await this.consents.ofChart(tx, chart.id, (b) => mayRead(who, b)),
          withoutConsent: await this.consents.without(tx, chart.id, (b) => mayRead(who, b)),
          photos: await this.attachments.of(tx, who, chart, photos),
          mayPrint: await this.#mayPrint(tx, who, chart, open?.branchId ?? null),
        },
        row: mouthViewRow(who, chart.id, open?.visitId ?? null, requestId),
      };
    });
  }

  /** Under the letterhead of the open visit, else of the branch the member works in now. */
  async #mayPrint(tx: Tx, who: ClinicalWho, chart: ClinicalChart, visitIn: string | null) {
    const branchId = visitIn ?? who.scope.branchId;
    if (branchId === null || chart.state !== 'active') return false;
    return printsMouth(tx, who, await memberOfUser(tx, who.scope.userId), branchId);
  }

  /** The draft of this chart the member records in now; null: none of it is theirs to write. */
  async #open(tx: Tx, who: ClinicalWho, chart: ClinicalChart, visitId: string) {
    const row = await findVisit(tx, visitId);
    if (row?.patientId !== chart.id || row.state !== 'draft') return null;
    const by = await this.#writerOf(tx, who, row);
    if (!by) return null;
    if (!(await featureOn(tx, who.scope.tenantId, DENTAL_PACK, this.clock.now()))) return null;
    return { visitId, branchId: row.branchId, by, days: await daysOf(tx, row, this.clock) };
  }

  /** As `toothWriter`; the mouth of a visit the member may not read is still theirs to read. */
  async #writerOf(tx: Tx, who: ClinicalWho, row: VisitRow) {
    try {
      return await toothWriter(tx, who, await readable(tx, who, row));
    } catch (err) {
      if (err instanceof NotFoundException) return null;
      throw err;
    }
  }

  write(
    who: ClinicalWho,
    id: string,
    body: WriteTeethRequest,
    requestId: string,
  ): Promise<WriteTeethResult> {
    return this.tenants.run(who.scope, (tx) => this.#writeIn(tx, who, id, body, requestId));
  }

  async #writeIn(
    tx: Tx,
    who: ClinicalWho,
    id: string,
    { commands }: WriteTeethRequest,
    requestId: string,
  ): Promise<WriteTeethResult> {
    const { tenantId, userId } = who.scope;
    const own = commands.map((c) => c.commandId);
    await lockCommands(tx, tenantId, own);
    const visit = await readable(tx, who, await lockVisit(tx, id));
    const { row, chart } = visit;
    const by = await toothWriter(tx, who, visit);
    if (!by) throw new ApiError(403, 'forbidden');
    // The answer is of the whole mouth, so the chart is asked for as in a read of it.
    await visibleRecord(tx, who, row.patientId);
    await holdMouth(tx, row.patientId);
    // Now, not before: one that a command was made after may have been on its way until here.
    const held = await heldCommands(tx, [...own, ...commands.flatMap((c) => c.after)]);
    const before = await eventsOf(tx, row.patientId);
    const { merges, lastAt } = await mergesOf(tx, row.patientId, before);
    const { day, today } = await daysOf(tx, row, this.clock);
    const age = ageOn(chart, today);
    const context: Context = { visit: { id, day }, today, by, newId: randomUUID };
    // The device's clock is no part of what was asked, nor whether its screen can show a question:
    // one whose answer was lost comes back from a queue, without it.
    const hashOf = (command: ToothCommand) =>
      this.hashes.of([id, { ...command, deviceTime: undefined, ask: undefined }]);
    const start = mouthOf(before, age, merges);
    const work = await this.work.begin(tx, { who, requestId, row, chart, day }, start);
    const { decided, events } = decideAll(start, {
      commands,
      hashOf,
      held,
      taken: await takenRecords(tx, commands.flatMap(newRecords)),
      visitId: id,
      userId,
      isDraft: row.state === 'draft',
      context,
      picked: await pickedDiagnoses(tx, this.lists, commands),
      work,
    });
    // After the chart's last event and its last merge, whatever this server's clock says.
    const last = Math.max(before.at(-1)?.writtenAt.getTime() ?? 0, lastAt?.getTime() ?? 0);
    const at = new Date(Math.max(this.clock.now().getTime(), last + 1));
    const written = events.map((e): StoredEvent => ({ ...e, writtenBy: userId, writtenAt: at }));
    const actor = { tenantId, userId, requestId, at };
    await insertEvents(tx, tenantId, written);
    const accounted = await work.write(at);
    const sent = new Map(commands.map((c) => [c.commandId, c]));
    const kept = decided.filter(isKept).flatMap((d) => {
      const command = sent.get(d.commandId);
      if (!command) return [];
      const deviceTime = new Date(command.deviceTime);
      const result = keptResult(hashOf(command), d, accounted.get(d.commandId));
      const kind = 'teeth_write' as const;
      return [{ tenantId, id: d.commandId, kind, targetId: id, result, userId, deviceTime }];
    });
    if (kept.length > 0) await tx.insert(clinicalCommand).values(kept);
    const now = written.length > 0 ? await this.#changed(tx, actor, row, by, written) : row;
    const all = [...before, ...written];
    const mouth = mouthOf(all, age, merges);
    const facts: MouthFacts = {
      visits: await visitMarks(tx, row.patientId),
      names: await namesByUser(tx, authorsOf(all)),
      order: orderOf(all),
      writing: row.state === 'draft' ? { visitId: id, day, by } : null,
    };
    const { shown, teeth, others } = partOf(mouth, decided, id);
    // Records the request did not write are read with it (criterion 28 of A-07).
    if (others) await writeView(tx, who, mouthViewRow(who, row.patientId, id, requestId));
    const applied = decided.flatMap((d) =>
      d.refused ? [] : [{ ...d, ...(accounted.get(d.commandId) ?? d.kept ?? NOTHING_KEPT) }],
    );
    return {
      applied: await this.#charged(tx, who, row.branchId, applied),
      refused: decided.flatMap((d) => (d.refused ? [refusedView(d.commandId, d.refused)] : [])),
      mouth: mouthPart(mouth, facts, (r) => shown.has(r.id), teeth),
      visit: {
        version: now.version,
        updatedAt: now.updatedAt.toISOString(),
        writtenOn: written.length > 0 ? row.version : null,
      },
    };
  }

  /** What each did, with the amounts of its lines for who may see them. */
  async #charged(
    tx: Tx,
    who: ClinicalWho,
    branchId: string,
    applied: readonly (Decided & WorkKept)[],
  ): Promise<WriteTeethResult['applied']> {
    const sees = who.permissions.holdsIn(who.principal, 'billing.view', branchId);
    const lines = applied.flatMap((d) => d.charges.flatMap((c) => c.lineId ?? []));
    const amounts = sees ? await this.work.amounts(tx, lines) : null;
    return applied.map((d) => ({
      ...{ commandId: d.commandId, teeth: [...d.teeth], consent: d.consent },
      charges: d.charges.map((c) => ({
        ...c,
        ...(amounts && { amount: amounts.get(c.lineId ?? '') ?? null }),
      })),
    }));
  }

  /** The visit's new version, its audit row (ids and counts) and its signal. */
  async #changed(
    tx: Tx,
    actor: ClinicalActor,
    { id, patientId }: VisitRow,
    by: Context['by'],
    written: readonly StoredEvent[],
  ): Promise<VisitRow> {
    const row = await touchVisit(tx, actor, id);
    const records = [...new Set(written.map((e) => e.recordId))];
    await auditVisit(tx, actor, 'dental.chart_written', id, {
      patientId,
      by,
      version: row.version,
      commands: new Set(written.map((e) => e.commandId)).size,
      records: records.slice(0, AUDITED),
      recordCount: records.length,
    });
    await visitSignal(tx, actor.tenantId, id, row.version);
    return row;
  }
}

const refusedView = (commandId: string, refused: Refused) => ({
  commandId,
  code: refused.code,
  reason: refused.reason ?? null,
  tooth: refused.tooth ?? null,
  teeth: [...(refused.teeth ?? [])],
  recordIds: [...(refused.recordIds ?? [])],
  ...(refused.treatments && { treatments: [...refused.treatments] }),
  ...(refused.consent && {
    ...{ consent: refused.consent.word, consentOn: refused.consent.on },
    consentKind: refused.consent.kind,
  }),
});

/**
 * The records an answer carries: those its commands wrote on, and for a refusal those of the teeth
 * or the ids it names; and whether the answer says anything the request did not write itself. A
 * refusal does, also with no record beside it: that a denture is there already, which teeth stand.
 */
function partOf(mouth: Mouth<StoredEvent>, decided: readonly Decided[], visitId: string) {
  const applied = new Set(decided.flatMap((d) => (d.refused ? [] : [d.commandId])));
  const refusals = decided.flatMap((d) => (d.refused ? [d.refused] : []));
  const named = new Set(refusals.flatMap((r) => r.recordIds ?? []));
  const about = new Set(refusals.flatMap(refusedTeeth));
  const wrote = (r: Held<Subject, StoredEvent>) => r.events.some((e) => applied.has(e.commandId));
  const chosen = allRecords(mouth).filter(
    (r) => wrote(r) || named.has(r.id) || about.has(r.tooth ?? 0),
  );
  const repeats = decided.some((d) => d.repeat && d.refused === null);
  return {
    shown: new Set(chosen.map((r) => r.id)),
    teeth: new Set([
      ...about,
      ...decided.flatMap((d) => d.teeth),
      ...chosen.map((r) => r.tooth ?? 0),
    ]),
    others:
      refusals.length > 0 ||
      repeats ||
      // Told whole: what merged charts disagree on, whichever teeth were written on.
      mouth.merges.length > 0 ||
      chosen.some((r) => r.visitId !== visitId || !wrote(r)),
  };
}
