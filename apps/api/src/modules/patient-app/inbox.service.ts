// «الإشعارات» (spec A-11b criteria 28, 63; slice A-11b-04): the lines of twelve months, newest first, read as
// the account's own database role.
import { Inject, Injectable } from '@nestjs/common';
import {
  InboxEvent,
  type InboxItem,
  type InboxList,
  InboxTargetKind,
  type InboxUnread,
  type ReadInbox,
} from '@shifa/contracts';
import { type PatientDb, patientInbox } from '@shifa/db';
import { and, desc, eq, gt, inArray, isNull, lt, or } from 'drizzle-orm';
import type { PatientPrincipal } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { cursorOf, MyPlaces, pageEndOf } from '../online-booking/index.ts';
import { inboxSince, linesIn, PATIENT_DB, unreadLines } from '../patient-account/index.ts';

const PAGE = 30;

type LineRow = typeof patientInbox.$inferSelect;

function targetOf({ event, target }: LineRow): InboxItem['target'] {
  if (event === 'new_device') return { kind: 'devices', id: null };
  return target && { kind: InboxTargetKind.parse(target.kind), id: target.id };
}

const itemOf = (row: LineRow): InboxItem => ({
  id: row.id,
  event: InboxEvent.parse(row.event),
  personId: row.personId,
  clinicName: row.clinicName,
  at: row.at.toISOString(),
  subject: row.subject && {
    startsAt: row.subject.startsAt ?? null,
    number: row.subject.number ?? null,
    ahead: row.subject.ahead ?? null,
    expectedAt: row.subject.expectedAt ?? null,
    delayMinutes: row.subject.delayMinutes ?? null,
    destination: row.subject.destination ?? null,
  },
  also: row.whatsapp ? ['whatsapp'] : [],
  target: targetOf(row),
  readAt: row.readAt?.toISOString() ?? null,
});

@Injectable()
export class Inboxes {
  constructor(
    @Inject(PATIENT_DB) private readonly db: PatientDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(MyPlaces) private readonly places: MyPlaces,
  ) {}

  async list(patient: PatientPrincipal, cursor: string | undefined): Promise<InboxList> {
    const after = pageEndOf(cursor);
    if (after === undefined) {
      throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
    }
    const now = this.clock.now();
    const reach = await this.places.withBooked(patient);
    const { at, id } = patientInbox;
    const rows = await this.db.withAccount(patient.accountId, (tx) =>
      tx
        .select()
        .from(patientInbox)
        .where(
          and(
            gt(at, inboxSince(now)),
            linesIn(reach),
            after ? or(lt(at, after.at), and(eq(at, after.at), lt(id, after.id))) : undefined,
          ),
        )
        .orderBy(desc(at), desc(id))
        .limit(PAGE + 1),
    );
    const page = rows.slice(0, PAGE);
    const last = page.at(-1);
    return {
      items: page.map(itemOf),
      nextCursor: last && rows.length > PAGE ? cursorOf(last) : null,
      unread: await unreadLines(this.db, reach, now),
    };
  }

  async read(patient: PatientPrincipal, { ids }: ReadInbox): Promise<InboxUnread> {
    const now = this.clock.now();
    const reach = await this.places.withBooked(patient);
    const { id, readAt } = patientInbox;
    await this.db.withAccount(patient.accountId, (tx) =>
      tx
        .update(patientInbox)
        .set({ readAt: now })
        .where(and(isNull(readAt), linesIn(reach), ids ? inArray(id, ids) : undefined)),
    );
    return { unread: await unreadLines(this.db, reach, now) };
  }
}
