// «الرئيسية» (spec A-11b criteria 15, 28, 39, 40; slice A-11b-04): the turns of today that can be
// followed, the next three appointments, which papers are new and what waits for the person. A clinic
// that cannot be read is named and hides no other.
import { Inject, Injectable, Logger } from '@nestjs/common';
import { type MyAppointment, PATIENT_DAY_RULES, type PatientHome } from '@shifa/contracts';
import type { PatientDb } from '@shifa/db';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { describeError } from '../../platform/errors.ts';
import { MyAppointments, MyPlaces, MyTurns } from '../online-booking/index.ts';
import { PATIENT_DB, unreadLines } from '../patient-account/index.ts';
import { fileOf, LinkBooks } from './link-books.ts';
import { type MyPaper, Papers } from './papers.service.ts';

const dayIn = (at: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(at);

/** Followed today; of a clinic that is not available the card stands without its figures. */
function isTurn(of: MyAppointment, now: Date): boolean {
  if (of.allowed.includes('follow')) return true;
  if (!of.unavailable || (of.state !== 'confirmed' && of.state !== 'moved_by_clinic')) return false;
  const { timeZone } = of.branch;
  return dayIn(new Date(of.startsAt), timeZone) === dayIn(now, timeZone);
}

function countNew(papers: readonly MyPaper[]): PatientHome['newPapers'] {
  const found = new Map<string, PatientHome['newPapers'][number]>();
  for (const { head, personId, book } of papers) {
    if (!head.isNew) continue;
    const key = `${personId}:${book.clinicId}`;
    const count = (found.get(key)?.count ?? 0) + 1;
    found.set(key, { personId, clinicName: book.name, count });
  }
  return [...found.values()];
}

@Injectable()
export class Homes {
  readonly #log = new Logger('PatientApp');

  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyAppointments) private readonly appointments: MyAppointments,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(MyTurns) private readonly turns: MyTurns,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(Papers) private readonly papers: Papers,
  ) {}

  async read(patient: PatientPrincipal): Promise<PatientHome> {
    const { accountId } = patient;
    const now = this.clock.now();
    // The links first: a child's file that closes today is closed for all that follows.
    const { books, unavailable } = await this.links.all(patient);
    const { papers, unread } = await this.papers.over(accountId, books);
    const { upcoming, failed } = await this.appointments.list(patient, {});
    const today = upcoming.filter((a) => isTurn(a, now));
    const links = books.flatMap((b) => b.links);
    const waiting = links.filter((l) => fileOf(l) === 'needs_consent');
    return {
      turns: await Promise.all(today.map((a) => this.#turn(patient, a))),
      upcoming: upcoming.filter((a) => !today.includes(a)).slice(0, PATIENT_DAY_RULES.upcomingMax),
      total: upcoming.length,
      newPapers: countNew(papers),
      unread: await unreadLines(this.db, await this.places.withBooked(patient), now),
      consentNeeded: [...new Set(waiting.map((l) => l.row.personId))],
      unavailable: [...new Set([...unavailable, ...unread, ...failed.map((f) => f.name)])],
    };
  }

  async #turn(
    patient: PatientPrincipal,
    appointment: MyAppointment,
  ): Promise<PatientHome['turns'][number]> {
    if (appointment.unavailable) return { appointment, turn: null };
    try {
      return { appointment, turn: await this.turns.read(patient, appointment.id) };
    } catch (err) {
      this.#log.warn({ err: describeError(err), appointmentId: appointment.id }, 'turn not read');
      return { appointment, turn: null };
    }
  }
}
