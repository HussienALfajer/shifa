// «ملفي الطبي» (spec A-11b criteria 21 to 25, 41, 54, 61, 64, 70; slice A-11b-04): one list over every
// clinic of what was released of the people whose file is open. At every request the link is asked
// first, then the database as the patient's own role says which releases that opens, and only those
// are read; so what a clinic took back, or a file that closed, is gone at the next request. Reading a
// summary and sending a file mark the version opened, with an audit row of ids.
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AnswerPaperRequest,
  type Paper,
  type PaperAnswered,
  type PaperDetail,
  type PaperList,
  patientDisplayName,
} from '@shifa/contracts';
import { auditEvent, type PatientDb, patientRelease, releaseOpening, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { KNOWS_KIND } from '../../config/patient-app.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type AppPaper, AppPapers, type ReaderWhyNot } from '../clinical/index.ts';
import { AppAnswers } from '../dental-plans/index.ts';
import { cursorOf, MyPlaces, pageEndOf } from '../online-booking/index.ts';
import { PATIENT_DB, type PersonRow, personsIn } from '../patient-account/index.ts';
import { damascusToday, isMinor, type LinkActor, MemberLimit, openWhy } from '../patients/index.ts';
import { isUnavailable } from '../public-page/index.ts';
import { type BookLink, type LinkBook, LinkBooks, openLinkOf, patientActor } from './link-books.ts';

const PAGE = 50;
/** Of one account: a plan is read between two answers. */
const ANSWERS_PER_MINUTE = 30;

/** A paper with whose it is, in its clinic. */
export interface MyPaper extends AppPaper {
  book: LinkBook;
  link: BookLink;
  linkId: string;
  personId: string;
  /** Of a plan: why they may not answer it. */
  whyNot: ReaderWhyNot;
}

type Reader = Pick<PatientPrincipal, 'accountId' | 'appVersion' | 'provenIn'>;
/** Opened once read. */
const READ_WHOLE: ReadonlySet<Paper['kind']> = new Set(['summary', 'teeth', 'plan']);

const holderOf = (persons: readonly PersonRow[]) => persons.find((p) => p.relation === 'self');
/**
 * Who answers a plan (spec B-02a criterion 18): an adult for themselves, a parent for a child under 18;
 * never by a consent that opened the file to read, nor from a phone that only a clinic confirmed.
 */
function whyNotOf(
  { row, why, chart }: BookLink,
  { provenIn }: Reader,
  { suspended }: LinkBook,
  persons: readonly PersonRow[],
  today: string,
): ReaderWhyNot {
  if (why !== 'holder' && why !== 'child') return 'other_adult';
  // A brother of 20 reads the file of one of 12; their parent answers for them.
  const parent =
    why === 'holder' || persons.find((p) => p.id === row.personId)?.relation === 'child';
  const holder = why === 'holder' ? chart : holderOf(persons);
  if (!parent || !holder || isMinor(holder, today)) return 'guardian_needed';
  if (provenIn !== null) return 'phone_unproven';
  // Nobody there could read it.
  return suspended ? 'call_clinic' : null;
}

const callClinic = ({ phone }: LinkBook) => ApiError.online('call_clinic', { clinicPhone: phone });

const paperView = ({ head, book, linkId, personId, whyNot }: MyPaper): Paper => ({
  ...head,
  // To answer it, or that it is too late to, is said to whoever may.
  mark: whyNot === null || head.mark === null ? head.mark : head.isNew ? 'new' : null,
  linkId,
  personId,
  clinicName: book.name,
});

/** The newest first; of one moment, by its id. */
const byNewest = (a: MyPaper, b: MyPaper): number =>
  b.at.getTime() - a.at.getTime() || (a.head.id < b.head.id ? 1 : -1);

@Injectable()
export class Papers {
  readonly #limit: MemberLimit;

  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LinkBooks) private readonly links: LinkBooks,
    @Inject(MyPlaces) private readonly places: MyPlaces,
    @Inject(AppPapers) private readonly papers: AppPapers,
    @Inject(AppAnswers) private readonly plans: AppAnswers,
  ) {
    this.#limit = new MemberLimit({ max: ANSWERS_PER_MINUTE, windowMs: 60_000 }, clock);
  }

  async list(
    patient: PatientPrincipal,
    { personId, cursor }: { personId?: string | undefined; cursor?: string | undefined },
  ): Promise<PaperList> {
    const after = pageEndOf(cursor);
    if (after === undefined) {
      throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
    }
    const { books, unavailable } = await this.links.all(patient);
    const { papers, unread } = await this.over(patient, books);
    const links = books.flatMap((b) => b.links);
    const isOpen = (id: string) => links.some((l) => l.row.personId === id && l.why !== null);
    const asked = (id: string) => personId === undefined || id === personId;
    const rest = papers
      .filter((p) => asked(p.personId))
      .sort(byNewest)
      .filter((p) => {
        if (after === null) return true;
        const later = p.at.getTime() - after.at.getTime();
        return later < 0 || (later === 0 && p.head.id < after.id);
      });
    const page = rest.slice(0, PAGE);
    const last = page.at(-1);
    return {
      items: page.map(paperView),
      nextCursor: last && rest.length > PAGE ? cursorOf({ at: last.at, id: last.head.id }) : null,
      closed: [...new Set(links.map((l) => l.row.personId))].filter(
        (id) => asked(id) && !isOpen(id),
      ),
      unavailable: [...new Set([...unavailable, ...unread])],
    };
  }

  /** What these clinics show the account; `unread`: the names of those that could not be read. */
  async over(
    patient: Reader,
    books: readonly LinkBook[],
  ): Promise<{ papers: MyPaper[]; unread: string[] }> {
    const byId = new Map(books.map((b) => [b.clinicId, b]));
    const read = await this.links.each([...byId.keys()], async (clinicId) => {
      const book = byId.get(clinicId);
      if (!book) throw new Error('a clinic without its links');
      return { name: book.name, papers: await this.#of(patient, book) };
    });
    return { papers: read.books.flatMap((b) => b.papers), unread: read.unavailable };
  }

  /** What one clinic shows this account, in no order; nothing without an open file. */
  async #of(reader: Reader, book: LinkBook): Promise<MyPaper[]> {
    const { accountId, appVersion } = reader;
    const open = book.links.filter((l) => l.why !== null);
    if (open.length === 0) return [];
    const today = damascusToday(this.clock);
    // The wall: the patient's own role reads a release only through an open link to its chart.
    const ids = await this.db.withAccountIn(accountId, book.clinicId, (tx) =>
      tx
        .select({ id: patientRelease.id })
        .from(patientRelease)
        .where(eq(patientRelease.state, 'shown')),
    );
    const papers = await this.links.run(book.clinicId, 'patient-papers', (tx) =>
      this.papers.list(
        tx,
        accountId,
        ids.map((r) => r.id),
      ),
    );
    const persons = papers.some((p) => p.head.kind === 'plan')
      ? await this.#persons(accountId)
      : [];
    return papers.flatMap((paper) => {
      // An app that does not know the kind is not told of it: no line, no count, no notice.
      if (KNOWS_KIND[paper.head.kind]?.(appVersion) === false) return [];
      // Of two people of one account on the chart, whoever may answer.
      const links = open.filter((l) => l.row.patientId === paper.patientId);
      const said = links.map((link) => ({
        link,
        whyNot: whyNotOf(link, reader, book, persons, today),
      }));
      const best = said.find((s) => s.whyNot === null) ?? said[0];
      if (!best) return [];
      const { id: linkId, personId } = best.link.row;
      return [{ ...paper, book, ...best, linkId, personId }];
    });
  }

  async one(patient: PatientPrincipal, id: string, requestId: string): Promise<PaperDetail> {
    const { accountId } = patient;
    const paper = await this.#find(patient, id, requestId);
    const { clinicId, phone } = paper.book;
    const now = this.clock.now();
    const { scope } = patientActor(clinicId, now, requestId);
    const run = <T>(fn: (tx: Tx) => Promise<T>) => this.links.run(clinicId, requestId, fn);
    const body = await this.papers.body(scope, run, paper, { at: now, reader: paper.whyNot });
    await this.links.run(clinicId, requestId, (tx, actor) =>
      this.#seen(tx, actor, accountId, paper, 'patient.paper_read'),
    );
    return { ...paperView(paper), clinicPhone: phone, ...body };
  }

  /** «موافقة على العلاج» from the app: which plan, that they may, and for whom (criteria 17 to 19). */
  async answer(
    patient: PatientPrincipal,
    id: string,
    body: AnswerPaperRequest,
    requestId: string,
  ): Promise<PaperAnswered> {
    const { accountId, sessionId } = patient;
    if (!this.#limit.takeOf(accountId)) throw new ApiError(429, 'rate_limited');
    const { release, book, link, linkId, personId, whyNot } = await this.#find(
      patient,
      id,
      requestId,
    );
    const { planId } = release;
    if (planId === null) throw new NotFoundException();
    if (whyNot === 'call_clinic') throw callClinic(book);
    if (whyNot !== null) throw new ApiError(403, whyNot);
    if (body.lockProven === false) throw new ApiError(403, 'lock_needed');
    const { clinicId } = book;
    const { why } = link;
    const answering = this.plans.answer((fn) => this.links.run(clinicId, requestId, fn), {
      ...{ tenantId: clinicId, requestId, planId, body },
      by: { accountId, personId, sessionId },
      guardian: why === 'child' ? await this.#guardian(accountId) : null,
      assertOpen: async (tx, patientId) => {
        // Moved, closed, or 18 since it was found: another request finds what is so now.
        const now = await openLinkOf(tx, accountId, linkId);
        const stands =
          now?.patientId === patientId &&
          openWhy(now, link.chart, damascusToday(this.clock)) === why;
        if (!stands) throw new NotFoundException();
        if (await isUnavailable(tx)) throw callClinic(book);
      },
    });
    return answering.catch(async (err: unknown) => {
      // The refusal shows the plan as it is now: that is a reading of it too.
      if (err instanceof ApiError && err.figures?.planCopy !== undefined) {
        const now = await this.#find(patient, id, requestId);
        await this.links.run(clinicId, requestId, (tx, actor) =>
          this.#seen(tx, actor, accountId, now, 'patient.paper_read'),
        );
      }
      throw err;
    });
  }

  #persons(accountId: string): Promise<PersonRow[]> {
    return this.db.withAccount(accountId, (tx) => personsIn(tx));
  }

  /** The holder, as the parent who answers for a child of theirs. */
  async #guardian(accountId: string) {
    const holder = holderOf(await this.#persons(accountId));
    if (!holder) throw new Error('a parent who may answer and is not in the account');
    const relation = holder.sex === 'male' ? ('father' as const) : ('mother' as const);
    return { name: patientDisplayName(holder), relation };
  }

  async file(
    patient: PatientPrincipal,
    id: string,
    requestId: string,
  ): Promise<{ bytes: Buffer; mime: string }> {
    const { accountId } = patient;
    const paper = await this.#find(patient, id, requestId);
    // Read whole with the paper itself: there is no file of them.
    if (READ_WHOLE.has(paper.head.kind)) throw new NotFoundException();
    const { clinicId } = paper.book;
    const { scope } = patientActor(clinicId, this.clock.now(), requestId);
    const run = <T>(fn: (tx: Tx) => Promise<T>) => this.links.run(clinicId, requestId, fn);
    const file = await this.papers.bytes(scope, run, paper);
    if (!file) throw new ApiError(409, 'copy_pending');
    // Written after the read: what could not be sent was not opened.
    await this.links.run(clinicId, requestId, (tx, actor) =>
      this.#seen(tx, actor, accountId, paper, 'patient.paper_opened'),
    );
    return file;
  }

  /** 410 `withdrawn` for what the clinic took back; 404 for all else that is not shown to them. */
  async #find(patient: PatientPrincipal, id: string, requestId: string): Promise<MyPaper> {
    const { accountId } = patient;
    for (const clinicId of await this.places.clinics(patient)) {
      const [release] = await this.db.withAccountIn(accountId, clinicId, (tx) =>
        tx
          .select({ state: patientRelease.state })
          .from(patientRelease)
          .where(eq(patientRelease.id, id)),
      );
      if (!release) continue;
      // The link again, as of today: a child's file closes the day it turns 18.
      const book = await this.links.one(accountId, clinicId, requestId);
      if (!book.links.some((l) => l.why !== null)) break;
      if (release.state !== 'shown') throw new ApiError(410, 'withdrawn');
      const paper = (await this.#of(patient, book)).find((p) => p.head.id === id);
      if (!paper) break;
      return paper;
    }
    throw new NotFoundException();
  }

  /**
   * One row for each reading; opened: a summary or a mouth once read, any other paper once its file is sent.
   * What was taken back meanwhile is not answered.
   */
  async #seen(
    tx: Tx,
    { scope: { tenantId }, requestId, now }: LinkActor,
    accountId: string,
    { release, patientId, head }: MyPaper,
    event: 'patient.paper_read' | 'patient.paper_opened',
  ): Promise<void> {
    const { id: releaseId, version } = release;
    const [as] = await tx
      .select({ state: patientRelease.state })
      .from(patientRelease)
      .where(eq(patientRelease.id, releaseId));
    if (as?.state !== 'shown') throw new ApiError(410, 'withdrawn');
    if (event === 'patient.paper_opened' || READ_WHOLE.has(head.kind)) {
      await tx
        .insert(releaseOpening)
        .values({ tenantId, releaseId, version, accountId, openedAt: now })
        .onConflictDoNothing();
    }
    await tx.insert(auditEvent).values({
      tenantId,
      actorId: null,
      targetId: patientId,
      event,
      requestId,
      data: { releaseId, version, actor: 'patient' },
    });
  }
}
