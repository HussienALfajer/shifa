// The queue's reads of slice A-05-02 (spec A-05 criteria 1, 31, 32, 36; the screen contract's
// «الدور اليوم», no shifts, the summary, the search and the doctor's list): `queue.view` in the
// branch (404 elsewhere); a doctor, or a member "my patients only" limits, reads their own queue.
// Each read first applies the automatic no-show in its own transaction (moves.service.ts). The
// search takes its text in the body (privacy): words match the start of the chart's name words
// (Arabic folded); four digits or more match the end of the phone or a file number; fewer digits
// a file number only, and when no patient of today holds it the answer is 400 `too_short` (the
// field's hint asks for four phone digits). Found phones are masked but for the matched digits.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  foldArabic,
  matchesWordStart,
  QUEUE_RULES,
  type QueueList,
  type QueueScreenStatus,
  type QueueSearchItem,
  type QueueSearchRequest,
  type QueueSearchResult,
  type QueueToday,
} from '@shifa/contracts';
import type { ShifaDb, Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { SHIFA_DB } from '../../platform/database.module.ts';
import { dayRefusal, isWaiting, queueRefusal } from '../appointments/index.ts';
import { queueCharts } from '../patients/index.ts';
import { type NamedPlayList, playList } from '../voice/index.ts';
import { managesIn, viewReach, type Who } from './access.ts';
import { buildBoard } from './board.ts';
import { branchZone, loadDay } from './day.ts';
import { QueueMovesService } from './moves.service.ts';
import { occurrenceBranch } from './queue-store.ts';
import { lastCallOf, liveScreens, statusOf } from './screens-store.ts';
import { ticketSettings } from './tickets.ts';
import { type BranchSound, boardVoice, branchSound } from './voice-heard.ts';

/** The board's strip (A-05-06): the branch's paired screens, how each is reached, its last call. */
async function screenStrip(
  tx: Tx,
  branchId: string,
  now: Date,
  sound: BranchSound,
): Promise<QueueScreenStatus[]> {
  const rows = (await liveScreens(tx, branchId)).filter((r) => r.tokenHash !== null);
  const out: QueueScreenStatus[] = [];
  for (const row of rows) {
    const status = statusOf(row, now);
    out.push({
      id: row.id,
      name: row.name,
      status: status === 'unpaired' ? 'offline' : status,
      lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
      lastCall: await lastCallOf(tx, row, now, sound),
      sound: sound.soundOf(row.id),
    });
  }
  return out;
}

const tooShort = () =>
  new RequestValidationError([{ path: 'body.text', code: 'custom', reason: 'too_short' }]);

/** «0944 ••• 417»: the local form with its middle masked, the matched end shown. */
export function maskPhone(e164: string, shown: number): string {
  const local = e164.startsWith('+963') ? `0${e164.slice(4)}` : e164;
  const tail = Math.min(Math.max(shown, 3), local.length - 4);
  return `${local.slice(0, 4)} ••• ${local.slice(local.length - tail)}`;
}

@Injectable()
export class QueueReadsService {
  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(QueueMovesService) private readonly moves: QueueMovesService,
    @Inject(SHIFA_DB) private readonly db: ShifaDb,
  ) {}

  /** The voice clips a member of the branch may hear now (A-10-02); 404 in another branch. */
  async voiceClips(who: Who, branchId: string): Promise<NamedPlayList> {
    await this.tenants.run(who.scope, async (tx) => {
      await viewReach(tx, who, branchId);
      await branchZone(tx, branchId);
    });
    return playList(this.db);
  }

  async today(who: Who, branchId: string, requestId: string): Promise<QueueToday> {
    await this.#sweep(who, branchId, requestId);
    // One snapshot: a card's version and its entries come from the same moment, or a write
    // committing between their statements gives a version the entries lack, and a board holding
    // it ignores that write's signal (the walk-in missing in clinic-web-a05-board (2)).
    return this.tenants.read(who.scope, async (tx) => {
      const reach = await viewReach(tx, who, branchId);
      const now = this.clock.now();
      const day = await loadDay(tx, who.scope.tenantId, branchId, reach, now);
      const board = await buildBoard(tx, day);
      await reach.extras?.(tx, board.entries);
      const sound = await branchSound(tx, branchId, now, board.voice);
      return {
        timeZone: day.zone,
        date: day.today,
        now: now.toISOString(),
        hasShiftsToday: day.hasShifts || board.shown.length > 0,
        cards: board.shown,
        summary: board.summary,
        screens: await screenStrip(tx, branchId, now, sound),
        ticketLabel: (await ticketSettings(tx, who.scope.tenantId, branchId)).label,
        voice: await boardVoice(tx, sound),
      };
    });
  }

  async search(who: Who, input: QueueSearchRequest, requestId: string): Promise<QueueSearchResult> {
    await this.#sweep(who, input.branchId, requestId);
    return this.tenants.read(who.scope, async (tx) => {
      const reach = await viewReach(tx, who, input.branchId);
      const now = this.clock.now();
      const day = await loadDay(tx, who.scope.tenantId, input.branchId, reach, now);
      const board = await buildBoard(tx, day);
      const charts = await queueCharts(
        tx,
        day.rows.map((r) => r.patientId),
      );
      const text = input.text.trim();
      const digits = /^[\d\s+-]+$/.test(text) ? text.replace(/\D/g, '') : null;
      if (digits === null && Array.from(foldArabic(text)).length < QUEUE_RULES.searchMin) {
        throw tooShort();
      }
      const manages = managesIn(who, input.branchId);
      const doctors = new Map(day.doctors.map((d) => [d.memberId, d]));
      const items: QueueSearchItem[] = [];
      for (const row of day.rows) {
        const chart = charts.get(row.patientId);
        const entry = board.entries.get(row.id);
        const doctor = doctors.get(row.memberId);
        if (!chart || !entry || !doctor) continue;
        let shown = 3;
        if (digits !== null) {
          const byFile = String(chart.fileNumber) === digits;
          const byPhone =
            digits.length >= QUEUE_RULES.searchPhoneDigitsMin &&
            chart.contactPhone.replace(/\D/g, '').endsWith(digits);
          if (!byFile && !byPhone) continue;
          if (byPhone) shown = digits.length;
        } else if (!matchesWordStart(chart.displayName, text)) {
          continue;
        }
        const occurrence = day.occurrences
          .get(row.memberId)
          ?.find((o) => o.queueId === day.queueOf.get(row.id));
        const arriveOpen =
          !isWaiting(row) &&
          entry.approval === null &&
          queueRefusal(row.status, 'arrive') === null &&
          (occurrence === undefined ||
            dayRefusal({
              status: row.status,
              action: 'arrive',
              occurrenceDate: occurrence.date,
              today: day.today,
              end: occurrence.end,
              now,
            }) === null);
        items.push({
          ...entry,
          doctor,
          // Only for who calls about the appointment (as A-04-05 L2): readers get none.
          phoneMasked: manages ? maskPhone(chart.contactPhone, shown) : null,
          actions: {
            arrive: manages && arriveOpen && (reach.reach === 'all' || reach.me === row.memberId),
          },
        });
        if (items.length >= QUEUE_RULES.searchItemsMax) break;
      }
      if (
        digits !== null &&
        digits.length < QUEUE_RULES.searchPhoneDigitsMin &&
        items.length === 0
      ) {
        throw tooShort();
      }
      return { items };
    });
  }

  async list(who: Who, queueId: string, requestId: string): Promise<QueueList> {
    // The occurrence's branch once written in, else the session's branch.
    const written = await this.tenants.run(who.scope, (tx) => occurrenceBranch(tx, queueId));
    const branchId = written ?? who.scope.branchId;
    if (branchId === null) throw new NotFoundException();
    await this.#sweep(who, branchId, requestId);
    return this.tenants.read(who.scope, async (tx) => {
      const reach = await viewReach(tx, who, branchId);
      const day = await loadDay(tx, who.scope.tenantId, branchId, reach, this.clock.now());
      const occurrence = [...day.occurrences.values()].flat().find((o) => o.queueId === queueId);
      if (!occurrence) throw new NotFoundException();
      const board = await buildBoard(tx, day);
      const card = board.cards.get(queueId);
      if (!card) throw new NotFoundException();
      await reach.extras?.(tx, board.entries);
      const rows = day.rows.filter((r) => day.queueOf.get(r.id) === queueId);
      const waiting = new Set(card.waiting.map((e) => e.appointmentId));
      const entries = [
        ...card.waiting,
        ...rows
          .filter((r) => !waiting.has(r.id))
          .flatMap((r) => {
            const e = board.entries.get(r.id);
            return e ? [e] : [];
          }),
      ];
      return {
        queueId,
        timeZone: day.zone,
        doctor: card.doctor,
        occurrence: card.occurrence,
        entries,
      };
    });
  }

  async #sweep(who: Who, branchId: string, requestId: string): Promise<void> {
    // A branch of another clinic: the read answers 404 by its own check; nothing to sweep.
    try {
      await this.moves.sweep(who, branchId, requestId);
    } catch (err) {
      if (err instanceof NotFoundException) return;
      throw err;
    }
  }
}
